/* Atelier 3D — confort : volets repliables (3D en grand), visite guidée à la première ouverture,
   petit mot « enregistré » quand le montage vient d'être gardé sur l'appareil. Ne change rien au modèle. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, CLE = 'atelier3d.confort';
  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
  function ecrire(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* stockage refusé : tant pis */ } }
  var etat = lire(), fig = $('fig'), large = window.matchMedia('(min-width:1101px)');
  if (!fig) return;

  /* ---------- 1. volets repliables : la 3D prend toute la largeur ---------- */
  function redim() { setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 30); setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 320); }
  function volets(b, p, garder) {
    document.body.classList.toggle('sans-banque', !!b); document.body.classList.toggle('sans-panneau', !!p);
    var g = $('bGrand'); if (g) { g.setAttribute('aria-pressed', String(!!(b && p))); g.title = b && p ? 'Revoir les pièces et les détails' : 'Agrandir la 3D (cacher les pièces et les détails)'; }
    if (garder !== false) { etat.b = b ? 1 : 0; etat.p = p ? 1 : 0; ecrire(etat); }
    redim();
  }
  var outils = fig.querySelector('.outils3d'), cadrer = $('bCadrer');
  if (outils && cadrer) {
    var g = document.createElement('button'); g.id = 'bGrand'; g.type = 'button'; g.setAttribute('aria-pressed', 'false'); g.setAttribute('aria-label', 'Agrandir la 3D'); g.textContent = '⤢';
    outils.insertBefore(g, cadrer);
    g.addEventListener('click', function () { var tout = document.body.classList.contains('sans-banque') && document.body.classList.contains('sans-panneau'); volets(!tout, !tout); });
  }
  [['banque', 'Pièces', 'g'], ['panneau', 'Détails', 'd']].forEach(function (x) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'languette ' + x[2]; b.textContent = x[1]; b.title = 'Revoir : ' + x[1].toLowerCase(); fig.appendChild(b);
    b.addEventListener('click', function () { volets(x[0] === 'banque' ? false : document.body.classList.contains('sans-banque'), x[0] === 'panneau' ? false : document.body.classList.contains('sans-panneau')); });
  });
  /* Vérifier, Tester et Listes rouvrent le volet de droite : c'est là que la réponse s'affiche */
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.ctrl .onglet-btn') && document.body.classList.contains('sans-panneau')) volets(document.body.classList.contains('sans-banque'), false); }, true);
  if (large.matches && (etat.b || etat.p)) volets(etat.b, etat.p, false);

  /* ---------- 2. « enregistré » : le montage est gardé tout seul sur cet appareil ---------- */
  var h1 = document.querySelector('.titres h1'), mot = null, tm = 0;
  if (h1) { mot = document.createElement('span'); mot.className = 'sauve'; mot.textContent = ' · enregistré'; mot.setAttribute('aria-live', 'polite'); h1.appendChild(mot); }
  function attendreApp(f, n) { var A = window.Atelier && window.Atelier.app; if (A) f(A); else if ((n || 0) < 100) setTimeout(function () { attendreApp(f, (n || 0) + 1); }, 100); }
  attendreApp(function (A) { if (!mot) return; A.M.surChangement(function () { clearTimeout(tm); tm = setTimeout(function () { mot.classList.add('vu'); setTimeout(function () { mot.classList.remove('vu'); }, 2200); }, 500); }); });

  /* ---------- 3. visite guidée (première ouverture, ou Fichier → Revoir la visite) ---------- */
  var mobile = window.matchMedia('(max-width:700px)');
  var ETAPES = [
    { c: function () { return mobile.matches ? document.querySelector('.nav-mob [data-f=banque]') : document.querySelector('.banque'); }, t: 'Les pièces', x: 'Choisis une famille, puis touche une pièce pour la poser. Les vraies images t\'aident à la reconnaître.' },
    { c: function () { return fig; }, t: 'Ton montage', x: 'Un point orange est une sortie libre : touche-le, puis une pièce. Touche un tuyau pour y ajouter un embranchement. Glisse pour tourner la vue.' },
    { c: function () { return $('bDessiner'); }, t: 'Dessiner', x: 'Le plus rapide : trace des lignes, les tuyaux et les raccords se posent tout seuls.' },
    { c: function () { return $('bVerifier'); }, t: 'Vérifier et tester', x: 'Vérifier contrôle le code. Tester fait couler l\'eau dans ton montage.' }
  ];
  var voile = null, carte = null, trou = null, no = 0;
  function placer() {
    var e = ETAPES[no], el = e.c(), r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 40, top: innerHeight / 2 - 40, width: 80, height: 80 }, m = 6;
    trou.style.cssText = 'left:' + (r.left - m) + 'px;top:' + (r.top - m) + 'px;width:' + (r.width + 2 * m) + 'px;height:' + (r.height + 2 * m) + 'px';
    carte.querySelector('h2').textContent = e.t; carte.querySelector('p').textContent = e.x; carte.querySelector('.pas').textContent = (no + 1) + ' / ' + ETAPES.length;
    carte.querySelector('.suiv').textContent = no === ETAPES.length - 1 ? 'C\'est parti' : 'Suivant';
    var cw = Math.min(340, innerWidth - 24), ch = carte.offsetHeight || 170, x, y;
    if (r.width > innerWidth * .5 || r.height > innerHeight * .5) { x = r.left + r.width / 2 - cw / 2; y = r.top + r.height / 2 - ch / 2; }      // grande zone : la carte au milieu
    else { x = r.left + r.width / 2 - cw / 2; y = r.top + r.height + 16; if (y + ch > innerHeight - 10) y = r.top - ch - 16; }
    if (r.width <= innerWidth * .5 && r.height > innerHeight * .5) { x = r.left + r.width + 16; y = Math.max(80, r.top + 40); if (x + cw > innerWidth - 10) x = r.left - cw - 16; }
    carte.style.width = cw + 'px'; carte.style.left = Math.max(12, Math.min(innerWidth - cw - 12, x)) + 'px'; carte.style.top = Math.max(12, Math.min(innerHeight - ch - 12, y)) + 'px';
  }
  function fermer() { if (voile) { voile.remove(); voile = null; } etat.v = 1; ecrire(etat); window.removeEventListener('resize', placer); }
  function visite() {
    if (voile) return; no = 0; volets(false, false, false);
    voile = document.createElement('div'); voile.className = 'visite'; voile.setAttribute('role', 'dialog'); voile.setAttribute('aria-label', 'Visite de l\'Atelier 3D');
    voile.innerHTML = '<div class="trou"></div><div class="vcarte"><span class="pas"></span><h2></h2><p></p><div class="vbtns"><button type="button" class="passer">Passer</button><button type="button" class="suiv acc"></button></div></div>';
    document.body.appendChild(voile); trou = voile.querySelector('.trou'); carte = voile.querySelector('.vcarte');
    voile.querySelector('.passer').addEventListener('click', fermer);
    voile.querySelector('.suiv').addEventListener('click', function () { if (++no >= ETAPES.length) fermer(); else placer(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { fermer(); document.removeEventListener('keydown', esc); } });
    window.addEventListener('resize', placer); setTimeout(placer, 60); placer();
  }
  var menu = $('menuFichier');
  if (menu) { var hr = document.createElement('hr'), bv = document.createElement('button'); bv.type = 'button'; bv.setAttribute('role', 'menuitem'); bv.textContent = 'Revoir la visite guidée'; menu.appendChild(hr); menu.appendChild(bv); bv.addEventListener('click', function () { menu.hidden = true; visite(); }); }
  var force = /[?&]visite=1/.test(location.search);
  /* pas de visite pendant les essais automatiques (elle recouvrirait la page) */
  if (force || (!etat.v && !navigator.webdriver && !/[?&](exemple|montage)=/.test(location.search))) attendreApp(function () { setTimeout(visite, 900); });
})();
