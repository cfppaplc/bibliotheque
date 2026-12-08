/* Accueil commun : tuiles de plomberie (liste générée à l'assemblage) + appareils de chauffage, filtres et recherche. */
(function () {
  'use strict';
  /* ===== Nom de l'app : SEUL ENDROIT À CHANGER ===== */
  var NOM_APP = 'Labo 3D';
  var PHRASE = 'Plomberie et chauffage en 3D, pour comprendre le Code et les appareils.';

  /* Appareils de chauffage (ajouter ici les futurs appareils : titre, lien, résumé, mots-clés). */
  var R = '#ef4444', O = '#EB6A22', B = '#3b9cff';
  var APPAREILS = [
    { titre: 'Brûleur au mazout — vue éclatée', href: 'chauffage/index.html', resume: 'Brûleur résidentiel à haute pression',
      mots: 'brûleur mazout huile gicleur pompe ventilateur électrodes transformateur allumage flamme cellule cad tube de souffle déflecteur',
      svg: '<rect x="6" y="14" width="20" height="20" rx="4" fill="none" stroke="' + O + '" stroke-width="3"/><path d="M26 22h12v6H26" fill="none" stroke="' + O + '" stroke-width="3" stroke-linejoin="round"/><path d="M40 25c3-3 5-1 5 1s-2 4-5 2" fill="none" stroke="' + R + '" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="24" r="5" fill="none" stroke="' + B + '" stroke-width="2.5"/>' }
    ,{ titre: 'Thermopompe murale — cycle du réfrigérant', href: 'thermopompe/index.html', resume: 'Climatisation, chauffage et dégivrage',
      mots: 'thermopompe climatiseur air climatisé mini-split mural réfrigérant compresseur vanne 4 voies inversion détendeur évaporateur condenseur serpentin dégivrage r-410a',
      svg: '<rect x="5" y="20" width="18" height="18" rx="3" fill="none" stroke="' + O + '" stroke-width="3"/><circle cx="14" cy="29" r="5" fill="none" stroke="' + B + '" stroke-width="2.5"/><rect x="29" y="8" width="15" height="8" rx="3" fill="none" stroke="' + O + '" stroke-width="3"/><path d="M23 26h8V16M23 33h13V16" fill="none" stroke="' + R + '" stroke-width="2.5" stroke-linejoin="round"/>' }
    ,{ titre: 'Centrale de ventilation — traitement d\'air', href: 'ventilation/index.html', resume: 'Filtres, serpentins, ventilateur, condensat',
      mots: 'ventilation centrale traitement air cta filtres chambre serpentin chauffage refroidissement condensat siphon volets ventilateur courroie manomètre antigel économiseur gaines',
      svg: '<rect x="4" y="14" width="40" height="20" rx="3" fill="none" stroke="' + O + '" stroke-width="3"/><path d="M14 14v20M24 14v20" stroke="' + B + '" stroke-width="2.5"/><circle cx="35" cy="24" r="5.5" fill="none" stroke="' + R + '" stroke-width="2.5"/>' }
  ];
  var AVENIR = [{ titre: "D'autres appareils s'ajouteront ici", resume: 'Bientôt' }];

  var $ = function (id) { return document.getElementById(id); };
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function norm(t) { t = String(t || '').toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t; }
  function img(svg) { return h('img', { class: 'vign', alt: '', 'aria-hidden': 'true', width: '48', height: '48', src: 'data:image/svg+xml,' + encodeURIComponent(svg) }); }
  var PIEGE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M10 6v16a9 9 0 0 0 18 0v-4h14" fill="none" stroke="#EB6A22" stroke-width="3" stroke-linecap="round"/></svg>';
  function tuile(href, svg, no, pas, titre, art, wip, classe) {
    return h('a', { class: 'carte' + (classe ? ' ' + classe : '') + (wip ? ' wip' : ''), href: href }, [
      img(svg),
      h('span', { class: 'txt' }, [
        h('span', { class: 'num' }, [no ? h('b', { text: String(no) }) : null, h('span', { class: 'pas pas-' + pas, text: pas === 'CH' ? 'Chauffage' : pas })]),
        h('strong', { text: titre }), art ? h('span', { class: 'art', text: art }) : null,
        wip ? h('span', { class: 'tag', text: 'En construction' }) : null])]);
  }

  document.title = NOM_APP + ' — Métier+';
  $('nomApp').textContent = NOM_APP; $('phrase').textContent = PHRASE;

  var items = [], groupes = [];
  /* ---- Plomberie ---- */
  var D = window.LABO_PLOMBERIE || { situations: [], themes: [], vignettes: {}, livres: {} };
  var parId = {}; D.situations.forEach(function (s) { parId[s.id] = s; });
  var vus = {}, themes = (D.themes || []).map(function (t) {
    var L = t.ids.map(function (id) { return parId[id]; }).filter(Boolean); L.forEach(function (s) { vus[s.id] = 1; }); return { nom: t.nom, L: L };
  });
  var autres = D.situations.filter(function (s) { return !vus[s.id]; });
  if (autres.length) themes.push({ nom: themes.length ? 'Autres situations' : 'Situations', L: autres });
  themes.forEach(function (th) {
    if (!th.L.length) return;
    th.L.sort(function (a, b) { return a.no - b.no; });
    var grille = h('div', { class: 'grille' }), g = { el: h('section', { class: 'theme' }, [h('h2', { text: th.nom }), grille]), items: [] };
    th.L.forEach(function (s) {
      var a = tuile('plomberie/index.html#' + s.id, (D.vignettes && D.vignettes[s.id]) || PIEGE, s.no, s.livre, s.titre, 'Art. ' + s.article.no, s.enConstruction);
      a.title = s.article.court || '';
      grille.appendChild(a);
      var it = { el: a, f: s.livre, cle: norm([s.titre, s.article.no, s.article.court, s.article.texte, th.nom, s.livre, D.livres[s.livre], 'plomberie situation ' + s.no].join(' ')) };
      items.push(it); g.items.push(it);
    });
    $('listePlomberie').appendChild(g.el); groupes.push(g);
  });
  groupes.push({ el: $('sec-plomberie'), items: items.slice() });
  /* ---- Atelier ---- */
  var ga = { el: $('sec-atelier'), items: [] }, at = tuile('atelier/index.html', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M10 10v14h16v14h12" fill="none" stroke="' + O + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="10" cy="10" r="3.5" fill="' + B + '"/><circle cx="38" cy="38" r="3.5" fill="' + B + '"/></svg>', null, 'Atelier', 'Atelier 3D — construis ton montage', 'Dessine en unifilaire : tuyaux, raccords et code en direct', false);
  $('listeAtelier').appendChild(at);
  var iat = { el: at, f: '', cle: norm('atelier construire montage dessiner unifilaire iso raccords tuyaux banque abs pvc cuivre pex vérifier code') }; items.push(iat); ga.items.push(iat); groupes.push(ga);
  /* ---- Chauffage ---- */
  var gc = { el: $('sec-chauffage'), items: [] };
  APPAREILS.forEach(function (ap) {
    var a = tuile(ap.href, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' + ap.svg + '</svg>', null, 'CH', ap.titre, ap.resume, false);
    $('listeChauffage').appendChild(a);
    var it = { el: a, f: 'CH', cle: norm(['chauffage', ap.titre, ap.resume, ap.mots].join(' ')) }; items.push(it); gc.items.push(it);
  });
  AVENIR.forEach(function (x) {
    $('listeChauffage').appendChild(h('div', { class: 'carte avenir', 'aria-hidden': 'true' }, [img('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 12v24M12 24h24" stroke="#8492aa" stroke-width="3" stroke-linecap="round"/></svg>'),
      h('span', { class: 'txt' }, [h('strong', { text: x.titre }), h('span', { class: 'art', text: x.resume })])]));
  });
  groupes.push(gc);

  /* ---- Filtres + recherche ---- */
  var etat = { f: '', q: '' };
  var boutons = Array.prototype.slice.call(document.querySelectorAll('.onglets button'));
  function filtrer() {
    var mots = norm(etat.q).split(/\s+/).filter(Boolean), n = 0;
    items.forEach(function (it) {
      var ok = (!etat.f || it.f === etat.f) && mots.every(function (m) { return it.cle.indexOf(m) >= 0; });
      it.el.hidden = !ok; if (ok) n++;
    });
    groupes.forEach(function (g) { g.el.hidden = !g.items.some(function (it) { return !it.el.hidden; }); });
    $('aucun').hidden = n > 0;
    boutons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === etat.f)); });
  }
  boutons.forEach(function (b) { b.addEventListener('click', function () { etat.f = b.getAttribute('data-f'); filtrer(); }); });
  $('cherche').addEventListener('input', function () { etat.q = $('cherche').value; filtrer(); });
  if (/[?&]theme=clair/.test(location.search || '')) document.documentElement.setAttribute('data-theme', 'clair');
  filtrer();
})();
