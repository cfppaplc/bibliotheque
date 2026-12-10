/* =====================================================================
   Plomb3D.app — coquille minimale centrée sur la 3D :
   barre Métier+ (sélecteur de situation, article, 3 contrôles : ▶ Rejouer,
   Conforme / Non conforme, Coupe / Complet), légende explicative en bas
   de la vue, lecteur d'étapes (légende + caméra), routage #s01…#s15 / #menu.
   Démarré par Plomb3D.app.start() APRÈS le chargement des scenarios/sXX.js.
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); }

  var R = null, F = null, W = null, ctx = null, courant = null, last = 0, enBoucle = false, legBase = '', legExtra = '';
  /* légende = texte de l'étape + valeurs des étiquettes qui n'ont pas pu être placées dans la vue (cellulaire) */
  var legAff = null;
  function majLegende() { var t = legBase + (legExtra ? ' — ' + legExtra : ''), l = $('legende');
    if (typeof window !== 'undefined' && window.mpPoints) { if (legAff !== t) { legAff = t; window.mpPoints(l, t); } }
    else if (l.textContent !== t) l.textContent = t; }
  var DUREE_MAX_ATTENTE = 40;
  /* 8 déc. (Jeremy : « tu défiles les infos trop vite, ça devrait être au prof de faire Suivant ») :
     une étape joue son animation puis ATTEND le bouton Suivant. Avance automatique seulement pour les captures/tests (?auto=1, ?acc=, ?etape=). */
  var AUTO = typeof location === 'undefined' || !location.search && !location.href || /[?&](auto|acc|etape)=/.test(location.search || ''), ffAuto = false;   // banc de test (sans vraie page) : avance seule   // s : sécurité si une étape « attendre » ne finit jamais

  /* ---------- 3D (une seule fois) ---------- */
  function erreur3DMsg(t) { var l = $('load'); l.textContent = t; l.className = 'load err'; l.hidden = false; }
  function init3D() {
    var msg = null;
    try {
      R = P.render.creer($('fig'), { onPerte: function () { erreur3DMsg("La vue 3D s'est interrompue (contexte WebGL perdu). Recharge la page."); } });
      F = P.fittings.creer(R); W = P.water.creer(R, F);
      if (!R.ok) msg = "La vue 3D ne peut pas s'afficher : WebGL n'est pas disponible ou est désactivé dans ce navigateur. Les légendes de l'animation défilent quand même.";
    } catch (e) {
      console.warn(e); R = F = W = null;
      msg = e && e.message === 'lib'
        ? "La bibliothèque 3D n'a pas pu être téléchargée (connexion Internet ou filtre réseau). Les légendes de l'animation défilent quand même."
        : !P.render.webglDisponible()
          ? "La vue 3D ne peut pas s'afficher : WebGL n'est pas disponible ou est désactivé dans ce navigateur. Les légendes de l'animation défilent quand même."
          : 'Erreur au démarrage de la 3D : ' + ((e && e.message) || e);
    }
    if (msg) erreur3DMsg(msg); else $('load').hidden = true;
  }

  /* ---------- Accueil (#menu) : filtres C7/C8, recherche, tuiles groupées par thème + sélecteur ---------- */
  /* Thèmes de l'accueil (ordre d'affichage). Une situation absente d'un thème va dans « Autres situations ». */
  var THEMES = [
    { nom: "Siphons et garde d'eau", ids: ['s01', 's15'] },
    { nom: 'Bras de siphon', ids: ['s02', 's03', 's04', 's05', 's06'] },
    { nom: 'Évents et ventilation', ids: ['s08', 's09', 's10'] },
    { nom: 'Colonne, pied de colonne et nettoyage', ids: ['s12', 's13', 's14'] },
    { nom: 'Raccords et pentes', ids: ['s07', 's11'] },
    { nom: 'Réseaux complets', ids: ['s16', 's17'] }
  ];
  /* Vignettes : petits dessins au trait (SVG 48×48) ; orange = tuyau, bleu = eau, rouge = défaut. */
  var O = '#EB6A22', B = '#3b9cff', X = '#ff6b5b';
  function trait(d, c, w) { return '<path d="' + d + '" fill="none" stroke="' + (c || O) + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  var PIEGE = 'M10 6v16a9 9 0 0 0 18 0v-4h14';
  var VIGNETTES = {
    s01: trait(PIEGE) + trait('M13 27a6 6 0 0 0 12 0', B, 4) + trait('M33 30v8M30 35l3 3 3-3', X, 2),
    s02: trait('M6 10h14v10a7 7 0 0 0 14 0v-2h8M42 4v40', O) + trait('M24 6v6', X, 2),
    s03: trait('M4 14a6 6 0 0 0 12 0v-2h28v32', O) + trait('M10 34h28M10 31v6M38 31v6', X, 2),
    s04: trait('M8 8v14a8 8 0 0 0 16 0v-4h6v-12M30 18h12', O) + trait('M24 10l6-4', X, 2),
    s05: trait('M8 8v12a7 7 0 0 0 14 0v-2l8 0v22h12', O) + trait('M30 22v16', X, 2),
    s06: trait('M6 12a6 6 0 0 0 12 0v-2h10l-4 12h18v22', O) + trait('M24 22l4-12', X, 2),
    s07: trait('M4 16l40 6M4 30l20 6 20-6', O) + trait('M8 40h32', B, 2),
    s08: trait('M6 30h28v14M30 30V10h12M8 24h22', O) + trait('M4 24h4', B, 2) + trait('M30 22v8', X, 2),
    s09: trait('M24 4v40M24 14h-14M24 32h-14', O) + trait('M27 20v10', B, 3) + trait('M8 36a4 4 0 0 0 4 0', X, 2),
    s10: trait('M4 34l20-10 20 10', O, 2) + trait('M24 28V12', O, 4) + trait('M14 10l2 2M34 10l-2 2M24 6v2', B, 2),
    s11: trait('M4 24h40M20 24v-14', O) + trait('M20 24l-6-10', X, 2) + trait('M30 34l4 4M34 34l-4 4', X, 2),
    s12: trait('M14 4v30h28', O, 4) + trait('M14 30q0 4 4 4', X, 2),
    s13: trait('M12 4v28a8 8 0 0 0 8 8h24M12 26h-8', O) + trait('M4 22v8', X, 2),
    s14: trait('M14 4v30a6 6 0 0 0 6 6h24', O) + '<rect x="9" y="12" width="10" height="7" rx="2" fill="none" stroke="' + B + '" stroke-width="2.5"/>',
    s15: '<rect x="10" y="10" width="28" height="20" rx="4" fill="none" stroke="' + O + '" stroke-width="3"/>' + trait('M14 34h20', B, 3) + trait('M8 8l32 32', X, 2),
    s16: trait('M16 4v40M30 8v30l-14 4', O) + trait('M6 16h40M6 28h40', B, 1.5) + trait('M16 18h-8M16 30h-8', O, 2),
    s17: trait('M6 22l18-14 18 14', O, 2) + trait('M24 12v32M24 26h-12M24 38h12', O) + trait('M10 44h28', B, 2)
  };
  function vignette(id) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' + (VIGNETTES[id] || trait(PIEGE)) + '</svg>';
    return h('img', { class: 'vign', alt: '', 'aria-hidden': 'true', width: '48', height: '48', src: 'data:image/svg+xml,' + encodeURIComponent(svg) });
  }
  function norm(t) { t = String(t || '').toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t; }
  function opt$(id) { try { return document.getElementById(id); } catch (e) { return null; } }   // éléments facultatifs de l'accueil
  var accueil = { livre: '', q: '', tuiles: [], groupes: [] };
  function filtrerAccueil() {
    var mots = norm(accueil.q).split(/\s+/).filter(Boolean), n = 0;
    accueil.tuiles.forEach(function (t) {
      var ok = (!accueil.livre || t.s.livre === accueil.livre) && mots.every(function (m) { return t.cle.indexOf(m) >= 0; });
      t.el.hidden = !ok; if (ok) n++;
    });
    accueil.groupes.forEach(function (g) { g.el.hidden = !g.tuiles.some(function (t) { return !t.el.hidden; }); });
    var vide = opt$('aucun'); if (vide) vide.hidden = n > 0;
    ['', 'C7', 'C8'].forEach(function (l) { var b = opt$('filtre' + (l || 'Tout')); if (b) b.setAttribute('aria-pressed', String(accueil.livre === l)); });
  }
  function construireMenus() {
    var m = $('menuListe'), sel = $('choix'); vider(m); vider(sel);
    accueil.tuiles = []; accueil.groupes = [];
    sel.appendChild(h('option', { value: 'menu', text: '← Toutes les situations' }));
    Object.keys(P.LIVRES).forEach(function (liv) {
      var og = h('optgroup', { label: P.LIVRES[liv] });
      P.liste().filter(function (s) { return s.livre === liv; }).forEach(function (s) { og.appendChild(h('option', { value: s.id, text: s.no + '. ' + s.titre })); });
      sel.appendChild(og);
    });
    var places = {}, themes = THEMES.map(function (t) { return { nom: t.nom, L: [] }; }), autres = { nom: 'Autres situations', L: [] };
    THEMES.forEach(function (t, i) { t.ids.forEach(function (id) { places[id] = i; }); });
    P.liste().forEach(function (s) { (places[s.id] !== undefined ? themes[places[s.id]] : autres).L.push(s); });
    themes.concat([autres]).forEach(function (th) {
      if (!th.L.length) return;
      th.L.sort(function (a, b) { return a.no - b.no; });
      var grille = h('div', { class: 'grille' }), g = { el: null, tuiles: [] };
      th.L.forEach(function (s) {
        var a = h('a', { class: 'carte carte-' + s.livre + (s.enConstruction ? ' wip' : ''), href: '#' + s.id, title: s.article.court || '' }, [
          vignette(s.id),
          h('span', { class: 'txt' }, [
            h('span', { class: 'num' }, [h('b', { text: String(s.no) }), h('span', { class: 'pas pas-' + s.livre, text: s.livre })]),
            h('strong', { text: s.titre }),
            h('span', { class: 'art', text: 'Art. ' + s.article.no }),
            s.enConstruction ? h('span', { class: 'tag', text: 'En construction' }) : null])]);
        grille.appendChild(a);
        var t = { el: a, s: s, cle: norm([s.titre, s.article.no, s.article.court, s.article.texte, th.nom, s.livre, P.LIVRES[s.livre], 'situation ' + s.no, 's' + s.no].join(' ')) };
        accueil.tuiles.push(t); g.tuiles.push(t);
      });
      g.el = h('section', { class: 'livre theme' }, [h('h2', { text: th.nom }), grille]);
      m.appendChild(g.el); accueil.groupes.push(g);
    });
    $('nbSit').textContent = String(P.liste().length);
    var q = opt$('cherche');
    if (q && !q._branche) { q._branche = true; q.addEventListener('input', function () { accueil.q = q.value; filtrerAccueil(); }); }
    ['', 'C7', 'C8'].forEach(function (l) {
      var b = opt$('filtre' + (l || 'Tout'));
      if (b && !b._branche) { b._branche = true; b.addEventListener('click', function () { accueil.livre = l; filtrerAccueil(); }); }
    });
    filtrerAccueil();
  }

  /* ---------- ctx ---------- */
  function creerCtx(s) {
    var c = {
      scenario: s, THREE: typeof THREE !== 'undefined' ? THREE : null, R: R, render: R, F: F, water: W,
      physics: P.physics, code: P.code, montages: P.montages, unites: P.unites, util: P.util,
      montage: s.montageInitial, state: {}, persist: {}, has3D: !!(R && R.ok), temps: 0
    };
    c.ui = {
      /* legende(texte) : remplace la légende de l'étape en cours */
      legende: function (t) { legBase = t; majLegende(); },
      /* alerte(texte|null) : bandeau vert « gaz d'égout » sur la vue */
      alerte: function (t) { var f = $('fig'), on = !!t; if (f.classList.contains('alert') !== on) f.classList.toggle('alert', on); if (on && $('gasmsg').textContent !== t) $('gasmsg').textContent = t; }
    };
    return c;
  }
  function signaler(e) {
    console.error(e);
    if (ctx) { ctx.erreur = true; ctx.ui.legende('Erreur dans la situation ' + ctx.scenario.id + ' : ' + ((e && e.message) || e)); }
  }
  function appeler(f) { try { return f(); } catch (e) { signaler(e); } }

  /* ---------- Lecteur d'étapes ---------- */
  var lecteur = { etapes: [], i: -1, t: 0, fini: false, pause: 0 };
  function etapeCourante() { return lecteur.etapes[lecteur.i] || null; }
  function texte(v) { return typeof v === 'function' ? v(ctx) : v; }
  function allerEtape(i) {
    lecteur.i = i; lecteur.t = 0; lecteur.pret = false;
    var e = etapeCourante();
    majCompteur();
    aide(!e);
    if (!e) { lecteur.fini = true; lecteur.pause = 0; majSuivre(); if (R) { R.filtreEtiquettes(null); R.proteger(null); } return; }
    // Règle d'affichage : pendant l'animation, seulement les étiquettes de l'étape (défaut : la valeur clé « garde »)
    if (R) { R.filtreEtiquettes(e.etiquettes || ['garde']); R.proteger(e.proteger || null); }
    if (e.camera) lecteur.camera = e.camera;
    if (e.camera && R) { if (!R.utilisateurABouge) R.goView(e.camera); else majSuivre(); }
    appeler(function () { if (e.debut) e.debut(ctx); });
    if (e.legende !== undefined) ctx.ui.legende(texte(e.legende) || '');
  }
  /* aide gestuelle (.hint, posée par le maquettiste) : masquée pendant l'animation, visible à la fin */
  function aide(visible) { var f = $('fig'), l = f.querySelectorAll ? f.querySelectorAll('.hint') : []; for (var i = 0; i < l.length; i++) l[i].style.display = visible ? '' : 'none'; }
  function majCompteur() {
    var n = lecteur.etapes.length, k = $('etape');
    k.textContent = n ? (lecteur.i < n ? 'Étape ' + (lecteur.i + 1) + ' / ' + n : 'Terminé') : '';
    var pg = $('progres');   // barre de progression des étapes (un segment par étape)
    if (pg && pg.childNodes) {
      if (pg.childNodes.length !== n) { pg.textContent = ''; for (var q = 0; q < n; q++) pg.appendChild(document.createElement('i')); }
      for (var q2 = 0; q2 < n; q2++) pg.childNodes[q2].className = q2 < lecteur.i ? 'fait' : q2 === lecteur.i ? 'ici' : '';
      pg.hidden = !n;
    }
    majNav();
  }
  function avancerLecteur(dt) {
    if (lecteur.fini) {
      if (AUTO && ctx.scenario.boucle && lecteur.etapes.length) { lecteur.pause += dt; if (lecteur.pause > 4) rejouer(); }
      return;
    }
    var e = etapeCourante(); if (!e) return;
    lecteur.t += dt;
    if (e.step) appeler(function () { e.step(dt, ctx, lecteur.t); });
    var min = e.duree || 0, ok = lecteur.t >= min && (!e.attendre || appeler(function () { return e.attendre(ctx); }) || lecteur.t > DUREE_MAX_ATTENTE);
    if (ok) { if (AUTO || ffAuto) allerEtape(lecteur.i + 1); else if (!lecteur.pret) { lecteur.pret = true; majNav(); } }
  }
  /* boutons ‹ Suivant › de la légende */
  function majNav() {
    var sv = $('suivant'), pr = $('precedent'); if (!sv) return;
    var n = lecteur.etapes.length, fin = lecteur.fini || lecteur.i >= n;
    sv.hidden = !n || fin; pr.hidden = !n || lecteur.i <= 0 && !fin;
    sv.classList.toggle('pret', !!lecteur.pret); sv.setAttribute('aria-disabled', 'false');
    sv.textContent = lecteur.i >= n - 1 ? 'Terminer ›' : 'Suivant ›';
  }
  function suivant() {
    if (!ctx || lecteur.fini) return;
    /* 8 déc. (facilité) : Suivant pendant l'animation = on saute à la fin de l'étape (le prof n'attend jamais) ; un 2e appui passe à la suivante */
    if (!lecteur.pret) { for (var k = 0; k < 6000 && !lecteur.pret && !lecteur.fini; k++) uneImage(1 / 30, false); majNav(); return; }
    allerEtape(lecteur.i + 1);
  }
  function precedent() {
    if (!ctx) return; var cible = Math.max(0, (lecteur.fini ? lecteur.etapes.length : lecteur.i) - 1);
    construire(); ffAuto = true;
    for (var k = 0; k < 20000 && !lecteur.fini && lecteur.i < cible; k++) uneImage(1 / 30, false);
    ffAuto = false; if (R) R.goView(lecteur.camera || R.nomsVues()[0], true);
  }

  /* ---------- Construire / rejouer ---------- */
  function construire() {
    ctx.state = {}; ctx.persist = {}; ctx.erreur = false; ctx.ui.alerte(null);
    if (R) { R.clear(); if (ctx.scenario.vues) R.vues(ctx.scenario.vues); }
    appeler(function () { ctx.scenario.build(ctx); });
    if (R) { R.setCut(R.cut); R.majOmbres(); }
    lecteur.etapes = (ctx.scenario.etapes && appeler(function () { return ctx.scenario.etapes(ctx); })) || [];
    lecteur.fini = false; lecteur.pause = 0;
    ['conforme', 'nonConforme'].forEach(function (k) { $('m_' + k).setAttribute('aria-pressed', String(ctx.montage === k)); });
    if (lecteur.etapes.length) allerEtape(0); else { lecteur.i = -1; lecteur.fini = true; majCompteur(); if (R) R.filtreEtiquettes(null); }
  }
  function rejouer() { if (ctx) { if (R) R.utilisateurABouge = false; majSuivre(); construire(); } }
  /* Caméra : « Vue initiale » (⟲) revient au cadrage de l'étape ; « Suivre l'animation » rend la caméra au lecteur. */
  function suivre() {
    if (!R) return; R.utilisateurABouge = false; majSuivre();
    R.goView(lecteur.camera || R.nomsVues()[0]);
  }
  function majSuivre() {
    var b = $('suivre'); if (!b) return; b.hidden = !(R && R.utilisateurABouge && ctx && !lecteur.fini);
    var t = ($('fig').clientWidth || 800) < 600 ? '▶ Suivre' : "▶ Suivre l'animation";   // texte court sur cellulaire
    if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-label', "Suivre l'animation");
  }
  function setMontage(m) { if (!ctx || (m !== 'conforme' && m !== 'nonConforme')) return; ctx.montage = m; if (R) R.utilisateurABouge = false; majSuivre(); construire(); }

  /* ---------- Entrer / sortir ---------- */
  function quitter() {
    if (!ctx) return;
    var s = ctx.scenario; if (s.dispose) appeler(function () { s.dispose(ctx); });
    if (R) R.clear(); ctx.ui.alerte(null); ctx = null; courant = null; lecteur.etapes = []; lecteur.i = -1;
  }
  function entrer(s) {
    quitter(); courant = s; ctx = creerCtx(s);
    $('menu').hidden = true; $('scene').hidden = false; document.body.classList.add('en-scene');
    $('titre').textContent = s.titre; $('artno').textContent = 'Art. ' + s.article.no; $('artcourt').textContent = s.article.court;
    $('arttexte').textContent = s.article.texte;
    $('artconf').textContent = s.article.aConfirmer ? (s.article.aConfirmer === true ? 'Article à confirmer dans le texte français du code.' : s.article.aConfirmer) : '';
    $('artconf').hidden = !s.article.aConfirmer;
    $('badge').textContent = s.livre + ' · Situation ' + s.no;
    $('m_conforme').textContent = s.montages.conforme; $('m_nonConforme').textContent = s.montages.nonConforme;
    $('choix').value = s.id;
    if (typeof document.title === 'string') document.title = 'S' + s.no + ' · ' + s.titre + ' — Plomberie 3D';
    if (R) { R.resize(); R.vues(null); R.utilisateurABouge = false; }
    lecteur.camera = null; majSuivre();
    construire();
    if (R && !etapeCourante()) R.goView(R.nomsVues()[0], true);
    // ?etape=N (vérification / captures) : avance sans dessiner jusqu'au début de l'étape N
    var ET = parseInt(((location.search || '').match(/[?&]etape=(\d+)/) || [])[1] || '0', 10);
    if (ET > 1) { for (var k = 0; k < 20000 && !lecteur.fini && lecteur.i < ET - 1; k++) uneImage(1 / 30, false); if (R) R.goView(lecteur.camera || R.nomsVues()[0], true); }
    last = 0;
  }
  function montrerMenu() {
    quitter(); $('menu').hidden = false; $('scene').hidden = true; document.body.classList.remove('en-scene'); $('choix').value = 'menu';
    $('titre').textContent = 'Plomberie 3D — situations du Code';
    if (typeof document.title === 'string') document.title = 'Plomberie 3D — situations du Code';
  }
  function route() {
    var id = (location.hash || '').replace(/^#/, '').toLowerCase(), s = P.get(id);
    if (s) { if (s !== courant) entrer(s); } else montrerMenu();
  }

  var ralentiAff = null;
  function majRalenti(v) {
    if (ralentiAff === v) return; ralentiAff = v; var r = $('ralenti');
    r.hidden = v >= 1; r.textContent = 'Ralenti ×' + String(v).replace('.', ',');
  }
  /* ---------- Boucle ---------- */
  /* ?acc=N (captures / vérification seulement) : N sous-pas de simulation et de narration par image */
  var ACC = Math.max(1, Math.min(8, parseInt(((location.search || '').match(/[?&]acc=(\d+)/) || [])[1] || '1', 10)));
  function boucle(now) {
    var dt0 = last ? Math.min(.1, Math.max(0, (now - last) / 1000)) : 0; last = now;
    for (var k = 0; k < ACC; k++) uneImage(dt0, k === ACC - 1);
    requestAnimationFrame(boucle);
  }
  function uneImage(dt, rendre) {
    if (ctx) {
      /* 9 déc. : PAUSE en attendant « Suivant ». L'étape a joué son animation (lecteur.pret) : l'eau, l'air et le modèle
         s'arrêtent comme une vidéo en pause, puis repartent au bouton. Avant, la simulation continuait pendant que le prof
         parlait : le lavabo finissait de se vider, le siphon de se faire aspirer… et l'étape suivante (« vue en coupe : ça
         aspire ») n'avait plus rien à montrer. L'état est maintenant le même qu'on laisse jouer ou qu'on saute avec Suivant. */
      if (!AUTO && !ffAuto && lecteur.pret && !lecteur.fini) {
        if (R) { if (rendre) R.frame(0); else R.avancer(0); }
        return;
      }
      ctx.temps += dt;
      var e = etapeCourante(), v = e && e.ralenti ? e.ralenti : 1, dts = dt * v;   // ralenti : physique et rendu, pas la narration
      ctx.vitesse = v; majRalenti(v);
      if (ctx.scenario.step && !ctx.erreur) appeler(function () { ctx.scenario.step(dts, ctx); });
      if (!ctx.erreur) avancerLecteur(dt);
      if (R) { if (rendre) R.frame(dts); else R.avancer(dts); }
      if (R && R.textesMasques) { var ex = R.textesMasques().join(' · '); if (ex !== legExtra) { legExtra = ex; majLegende(); } }
    }
  }

  function start() {
    if (/[?&]theme=clair/.test(location.search || '')) document.documentElement.setAttribute('data-theme', 'clair');
    init3D(); construireMenus();
    $('choix').addEventListener('change', function () { location.hash = '#' + $('choix').value; });
    $('rejouer').addEventListener('click', rejouer);
    $('suivant').addEventListener('click', suivant); $('precedent').addEventListener('click', precedent);
    if (document.addEventListener) document.addEventListener('keydown', function (ev) {
      if (!ctx || $('scene').hidden || /input|select|textarea/i.test((ev.target && ev.target.tagName) || '')) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown' || ev.key === ' ') { suivant(); ev.preventDefault(); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { precedent(); ev.preventDefault(); }
    });
    $('m_conforme').addEventListener('click', function () { setMontage('conforme'); });
    $('m_nonConforme').addEventListener('click', function () { setMontage('nonConforme'); });
    // Bouton à bascule à libellé fixe (demande du maquettiste) : « Coupe », aria-pressed = coupe active
    $('coupe').textContent = 'Coupe'; $('coupe').setAttribute('aria-pressed', String(!!(R && R.cut)));
    $('coupe').addEventListener('click', function () {
      if (!R) return; R.setCut(!R.cut); $('coupe').setAttribute('aria-pressed', String(R.cut));
    });
    if (!R || !R.ok) $('coupe').disabled = true;
    $('vueInit').addEventListener('click', suivre); $('suivre').addEventListener('click', suivre);
    if (R) R.onBouge = majSuivre;
    window.addEventListener('hashchange', route);
    route();
    if (!enBoucle) { enBoucle = true; requestAnimationFrame(boucle); }
  }

  P.app = Object.freeze({ start: start, route: route, rejouer: rejouer, setMontage: setMontage,
    _ctx: function () { return ctx; }, _R: function () { return R; }, _lecteur: function () { return lecteur; } });   // _… : tests seulement
})(Plomb3D);
