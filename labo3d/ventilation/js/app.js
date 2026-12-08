/* =====================================================================
   Ventilation3D.app — coquille minimale : vue 3D, Éclater/Assembler (animé),
   curseur d'éclatement, Coupe, En marche, mode (Hiver / Été / Économiseur),
   « Filtres encrassés », étapes narratives (jamais d'avance automatique :
   on attend « Suivant » ou la flèche droite), fiche de la pièce touchée.
   Paramètres d'URL (captures, liens directs) :
   ?t=0.5  ?coupe=1  ?sel=moteur  ?marche=1  ?etape=3  ?mode=ete  ?sale=1
   ?tm=8 (avance la simulation de 8 s)  ?noms=1  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.pieces.FICHES;
  var NOM_MODE = { hiver: 'Hiver', ete: 'Été', eco: 'Économiseur' };

  function f0(x) { return (Math.round(x) === 0 ? 0 : Math.round(x)).toLocaleString('fr-CA'); }
  function po(x) { return x.toFixed(2).replace('.', ','); }
  function temps(e) {   // valeurs d'exemple, en petit après la phrase simple
    return 'Dehors ' + f0(e.ext) + ' °C · retour ' + f0(e.ret) + ' °C · mélange ≈ ' + f0(e.melange) + ' °C · air soufflé ≈ ' + f0(e.soufflage) + ' °C (exemple)';
  }
  var ETAPES = [
    { titre: "Vue d'ensemble", mode: null, cadre: 'tout', hi: null,
      texte: {
        hiver: "La centrale prend un peu d'air frais du dehors et beaucoup d'air qui revient des classes. Elle mélange les deux, filtre l'air, le réchauffe, puis le souffle dans les gaines. L'hiver, l'air du dehors est très froid : on en prend juste ce qu'il faut pour respirer.",
        ete: "L'été, la centrale refroidit l'air. En se refroidissant, l'air perd de l'eau : elle coule sur le serpentin et part au drain. L'air soufflé est frais et plus sec.",
        eco: "À la mi-saison, l'air du dehors est déjà frais. On ouvre au complet les volets d'air extérieur : il refroidit les classes gratuitement. Les serpentins se reposent. C'est le mode « économiseur »." },
      val: temps },
    { titre: 'Le caisson de mélange', mode: null, cadre: [-52, -2, -17, -28, 50, 15], hi: ['voletAE', 'voletRet', 'voletEvac', 'servo'],
      texte: "Trois jeux de volets travaillent ensemble. Les volets d'air extérieur laissent entrer l'air frais. Les volets de retour réutilisent l'air des classes. Les volets d'évacuation rejettent dehors l'air en trop. Quand l'un ouvre, l'autre ferme : un servomoteur les fait pivoter.",
      val: function (e) { return "Volets d'air extérieur ouverts à " + f0(e.oa * 100) + ' % · ' + temps(e); } },
    { titre: 'Les filtres', mode: null, cadre: [-35, 0, -13, -6, 36, 22], dir: [.28, .32, 1], hi: ['prefiltres', 'poches', 'manometre'],
      texte: "La chambre des filtres est grande : on y entre debout par la porte. Les filtres forment un mur de cadres, qu'on change de l'intérieur. L'air passe d'abord dans les préfiltres, puis dans les filtres à poches. Le manomètre compare la pression avant et après les filtres. Des filtres sales freinent l'air : l'aiguille monte et il passe moins d'air dans les classes. Essaie « Filtres encrassés ».",
      val: function (e) { return 'Manomètre : ' + po(e.manometre) + " po d'eau (≈ " + f0(e.manometre * 249) + ' Pa) · propres ≈ 0,35 po · à changer vers 1,0 po (selon le fabricant)'; } },
    { titre: 'Le chauffage', mode: 'hiver', cadre: [-11, -1, -13, 3, 37, 21], hi: ['serpChauf', 'vanne3v', 'tuyChauf'],
      texte: "L'eau chaude de la chaudière passe dans les tubes du serpentin. L'air froid traverse les ailettes et ressort chaud. La vanne 3 voies dose l'eau : plus il fait froid, plus elle en envoie dans le serpentin. Le reste fait le détour par la dérivation.",
      val: function (e) { return 'Air avant le serpentin ≈ ' + f0(e.melange) + ' °C · après ≈ ' + f0(e.soufflage) + ' °C (exemple) · eau chaude souvent 60 à 82 °C [à valider]'; } },
    { titre: 'Le danger du gel', mode: 'hiver', gel: true, cadre: [-52, -2, -17, 4, 50, 18], hi: ['antigel', 'voletAE', 'serpChauf'],
      texte: "Si de l'air glacé touche le serpentin, l'eau des tubes peut geler. En gelant, l'eau gonfle et fait éclater les tubes. Le thermostat antigel sent l'air trop froid : il arrête le ventilateur et ferme les volets d'air extérieur. On cherche la cause, puis on le réarme à la main.",
      val: function () { return 'Déclenche vers 2 °C (35 °F) · réarmement manuel · eau glycolée = autre protection'; } },
    { titre: 'Refroidissement et condensat', mode: 'ete', cadre: [-6, -1, -13, 11, 37, 20], hi: ['serpRefr', 'bac', 'siphon', 'vanneRefr'],
      texte: "L'eau refroidie rend le serpentin très froid. L'air chaud et humide se refroidit en passant. L'humidité se change en gouttes sur les ailettes, comme sur un verre d'eau glacée. L'eau tombe dans le bac, puis coule au drain par le siphon.",
      val: function (e) { return 'Air avant ≈ ' + f0(e.melange) + ' °C · après ≈ 13 °C · eau refroidie ≈ 7 °C à l\'entrée (valeurs courantes)'; } },
    { titre: 'Le ventilateur', mode: null, cadre: [3, 2, -13, 24, 37, 16], hi: ['ventilateur', 'moteur', 'courroies', 'baseAV', 'raccordSouple'],
      texte: "Le moteur fait tourner la roue par des courroies. La roue lance l'air dans la bouche du haut, vers la gaine d'alimentation. Le ventilateur est placé après les serpentins : il aspire l'air à travers eux. Les ressorts de la base gardent les vibrations loin du bâtiment.",
      val: function (e) { return 'Débit d\'air : ' + f0(e.debit * 100) + ' % du débit prévu' + (e.debit < .8 ? ' (filtres sales)' : ''); } },
    { titre: 'Le travail du tuyauteur', mode: null, cadre: [-12, -1, -13, 11, 37, 21], hi: ['tuyChauf', 'vanne3v', 'tuyRefr', 'vanneRefr', 'siphon'],
      texte: "Ici, c'est toi qui raccordes. L'alimentation entre en bas du serpentin, le retour sort en haut. Tu poses les robinets d'isolement, la vanne de régulation et les raccords. Tu isoles l'eau refroidie. Et tu fais un siphon assez profond : le ventilateur aspire fort dans cette section. Si le siphon est trop petit, l'air vide la garde d'eau et l'eau du bac ne s'écoule plus : elle déborde dans le caisson.",
      val: function () { return 'Bac en pente d\'au moins 1/8 po par pied · siphon calculé avec les filtres sales · rejet indirect au-dessus de l\'avaloir [à valider dans le code]'; } }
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
    /* éclairage et ombre à l'échelle de la centrale */
    E.sol.position.y = 0;
    E.sun.position.set(20, 150, 70); E.sun.target.position.set(-6, 28, 0);
    Object.assign(E.sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 30, far: 330 }); E.sun.shadow.camera.updateProjectionMatrix();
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
    var flash = {}, animer = false, coupe = false;
    function appliquer(t) {
      mobiles.forEach(function (g) {
        var ch = g.userData.chemin, o = offset(ch, t);
        if (animer) ch.forEach(function (sg) { if (t > sg[0] && t < sg[1]) flash[g.uuid] = performance.now() + 1500; });
        g.position.copy(g.userData.base).add(o);
        var ln = g.userData.rappel; if (!ln) return;
        var c0 = g.userData.centre0, p = ln.geometry.attributes.position, n = 0;
        p.setXYZ(n++, c0.x, c0.y, c0.z);
        for (var i = 1; i <= ch.length; i++) { var oi = offset(ch, t, i); p.setXYZ(n++, c0.x + oi.x, c0.y + oi.y, c0.z + oi.z); }
        p.needsUpdate = true; ln.geometry.computeBoundingSphere(); ln.computeLineDistances();
        ln.visible = o.length() > .6;
      });
      mod.tubulure.visible = t < .015;
      mod.amovibles.forEach(function (g) { g.visible = !coupe && t < .015; });
      E.majContenu();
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

    /* ---------- Étiquettes (noms cachés par défaut : toucher, survol, éclatement, étape ou bouton « Noms ») ---------- */
    var nomsOn = false, etape = 0;
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    E.pieces.forEach(function (g) {
      var id = g.userData.piece, f = FICHES[id]; if (!f) return;
      var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
        visible: function () {
          if (E.selection() === g || !visibleChain(g)) return false;
          var fl = (flash[g.uuid] || 0) > performance.now(), sv = E.survol === g;
          var hi = air.actif() && ETAPES[etape].hi && ETAPES[etape].hi.indexOf(id) >= 0;
          lab.e.classList.toggle('survol', sv && !nomsOn && !fl && !hi);
          return nomsOn || fl || sv || hi;
        }, prio: id === 'caisson' ? 0 : 1 });
    });

    /* ---------- État ---------- */
    var t = 0, cible = 0, coupeAvant = false, attenteMarche = false, mode = 'hiver', sale = false;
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
        if (s.userData.piece === 'manometre' && air.actif()) vv = 'Lecture : ' + po(air.etat().manometre) + " po d'eau · " + f.val;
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
        et.textContent = 'Centrale de ventilation'; leg.textContent = DEFAUT;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !air.actif()) majLegende(true); };

    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      E.cadrerPoints(pointsT(t), instant, E.ISO.clone().lerp(DIR1, ease(t)).normalize(), .02 + .03 * t);
    }
    function cadrerEtape(instant) {
      var c = ETAPES[etape].cadre;
      if (c === 'tout') { E.utilisateurABouge = false; cadrerAuto(instant); return; }
      E.utilisateurABouge = true;
      var S = mod.repere.S, d = ETAPES[etape].dir || [.62, .5, 1];
      E.cadrer(new T.Box3(V(c[0] * S, c[1] * S, c[2] * S), V(c[3] * S, c[4] * S, c[5] * S)), instant, V(d[0], d[1], d[2]).normalize(), .12);
    }
    function appliquerEtape() {
      var e = ETAPES[etape];
      if (e.mode) mode = e.mode;
      air.setMode(mode); air.setGel(!!e.gel);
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
      air.set(false); air.setGel(false); attenteMarche = false; setCoupe(coupeAvant);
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
      if (!air.actif() && !attenteMarche) { etape = 2; demarrer(false); }   // on voit l'effet sur l'aiguille et sur l'air
      majUI(); majLegende(true);
    });
    btModes.forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-mode'), e = ETAPES[etape];
        mode = m;
        if ((e.mode && e.mode !== m) || e.gel) allerEtape(m === 'ete' ? 5 : 0, false);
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
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); mod.silhouette.visible = !nomsOn; E.majContenu(); });
    if (q.get('noms') === '1') { nomsOn = true; btN.setAttribute('aria-pressed', 'true'); mod.silhouette.visible = false; }
    $('vueInit').addEventListener('click', function () { if (air.actif()) cadrerEtape(false); else { E.utilisateurABouge = false; cadrerAuto(false); } });
    E.onResize = function () { if (air.actif()) cadrerEtape(true); else if (!E.utilisateurABouge) cadrerAuto(true); };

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
        allerEtape(etq ? Number(etq) - 1 : sale ? 2 : 0, true);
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
      var pc = coupe || t > .015 ? mod.porte.userData.ouvert : 0;   // porte de service ouverte en coupe et à l'éclatement
      if (Math.abs(mod.porte.rotation.y - pc) > .001) { mod.porte.rotation.y += (pc - mod.porte.rotation.y) * Math.min(1, dt * 3 + (pause ? 1 : 0)); E.majContenu(); }
      air.frame(pause ? 0 : dt);
      legT += dt; if (legT > .5) { legT = 0; if (air.actif() || E.selection()) majLegende(false); }
      $('cles').hidden = !air.actif();
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E; C3.etat = function () { var s = air.etat(); s.t = t; s.coupe = coupe; s.marche = air.actif(); s.mode = mode; s.etape = etape; s.sale = sale; return s; };
  }

  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
