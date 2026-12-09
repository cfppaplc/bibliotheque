/* =====================================================================
   Ventilation3D.app (Échangeur d'air 3D) — coquille minimale : vue 3D,
   Éclater/Assembler (animé), curseur d'éclatement, Coupe, En marche,
   mode (Hiver / Été / Dégivrage), « Filtres sales », étapes narratives
   (jamais d'avance automatique : on attend « Suivant » ou la flèche
   droite), fiche de la pièce touchée.
   Paramètres d'URL (captures, liens directs) :
   ?t=0.5  ?coupe=1  ?sel=noyau  ?marche=1  ?etape=3  ?mode=degivrage  ?sale=1
   ?tm=8 (avance la simulation de 8 s)  ?noms=1  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.pieces.FICHES;
  var NOM_MODE = { hiver: 'Hiver', ete: 'Été', degivrage: 'Dégivrage' };

  function f0(x) { return (Math.round(x) === 0 ? 0 : Math.round(x)).toLocaleString('fr-CA').replace('-', '−'); }
  function temps(e) {   // valeurs d'exemple, en petit après la phrase simple
    if (e.apres === null) return 'Dehors ' + f0(e.ext) + " °C · maison " + f0(e.maison) + " °C · entrée d'air frais fermée pendant le dégivrage (exemple, à valider)";
    return 'Dehors ' + f0(e.ext) + ' °C · maison ' + f0(e.maison) + ' °C · air frais après le noyau ≈ ' + f0(e.apres) + ' °C (exemple, à valider)';
  }
  var U = [-42, 44, -20, 42, 118, 22];   // l'appareil au complet
  var ETAPES = [
    { titre: "À quoi sert l'échangeur d'air", mode: null, cadre: 'tout', hi: null,
      texte: {
        hiver: "Une maison bien isolée ne respire pas toute seule. L'air devient humide et chargé d'odeurs. L'échangeur sort cet air usé et fait entrer de l'air frais du dehors. L'hiver, l'air qui sort réchauffe l'air qui entre : on change l'air sans perdre la chaleur. On l'appelle VRC : ventilateur récupérateur de chaleur.",
        ete: "L'été, l'échangeur continue de changer l'air. Si la maison est climatisée, l'air frais qui sort rafraîchit un peu l'air chaud qui entre. Un VRE fait le même travail, et son noyau échange aussi une partie de l'humidité.",
        degivrage: "Par grand froid, du givre se forme dans le noyau. L'échangeur arrête alors de prendre de l'air dehors pendant quelques minutes. L'air chaud de la maison tourne dans le noyau et fait fondre le givre." },
      val: temps },
    { titre: 'Les quatre bouches', mode: null, cadre: [-44, 96, -20, 44, 150, 22], dir: [.3, .42, 1], hi: ['bAE', 'bEV', 'bAM', 'bVM'],
      texte: "Il y a quatre bouches rondes sur le dessus. Deux vont dehors : une pour faire entrer l'air frais, une pour rejeter l'air vicié. Deux vont dans la maison : une pour envoyer l'air frais, une pour reprendre l'air vicié. Chaque bouche a son étiquette sur l'appareil : on ne les inverse pas.",
      val: function () { return 'Collets ronds de 150 mm (6 po) (à valider selon le modèle) · côté dehors : conduits isolés'; } },
    { titre: 'Le noyau récupérateur', mode: null, cadre: [-30, 46, -18, 30, 100, 20], dir: [.22, .2, 1], hi: ['noyau'],
      texte: "Le noyau est le cœur de l'appareil. C'est un bloc de feuilles minces empilées. Un étage sur deux laisse passer l'air frais. L'autre étage laisse passer l'air vicié, en croisé. Les deux airs se croisent sans se toucher : seule la chaleur traverse les feuilles. L'air frais ressort tiédi, l'air vicié ressort refroidi.",
      val: function (e) { return temps(e) + ' · récupère environ 60 à 80 % de la chaleur (à valider selon le modèle)'; } },
    { titre: 'Les ventilateurs et les filtres', mode: null, cadre: U, dir: [.25, .24, 1], hi: ['ventAlim', 'ventEvac', 'filtres'],
      texte: "Deux ventilateurs font bouger l'air. Celui d'alimentation pousse l'air frais vers la maison. Celui d'évacuation pousse l'air vicié dehors. Avant d'entrer dans le noyau, chaque air passe dans un filtre lavable. Des filtres sales freinent l'air : il en passe moins et la maison est mal aérée. Essaie « Filtres sales ».",
      val: function (e) { return "Débit d'air : " + f0(e.debit * 100) + ' % du débit prévu' + (e.debit < .8 ? ' (filtres sales, valeur pour illustrer)' : ''); } },
    { titre: 'Le condensat et le drain', mode: 'hiver', cadre: [-34, 0, -16, 34, 96, 22], dir: [.3, .2, 1], hi: ['bac', 'drain', 'noyau'],
      texte: "L'air de la maison est chaud et humide. En se refroidissant dans le noyau, il fait de la buée, comme sur une vitre froide. Les gouttes tombent dans le bac. L'eau sort par le drain. Le tuyau fait une boucle qui reste pleine d'eau : c'est le siphon. Cette eau empêche le ventilateur d'aspirer de l'air par le drain.",
      val: function () { return "Tuyau en pente jusqu'à l'avaloir · mettre de l'eau dans la boucle à la mise en marche (à valider selon le fabricant)"; } },
    { titre: 'Le dégivrage', mode: 'degivrage', cadre: [-44, 50, -20, 44, 128, 22], dir: [.22, .26, 1], hi: ['volet', 'bAE', 'noyau'],
      texte: "Par grand froid, l'eau gèle dans le noyau du côté où l'air vicié sort. Le givre bouche les canaux. Le volet bascule : il ferme l'entrée d'air frais et ouvre un passage. L'air chaud de la maison tourne dans le noyau et fait fondre le givre. L'eau s'en va au drain. Ensuite, le volet revient et l'échange reprend.",
      val: function (e) { return (e.givre > .05 ? 'Givre qui fond : ' + f0(e.givre * 100) + ' %' : 'Noyau dégivré') + " · se déclenche sous environ −5 °C dehors, pendant quelques minutes (à valider selon le modèle)"; } },
    { titre: "L'entretien", mode: null, cadre: [-44, 0, -20, 44, 118, 22], dir: [.3, .22, 1], hi: ['filtres', 'noyau', 'drain', 'bac'],
      texte: "On débranche l'appareil avant d'ouvrir la porte. On lave les filtres à l'eau tiède. On sort le noyau et on le nettoie comme le fabricant le demande. On essuie le bac et on verse un peu d'eau dans le drain pour voir si elle coule bien. Dehors, on dégage les deux bouches : feuilles, neige, nids, charpie.",
      val: function () { return 'Filtres : environ aux 3 mois · noyau, bac et drain : environ 1 fois par an (à valider dans le manuel du fabricant)'; } },
    { titre: "L'installation et l'équilibrage", mode: null, cadre: 'tout', hi: ['prise', 'evac', 'flexAE', 'flexEV', 'courroies', 'grilleCh', 'grilleSdb'],
      texte: "L'appareil est pendu aux solives par des courroies souples : pas de vibrations dans le plancher. Les deux conduits vers dehors sont isolés et leur coupe-vapeur est scellé. Dehors, la prise d'air est placée loin de la bouche d'évacuation et assez haut au-dessus du sol. À la fin, on équilibre : on règle les débits pour qu'il entre autant d'air qu'il en sort.",
      val: function () { return "Prise d'air à au moins 1,8 m (6 pi) de l'évacuation et à au moins 450 mm (18 po) du sol (à valider : code en vigueur et fabricant)"; } }
  ];
  var DEFAUT = "Touche une pièce pour afficher sa fiche. « En marche » montre le trajet de l'air.";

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
    /* éclairage et ombre à l'échelle de la scène */
    E.sol.position.y = 0;
    E.sun.position.set(30, 190, 90); E.sun.target.position.set(0, 55, 0);
    Object.assign(E.sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 30, far: 400 }); E.sun.shadow.camera.updateProjectionMatrix();
    var DIR1 = V(.45, .5, 1).normalize();
    var mod = C3.pieces.construire(E);
    var air = C3.air.creer(E, mod);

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
    var animer = false, coupe = false;
    function appliquer(t) {
      mobiles.forEach(function (g) {
        var ch = g.userData.chemin, o = offset(ch, t);
        g.position.copy(g.userData.base).add(o);
        var ln = g.userData.rappel; if (!ln) return;
        var c0 = g.userData.centre0, p = ln.geometry.attributes.position, n = 0;
        p.setXYZ(n++, c0.x, c0.y, c0.z);
        for (var i = 1; i <= ch.length; i++) { var oi = offset(ch, t, i); p.setXYZ(n++, c0.x + oi.x, c0.y + oi.y, c0.z + oi.z); }
        p.needsUpdate = true; ln.geometry.computeBoundingSphere(); ln.computeLineDistances();
        ln.visible = o.length() > .6;
      });
      mod.amovibles.forEach(function (g) { g.visible = !coupe; });   // porte, couvercle du noyau et moitié du premier étage : retirés en coupe
      E.majContenu();
    }
    function coins(appareil) {   // appareil = seulement l'échangeur (sans les conduits, les bouches murales ni les grilles)
      var o = [], b = new T.Box3(); E.root.updateMatrixWorld(true);
      E.pieces.forEach(function (g) { if (appareil && g.parent === mod.tubulure) return; b.setFromObject(g); if (b.isEmpty()) return; [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) { o.push(V(x, y, z)); }); }); }); });
      return o;
    }
    appliquer(1); var P1 = coins(true); appliquer(.5); var P5 = coins(true); appliquer(0); var P0 = coins(true), TOUT = coins(false);
    function pointsT(t) {   // assemblé : toute l'installation ; dès qu'on éclate : on se rapproche de l'appareil
      if (t < .01) return TOUT;
      var A = t < .5 ? P0 : P5, B = t < .5 ? P5 : P1, u = t < .5 ? t / .5 : (t - .5) / .5;
      return A.map(function (p, i) { return p.clone().lerp(B[i], u); });
    }

    /* ---------- Étiquettes (noms cachés par défaut : survol, étape ou bouton « Noms » ; toujours cachés pendant l'éclatement) ---------- */
    var nomsOn = false, etape = 0, t = 0;
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    E.pieces.forEach(function (g) {
      var id = g.userData.piece, f = FICHES[id]; if (!f) return;
      var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
        visible: function () {
          if (t > .015 || E.selection() === g || !visibleChain(g)) return false;
          var sv = E.survol === g;
          var hi = air.actif() && ETAPES[etape].hi && ETAPES[etape].hi.indexOf(id) >= 0;
          lab.e.classList.toggle('survol', sv && !nomsOn && !hi);
          return nomsOn || sv || hi;
        }, prio: id === 'boitier' ? 0 : 1 });
    });

    /* ---------- État ---------- */
    var cible = 0, coupeAvant = false, attenteMarche = false, mode = 'hiver', sale = false;
    var modeAvant = 'hiver', modeImpose = false;
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btM = $('marche'), btS = $('sale'), leg = $('legende'), et = $('etape');
    var btModes = Array.prototype.slice.call(document.querySelectorAll('.modes button'));
    function setCoupe(v) { coupe = v; E.setCoupe(v); appliquer(t); }
    function majUI() {
      var ecl = cible > .5;
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%');
      $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe));
      var marche = air.actif() || attenteMarche;
      btM.setAttribute('aria-pressed', String(marche)); btM.textContent = marche ? 'Arrêter' : 'En marche';
      btS.setAttribute('aria-pressed', String(sale));
      btModes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
      fig.classList.toggle('marche', air.actif());
      fig.classList.toggle('cycle', air.actif());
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
        var vv = f.val;
        if (vv) { var v = document.createElement('span'); v.className = 'val'; v.textContent = vv; leg.appendChild(v); }
        legCle = ''; return;
      }
      var e = ETAPES[etape], st = air.etat(), val = e.val ? e.val(st) : '';
      var cle = (air.actif() ? 'm' : 'a') + etape + mode + (air.actif() ? val : '');
      if (!force && cle === legCle) return; legCle = cle;
      if (air.actif()) {
        et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre + (e.mode || etape === 0 ? '' : ' · ' + NOM_MODE[mode]);
        leg.textContent = typeof e.texte === 'string' ? e.texte : e.texte[mode];
        var sp = document.createElement('span'); sp.className = 'val'; sp.textContent = val; leg.appendChild(sp);
      } else {
        et.textContent = "Échangeur d'air"; leg.textContent = DEFAUT;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !air.actif()) majLegende(true); };

    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      E.cadrerPoints(pointsT(t), instant, E.ISO.clone().lerp(DIR1, ease(t)).normalize(), .06);
    }
    function cadrerEtape(instant) {
      var c = ETAPES[etape].cadre;
      if (c === 'tout') { E.utilisateurABouge = false; cadrerAuto(instant); return; }
      E.utilisateurABouge = true;
      var S = mod.repere.S, d = ETAPES[etape].dir || [.5, .4, 1];
      E.cadrer(new T.Box3(V(c[0] * S, c[1] * S, c[2] * S), V(c[3] * S, c[4] * S, c[5] * S)), instant, V(d[0], d[1], d[2]).normalize(), .12);
    }
    function appliquerEtape() {
      var e = ETAPES[etape];
      /* une étape peut imposer son mode (condensat : hiver ; dégivrage) ; en la quittant, on revient au mode d'avant */
      if (e.mode) { if (!modeImpose) modeAvant = mode; mode = e.mode; modeImpose = true; }
      else if (modeImpose) { mode = modeAvant; modeImpose = false; }
      air.setMode(mode);
    }
    function allerEtape(i, instant) {
      etape = (i + ETAPES.length) % ETAPES.length;
      E.choisir(null); appliquerEtape();
      if (!air.actif()) demarrer(instant); else cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function demarrer(instant) {
      if (t > .001) { attenteMarche = true; cible = 0; E.utilisateurABouge = false; majUI(); return; }
      coupeAvant = coupe; setCoupe(true);
      appliquerEtape(); air.set(true); cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function arreter() {
      air.set(false); attenteMarche = false; setCoupe(coupeAvant);
      E.utilisateurABouge = false; cadrerAuto(false);
    }

    btE.addEventListener('click', function () {
      if (air.actif()) arreter(); attenteMarche = false;
      cible = cible > .5 ? 0 : 1; E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      if (air.actif()) arreter(); attenteMarche = false;
      t = cible = Number(cur.value) / 100; animer = true; appliquer(t); animer = false; cadrerAuto(false); majUI(); majLegende(true);
    });
    btC.addEventListener('click', function () { setCoupe(!coupe); majUI(); });
    btM.addEventListener('click', function () {
      if (air.actif() || attenteMarche) arreter(); else demarrer(false);
      majUI(); majLegende(true);
    });
    btS.addEventListener('click', function () {
      sale = !sale; air.setSale(sale);
      if (!air.actif() && !attenteMarche) { etape = 3; demarrer(false); }   // on voit l'effet sur les filtres et sur l'air
      majUI(); majLegende(true);
    });
    btModes.forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-mode'), e = ETAPES[etape];
        mode = m; modeImpose = false;
        if (e.mode && e.mode !== m) allerEtape(m === 'degivrage' ? 5 : 0, false);
        else if (!air.actif()) allerEtape(etape, false);
        else { appliquerEtape(); majUI(); majLegende(true); }
      });
    });
    $('prec').addEventListener('click', function () { allerEtape(etape - 1, false); });
    $('suiv').addEventListener('click', function () { allerEtape(etape + 1, false); });
    document.addEventListener('keydown', function (ev) {   // flèches du clavier (télécommande, clavier du TNI)
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); allerEtape(etape + 1, false); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); allerEtape(etape - 1, false); }
    });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); E.majContenu(); });
    if (q.get('noms') === '1') { nomsOn = true; btN.setAttribute('aria-pressed', 'true'); }
    $('vueInit').addEventListener('click', function () { if (air.actif()) cadrerEtape(false); else { E.utilisateurABouge = false; cadrerAuto(false); } });
    E.onResize = function () { if (air.actif()) cadrerEtape(true); else if (!E.utilisateurABouge) cadrerAuto(true); };

    /* ---------- Légende des couleurs (suit le mode) ---------- */
    var clesCle = '';
    function majCles() {
      var c = air.couleurs(), cle = mode;
      if (cle === clesCle) return; clesCle = cle;
      ['ae', 'am', 'vm', 'ev'].forEach(function (k) {
        var i = $('c-' + k), sp = i.parentNode;
        i.style.background = c[k] || '#9aa3ae'; sp.style.opacity = c[k] ? '1' : '.4';
      });
      $('c-am-t').textContent = mode === 'degivrage' ? 'Air de la maison qui recircule' : 'Air frais vers la maison';
    }

    /* ---------- Paramètres d'URL ---------- */
    if (q.get('t')) { t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0)); }
    if (q.get('mode') && NOM_MODE[q.get('mode')]) mode = q.get('mode');
    if (q.get('sale') === '1') { sale = true; air.setSale(true); }
    appliquer(t);
    if (q.get('coupe') === '1') setCoupe(true);
    cadrerAuto(true);
    var etq = q.get('etape');
    if (q.get('marche') === '1' || etq || q.get('mode') || sale) {
      if (t === 0) {
        allerEtape(etq ? Number(etq) - 1 : sale ? 3 : q.get('mode') === 'degivrage' ? 5 : 0, true);
        air.stabiliser();
        var tm = Number(q.get('tm')) || 0; for (var k = 0; k < tm * 20; k++) air.frame(.05);
      }
    }
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel'); })[0]; if (sg) E.choisir(sg); }
    majUI(); majLegende(true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), pause = q.get('pause') === '1', legT = 0;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.6; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        animer = true; appliquer(t); animer = false; cadrerAuto(false); majUI();
        if (t === 0 && attenteMarche) { attenteMarche = false; demarrer(false); majUI(); }
      }
      air.frame(pause ? 0 : dt);
      legT += dt; if (legT > .5) { legT = 0; if (air.actif() || E.selection()) majLegende(false); }
      $('cles').hidden = !air.actif(); if (air.actif()) majCles();
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E; C3.etat = function () { var s = air.etat(); s.t = t; s.coupe = coupe; s.marche = air.actif(); s.mode = mode; s.etape = etape; s.sale = sale; return s; };
  }

  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
