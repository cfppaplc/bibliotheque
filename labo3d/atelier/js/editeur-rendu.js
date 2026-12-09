/* =====================================================================
   Atelier 3D — rendu 3D du montage avec le moteur de Plomberie 3D (core/render.js, fittings.js)
   et Atelier.raccords (js/raccords-alimentation.js : cuivre, PEX, raccords génériques).
   Reconstruction INCRÉMENTALE : seule une pièce modifiée est redessinée.
   Points orange des sorties libres : éléments HTML posés sur la projection 3D (gros, faciles à toucher).
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, q = O.q, U = 50.8;

  function creer(R, F, cat, fig) {
    var THREE = R.THREE, V = R.V, RAC = null;
    try { if (A.raccords && A.raccords.creer) RAC = A.raccords.creer(R); } catch (e) { console.warn('Atelier.raccords indisponible', e); }
    var objets = {}, etiquettes = [], surl = [], boites = [], solY = null, solG = null, poignees = {};
    var calque = document.createElement('div'); calque.className = 'points'; fig.appendChild(calque);
    var D = { objets: objets, poignees: poignees };
    var pt = function (p) { return V(p[0] / U, p[1] / U, p[2] / U); };

    /* ---------- spécification d'un tuyau pour fittings.js (objet {n, R, ri, sock, rh}, en u) ---------- */
    function specTuyau(mat, dn) { var d = O.dimMm(mat, dn); return { dn: dn, n: O.dnTxt(dn), R: d.de / 2 / U, ri: d.di / 2 / U, sock: d.emb / U, rh: (d.de / 2 + 4.6) / U }; }
    function partager(m) { if (m) { m.userData = m.userData || {}; m.userData.shared = true; } return m; }
    var matsPEX = {};
    function matTuyau(p) {
      if (p.materiau === 'PVC-BNQ') return [R.mats.pvc, R.sec.V];
      if (p.materiau === 'cuivre' && RAC && RAC.mat) { var mc = RAC.mat('cuivre'); return [mc[0], mc[1]]; }
      if (p.materiau === 'PEX') {
        var n = /rouge/i.test(p.ref || '') ? 'pexRouge' : /bleu/i.test(p.ref || '') ? 'pexBleu' : 'pexBlanc';
        if (RAC && RAC.mat) { try { var mp = RAC.mat(n); if (mp && mp[0]) return [mp[0], mp[1]]; } catch (e) { /* couleur absente */ } }
        if (!matsPEX[n]) matsPEX[n] = partager(R.cm(new THREE.MeshStandardMaterial({ color: R.C(n === 'pexRouge' ? 0xc0392b : n === 'pexBleu' ? 0x2f6fd6 : 0xf3f2ee), roughness: .45 })));
        return [matsPEX[n], R.sec.G];
      }
      return [R.mats.pipe, R.sec.A];
    }

    /* ---------- construction d'une pièce ---------- */
    function dansLePlan(p) {
      if (p.type === 'tuyau') return Math.abs(p.a[2]) < 1 && Math.abs(p.b[2]) < 1;
      var z = q.rot(p.quat, [0, 0, 1]); return Math.abs(Math.abs(z[2]) - 1) < 1e-3 && Math.abs(p.pos[2]) < 1;
    }
    function sansCoupe(g) {   // faces de coupe d'une pièce hors du plan z = 0 : on les retire (elles seraient fausses)
      var aRetirer = [];
      g.traverse(function (o) { if (o.isGroup && o.children.length && o.children.some(function (c) { return c.isLineSegments && c.material === R.mats.secEdge; })) aRetirer.push(o); });
      g.traverse(function (o) { if (o.userData && o.userData.coupe) aRetirer.push(o); });
      aRetirer.forEach(function (o) { R.liberer(o); });
    }
    function generique(e, g) {   // repli : emboîtures + corps (si la fonction de construction est inconnue)
      var mats = e.materiau === 'cuivre' ? matTuyau({ materiau: 'cuivre' }) : e.materiau === 'PVC-BNQ' ? [R.mats.pvc, R.sec.V] : [R.mats.fit, R.sec.B];
      var gp = R.part(e.nom, g);
      e.ports.forEach(function (p) {
        var sp = specTuyau(e.materiau, p.dn), J = pt(p.pos), bouche = pt(p.bouche || p.pos);
        F.pipeRun(new THREE.LineCurve3(V(0, 0, 0), J.lengthSq() > 1e-6 ? J : V(1e-3, 0, 0)), sp, gp, { mat: mats[0], sec: mats[1], segs: 2 });
        if (O.estFemelle(p.raccord) && bouche.distanceTo(J) > 1e-3) F.hub(J, V(p.dir[0], p.dir[1], p.dir[2]), sp, gp);
      });
      return {};
    }
    var APPAREILS = { lavabo: 1, toilette: 1, evierCuisine: 1, baignoire: 1, receveurDouche: 1, bacALaver: 1, colonneLaveuse: 1, avaloirSol: 1, urinoir: 1, evierLaveVaisselle: 1, chauffeEau: 1, vidoir: 1 };
    function construireRaccord(p, e, g) {
      var c = e.construire, fn = c.fonction, prm = c.params || {};
      try {
        if (c.source === 'fittings') return F.reseau({ unite: 'mm', pieces: [Object.assign({ type: fn }, prm)] }, { par: g }).liste[0] || {};
        if (c.source === 'raccords' && RAC) return RAC.construire(fn, prm, { par: g, nom: e.nom });
        if (APPAREILS[fn]) return F.reseau({ unite: 'mm', pieces: [Object.assign({ type: fn, x: 0, y: 0 }, prm)] }, { par: g }).liste[0] || {};
      } catch (err) { console.warn('Construction de ' + e.id + ' : ' + err.message + ' — dessin simplifié'); }
      return generique(e, g);
    }
    function construire(p) {
      var g = R.groupe(); g.userData.pieceId = p.id; var h = null;
      if (p.type === 'tuyau') {
        var e = p.ref ? cat.get(p.ref) : null, L = v.dist(p.a, p.b);
        if (e && e.construire.source === 'raccords' && RAC && L > .5) {
          var u = v.norm(v.sub(p.b, p.a)), Q = q.entre([1, 0, 0], u), mid = v.lerp(p.a, p.b, .5);
          g.position.copy(pt(mid)); g.quaternion.set(Q[0], Q[1], Q[2], Q[3]);
          try { RAC.construire(e.construire.fonction, Object.assign({}, e.construire.params, { longueur: L }), { par: g, nom: 'Tuyau ' + p.materiau + ' ' + O.dnTxt(p.dn) }); }
          catch (err) { console.warn(err.message); }
        } else if (p.materiau === 'cuivre' || p.materiau === 'PEX') {
          var u2 = v.norm(v.sub(p.b, p.a)), Q2 = q.entre([1, 0, 0], u2), m2 = v.lerp(p.a, p.b, .5);
          g.position.copy(pt(m2)); g.quaternion.set(Q2[0], Q2[1], Q2[2], Q2[3]);
          var ok = false;
          if (RAC) try { RAC.construire('tuyau', { cle: (p.materiau === 'cuivre' ? 'CU:' : 'PEX:') + p.dn, longueur: L, mat: p.materiau === 'PEX' ? 'pexBlanc' : undefined }, { par: g, nom: 'Tuyau ' + p.materiau + ' ' + O.dnTxt(p.dn) }); ok = true; } catch (err2) { /* repli */ }
          if (!ok) { var mt = matTuyau(p); F.tuyau(V(-L / 2 / U, 0, 0), V(L / 2 / U, 0, 0), specTuyau(p.materiau, p.dn), { mat: mt[0], sec: mt[1], par: g, nom: 'Tuyau ' + p.materiau }); }
        } else {
          var m = matTuyau(p), sp = specTuyau(p.materiau, p.dn);
          F.tuyau(pt(p.a), pt(p.b), sp, { mat: m[0], sec: m[1], par: g, nom: 'Tuyau ' + p.materiau + ' ' + O.dnTxt(p.dn) });
        }
      } else {
        var en = cat.get(p.ref);
        g.position.copy(pt(p.pos)); g.quaternion.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);
        if (en) h = construireRaccord(p, en, g);
        else { var bx = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), R.mats.metal); g.add(bx); }
      }
      if (!dansLePlan(p)) sansCoupe(g);
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
      poignees[p.id] = h;
      return g;
    }

    /* ---------- synchronisation avec le modèle ---------- */
    D.sync = function (M) {
      var vus = {};
      M.pieces.forEach(function (p) {
        var cle = JSON.stringify(p); vus[p.id] = 1;
        if (objets[p.id] && objets[p.id].cle === cle) return;
        if (objets[p.id]) R.liberer(objets[p.id].g);
        objets[p.id] = { g: construire(p), cle: cle };
      });
      Object.keys(objets).forEach(function (id) { if (!vus[id]) { R.liberer(objets[id].g); delete objets[id]; delete poignees[id]; } });
      // sol (grille CAD) sous le point le plus bas
      var b = M.boite(), y = b ? Math.min(0, Math.floor((b.min[1] - 60) / 100) * 100) : 0;
      if (y !== solY) { if (solG) R.liberer(solG); solG = R.groupe(); F.sol(y / U, { par: solG }); solY = y; }
      R.majOmbres();
    };

    /* ---------- étiquettes et mises en évidence ---------- */
    function viderMarques() {
      etiquettes.forEach(function (l) { l.retirer(); }); etiquettes = [];
      surl.forEach(function (s) { R.liberer(s.g); if (s.lab) s.lab.retirer(); }); surl = [];
      boites.forEach(function (b) { R.liberer(b); }); boites = [];
    }
    function boite(id, coul) {
      var o = objets[id]; if (!o) return;
      var bh = new THREE.BoxHelper(o.g, coul); bh.material.depthTest = false; bh.material.transparent = true; bh.material.opacity = .9; bh.renderOrder = 30;
      R.root.add(bh); boites.push(bh);
    }
    /* axe d'une pièce (pour le surlignage) : tuyau a→b, raccord port → centre → port */
    function axe(M, id) {
      var p = M.piece(id); if (!p) return [];
      if (p.type === 'tuyau') return [p.a, p.b];
      var l = M.ports(id); if (!l.length) return [p.pos, v.add(p.pos, [1, 0, 0])];
      var r = []; l.forEach(function (x, i) { if (i) r.push(p.pos); r.push(x.pos); }); if (r.length === 1) r.push(p.pos); return r;
    }
    /* marques(M, {sel, defauts, cotes}) */
    D.marques = function (M, o) {
      viderMarques(); o = o || {};
      M.pieces.forEach(function (p) {
        if (p.type !== 'tuyau') return;
        var L = v.dist(p.a, p.b), mid = v.lerp(p.a, p.b, .5), u = v.norm(v.sub(p.b, p.a));
        if (L > 260 && o.dn !== false) etiquettes.push(R.diametre(O.dnTxt(p.dn), [mid[0] / U, mid[1] / U, mid[2] / U]));
        if ((p.usage === 'evacuation' || p.usage === 'egout') && Math.abs(u[1]) < .3 && L > 120 && o.cotes !== false) {
          var pente = M.pente(p), chute = pente === null ? 0 : pente * Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]);
          var t = 'Pente ' + O.penteTxt(pente || 0) + ' · chute ' + Math.round(chute) + ' mm';
          etiquettes.push(R.etiquette(t, [mid[0] / U, mid[1] / U - .9, mid[2] / U], { classe: 'dim', tag: 'cotes' }));
        }
      });
      (o.defauts || []).slice(0, 8).forEach(function (d) {
        d.ids.forEach(function (id, i) {
          var pts = axe(M, id).map(function (x) { return [x[0] / U, x[1] / U, x[2] / U]; }); if (pts.length < 2) return;
          surl.push(R.surligner(pts, 'mal', i === 0 ? { texte: 'Art. ' + d.article.replace(/^Tableau /, 'tableau ') + ' — ' + d.titre, tag: 'defauts' } : { tag: 'defauts' }));
        });
      });
      if (o.sel) { boite(o.sel, 0xEB6A22); }
      if (o.selPort) { /* le point lui-même est mis en évidence */ }
      R.filtreEtiquettes(null);
    };

    /* ---------- points des sorties libres ---------- */
    var points = {}, listePoints = [];
    D.points = function (M, etat) {
      etat = etat || {};
      var libres = M.libres(), garde = {};
      libres.forEach(function (p) {
        var k = p.piece + ':' + p.nom; garde[k] = 1;
        var el = points[k];
        if (!el) {
          el = document.createElement('button'); el.type = 'button'; el.className = 'pt'; el.dataset.piece = p.piece; el.dataset.port = p.nom;
          calque.appendChild(el); points[k] = el;
        }
        el._p = v.mul(p.bouche || p.pos, 1 / U);
        el.title = 'Sortie libre ' + O.dnTxt(p.dn) + ' ' + p.materiau + ' (' + p.raccord + ')' + (p.usage === 'alimentation' ? ' — alimentation' : '');
        el.setAttribute('aria-label', el.title);
        el.className = 'pt' + (p.usage === 'alimentation' ? ' alim' : '') + (etat.sel === k ? ' choisi' : '') + (etat.cible === k ? ' cible' : '') +
          (etat.sel === k && etat.compat ? ' ' + etat.compat : '');
      });
      Object.keys(points).forEach(function (k) { if (!garde[k]) { points[k].remove(); delete points[k]; } });
      listePoints = Object.keys(points).map(function (k) { return points[k]; });
    };
    D.pointEl = function (k) { return points[k] || null; };
    /* marque « + » : l'endroit touché sur un tuyau, où l'embranchement sera posé (null = l'enlever) */
    var coupeEl = null;
    D.marqueCoupe = function (p, action) {
      if (!p) { if (coupeEl) coupeEl.hidden = true; return; }
      if (!coupeEl) {
        coupeEl = document.createElement('button'); coupeEl.type = 'button'; coupeEl.className = 'coupe-pt'; coupeEl.textContent = '+';
        coupeEl.title = 'Ajouter un embranchement ici'; coupeEl.setAttribute('aria-label', coupeEl.title);
        coupeEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        coupeEl.addEventListener('click', function (e) { e.stopPropagation(); if (coupeEl._action) coupeEl._action(); });
        calque.appendChild(coupeEl);
      }
      coupeEl._p = v.mul(p, 1 / U); coupeEl._action = action; coupeEl.hidden = false; D.placerPoints();
    };
    var vp = new THREE.Vector3();
    D.ecran = function (p) {   // p en mm → [x, y] px dans la vue
      vp.set(p[0] / U, p[1] / U, p[2] / U).project(R.cam);
      return [(vp.x + 1) / 2 * fig.clientWidth, (1 - vp.y) / 2 * fig.clientHeight];
    };
    D.placerPoints = function () {
      var W = fig.clientWidth, H = fig.clientHeight;
      if (coupeEl && !coupeEl.hidden) { vp.set(coupeEl._p[0], coupeEl._p[1], coupeEl._p[2]).project(R.cam); coupeEl.style.transform = 'translate(' + ((vp.x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - vp.y) / 2 * H).toFixed(1) + 'px)'; }
      listePoints.forEach(function (el) {
        vp.set(el._p[0], el._p[1], el._p[2]).project(R.cam);
        var x = (vp.x + 1) / 2 * W, y = (1 - vp.y) / 2 * H, cache = x < -20 || y < -20 || x > W + 20 || y > H + 20 || (R.cut && el._p[2] > .05);
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        el.style.visibility = cache ? 'hidden' : '';
      });
    };
    D.pointProche = function (x, y, rayon, sauf) {
      var best = null, bd = rayon || 26;
      listePoints.forEach(function (el) {
        var k = el.dataset.piece + ':' + el.dataset.port; if (k === sauf) return;
        vp.set(el._p[0], el._p[1], el._p[2]).project(R.cam);
        var d = Math.hypot((vp.x + 1) / 2 * fig.clientWidth - x, (1 - vp.y) / 2 * fig.clientHeight - y);
        if (d < bd) { bd = d; best = { piece: el.dataset.piece, port: el.dataset.port }; }
      });
      return best;
    };

    /* ---------- choisir une pièce au clic ---------- */
    var ray = new THREE.Raycaster(), mp = new THREE.Vector2();
    D.piocher = function (x, y) {
      mp.set(x / fig.clientWidth * 2 - 1, -y / fig.clientHeight * 2 + 1); ray.setFromCamera(mp, R.cam);
      var gs = Object.keys(objets).map(function (k) { return objets[k].g; });
      var h = ray.intersectObjects(gs, true).filter(function (h) { return h.object.isMesh && (!R.cut || h.point.z < .03); })[0];
      var o = h && h.object; while (o && !o.userData.pieceId) o = o.parent;
      return o ? o.userData.pieceId : null;
    };
    /* point (mm) sous le curseur sur le plan horizontal y = h (mm) ; null si le regard ne coupe pas le plan */
    D.surPlan = function (x, y, h) {
      mp.set(x / fig.clientWidth * 2 - 1, -y / fig.clientHeight * 2 + 1); ray.setFromCamera(mp, R.cam);
      var o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.y) < 1e-4) return null;
      var t = (h / U - o.y) / d.y; if (t <= 0) return null;
      return [Math.round((o.x + d.x * t) * U), h, Math.round((o.z + d.z * t) * U)];
    };
    /* point sous le curseur sur la droite (p0, dir) : longueur (mm) le long de l'axe */
    D.longueurSurAxe = function (p0, dir, x, y) {
      var s = D.ecran(p0), e = D.ecran(v.add(p0, v.mul(dir, 1000))), dx = e[0] - s[0], dy = e[1] - s[1], l2 = dx * dx + dy * dy;
      if (l2 < 400) return Math.max(0, (s[1] - y) * 1000 / 150 * (dir[1] < 0 ? -1 : 1));   // axe vers l'observateur : glisser vers le haut
      return ((x - s[0]) * dx + (y - s[1]) * dy) / l2 * 1000;
    };

    /* ---------- aperçu du tuyau qu'on tire ---------- */
    var apercu = null, labApercu = null;
    D.apercu = function (a, b, dn, mat, coul) {
      if (!a) { if (apercu) { R.liberer(apercu); apercu = null; } if (labApercu) { labApercu.style.display = 'none'; } return; }
      if (apercu) R.liberer(apercu);
      var A0 = pt(a), B0 = pt(b), L = A0.distanceTo(B0); if (L < 1e-3) return;
      var r = O.dimMm(mat, dn).de / 2 / U, geo = new THREE.CylinderGeometry(r, r, L, 24, 1, true);
      var mt = new THREE.MeshBasicMaterial({ color: coul || 0xEB6A22, transparent: true, opacity: .55, depthTest: false });
      apercu = new THREE.Mesh(geo, mt); apercu.renderOrder = 40;
      apercu.position.copy(A0.clone().add(B0).multiplyScalar(.5)); apercu.quaternion.setFromUnitVectors(V(0, 1, 0), B0.clone().sub(A0).normalize());
      R.root.add(apercu);
    };
    D.labelApercu = function (texte, x, y) {
      if (!labApercu) { labApercu = document.createElement('div'); labApercu.className = 'lab val apercu'; fig.appendChild(labApercu); }
      if (!texte) { labApercu.style.display = 'none'; return; }
      labApercu.textContent = texte; labApercu.style.display = 'block'; labApercu.style.left = x + 'px'; labApercu.style.top = (y - 34) + 'px';
    };

    /* ---------- cadrage ---------- */
    D.cadrer = function (M, instant) {
      var b = M.boite(); if (!b) { R.vues({ ensemble: { label: 'Vue', boite: [-20, -4, 20, 20] } }); R.goView('ensemble', instant); return; }
      var x0 = b.min[0] / U, x1 = b.max[0] / U, y0 = b.min[1] / U, y1 = b.max[1] / U, dz = Math.max(2, (b.max[2] - b.min[2]) / U / 2);
      R.vues({ ensemble: { label: "Vue d'ensemble", boite: [x0, y0, x1, y1], marge: .18, profondeur: dz } });
      R.goView('ensemble', instant);
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; R.ombres(cx, cy, Math.max(30, (x1 - x0), (y1 - y0)));
    };
    D.centrerSur = function (M, id) {
      var p = M.piece(id); if (!p) return; var c = p.type === 'tuyau' ? v.lerp(p.a, p.b, .5) : p.pos;
      R.recentrer(pt(c), R.cam.zoom);
    };
    /* reinit(M) : vide toute la scène (R.clear : eau, particules, crochets) et redessine le montage */
    D.reinit = function (M) {
      R.clear();
      Object.keys(objets).forEach(function (k) { delete objets[k]; }); Object.keys(poignees).forEach(function (k) { delete poignees[k]; });
      etiquettes = []; surl = []; boites = []; solY = null; solG = null; apercu = null; matsPEX = {};
      try { if (A.raccords && A.raccords.creer) RAC = A.raccords.creer(R); } catch (e) { RAC = null; }
      D.sync(M);
    };
    /* assurerVisible(M, id) : si une sortie libre de la pièce est hors de la vue (ou sous la barre d'outils), recadrer */
    D.assurerVisible = function (M, id) {
      var W = fig.clientWidth, H = fig.clientHeight, ports = M.ports(id).filter(function (p) { return !M.voisin(id, p.nom); });
      var p = M.piece(id); if (!p) return;
      var pts = ports.map(function (x) { return x.bouche || x.pos; }); pts.push(p.type === 'tuyau' ? p.b : p.pos);
      var dehors = pts.some(function (x) { var e = D.ecran(x); return e[0] < 40 || e[1] < 50 || e[0] > W - 40 || e[1] > H - 90; });
      if (dehors) D.cadrer(M);
    };
    D.poignee = function (id) { return poignees[id] || null; };
    D.objet = function (id) { return objets[id] ? objets[id].g : null; };
    return D;
  }

  A.rendu = Object.freeze({ creer: creer });
})(Atelier);
