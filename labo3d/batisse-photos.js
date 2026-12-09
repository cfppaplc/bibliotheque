/* Labo 3D — la bâtisse en photos : LA page d'accueil. Huit images photo-réalistes (photos/b00…b07.webp)
   restent à l'écran pendant que la page défile par chapitres ; fondu d'une image à l'autre et léger
   mouvement de profondeur. Les points orange de la première image mènent aux chapitres.
   Aucune 3D ici (léger, fluide même au TNI). L'ancienne bâtisse 3D reste dans les sources (batisse.js). */
(function () {
  'use strict';
  var hote = document.getElementById('heroImg'), hero = document.getElementById('hero');
  if (!hote || !hero) return;
  var calme = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  /* image, point d'intérêt horizontal (0 à 1, pour le cadrage au cellulaire), surtitre, titre, texte, lien, libellé */
  var CHAP = [
    ['b00', .5],
    ['ouv', .5, 'Dedans', 'Chaque étage cache ses réseaux.', 'La façade se retire. En noir, l\'évacuation. En bleu et rouge, l\'eau. En orange, le chauffage. En gris, la ventilation.'],
    ['b02', .68, 'Plomberie', 'La salle de bain.', '17 situations du Code : siphons, évents, colonnes. Vois l\'eau couler et comprends pourquoi.', '#sec-plomberie', 'Voir les situations'],
    ['b03', .62, 'Chauffage', 'La chaufferie.', 'Le brûleur au mazout, pièce par pièce : éclate-le, coupe-le, mets-le en marche.', 'chauffage/index.html', 'Ouvrir le brûleur', 'pieces/index.html', 'Les pièces vues de près'],
    ['b04', .66, 'Ventilation', 'Sur le toit.', 'La centrale de traitement d\'air : filtres, serpentins, ventilateur. Entre dans la chambre à filtres.', 'ventilation/index.html', 'Ouvrir la centrale', 'echangeur/index.html', "L'échangeur d'air"],
    ['b05', .68, 'Atelier 3D', 'À toi de construire.', 'Dessine tes tuyaux : les raccords se posent tout seuls. Vérifie le code, puis fais couler l\'eau.', 'atelier/index.html', 'Ouvrir l\'Atelier 3D'],
    ['tour', .5, 'Climatisation', 'Fais le tour : sur le mur.', 'La thermopompe murale : suis le réfrigérant en climatisation, en chauffage et en dégivrage.', 'thermopompe/index.html', 'Ouvrir la thermopompe'],
    ['b07', .58, 'Labo 3D', 'Tout est là.', 'Cherche une situation, un article du Code ou une pièce.', '#liste', 'Voir toute la liste']
  ];
  /* points cliquables sur la première image : position dans l'image (0 à 1), nom, sous-titre, chapitre visé */
  var ZONES = [[.56, .2, 'Toit', 'Centrale de ventilation', 4], [.47, .29, 'Salle de bain', '17 situations du Code', 2], [.42, .7, 'Chaufferie', 'Brûleur au mazout', 3], [.66, .78, 'Atelier', 'Construis ton montage', 5], [.835, .84, 'Mur extérieur', 'Thermopompe murale', 6]];
  var RATIO = 16 / 9, N = CHAP.length;

  hote.textContent = ''; hote.removeAttribute('aria-hidden'); hero.classList.add('bat', 'bat-photo'); document.documentElement.classList.add('bat-page');
  hero.style.height = 'calc(' + CHAP.length + ' * (100vh - 68px))'; if (window.CSS && CSS.supports && CSS.supports('height', '100svh')) hero.style.height = 'calc(' + CHAP.length + ' * (100svh - 68px))';
  var pile = document.createElement('div'); pile.className = 'bat-pile'; hote.appendChild(pile);
  /* suites d'images tirées de vidéos : le défilement choisit l'image.
     « ouv » : la bâtisse s'ouvre (chapitres 0 et 1, toujours dessous) ; « tour » : le drone tourne jusqu'au mur de la thermopompe (chapitre 6) */
  var petit = Math.min(window.innerWidth, window.innerHeight) < 700;
  function Suite(dossier, n, debut, fin) {
    var cv = document.createElement('canvas'), cx = cv.getContext('2d'), vues = [], aff = null, lance = false, moi = this; cv.className = 'bat-tour';
    function voulue() { return Math.round(Math.max(0, Math.min(1, ((prog > 0 ? prog : 0) - debut) / (fin - debut))) * (n - 1)); }
    function charger(k, suite) { var im = new Image(); im.decoding = 'async'; im.onload = function () { vues[k] = im; if (suite) suite(); if (k === 0 || Math.abs(k - voulue()) < 2) { aff = null; moi.dessiner(); } }; im.onerror = suite || null; im.src = 'photos/' + dossier + (petit ? '-m/' : '/') + ('00' + (k + 1)).slice(-3) + '.webp?v=2'; }
    this.el = cv;
    this.lancer = function () { if (lance) return; lance = true; charger(0, function () { var k = 1, enCours = 0; (function suivant() { while (enCours < 4 && k < n) { enCours++; charger(k++, function () { enCours--; suivant(); }); } })(); }); };
    this.dessiner = function () {
      var k = voulue(), im = null, d; for (d = 0; d < n && !im; d++) im = vues[k - d] || vues[k + d];   // l'image la plus proche déjà chargée
      if (!im || im === aff) return; aff = im;
      var w = cv.width, h = cv.height, e = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * e, dh = im.naturalHeight * e;
      cx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };
    this.taille = function () { var r = Math.min(window.devicePixelRatio || 1, 1.5); cv.width = Math.round(cv.clientWidth * r) || 2; cv.height = Math.round(cv.clientHeight * r) || 2; aff = null; };
  }
  var ouv = new Suite('ouv', petit ? 37 : 56, .12, .92), tour = new Suite('tour', petit ? 80 : 120, 5.3, 6.25);
  pile.appendChild(ouv.el); ouv.lancer();
  /* une couche par chapitre à partir du 2e : une photo, ou la suite « tour » */
  var imgs = CHAP.map(function (c, i) {
    if (i < 2) return null;
    if (c[0] === 'tour') { pile.appendChild(tour.el); return tour.el; }
    var im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.draggable = false; im.dataset.src = 'photos/' + c[0] + '.webp?v=1';
    if (i < 3) im.src = im.dataset.src; pile.appendChild(im); return im;
  });
  var calque = document.createElement('div'); calque.className = 'bat-zones'; hote.appendChild(calque);
  var chaps = document.createElement('div'); chaps.className = 'bat-chaps'; hero.appendChild(chaps);
  var txt0 = hero.querySelector('.hero-txt');
  CHAP.forEach(function (c, i) {
    var s = document.createElement('section'); s.className = 'bat-chap'; chaps.appendChild(s);
    if (!i) { if (txt0) s.appendChild(txt0); return; }
    var d = document.createElement('div'); d.className = 'bat-bloc';
    d.innerHTML = '<p class="surtitre"></p><h2></h2><p class="intro"></p>'; d.children[0].textContent = c[2]; d.children[1].textContent = c[3]; d.children[2].textContent = c[4];
    if (c[5]) { var a = document.createElement('a'); a.className = 'btn-p'; a.href = c[5]; a.textContent = c[6] + ' '; a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'); var bl = document.createElement('div'); bl.className = 'liens'; bl.appendChild(a); if (c[7]) { var a2 = document.createElement('a'); a2.className = 'btn-s'; a2.href = c[7]; a2.textContent = c[8]; bl.appendChild(a2); } d.appendChild(bl); }
    s.appendChild(d);
  });
  function aller(i) { var r = chaps.children[i].getBoundingClientRect(); window.scrollTo({ top: window.pageYOffset + r.top - 68, behavior: calme ? 'auto' : 'smooth' }); }
  var liste = document.querySelector('.filtres'); if (liste && !liste.id) liste.id = 'liste';
  var bo = document.createElement('button'); bo.type = 'button'; bo.className = 'bat-ouvrir'; bo.innerHTML = 'Ouvrir la bâtisse <span aria-hidden="true">↓</span>'; chaps.firstChild.appendChild(bo);
  bo.addEventListener('click', function () { aller(1); });
  var zones = ZONES.map(function (z) {
    var a = document.createElement('a'); a.className = 'bat-zone'; a.href = '#'; a.innerHTML = '<i></i><span><b></b><small></small></span>';
    a.querySelector('b').textContent = z[2]; a.querySelector('small').textContent = z[3];
    a.addEventListener('click', function (e) { e.preventDefault(); aller(z[4]); }); calque.appendChild(a); return a;
  });
  if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('vu', e.isIntersecting); }); }, { threshold: .35 }); Array.prototype.forEach.call(chaps.children, function (s) { io.observe(s); }); }
  else Array.prototype.forEach.call(chaps.children, function (s) { s.classList.add('vu'); });

  var W = 1, H = 1, portrait = false, prog = -1, force = null, attente = false;
  function taille() {
    W = hote.clientWidth || 1; H = hote.clientHeight || 1; portrait = W / H < 1;
    imgs.forEach(function (im, i) { if (im && im.tagName === 'IMG') im.style.objectPosition = (portrait ? CHAP[i][1] * 100 : 50) + '% 50%'; });
    ouv.taille(); tour.taille();
    prog = -1; maj();
  }
  function maj() {
    attente = false;
    var r = hero.getBoundingClientRect(), p = force !== null ? force : Math.max(0, Math.min(N - 1, -(r.top - 68) / H));
    if (Math.abs(p - prog) < .0008) return; prog = p;
    var k = Math.floor(p), f = p - k, fondu = Math.max(0, Math.min(1, (f - .25) / .5)); fondu = fondu * fondu * (3 - 2 * fondu);   // le fondu se fait au milieu du trajet
    ouv.dessiner(); if (p > 3.2) tour.lancer(); tour.dessiner();
    imgs.forEach(function (im, i) {
      if (!im) return;
      if (im.tagName === 'IMG' && !im.src && i <= k + 2) im.src = im.dataset.src;
      var o = i <= k ? 1 : i === k + 1 ? fondu : 0;
      im.style.opacity = o; im.style.visibility = o > 0 && i >= k - 1 ? '' : 'hidden';
      if (o > 0 && !calme && im.tagName === 'IMG') { var d = p - i, s = 1.07 + d * .05; im.style.transform = 'scale(' + s.toFixed(4) + ') translate3d(0,' + (-d * 1.6).toFixed(2) + '%,0)'; }
    });
    /* points orange : seulement sur la première image, placés selon le cadrage réel (object-fit: cover) */
    var HI = portrait ? H * .56 : H, dw = W / HI > RATIO ? W : HI * RATIO, dh = dw / RATIO, px = portrait ? CHAP[0][1] : .5, py = .5, s0 = 1, vis = p < .12;   // au cellulaire, l'image occupe le haut de l'écran (56 %)
    zones.forEach(function (a, i) {
      var x = (W - dw) * px + ZONES[i][0] * dw, y = (HI - dh) * py + ZONES[i][1] * dh;
      x = W / 2 + (x - W / 2) * s0; y = HI / 2 + (y - HI / 2) * s0;
      var cache = !vis || x < 14 || x > W - 14 || y < 14 || y > HI - 14;
      a.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; a.style.opacity = cache ? '0' : ''; a.style.pointerEvents = cache ? 'none' : '';
    });
  }
  function demande() { if (!attente) { attente = true; requestAnimationFrame(maj); } }
  window.addEventListener('scroll', demande, { passive: true }); window.addEventListener('resize', taille);
  taille();
  window.Batisse = { chapitre: function (p) { force = p; prog = -1; maj(); }, libre: function () { force = null; prog = -1; maj(); } };
})();
