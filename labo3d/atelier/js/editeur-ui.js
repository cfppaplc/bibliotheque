/* =====================================================================
   Atelier 3D — interface : banque, sélection, points orange, tirer / relier, panneaux, fichiers, clavier.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, P = Plomb3D, U = 50.8;
  var $ = function (id) { return document.getElementById(id); };
  var CLE_COURANT = 'atelier3d.courant', CLE_LISTE = 'atelier3d.montages';
  var R = null, F = null, W = null, D = null, EAU = null, cat = null, M = null;
  var sel = null;          // {type:'piece', id} | {type:'port', id, nom}
  var dernier = null;      // dernière pose (pour « autre sortie »)
  var onglet = 'piece', coupeAvantTest = null, analyseCache = null, defautsAff = [], survol = null, vitesse = .25;

  /* ---------- stockage local (protégé) ---------- */
  function lire(cle) { try { var s = localStorage.getItem(cle); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function ecrire(cle, val) { try { localStorage.setItem(cle, JSON.stringify(val)); return true; } catch (e) { return false; } }

  /* ---------- messages ---------- */
  var toastT = null;
  function toast(t, genre, ms) {
    var el = $('toast'); el.textContent = t; el.className = 'toast' + (genre ? ' ' + genre : ''); el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, ms || (genre === 'mal' ? 6000 : 3500));
  }
  function legende(t, n) { if (window.mpPoints) window.mpPoints($('legende'), t); else $('legende').textContent = t; if (n) $('legN').textContent = n; }

  /* ---------- analyse (écoulement) ---------- */
  function analyse() { if (!analyseCache || analyseCache.v !== M.version) analyseCache = { v: M.version, r: A.analyse.analyser(M) }; return analyseCache.r; }

  /* ---------- rafraîchir après chaque changement ---------- */
  /* ---------- embranchement n'importe où sur un tuyau (8 déc., Jeremy : « on dépend trop des points orange ») ---------- */
  function tuyauChoisi() { var t = sel && sel.type === 'piece' ? M.piece(sel.id) : null; return t && M.estTuyau(t) && t.a && t.b ? t : null; }
  function majCoupe() {
    var t = tuyauChoisi(), be = $('bEmbrancher'); if (be) be.hidden = !t;
    if (!t) { D.marqueCoupe(null); return; }
    var L = M.longueur(t), d = insertionT !== null ? Math.max(0, Math.min(L, insertionT)) : L / 2;
    D.marqueCoupe(v.add(t.a, v.mul(v.norm(v.sub(t.b, t.a)), d)), embrancher);
  }
  function embrancher() {
    var t = tuyauChoisi(); if (!t) { toast('Touche d\'abord un tuyau, à l\'endroit où tu veux l\'embranchement.', 'mal'); return; }
    var u = v.norm(v.sub(t.b, t.a)), vertical = Math.abs(u[1]) > .7, evac = t.usage === 'evacuation' || t.usage === 'egout', dn = O.normDn(t.dn);
    /* ce qu'un plombier poserait : té sanitaire sur une colonne, Y sur un tuyau horizontal d'évacuation, té ordinaire pour l'évent et l'eau */
    var note = function (e) {
      var sanit = /sanitaire/i.test(e.nom), combo = /combinaison/i.test(e.nom);
      if (!evac) return e.famille === 'te' && !sanit ? 3 : e.famille === 'te' ? 1 : 0;
      if (vertical) return sanit ? 3 : e.famille === 'y' && !combo ? 2 : 1;
      return e.famille === 'y' && !combo ? 3 : combo ? 2 : sanit ? 0 : 1;
    };
    var cands = cat.tout.filter(function (e) { return (e.famille === 'te' || e.famille === 'y') && e.materiau === t.materiau && e.ports.every(function (p) { return O.normDn(p.dn) === dn; }) && note(e) > 0; })
      .sort(function (a, b) { return note(b) - note(a); });
    var r = null, pris = null;
    for (var i = 0; i < cands.length && !(r && r.ok); i++) { r = M.insererSurTuyau(t.id, cands[i].id, insertionT !== null ? insertionT : undefined); pris = cands[i]; }
    if (!r || !r.ok) { toast(r ? r.raison : 'Aucun té ou Y de cette grosseur dans la banque.', 'mal'); return; }
    insertionT = null; propositions = null; relierChoix = null;
    var lib = M.libres().filter(function (p) { return p.piece === r.id; })[0];
    sel = lib ? { type: 'port', id: r.id, nom: lib.nom } : { type: 'piece', id: r.id };
    var secours = evac && !vertical && pris.famille === 'te';   // aucun Y de cette grosseur dans la banque : té ordinaire, bon pour un évent seulement
    toast(pris.nom.replace(/ — «.*$/, '') + ' posé' + (secours ? ' (pas de Y en ' + O.dnTxt(t.dn) + ') : bon pour un évent, pas pour une évacuation.' : ' : tire un tuyau depuis le point orange, ou choisis une pièce.'), secours ? undefined : 'ok'); rafraichir(); ouvrirOnglet('piece');
  }
  function rafraichir(raison) {
    D.sync(M);
    if (sel && !M.piece(sel.id)) sel = null;
    if (sel && sel.type === 'port' && (!M.port(sel.id, sel.nom) || M.voisin(sel.id, sel.nom))) sel = null;
    var an = analyse(); M.sensFlux = A.analyse.sensFlux(an);
    defautsAff = onglet === 'verifier' && $('resVerif').dataset.lance ? an.defauts : [];
    D.marques(M, { sel: sel && sel.type === 'piece' ? sel.id : null, defauts: defautsAff });
    majCoupe();
    D.points(M, etatPoints());
    if ($('nomMontage') !== document.activeElement) $('nomMontage').value = M.nom;
    $('bAnnuler').disabled = !M.peutAnnuler(); $('bRetablir').disabled = !M.peutRetablir();
    var piece = sel && sel.type === 'piece';
    $('bTourner').disabled = $('bDupliquer').disabled = $('bSupprimer').disabled = !piece;
    majBanque(); majPanneau();
    if (raison !== 'selection') { ecrire(CLE_COURANT, M.json()); if (sel && sel.type === 'piece' && raison !== 'annuler') D.assurerVisible(M, sel.id); }
  }
  function etatPoints() {
    var k = sel && sel.type === 'port' ? sel.id + ':' + sel.nom : null, c = null;
    if (k && survol) { var r = M.compatAvec(sel.id, sel.nom, survol); c = r.ok ? 'vert' : 'rouge'; }
    return { sel: k, compat: c };
  }
  function choisir(s) { sel = s; dernier = s && s.garderDernier ? dernier : null; rafraichir('selection'); }

  /* ---------- banque ---------- */
  function majPuces() {
    var v = $('fFam').value, fc = $('famChips'); if (!fc) return;
    fc.querySelectorAll('[data-fam]').forEach(function (b) { var on = b.getAttribute('data-fam') === v; b.setAttribute('aria-pressed', String(on)); if (on && b.className === 'plus') fc.classList.add('tout'); });
  }
  function remplirFiltres() {
    var add = function (id, liste) { var s = $(id); liste.forEach(function (x) { var o = document.createElement('option'); o.value = x[0]; o.textContent = x[1]; s.appendChild(o); }); };
    var mats = A.catalogue.MATERIAUX.filter(function (m) { return cat.tout.some(function (e) { return e.materiau === m; }); });
    add('fMat', mats.map(function (m) { return [m, m === 'PVC-BNQ' ? 'PVC BNQ' : m === 'cuivre' ? 'Cuivre' : m]; }));
    add('fUsage', Object.keys(A.catalogue.USAGES).filter(function (u) { return cat.tout.some(function (e) { return e.usage === u; }); }).map(function (u) { return [u, A.catalogue.USAGES[u]]; }));
    add('fFam', Object.keys(A.catalogue.FAMILLES).filter(function (f) { return cat.tout.some(function (e) { return e.famille === f; }); }).map(function (f) { return [f, A.catalogue.FAMILLES[f]]; }));
    /* familles en gros boutons (plus simple qu'une liste déroulante) : les plus utiles d'abord, le reste sous « Plus » */
    var ordre = ['appareil', 'tuyau', 'coude', 'te', 'y', 'siphon', 'reduction', 'adaptateur', 'regard', 'bouchon', 'robinet', 'support'], fc = $('famChips');
    if (fc) {
      var puce = function (v, t, plus) { var b = h('button', { type: 'button', 'data-fam': v, 'aria-pressed': String(!v) }, t); if (plus) b.className = 'plus'; b.addEventListener('click', function () { $('fFam').value = v; majPuces(); construireBanque(); }); fc.appendChild(b); };
      puce('', 'Tout');
      ordre.filter(function (f) { return A.catalogue.FAMILLES[f] && cat.tout.some(function (e) { return e.famille === f; }); }).forEach(function (f, i) { puce(f, A.catalogue.FAMILLES[f], i >= 6); });
      var bp = h('button', { type: 'button', class: 'voir-plus', 'aria-expanded': 'false' }, 'Plus…');
      bp.addEventListener('click', function () { var o = fc.classList.toggle('tout'); bp.textContent = o ? 'Moins' : 'Plus…'; bp.setAttribute('aria-expanded', String(o)); });
      fc.appendChild(bp);
      $('fFam').addEventListener('change', majPuces);
    }
    ['cherche', 'fMat', 'fUsage', 'fFam'].forEach(function (id) { $(id).addEventListener(id === 'cherche' ? 'input' : 'change', function () { construireBanque(); }); });
  }
  var cartes = [];
  function construireBanque() {
    var l = cat.filtrer({ texte: $('cherche').value, materiau: $('fMat').value, usage: $('fUsage').value, famille: $('fFam').value });
    var liste = $('liste'); liste.textContent = ''; cartes = [];
    l.slice(0, 300).forEach(function (e) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'carte'; b.setAttribute('role', 'listitem'); b.dataset.ref = e.id;
      var nomCourt = e.nom.replace(/ — «.*$/, '').replace(/\s*\[[^\]]*\]\s*/g, ' ');
      /* vraie image 3D de la pièce (img/banque.webp, fabriquée par tests-atelier/vignettes.py) ; à défaut, le petit dessin */
      var VG = window.AtelierVignettes, kv = VG && VG.idx[e.id];
      b.innerHTML = (kv !== undefined && kv !== null ? '<span class="vig photo" style="background-position:' + ((kv % VG.cols) / (VG.cols - 1) * 100).toFixed(3) + '% ' + (Math.floor(kv / VG.cols) / Math.max(1, VG.rows - 1) * 100).toFixed(3) + '%;background-size:' + VG.cols * 100 + '% ' + VG.rows * 100 + '%"></span>' : '<span class="vig">' + A.catalogue.vignette(e) + '</span>') + '<span class="n"></span><span class="etat"></span>';
      b.querySelector('.n').textContent = nomCourt; var m = document.createElement('span'); m.className = 'm';
      m.textContent = (e.famille === 'appareil' ? 'Sortie ' : '') + O.dnTxt(e.dn) + ' · ' + (e.materiau === 'PVC-BNQ' ? 'PVC BNQ' : e.materiau) + ' · ' + (A.catalogue.USAGES[e.usage] || e.usage);
      b.querySelector('.n').appendChild(m); b.title = e.nom + (e.codeNotes ? '\n' + e.codeNotes : '');
      b.addEventListener('click', function (ev) { if (b._glisse) { b._glisse = false; ev.preventDefault(); return; } poser(e.id); });
      brancherGlisser(b, e);
      b.addEventListener('mouseenter', function () { survol = e.id; D.points(M, etatPoints()); });
      b.addEventListener('mouseleave', function () { survol = null; D.points(M, etatPoints()); });
      liste.appendChild(b); cartes.push(b);
    });
    if (!l.length) { var p = document.createElement('p'); p.className = 'note'; p.textContent = 'Aucune pièce. Essaie un autre mot ou enlève un filtre.'; liste.appendChild(p); }
    majBanque();
  }
  function majBanque() {
    var port = sel && sel.type === 'port' ? M.port(sel.id, sel.nom) : null, tuyau = sel && sel.type === 'piece' && M.estTuyau(M.piece(sel.id));
    var aide = $('aideBanque');
    if (port) { aide.textContent = 'Sortie ' + O.dnTxt(port.dn) + ' ' + port.materiau + ' choisie : touche une pièce verte pour l\'emboîter, ou glisse depuis le point pour tirer un tuyau.'; aide.className = 'aide-banque port'; }
    else if (tuyau) { aide.textContent = 'Tuyau choisi : touche le + pour un embranchement à cet endroit, ou choisis ici un té, un Y ou un regard.'; aide.className = 'aide-banque port'; }
    else { aide.textContent = 'Touche une pièce pour la poser. Touche d\'abord un point orange pour l\'emboîter à cet endroit.'; aide.className = 'aide-banque'; }
    /* 8 déc. (Jeremy : « la liste devrait suggérer les raccords de la bonne grosseur ») : point choisi = seulement ce qui s'y emboîte,
       le même diamètre en premier ; tuyau choisi = les pièces de son diamètre en premier ; « Tout voir » montre le reste */
    var dnCible = port ? O.normDn(port.dn) : tuyau ? O.normDn(M.piece(sel.id).dn) : null, cle = port ? sel.id + ':' + sel.nom : tuyau ? sel.id : '';
    if (cle !== banqueCle) { banqueCle = cle; toutVoir = false; }
    var rangs = [], caches = 0;
    cartes.forEach(function (b, i) {
      var et = b.querySelector('.etat'), c = port ? M.compatAvec(port.piece, port.nom, b.dataset.ref) : null, e = cat.get(b.dataset.ref);
      et.className = 'etat' + (c ? (c.ok ? ' ok' : ' ko') : ''); b.classList.toggle('incompat', !!(c && !c.ok));
      if (c) et.title = c.ok ? (c.mode === 'bout' ? 'S\'emboîte avec un bout de tuyau' : 'S\'emboîte') : c.raison; else et.removeAttribute('title');
      var memeDn = dnCible && e && e.ports.some(function (q) { return O.normDn(q.dn) === dnCible; });
      var r = !dnCible ? 0 : port ? (c && c.ok ? (memeDn && c.mode !== 'bout' ? 0 : memeDn ? 1 : 2) : 9) : (memeDn ? (/^(te|y|nettoyage|regard|support)/.test(e.famille) ? 0 : 1) : 9);
      var cache = r === 9 && !toutVoir; b.hidden = cache; if (cache) caches++;
      rangs.push([r, i, b]);
    });
    if (dnCible) {
      rangs.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; });
      var liste = $('liste'); rangs.forEach(function (x) { liste.appendChild(x[2]); });
      var plus = $('banquePlus'); if (!plus) { plus = document.createElement('button'); plus.type = 'button'; plus.id = 'banquePlus'; plus.className = 'btn banque-plus'; plus.addEventListener('click', function () { toutVoir = !toutVoir; majBanque(); }); }
      liste.appendChild(plus); plus.hidden = !caches && !toutVoir;
      plus.textContent = toutVoir ? 'Voir seulement les pièces pour ' + O.dnTxt(dnCible) : 'Tout voir (' + caches + ' autres pièces)';
      var vus = rangs.filter(function (x) { return !x[2].hidden; }).length;
      aide.textContent = (port ? 'Sortie ' + O.dnTxt(port.dn) + ' ' + port.materiau + ' : ' + vus + ' pièce' + (vus > 1 ? 's' : '') + ' qui s\'y emboîte' + (vus > 1 ? 'nt' : '') + ', le même diamètre en premier. Ou glisse depuis le point pour tirer un tuyau.' : 'Tuyau ' + O.dnTxt(dnCible) + ' : té, Y ou regard du même diamètre pour couper et insérer ; un support pour le poser.');
      if (liste.scrollTop) liste.scrollTop = 0;
    } else {
      var pl = $('banquePlus'); if (pl) pl.hidden = true;
      if (cartes.length && cartes[0].parentNode && rangsOrdre !== 'cat') { var lst = $('liste'); cartes.forEach(function (b) { lst.appendChild(b); }); }
    }
    rangsOrdre = dnCible ? 'dn' : 'cat';
  }
  var banqueCle = '', toutVoir = false, rangsOrdre = 'cat';

  /* ---------- poser une pièce de la banque ---------- */
  function poser(ref, posLibre) {
    var e = cat.get(ref); if (!e) return;
    arreterTest();
    if (sel && sel.type === 'port') {
      var r = M.emboiter(sel.id, sel.nom, ref);
      if (r.ok) { var base = { idA: sel.id, nomA: sel.nom, ref: ref, port: r.port }; sel = { type: 'piece', id: r.id }; dernier = base; toast(e.famille === 'tuyau' ? 'Tuyau tiré : règle sa longueur dans le panneau.' : (r.compat && r.compat.mode === 'bout' ? 'Emboîté avec un bout de tuyau (deux emboîtures).' : 'Emboîté.'), 'ok'); rafraichir(); return; }
      if (r.propositions && r.propositions.length) {   // l'adaptateur s'ajoute tout seul
        var x = r.propositions[0], ra = M.emboiter(sel.id, sel.nom, x.ref, { port: x.port });
        if (ra.ok) {
          var rb = M.emboiter(ra.id, x.sortie, ref);
          if (rb.ok) { sel = { type: 'piece', id: rb.id }; toast('Ajouté avec ' + x.nom.replace(/ — «.*$/, '').toLowerCase() + ' (Ctrl+Z pour défaire).', 'ok'); rafraichir(); return; }
          sel = { type: 'port', id: ra.id, nom: x.sortie }; toast(x.nom.replace(/ — «.*$/, '') + ' posé ; ' + rb.raison, 'mal'); rafraichir(); return;
        }
      }
      proposerAdaptateur(r, ref); return;
    }
    if (sel && sel.type === 'piece' && M.estTuyau(M.piece(sel.id))) {
      var t = sel.id, r2;
      if (e.famille === 'support') r2 = M.poserSupport(t, ref);
      else if (e.famille === 'tuyau') r2 = { ok: false, raison: 'pour allonger le tuyau, utilise le curseur de longueur' };
      else r2 = M.insererSurTuyau(t, ref, insertionT !== null ? insertionT : undefined);
      if (r2.ok) { sel = { type: 'piece', id: r2.id }; insertionT = null; toast(e.famille === 'support' ? 'Support posé au milieu du tuyau.' : 'Tuyau coupé : ' + e.nom.replace(/ — «.*$/, '') + ' inséré.', 'ok'); rafraichir(); }
      else toast(r2.raison, 'mal');
      return;
    }
    if (e.famille === 'support') { toast('Un support se pose sur un tuyau : choisis d\'abord le tuyau.', 'mal'); return; }
    var b = M.boite(), x = b ? Math.ceil((b.max[0] + (e.famille === 'appareil' ? 900 : 400)) / 100) * 100 : 0;
    var r3 = M.ajouter(ref, posLibre || [x, e.famille === 'appareil' ? 0 : 600, 0]);
    if (r3.ok) { sel = { type: 'piece', id: r3.id }; toast('Pièce posée. Touche un de ses points orange pour continuer.', 'ok'); rafraichir(); D.cadrer(M); } else toast(r3.raison, 'mal');
  }
  var propositions = null, insertionT = null;
  function proposerAdaptateur(r, ref) {
    propositions = { ref: ref, liste: r.propositions || [], raison: r.raison, port: sel };
    toast('Incompatible : ' + r.raison + '.', 'mal');
    ouvrirOnglet('piece'); majPanneau();
  }

  /* ---------- points orange : choisir, tirer, relier ---------- */
  var glisse = null;
  function brancherPoints() {
    var fig = $('fig');
    fig.addEventListener('pointerdown', function (e) {
      var el = e.target.closest && e.target.closest('.pt'); if (!el) return;
      e.preventDefault(); e.stopPropagation();
      arreterTest();
      var id = el.dataset.piece, nom = el.dataset.port, p = M.port(id, nom); if (!p) return;
      var r = fig.getBoundingClientRect();
      glisse = { id: id, nom: nom, x0: e.clientX, y0: e.clientY, r: r, bouge: false, L: 0, cible: null, pid: e.pointerId };
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ancien navigateur */ }
      if (R.ctl) R.ctl.enabled = false;
    }, true);
    fig.addEventListener('pointermove', function (e) {
      if (!glisse) return; e.preventDefault();
      var x = e.clientX - glisse.r.left, y = e.clientY - glisse.r.top;
      if (!glisse.bouge && Math.hypot(e.clientX - glisse.x0, e.clientY - glisse.y0) < 8) return;
      glisse.bouge = true;
      var p = M.port(glisse.id, glisse.nom), cible = D.pointProche(x, y, 26, glisse.id + ':' + glisse.nom);
      glisse.cible = cible;
      if (cible) {
        var pb = M.port(cible.piece, cible.port), s = M.solutionsRelier(glisse.id, glisse.nom, cible.piece, cible.port), ok = Array.isArray(s) && s.length > 0;
        D.apercu(p.pos, pb.pos, p.dn, p.materiau, ok ? 0x1f9d58 : 0xd64535);
        D.labelApercu(ok ? 'Relier : ' + s[0].label : 'Impossible : ' + (s.erreur || 'aucune solution simple'), x, y);
        D.points(M, { sel: glisse.id + ':' + glisse.nom, cible: cible.piece + ':' + cible.port });
        return;
      }
      var dir = p.raccord === 'tuyau' ? p.dir : M.dirTirage(glisse.id, glisse.nom), L = D.longueurSurAxe(p.pos, dir, x, y);
      L = e.shiftKey ? Math.round(L) : Math.round(L / 12.7) * 12.7;   // crans de 1/2 po (Maj : au mm)
      glisse.L = Math.max(0, L);
      if (glisse.L < 10) { D.apercu(null); D.labelApercu(null); return; }
      D.apercu(p.pos, v.add(p.pos, v.mul(dir, glisse.L)), p.dn, p.materiau, 0xEB6A22);
      var hz = Math.abs(dir[1]) < .2 && (p.usage === 'evacuation' || p.usage === 'egout');
      D.labelApercu((p.raccord === 'tuyau' ? 'Allonger de ' : O.dnTxt(p.dn) + ' ' + p.materiau + ' · ') + O.longueurTxt(glisse.L) + (hz && p.raccord !== 'tuyau' ? ' · pente 1/50' : ''), x, y);
    }, true);
    function fin(e) {
      if (!glisse) return; var g = glisse; glisse = null;
      if (R.ctl) R.ctl.enabled = true; D.apercu(null); D.labelApercu(null);
      if (!g.bouge) {   // simple toucher
        if (sel && sel.type === 'port' && (sel.id !== g.id || sel.nom !== g.nom)) { relier(sel.id, sel.nom, g.id, g.nom); return; }
        if (sel && sel.type === 'port' && sel.id === g.id && sel.nom === g.nom) { choisir(null); return; }
        propositions = null; relierChoix = null; choisir({ type: 'port', id: g.id, nom: g.nom }); ouvrirOnglet('piece'); return;
      }
      if (g.cible) { relier(g.id, g.nom, g.cible.piece, g.cible.port); return; }
      if (g.L >= 10) {
        var pg = M.port(g.id, g.nom), r = pg && pg.raccord === 'tuyau' ? M.allonger(g.id, g.nom, g.L) : M.tirerTuyau(g.id, g.nom, g.L);
        if (r.ok) { sel = { type: 'piece', id: r.id }; toast((pg.raccord === 'tuyau' ? 'Tuyau allongé de ' : 'Tuyau de ') + O.longueurTxt(g.L) + (pg.raccord === 'tuyau' ? '.' : ' tiré.'), 'ok'); rafraichir(); } else { toast(r.raison, 'mal'); rafraichir('selection'); }
      } else rafraichir('selection');
      void e;
    }
    fig.addEventListener('pointerup', fin, true);
    fig.addEventListener('pointercancel', fin, true);
  }
  var relierChoix = null;
  /* un appareil sans siphon : le siphon en P de la bonne grosseur se pose tout seul, tourné vers l'endroit où on va (CNP 2.4.5.1 : chaque appareil a son siphon) */
  function siphonAuto(id, nom, vers) {
    var p = M.port(id, nom), pc = M.piece(id), e = pc && M.entree(pc);
    if (!p || !e || e.famille !== 'appareil' || e.siphonIntegre || (p.usage !== 'evacuation' && p.usage !== 'egout')) return null;
    var dn = O.dnNum(p.dn), cands = cat.tout.filter(function (x) { return x.famille === 'siphon' && x.ports.some(function (q) { return O.dnNum(q.dn) === dn; }); })
      .sort(function (a, b) { var n = function (x) { return (x.materiau === 'ABS' ? 2 : 0) + (/siphonP/i.test((x.construire || {}).fonction || '') ? 1 : 0); }; return n(b) - n(a); });
    for (var i = 0; i < cands.length; i++) {
      var r = M.emboiter(id, nom, cands[i].id); if (!r.ok) continue;
      var libre = function () { return M.libres().filter(function (q) { return q.piece === r.id; })[0]; }, l = libre(); if (!l) return null;
      if (vers) {   // la sortie du siphon regarde vers la cible
        var note = function () { var q = libre(), d = v.sub(vers, q.pos); d[1] = 0; return v.dot(q.dir, v.norm(d)); }, best = 0, bn = note(), k;
        for (k = 1; k < 4; k++) { M.tourner(r.id, 90); var n2 = note(); if (n2 > bn + 1e-3) { bn = n2; best = k; } }
        M.tourner(r.id, 90); for (k = 0; k < best; k++) M.tourner(r.id, 90);
        l = libre();
      }
      return { id: r.id, nom: l.nom, texte: cands[i].nom.replace(/ — «.*$/, '') };
    }
    return null;
  }
  function relier(idA, nomA, idB, nomB) {
    var p0A = M.port(idA, nomA), p0B = M.port(idB, nomB), ajouts = [];
    if (p0A && p0B) {
      var sA = siphonAuto(idA, nomA, p0B.pos); if (sA) { idA = sA.id; nomA = sA.nom; ajouts.push(sA.texte); }
      var sB = siphonAuto(idB, nomB, (M.port(idA, nomA) || p0A).pos); if (sB) { idB = sB.id; nomB = sB.nom; ajouts.push(sB.texte); }
    }
    var avec = ajouts.length ? ' ' + ajouts.join(' et ') + ' ajouté.' : '';
    var r = M.relier(idA, nomA, idB, nomB);
    if (r.ok) { sel = { type: 'piece', id: r.ids[r.ids.length - 1] || idB }; toast('Relié : ' + r.solution + '.' + avec + (r.autres && r.autres.length ? ' Pas la bonne façon ? Ctrl+Z.' : ''), 'ok'); relierChoix = null; rafraichir(); return; }
    if (r.choix) { relierChoix = { A: [idA, nomA], B: [idB, nomB], choix: r.choix }; ouvrirOnglet('piece'); majPanneau(); toast('Plusieurs façons de relier : choisis dans le panneau.'); return; }
    /* 8 déc. (Jeremy : « à la place d'un avertissement, le logiciel devrait prendre la décision ») :
       grosseurs différentes = la réduction se pose toute seule (une ou deux au besoin), puis on relie */
    var pA = M.port(idA, nomA), pB = M.port(idB, nomB);
    if (pA && pB && O.normDn(pA.dn) !== O.normDn(pB.dn) && O.famMat(pA.materiau) === O.famMat(pB.materiau)) {
      /* la réduction va du côté du plus gros tuyau : le bras garde la grosseur de l'appareil jusqu'au raccordement */
      var essais = [[idB, nomB, pA.dn, idA, nomA], [idA, nomA, pB.dn, idB, nomB]]; if (O.dnNum(pA.dn) > O.dnNum(pB.dn)) essais.reverse();
      for (var q = 0; q < essais.length; q++) {
        var x = essais[q], n0 = 0, red = reduire(x[0], x[1], x[2], 2);
        if (red) {
          var r2 = M.relier(x[3], x[4], red.id, red.nom);
          if (r2.ok) { sel = { type: 'piece', id: r2.ids[r2.ids.length - 1] || red.id }; relierChoix = null; toast('Relié avec ' + red.noms.join(' + ').toLowerCase() + ' : ' + r2.solution + '.' + avec + ' Ctrl+Z pour défaire.', 'ok', 6000); rafraichir(); return; }
          for (n0 = 0; n0 < red.pas; n0++) M.annuler();   // pas de chemin : on retire les réductions posées
        }
      }
    }
    relierChoix = { A: [idA, nomA], B: [idB, nomB], erreur: r.raison };
    toast('Impossible de relier : ' + r.raison + '.' + avec, 'mal', 7000); if (ajouts.length) rafraichir(); else majPanneau();
  }
  /* pose sur la sortie (id, nom) la ou les réductions qui mènent à la grosseur voulue ; rend la sortie libre obtenue, ou null */
  function reduire(id, nom, dnCible, reste) {
    var p = M.port(id, nom); if (!p || reste < 1) return null;
    var cible = O.dnNum(dnCible), dn = O.dnNum(p.dn), fam = O.famMat(p.materiau);
    var cands = cat.tout.filter(function (e) { return e.famille === 'reduction' && O.famMat(e.materiau) === fam && e.ports.length === 2 && e.ports.some(function (q) { return O.dnNum(q.dn) === dn; }); });
    var autre = function (e) { var o = e.ports.filter(function (q) { return O.dnNum(q.dn) !== dn; })[0]; return o ? O.dnNum(o.dn) : null; };
    var directs = cands.filter(function (e) { return autre(e) === cible; }), i, r, lib;
    for (i = 0; i < directs.length; i++) {
      r = M.emboiter(id, nom, directs[i].id);
      if (r.ok) { lib = M.libres().filter(function (q) { return q.piece === r.id; })[0]; if (lib && O.dnNum(lib.dn) === cible) return { id: r.id, nom: lib.nom, pas: 1, noms: [directs[i].nom.replace(/ — «.*$/, '')] }; M.annuler(); }
    }
    if (reste < 2) return null;
    var inter = cands.filter(function (e) { var a = autre(e); return a !== null && a !== cible && (a - dn) * (cible - dn) > 0 && Math.abs(cible - a) < Math.abs(cible - dn); });
    for (i = 0; i < inter.length; i++) {
      r = M.emboiter(id, nom, inter[i].id); if (!r.ok) continue;
      lib = M.libres().filter(function (q) { return q.piece === r.id; })[0];
      var suite = lib ? reduire(r.id, lib.nom, dnCible, reste - 1) : null;
      if (suite) { suite.pas += 1; suite.noms.unshift(inter[i].nom.replace(/ — «.*$/, '')); return suite; }
      M.annuler();
    }
    return null;
  }

  /* ---------- glisser une pièce de la banque vers la vue ---------- */
  function brancherGlisser(b, e) {
    var dep = null, fant = null;
    b.addEventListener('pointerdown', function (ev) { if (ev.button > 0) return; dep = [ev.clientX, ev.clientY, ev.pointerId]; });
    b.addEventListener('pointermove', function (ev) {
      if (!dep) return;
      var dx = ev.clientX - dep[0], dy = ev.clientY - dep[1];
      if (!fant) {
        if (Math.hypot(dx, dy) < 10) return;
        if (ev.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) { dep = null; return; }   // au doigt : glisser vers le haut ou le bas = faire défiler la liste
        fant = document.createElement('div'); fant.className = 'fantome'; fant.innerHTML = b.querySelector('.vig').innerHTML;
        document.body.appendChild(fant); try { b.setPointerCapture(dep[2]); } catch (er) { /* rien */ }
      }
      fant.style.transform = 'translate(' + (ev.clientX - 28) + 'px,' + (ev.clientY - 28) + 'px)';
      var r = $('fig').getBoundingClientRect(), dedans = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
      fant.classList.toggle('dedans', dedans);
      var pp = dedans ? D.pointProche(ev.clientX - r.left, ev.clientY - r.top, 34) : null;
      var k = pp ? pp.piece + ':' + pp.port : null;
      if (k !== b._cible) { var a = b._cible && D.pointEl(b._cible); if (a) a.classList.remove('cible'); var n = k && D.pointEl(k); if (n) n.classList.add('cible'); b._cible = k; }
    });
    function fin(ev, annule) {
      if (!dep) return; dep = null;
      if (!fant) return;
      fant.remove(); fant = null; b._glisse = true; setTimeout(function () { b._glisse = false; }, 400);
      var c = b._cible && D.pointEl(b._cible); if (c) c.classList.remove('cible'); b._cible = null;
      if (annule) return;
      var r = $('fig').getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      propositions = null; relierChoix = null;
      var pp = D.pointProche(x, y, 34);
      if (pp) { sel = { type: 'port', id: pp.piece, nom: pp.port }; poser(e.id); return; }
      var id = D.piocher(x, y);
      if (id && M.estTuyau(M.piece(id))) { sel = { type: 'piece', id: id }; insertionT = null; poser(e.id); return; }
      sel = null;
      var pos = D.surPlan(x, y, e.famille === 'appareil' ? 0 : 600);
      poser(e.id, pos || undefined);
    }
    b.addEventListener('pointerup', function (ev) { fin(ev, false); });
    b.addEventListener('pointercancel', function (ev) { fin(ev, true); });
  }

  /* ---------- clic dans la vue : choisir une pièce ---------- */
  function brancherVue() {
    var fig = $('fig'), down = null;
    R.choisir = function () {};   // la sélection du noyau (cercle) est remplacée par celle de l'éditeur
    R.renderer.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    R.renderer.domElement.addEventListener('pointerup', function (e) {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) { down = null; return; } down = null;
      var r = fig.getBoundingClientRect(), id = D.piocher(e.clientX - r.left, e.clientY - r.top);
      propositions = null; relierChoix = null; insertionT = null;
      var tq = id && M.piece(id);
      if (tq && M.estTuyau(tq) && tq.a && tq.b) {   // tuyau touché : on retient l'endroit (crans de 1/2 po), la marque « + » s'y pose
        var Lq = M.longueur(tq), dq = D.longueurSurAxe(tq.a, v.norm(v.sub(tq.b, tq.a)), e.clientX - r.left, e.clientY - r.top);
        insertionT = Math.max(Math.min(60, Lq / 2), Math.min(Lq - Math.min(60, Lq / 2), Math.round(dq / 12.7) * 12.7));
      }
      choisir(id ? { type: 'piece', id: id } : null);
      if (id) ouvrirOnglet('piece');
    });
  }

  /* ---------- panneau « Pièce » ---------- */
  function h(tag, attrs, txt) { var e = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { if (k === 'onclick') e.addEventListener('click', attrs[k]); else e.setAttribute(k, attrs[k]); }); if (txt !== undefined) e.textContent = txt; return e; }
  function fiche(lignes) { var dl = h('dl', { class: 'fiche' }); lignes.forEach(function (l) { if (l[1] === null || l[1] === undefined || l[1] === '') return; dl.appendChild(h('dt', null, l[0])); dl.appendChild(h('dd', null, l[1])); }); return dl; }
  function majPanneau() {
    var c = $('pPiece'); c.textContent = '';
    if (propositions) {
      var pr = propositions, eP = cat.get(pr.ref);
      c.appendChild(h('h2', null, 'Ça n\'entre pas'));
      c.appendChild(h('p', null, (eP ? eP.nom.replace(/ — «.*$/, '') : '') + ' : ' + pr.raison + '.'));
      if (pr.liste.length) {
        c.appendChild(h('p', null, 'Ajoute d\'abord :'));
        pr.liste.forEach(function (x) {
          c.appendChild(h('button', { class: 'gros acc', onclick: function () {
            var r1 = M.emboiter(pr.port.id, pr.port.nom, x.ref, { port: x.port });
            if (!r1.ok) { toast(r1.raison, 'mal'); return; }
            var r2 = M.emboiter(r1.id, x.sortie, pr.ref);
            propositions = null;
            if (r2.ok) { sel = { type: 'piece', id: r2.id }; toast('Adaptateur et pièce emboîtés.', 'ok'); } else { sel = { type: 'port', id: r1.id, nom: x.sortie }; toast('Adaptateur posé ; ' + r2.raison, 'mal'); }
            rafraichir();
          } }, x.nom.replace(/ — «.*$/, '') + ', puis la pièce'));
        });
      } else c.appendChild(h('p', { class: 'note' }, 'Aucune réduction ou adaptateur de la banque ne convient.'));
      c.appendChild(h('button', { onclick: function () { propositions = null; majPanneau(); } }, 'Annuler'));
      return;
    }
    if (relierChoix) {
      c.appendChild(h('h2', null, 'Relier deux sorties'));
      if (relierChoix.erreur) { c.appendChild(h('p', null, relierChoix.erreur + '.')); c.appendChild(h('p', { class: 'note' }, 'Astuce : ajoute un coude sur une des sorties pour aligner, puis relie de nouveau.')); }
      (relierChoix.choix || []).forEach(function (s) {
        c.appendChild(h('button', { class: 'gros', onclick: function () { var r = M.appliquerRelier(s.plan); relierChoix = null; if (r.ok) { sel = { type: 'piece', id: r.ids[0] }; toast('Relié : ' + s.label + '.', 'ok'); } rafraichir(); } }, s.label));
      });
      var bc = h('button', { onclick: function () { var B = relierChoix.B; relierChoix = null; choisir({ type: 'port', id: B[0], nom: B[1] }); } }, 'Choisir plutôt cette sortie');
      c.appendChild(bc); c.appendChild(h('button', { onclick: function () { relierChoix = null; majPanneau(); } }, 'Annuler'));
      return;
    }
    if (!sel) {
      /* départ en 3 gros boutons au lieu d'une liste de consignes (8 déc., facilité d'utilisation) */
      c.appendChild(h('h2', null, M.pieces.length ? 'Que veux-tu faire ?' : 'Pour commencer'));
      var dep = h('div', { class: 'depart' });
      [['Dessiner mes tuyaux', 'Trace des lignes : les raccords se placent tout seuls.', 'acc', function () { $('bDessiner').click(); }],
       ['Montage vide', 'Repars de zéro et pose tes pièces une à une.', '', function () { actionFichier('nouveau'); }],
       ['Exemple : salle de bain', 'Toilette, baignoire et lavabo déjà raccordés.', '', function () { actionFichier('ex-sdb'); }]].forEach(function (x) {
        var bt = h('button', { type: 'button', class: 'gros' + (x[2] ? ' ' + x[2] : '') }); bt.appendChild(h('b', null, x[0])); bt.appendChild(h('span', null, x[1])); bt.addEventListener('click', x[3]); dep.appendChild(bt);
      });
      c.appendChild(dep);
      c.appendChild(h('p', { class: 'truc' }, 'Un point orange est une sortie libre : touche-le, puis choisis une pièce. Glisse depuis le point pour tirer un tuyau.'));
      c.appendChild(h('p', { class: 'note' }, M.pieces.length + ' pièce(s) · ' + M.libres().length + ' sortie(s) libre(s).'));
      return;
    }
    if (sel.type === 'port') {
      var p = M.port(sel.id, sel.nom); if (!p) return;
      c.appendChild(h('h2', null, 'Sortie libre ' + O.dnTxt(p.dn)));
      c.appendChild(fiche([['Pièce', M.nomPiece(sel.id).replace(/ — «.*$/, '')], ['Sortie', p.nom], ['Matériau', p.materiau], ['Raccord', p.raccord + (p.emboiture ? ' (emboîture ' + Math.round(p.emboiture) + ' mm)' : '')], ['Usage', A.catalogue.USAGES[p.usage] || p.usage]]));
      c.appendChild(h('h3', null, 'Tirer un tuyau ' + O.dnTxt(p.dn)));
      var lg = h('input', { type: 'number', min: '10', step: '1', value: '600', 'aria-label': 'Longueur en mm' });
      var lab = h('label', { class: 'champ' }, 'Longueur (mm)'); lab.appendChild(lg); c.appendChild(lab);
      var info = h('p', { class: 'note' }, O.piPo(600)); c.appendChild(info);
      lg.addEventListener('input', function () { info.textContent = O.piPo(+lg.value || 0); });
      c.appendChild(h('button', { class: 'gros acc', onclick: function () { var r = M.tirerTuyau(sel.id, sel.nom, +lg.value); if (r.ok) { sel = { type: 'piece', id: r.id }; rafraichir(); } else toast(r.raison, 'mal'); } }, 'Tirer le tuyau'));
      c.appendChild(h('p', { class: 'note' }, 'Ou : touche une pièce de la banque (pastille verte) pour l\'emboîter ; touche un autre point orange pour relier les deux sorties.'));
      return;
    }
    var piece = M.piece(sel.id); if (!piece) return;
    var e = M.entree(piece);
    if (M.estTuyau(piece)) {
      var L = M.longueur(piece), hz = M.estHorizontal(piece);
      c.appendChild(h('h2', null, 'Tuyau ' + piece.materiau + ' ' + O.dnTxt(piece.dn)));
      c.appendChild(h('p', { class: 'val-grosse' }, O.piPo(L)));
      c.appendChild(h('p', { class: 'note' }, 'Longueur de coupe : ' + O.mmTxt(L) + (L > 0 ? '' : '')));
      var rg = h('input', { type: 'range', min: '20', max: String(Math.max(3660, Math.ceil(L / 100) * 100 + 600)), step: '12.7', value: String(L), 'aria-label': 'Longueur' });
      var lr = h('label', { class: 'champ' }, 'Longueur (curseur, crans de 1/2 po)'); lr.appendChild(rg); c.appendChild(lr);
      var nb = h('input', { type: 'number', min: '10', step: '1', value: String(Math.round(L)), 'aria-label': 'Longueur en mm' });
      var ln = h('label', { class: 'champ' }, 'Longueur exacte (mm)'); ln.appendChild(nb); c.appendChild(ln);
      var appliquer = function (val) { var r = M.setLongueur(piece.id, val); if (r && r.ok === false) toast(r.raison, 'mal'); rafraichir(); };
      rg.addEventListener('input', function () { $('legende').textContent = 'Longueur : ' + O.longueurTxt(+rg.value); });
      rg.addEventListener('change', function () { appliquer(+rg.value); });
      nb.addEventListener('change', function () { appliquer(+nb.value); });
      if (hz && (piece.usage === 'evacuation' || piece.usage === 'egout')) {
        var pe = M.pente(piece), hzL = Math.hypot(piece.b[0] - piece.a[0], piece.b[2] - piece.a[2]);
        c.appendChild(h('h3', null, 'Pente : ' + O.penteTxt(pe || 0) + ' (chute ' + Math.round((pe || 0) * hzL) + ' mm)'));
        var sp = h('select', { 'aria-label': 'Pente' });
        [[1 / 50, '1/50 — 1/4 po/pi (minimum, DN 3 et moins)'], [1 / 25, '1/25 — 1/2 po/pi'], [1 / 100, '1/100 — 1/8 po/pi'], [0, '0 — à plat'], [-1 / 100, 'Contre-pente 1/100 (pour montrer l\'erreur)']].forEach(function (x) {
          var o = h('option', { value: String(x[0]) }, x[1]); if (pe !== null && Math.abs(pe - x[0]) < 3e-4) o.selected = true; sp.appendChild(o);
        });
        if (pe !== null && ![1 / 50, 1 / 25, 1 / 100, 0, -1 / 100].some(function (x) { return Math.abs(pe - x) < 3e-4; })) { var oo = h('option', { value: String(pe), selected: 'selected' }, O.penteTxt(pe)); sp.insertBefore(oo, sp.firstChild); }
        var lp = h('label', { class: 'champ' }, 'Pente dans le sens de l\'écoulement'); lp.appendChild(sp); c.appendChild(lp);
        sp.addEventListener('change', function () { var r = M.setPente(piece.id, +sp.value); if (r && r.ok === false) toast(r.raison, 'mal'); rafraichir(); });
      }
      c.appendChild(h('h3', null, 'Couper pour insérer un raccord'));
      var ri = h('input', { type: 'range', min: '0', max: String(Math.round(L)), step: '1', value: String(insertionT !== null ? insertionT : Math.round(L / 2)), 'aria-label': 'Endroit de la coupe' });
      var lri = h('label', { class: 'champ' }, 'Endroit de la coupe (depuis le bout ' + (M.amontTuyau(piece.id) === 'a' ? 'amont' : 'aval') + ')'); lri.appendChild(ri); c.appendChild(lri);
      var lriN = h('p', { class: 'note' }, O.piPo(insertionT !== null ? insertionT : L / 2) + ' — puis touche un té, un Y ou un regard dans la banque.'); c.appendChild(lriN);
      ri.addEventListener('input', function () { insertionT = +ri.value; majCoupe(); lriN.textContent = O.piPo(insertionT) + ' — puis touche un té, un Y ou un regard dans la banque.'; });
      c.appendChild(fiche([['Usage', A.catalogue.USAGES[piece.usage] || piece.usage], ['Bouts', (M.voisin(piece.id, 'a') ? 'a raccordé' : 'a libre') + ' · ' + (M.voisin(piece.id, 'b') ? 'b raccordé' : 'b libre')]]));
      return;
    }
    c.appendChild(h('h2', null, e ? e.nom.replace(/ — «.*$/, '') : 'Pièce inconnue'));
    if (e) {
      var surnom = (/ — (.*)$/.exec(e.nom) || [])[1];
      c.appendChild(fiche([['Matériau', e.materiau === 'PVC-BNQ' ? 'PVC BNQ' : e.materiau], ['Diamètre', O.dnTxt(e.dn)], ['Famille', A.catalogue.FAMILLES[e.famille] || e.famille], ['Usage', A.catalogue.USAGES[e.usage] || e.usage], ['Au chantier', surnom || null],
        ['Sorties', M.ports(piece.id).map(function (p) { return p.nom + ' ' + O.dnTxt(p.dn) + (M.voisin(piece.id, p.nom) ? ' ✓' : ' (libre)'); }).join(' · ')], ['Magasin', e.magasin]]));
      if (e.codeNotes) c.appendChild(h('p', { class: 'prop' }, e.codeNotes));
    }
    var rang = h('div', { class: 'rangee' });
    rang.appendChild(h('button', { onclick: function () { tourner(45); } }, 'Tourner 45°'));
    rang.appendChild(h('button', { onclick: function () { tourner(90); } }, 'Tourner 90°'));
    c.appendChild(rang);
    if (dernier && dernier.ref === piece.ref) {
      var nbC = M.portsCompatibles(M.port(dernier.idA, dernier.nomA) || { materiau: '', dn: '', raccord: '' }, dernier.ref).length;
      var ap = M.attache(piece.id);
      if (ap && nbC > 1) c.appendChild(h('button', { onclick: autreSortie }, 'Emboîter par une autre sortie (' + ap.port.nom + ' utilisée)'));
    }
    c.appendChild(h('h3', null, 'Déplacer tout le montage relié'));
    var dep = h('div', { class: 'rangee' });
    [['←', [-25.4, 0, 0]], ['→', [25.4, 0, 0]], ['↑', [0, 25.4, 0]], ['↓', [0, -25.4, 0]], ['Avant', [0, 0, 25.4]], ['Arrière', [0, 0, -25.4]]].forEach(function (x) {
      dep.appendChild(h('button', { title: '1 po (Maj : 1 pi)', onclick: function (ev) { M.deplacer(piece.id, v.mul(x[1], ev.shiftKey ? 12 : 1)); rafraichir(); } }, x[0]));
    });
    c.appendChild(dep); c.appendChild(h('p', { class: 'note' }, 'Flèches du clavier : 1 po (Maj : 1 pi) ; Alt + ↑↓ : avant / arrière.'));
  }
  function autreSortie() {
    if (!dernier) return; var d = dernier, pA = M.port(d.idA, d.nomA);
    M.annuler(); pA = M.port(d.idA, d.nomA); if (!pA) return;
    var l = M.portsCompatibles(pA, d.ref); if (!l.length) return;
    var i = 0; l.forEach(function (x, k) { if (x.k === d.port) i = k; });
    var suivant = l[(i + 1) % l.length].k, r = M.emboiter(d.idA, d.nomA, d.ref, { port: suivant });
    if (r.ok) { dernier = Object.assign({}, d, { port: r.port }); sel = { type: 'piece', id: r.id }; }
    rafraichir();
  }
  function tourner(deg) {
    if (!sel || sel.type !== 'piece') return;
    var id = sel.id;
    if (M.estTuyau(M.piece(id))) {   // tuyau choisi : on tourne le raccord où il est emboîté (il entraîne le tuyau)
      var at = M.attache(id), rac = at && M.piece(at.voisin.piece);
      if (!rac || M.estTuyau(rac)) { toast('Ce tuyau n\'est emboîté dans aucun raccord : choisis un raccord pour le tourner.', 'mal'); return; }
      id = rac.id; sel = { type: 'piece', id: id };
    }
    var r = M.tourner(id, deg); if (r && r.ok === false) toast(r.raison, 'mal'); rafraichir();
  }

  /* ---------- onglets ---------- */
  function ouvrirOnglet(n) {
    onglet = n; document.body.setAttribute('data-onglet', n);
    document.querySelectorAll('.onglets [role=tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.onglet === n)); });
    document.querySelectorAll('[data-panneau]').forEach(function (p) { p.hidden = p.dataset.panneau !== n; });
    document.querySelectorAll('.onglet-btn').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.onglet === n)); });
    if (n === 'listes') majListes();
    if (n === 'tester') majTester();
    if (n !== 'tester') arreterTest();
    if (n === 'verifier') lancerVerif(); else if (defautsAff.length) { defautsAff = []; D.marques(M, { sel: sel && sel.type === 'piece' ? sel.id : null }); }
  }

  /* ---------- Vérifier ---------- */
  function lancerVerif() {
    var an = analyse(), c = $('resVerif'); c.textContent = ''; c.dataset.lance = '1';
    defautsAff = an.defauts;
    D.marques(M, { sel: sel && sel.type === 'piece' ? sel.id : null, defauts: an.defauts });
    an.infos.forEach(function (t) { c.appendChild(h('p', { class: 'prop' }, t)); });
    if (!an.defauts.length && an.chemins.length) c.appendChild(h('p', { class: 'bravo' }, 'Aucun défaut trouvé sur ' + an.chemins.length + ' appareil(s) : siphons ventilés, bras, pentes, raccords et diamètres conformes aux articles vérifiés.'));
    an.defauts.forEach(function (d) {
      var b = h('button', { class: 'defaut', onclick: function () { sel = { type: 'piece', id: d.ids[0] }; D.centrerSur(M, d.ids[0]); rafraichir('selection'); D.marques(M, { sel: d.ids[0], defauts: defautsAff }); } });
      b.appendChild(h('span', { class: 'art' }, 'Art. ' + d.article)); b.appendChild(h('b', null, d.titre)); b.appendChild(h('span', null, d.texte));
      c.appendChild(b);
    });
    an.chemins.forEach(function (ch) {
      if (!ch.trap) return;
      c.appendChild(h('p', { class: 'note' }, ch.appareil.nom.replace(/ — «.*$/, '') + ' : ' + (ch.vent ? 'bras de siphon ' + O.longueurTxt(ch.vent.bras) + ' (max. ' + String(A.analyse.BRAS_MAX[O.normDn(ch.trap.dn)] || '?').replace('.', ',') + ' m en ' + O.dnTxt(ch.trap.dn) + ')' : 'aucun évent trouvé')));
    });
    legende(an.defauts.length ? an.defauts.length + ' défaut(s) : les pièces en cause sont surlignées en rouge.' : 'Vérification terminée.', 'Vérifier');
  }

  /* ---------- Tester ---------- */
  function majTester() {
    var s = $('tApp'), avant = s.value; s.textContent = '';
    M.pieces.forEach(function (p) { var e = M.entree(p); if (e && e.famille === 'appareil') { var o = h('option', { value: p.id }, e.nom.replace(/ — «.*$/, '').replace(/ \(.*$/, '') + ' (' + p.id + ')'); s.appendChild(o); } });
    if (avant && Array.prototype.some.call(s.options, function (o) { return o.value === avant; })) s.value = avant;
    $('bCouler').disabled = !s.options.length;
    if (!s.options.length) $('tMsg').textContent = 'Ajoute un appareil (lavabo, toilette…) relié au réseau pour faire couler l\'eau.';
  }
  function lancerTest() {
    var id = $('tApp').value; if (!id) return;
    sel = null; D.reinit(M); D.points(M, {}); D.marques(M, {});
    if (coupeAvantTest === null) coupeAvantTest = R.cut;
    R.setCut(true); $('bCoupe').setAttribute('aria-pressed', 'true');   // l'eau se voit dans la vue en coupe (plan du dessin)
    var r = EAU.demarrer(M, analyse(), id, function (t, fin) { $('tMsg').textContent = t; legende(t, 'Tester'); if (fin) $('bCouler').textContent = 'Faire couler de nouveau'; });
    if (!r.ok) { $('tMsg').textContent = r.raison + '.'; toast(r.raison, 'mal'); D.reinit(M); rafraichir('selection'); return; }
    $('bArreter').hidden = false; $('bCouler').textContent = 'Faire couler de nouveau';
  }
  function arreterTest() {
    if (!EAU || !EAU.actif()) return;
    EAU.arreter(); D.reinit(M); $('bArreter').hidden = true;
    if (coupeAvantTest !== null) { R.setCut(coupeAvantTest); $('bCoupe').setAttribute('aria-pressed', String(R.cut)); coupeAvantTest = null; } $('bCouler').textContent = 'Faire couler l\'eau'; rafraichir('selection');
  }

  /* ---------- Listes ---------- */
  function texteCoupe() {
    var l = M.listeCoupe(); if (!l.length) return 'Aucun tuyau.';
    return 'LISTE DE COUPE — ' + M.nom + '\n' + l.map(function (g) {
      return (g.materiau === 'PVC-BNQ' ? 'PVC BNQ' : g.materiau) + ' ' + O.dnTxt(g.dn) + ' (' + g.bouts.length + ' bout' + (g.bouts.length > 1 ? 's' : '') + ', total ' + O.piPo(g.total) + ')\n' +
        g.bouts.map(function (b, i) { return '  ' + (i + 1) + '. ' + O.piPo(b.longueur) + ' (' + Math.round(b.longueur) + ' mm)'; }).join('\n');
    }).join('\n');
  }
  function texteMateriel() {
    var m = M.listeMateriel();
    return 'LISTE DE MATÉRIEL — ' + M.nom + '\nRaccords et appareils :\n' + (m.raccords.map(function (r) { return '  ' + r.nb + ' × ' + r.nom.replace(/ — «.*$/, ''); }).join('\n') || '  aucun') +
      '\nTuyaux :\n' + (m.tuyaux.map(function (t) { return '  ' + (t.materiau === 'PVC-BNQ' ? 'PVC BNQ' : t.materiau) + ' ' + O.dnTxt(t.dn) + ' : ' + O.piPo(t.total) + ' (' + Math.round(t.total) + ' mm, ' + t.nb + ' bout' + (t.nb > 1 ? 's' : '') + ')'; }).join('\n') || '  aucun');
  }
  function majListes() {
    var c = $('lCoupe'); c.textContent = '';
    var l = M.listeCoupe();
    if (!l.length) c.appendChild(h('p', { class: 'note' }, 'Aucun tuyau.'));
    l.forEach(function (g) {
      c.appendChild(h('h3', null, (g.materiau === 'PVC-BNQ' ? 'PVC BNQ' : g.materiau) + ' ' + O.dnTxt(g.dn) + ' — total ' + O.piPo(g.total)));
      var t = h('table', { class: 'liste-t' }); g.bouts.forEach(function (b, i) { var tr = h('tr'); tr.appendChild(h('td', null, String(i + 1))); tr.appendChild(h('td', null, O.piPo(b.longueur))); tr.appendChild(h('td', { class: 'n' }, Math.round(b.longueur) + ' mm')); t.appendChild(tr); });
      c.appendChild(t);
    });
    var m = M.listeMateriel(), cm = $('lMat'); cm.textContent = '';
    var t2 = h('table', { class: 'liste-t' }); var th = h('tr'); th.appendChild(h('th', null, 'Qté')); th.appendChild(h('th', null, 'Pièce')); t2.appendChild(th);
    m.raccords.forEach(function (r) { var tr = h('tr'); tr.appendChild(h('td', { class: 'n' }, String(r.nb))); tr.appendChild(h('td', null, r.nom.replace(/ — «.*$/, ''))); t2.appendChild(tr); });
    m.tuyaux.forEach(function (tt) { var tr = h('tr'); tr.appendChild(h('td', { class: 'n' }, O.piPo(tt.total))); tr.appendChild(h('td', null, 'Tuyau ' + (tt.materiau === 'PVC-BNQ' ? 'PVC BNQ' : tt.materiau) + ' ' + O.dnTxt(tt.dn))); t2.appendChild(tr); });
    cm.appendChild(t2);
  }
  function copier(txt) {
    var fini = function () { toast('Copié.', 'ok'); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(fini, function () { copierVieux(txt) ? fini() : toast('Copie refusée : sélectionne le texte et copie-le.', 'mal'); }); return; } } catch (e) { /* repli */ }
    if (copierVieux(txt)) fini(); else toast('Copie refusée : sélectionne le texte et copie-le.', 'mal');
  }
  function copierVieux(txt) {
    var z = document.createElement('textarea'); z.value = txt; z.style.position = 'fixed'; z.style.opacity = '0'; document.body.appendChild(z); z.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } z.remove(); return ok;
  }

  /* ---------- Fichier ---------- */
  function nomFichier(ext) { return (M.nom || 'montage').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + ext; }
  function telecharger(txt, nom) {
    try { var b = new Blob([txt], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    catch (e) { toast('Téléchargement impossible ici : utilise Copier.', 'mal'); }
  }
  function dialogue(o) {
    var d = $('dlg'); $('dlgTitre').textContent = o.titre; $('dlgTexte').textContent = o.texte || ''; $('dlgZone').value = o.zone || '';
    $('dlgZone').hidden = o.zone === undefined && !o.saisie; $('dlgZone').readOnly = !o.saisie;
    $('dlgCopier').hidden = !o.copier; $('dlgTelecharger').hidden = !o.telecharger; $('dlgOuvrir').hidden = !o.ouvrir;
    $('dlgCopier').onclick = function () { copier($('dlgZone').value); };
    $('dlgTelecharger').onclick = function () { telecharger($('dlgZone').value, o.telecharger); };
    $('dlgOuvrir').onclick = function () { if (o.ouvrir($('dlgZone').value) !== false) d.close(); };
    var L = $('dlgListe'); L.textContent = ''; (o.liste || []).forEach(function (x) { L.appendChild(x); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function actionFichier(a) {
    $('menuFichier').hidden = true; $('bFichier').setAttribute('aria-expanded', 'false'); arreterTest();
    if (a === 'nouveau') { M.vider(); sel = null; rafraichir(); D.cadrer(M); toast('Nouveau montage. Annuler (Ctrl+Z) le ramène.'); }
    else if (a === 'ex-lavabo' || a === 'ex-sdb') chargerExemple(a === 'ex-lavabo' ? 'lavabo' : 'sdb');
    else if (a === 'enregistrer') {
      var l = lire(CLE_LISTE) || {}; l[M.nom] = { json: M.json(), date: new Date().toISOString() };
      var okE = ecrire(CLE_LISTE, l);
      toast(okE ? '« ' + M.nom + ' » est enregistré sur cet appareil.' : 'Enregistrement impossible (stockage du navigateur plein ou bloqué) : utilise Exporter.', okE ? 'ok' : 'mal');
    } else if (a === 'ouvrir') {
      var lst = lire(CLE_LISTE) || {}, noms = Object.keys(lst).sort(), lignes = noms.map(function (n) {
        var li = h('div', { class: 'ligne' }); li.appendChild(h('span', null, n + ' — ' + new Date(lst[n].date).toLocaleDateString('fr-CA')));
        li.appendChild(h('button', { type: 'button', onclick: function () { var r = M.charger(lst[n].json); if (r.ok) { sel = null; rafraichir(); D.cadrer(M); $('dlg').close(); toast('« ' + n + ' » ouvert.', 'ok'); } else toast(r.raison, 'mal'); } }, 'Ouvrir'));
        li.appendChild(h('button', { type: 'button', onclick: function () { if (!confirm('Supprimer « ' + n + ' » de cet appareil?')) return; delete lst[n]; ecrire(CLE_LISTE, lst); li.remove(); } }, 'Supprimer'));
        return li;
      });
      dialogue({ titre: 'Ouvrir un montage enregistré', texte: noms.length ? 'Montages enregistrés sur cet appareil (navigateur) :' : 'Aucun montage enregistré sur cet appareil.', liste: lignes });
    } else if (a === 'exporter') dialogue({ titre: 'Exporter le montage (JSON)', texte: 'Copie ce texte ou télécharge le fichier ; Importer le rouvre ici ou sur un autre appareil.', zone: JSON.stringify(M.json(), null, 1), copier: true, telecharger: nomFichier('.atelier3d.json') });
    else if (a === 'importer') dialogue({ titre: 'Importer un montage', texte: 'Colle ici le JSON d\'un montage (format atelier3d-montage), puis Ouvrir.', zone: '', saisie: true, ouvrir: function (t) {
      var r = M.charger(t); if (!r.ok) { toast(r.raison, 'mal'); return false; }
      sel = null; rafraichir(); D.cadrer(M); toast(r.inconnues.length ? 'Ouvert ; pièces absentes de la banque : ' + r.inconnues.join(', ') : 'Montage importé.', r.inconnues.length ? 'mal' : 'ok'); return true;
    } });
    else if (a === 'situation') {
      var ex = M.exportSituation();
      dialogue({ titre: 'Exporter en situation (Plomberie 3D)', texte: 'Données pour F.reseau(…) de Plomberie 3D (unite : mm). Dans une situation : ctx.F.reseau(donnees). ' + (ex.notes.length ? 'À noter : ' + ex.notes.join(' ; ') + '.' : ''), zone: JSON.stringify(ex, null, 1), copier: true, telecharger: nomFichier('.reseau.json') });
    }
  }
  function chargerExemple(id) {
    try { var j = A.exemples.construire(id, cat); M.charger(j); sel = null; rafraichir(); D.cadrer(M, true); toast('Exemple ouvert : ' + j.nom + '.', 'ok'); return true; }
    catch (e) { toast('Exemple indisponible avec cette banque : ' + e.message, 'mal'); return false; }
  }

  /* ---------- clavier ---------- */
  function clavier(e) {
    var t = e.target, saisie = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    var ctrl = e.ctrlKey || e.metaKey, k = e.key;
    if (ctrl && (k === 'z' || k === 'Z') && !e.shiftKey) { if (saisie) return; e.preventDefault(); arreterTest(); if (M.annuler()) { rafraichir(); toast('Annulé.'); } return; }
    if (ctrl && (k === 'y' || k === 'Y' || ((k === 'z' || k === 'Z') && e.shiftKey))) { if (saisie) return; e.preventDefault(); arreterTest(); if (M.retablir()) { rafraichir(); toast('Rétabli.'); } return; }
    if (saisie) return;
    if (ctrl && (k === 'd' || k === 'D')) { e.preventDefault(); dupliquer(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); supprimer(); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); tourner(e.shiftKey ? 45 : 90); return; }
    if (k === 'Escape') { propositions = null; relierChoix = null; choisir(null); return; }
    var fl = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: e.altKey ? [0, 0, -1] : [0, 1, 0], ArrowDown: e.altKey ? [0, 0, 1] : [0, -1, 0] }[k];
    if (fl && sel && sel.type === 'piece') { e.preventDefault(); M.deplacer(sel.id, v.mul(fl, e.shiftKey ? 304.8 : 25.4)); rafraichir(); }
  }
  function supprimer() { if (!sel || sel.type !== 'piece') return; arreterTest(); var n = M.nomPiece(sel.id); M.supprimer(sel.id); sel = null; rafraichir(); toast('Supprimé : ' + n.replace(/ — «.*$/, '') + '. Ctrl+Z pour annuler.'); }
  function dupliquer() { if (!sel || sel.type !== 'piece') return; var r = M.dupliquer(sel.id); if (r.ok) { sel = { type: 'piece', id: r.id }; rafraichir(); toast('Copie placée 300 mm en arrière : déplace-la avec les flèches.'); } }

  /* ---------- boucle ---------- */
  var last = 0;
  function boucle(now) {
    var dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    if (EAU && EAU.actif()) EAU.step(dt * vitesse);
    R.frame(dt * (EAU && EAU.actif() ? vitesse : 1));
    D.placerPoints();
    requestAnimationFrame(boucle);
  }

  /* ---------- démarrage ---------- */
  function demarrer() {
    if (/[?&]theme=clair/.test(location.search || '')) document.documentElement.setAttribute('data-theme', 'clair');
    try {
      R = P.render.creer($('fig'), { onPerte: function () { $('load').textContent = 'La vue 3D s\'est interrompue (contexte WebGL perdu). Recharge la page.'; $('load').className = 'load err'; $('load').hidden = false; } });
      F = P.fittings.creer(R); W = P.water.creer(R, F);
    } catch (e) {
      $('load').textContent = e && e.message === 'lib' ? 'La bibliothèque 3D n\'a pas pu être téléchargée (connexion Internet ou filtre réseau).' : 'Erreur au démarrage de la 3D : ' + ((e && e.message) || e);
      $('load').className = 'load err'; return;
    }
    if (!R.ok) { $('load').textContent = 'La vue 3D ne peut pas s\'afficher : WebGL n\'est pas disponible dans ce navigateur.'; $('load').className = 'load err'; }
    else $('load').hidden = true;
    R.setCut(false);
    A.catalogue.charger(function (c, err) {
      cat = c; M = A.modele.creer(cat); D = A.rendu.creer(R, F, cat, $('fig'));
      EAU = A.eau.creer(R, W, P, P.montages, D);
      $('source').textContent = cat.tout.length + ' pièces · ' + (cat.source === 'catalogue-essai.json' ? 'banque d\'essai' : 'banque Atelier 3D');
      if (err) toast(err, 'mal', 10000);
      remplirFiltres(); construireBanque(); brancherPoints(); brancherVue(); brancherBoutons();
      var courant = lire(CLE_COURANT), ok = false;
      if (courant && /[?&]exemple=/.test(location.search) === false) { var r = M.charger(courant, true); ok = r.ok && M.pieces.length > 0; }
      if (!ok) { var ex = (/[?&]exemple=(\w+)/.exec(location.search) || [])[1] || 'lavabo'; try { M.charger(A.exemples.construire(ex, cat), true); } catch (e) { M.charger({ format: 'atelier3d-montage', pieces: [] }, true); } }
      rafraichir('selection'); D.cadrer(M, true);
      legende('Touche un point orange (sortie libre), puis une pièce de la banque. Glisse depuis un point pour tirer un tuyau.', 'Atelier');
      A.app = { M: M, R: R, D: D, cat: cat, EAU: EAU, ui: { poser: poser, relier: relier, choisir: choisir, rafraichir: rafraichir, ouvrirOnglet: ouvrirOnglet, lancerTest: lancerTest, actionFichier: actionFichier, analyse: analyse, sel: function () { return sel; }, toast: toast } };
      (function () {   // pastille du code : se met à jour toute seule après chaque changement
        var bv0 = document.getElementById('bVerifier'), t = null; if (!bv0) return;
        var pc = document.createElement('span'); pc.id = 'pastilleCode'; pc.hidden = true; bv0.appendChild(pc);
        function maj() {
          var an = null; try { an = A.analyse.analyser(M); } catch (er) { an = null; }
          if (!an || !an.chemins.length) { pc.hidden = true; return; }
          var n = an.defauts.length; pc.hidden = false; pc.className = n ? 'mal' : 'ok';
          pc.textContent = n ? String(n) : '✓'; bv0.title = n ? n + ' défaut' + (n > 1 ? 's' : '') + ' au code : touche pour les voir' : 'Conforme aux articles vérifiés';
        }
        M.surChangement(function () { clearTimeout(t); t = setTimeout(maj, 350); }); maj();
        bv0.addEventListener('click', function () { setTimeout(function () { var bv = document.getElementById('bLancerVerif'); if (bv) bv.click(); }, 50); });
      })();
      if (A.dessin) { var ISO = A.dessin.creerUI(A.app); A.app.iso = ISO; var bD = document.getElementById('bDessiner'); if (bD) bD.addEventListener('click', function () { if (ISO.estOuvert()) ISO.fermer(); else ISO.ouvrir(); }); }
      requestAnimationFrame(boucle);
    });
  }
  function brancherBoutons() {
    $('bFichier').addEventListener('click', function (e) { e.stopPropagation(); var m = $('menuFichier'); m.hidden = !m.hidden; $('bFichier').setAttribute('aria-expanded', String(!m.hidden)); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.menu-fichier')) { $('menuFichier').hidden = true; $('bFichier').setAttribute('aria-expanded', 'false'); } });
    document.querySelectorAll('#menuFichier [data-action]').forEach(function (b) { b.addEventListener('click', function () { actionFichier(b.dataset.action); }); });
    document.querySelectorAll('.onglet-btn, .onglets [role=tab]').forEach(function (b) { b.addEventListener('click', function () { ouvrirOnglet(b.dataset.onglet); }); });
    document.body.setAttribute('data-onglet', onglet);
    $('bLancerVerif').addEventListener('click', lancerVerif);
    $('bCouler').addEventListener('click', lancerTest);
    $('bArreter').addEventListener('click', arreterTest);
    $('tVit').addEventListener('change', function () { vitesse = +$('tVit').value; }); vitesse = +$('tVit').value;
    $('bCopierCoupe').addEventListener('click', function () { copier(texteCoupe()); });
    $('bCopierMat').addEventListener('click', function () { copier(texteMateriel()); });
    $('bAnnuler').addEventListener('click', function () { arreterTest(); if (M.annuler()) rafraichir(); });
    $('bRetablir').addEventListener('click', function () { arreterTest(); if (M.retablir()) rafraichir(); });
    $('bEmbrancher').addEventListener('click', embrancher);
    $('bTourner').addEventListener('click', function (e) { tourner(e.shiftKey ? 45 : 90); });
    $('bDupliquer').addEventListener('click', dupliquer);
    $('bSupprimer').addEventListener('click', supprimer);
    $('bCoupe').addEventListener('click', function () { R.setCut(!R.cut); $('bCoupe').setAttribute('aria-pressed', String(R.cut)); D.placerPoints(); });
    $('bCadrer').addEventListener('click', function () { D.cadrer(M); });
    $('nomMontage').addEventListener('change', function () { M.renommer($('nomMontage').value); rafraichir(); });
    document.addEventListener('keydown', clavier);
  }

  A.ui = Object.freeze({ demarrer: demarrer });
})(Atelier);
