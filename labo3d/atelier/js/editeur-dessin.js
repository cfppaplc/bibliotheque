/* =====================================================================
   Atelier 3D — « Dessiner en iso » : on trace des lignes sur une grille isométrique (comme sur papier iso),
   en partant des appareils déjà posés ; l'Atelier en fait des tuyaux ABS (évacuation et ventilation)
   et choisit lui-même les raccords : coudes 90° (grand rayon au pied de colonne), té sanitaire,
   combinaison Y + 45°, té de ventilation, bagues de réduction, pente de 1/50.
   8 déc. : on part de n'importe où (même sans appareil), le tracé se corrige tout seul (direction permise la plus proche,
   coude ou bout droit ajouté) et « Terminé » ferme toujours : ce qui n'est pas encore faisable reste en traits pointillés.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, q = O.q;
  var C30 = Math.cos(Math.PI / 6), PAS = 50.8, MIN_TRAIT = 100, MIN_V = 200, PENTE = 1 / 50;
  var AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  var NOM_DIR = { '1,0,0': 'vers la droite', '-1,0,0': 'vers la gauche', '0,1,0': 'vers le haut', '0,-1,0': 'vers le bas', '0,0,1': 'vers l\'avant', '0,0,-1': 'vers le mur' };
  var TAILLES = [1.25, 1.5, 2, 3, 4], BAGUES = [[2, 1.5], [3, 2], [3, 1.5], [4, 3], [4, 2], [1.5, 1.25]];
  function sl(d) { return String(d); }   // 1.5 → « 1.5 » (ids de la banque)
  function proj(p) { return [(p[0] - p[2]) * C30, -p[1] + (p[0] + p[2]) * .5]; }   // mm → papier (mm), +x à droite, +z à gauche
  function cle(d) { return d.map(function (x) { return Math.round(x) || 0; }).join(','); }
  function axeDe(d) { return Math.abs(d[0]) > .5 ? 0 : Math.abs(d[1]) > .5 ? 1 : 2; }
  function neg(d) { return [-d[0], -d[1], -d[2]]; }
  function egal(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
  var DIAG = []; [[0, 1], [0, 2], [1, 2]].forEach(function (pr) { [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (sg) { var d = [0, 0, 0]; d[pr[0]] = sg[0] * Math.SQRT1_2; d[pr[1]] = sg[1] * Math.SQRT1_2; DIAG.push(d); }); });
  function nomDir(d) {
    var c = cle(d); if (NOM_DIR[c] && Math.abs(Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) - 1) < .01) return NOM_DIR[c];
    var p = []; if (d[1] > .1) p.push('vers le haut'); if (d[1] < -.1) p.push('vers le bas'); if (d[0] > .1) p.push('vers la droite'); if (d[0] < -.1) p.push('vers la gauche'); if (d[2] > .1) p.push('vers l\'avant'); if (d[2] < -.1) p.push('vers le mur');
    return 'à 45° ' + p.join(' et ');
  }
  function estV(d) { return Math.abs(d[1]) > .99; }
  function estH(d) { return Math.abs(d[1]) < .01; }
  function estAxe(d) { return Math.max(Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2])) > .99; }
  function ventDn(d) { return d <= 1.5 ? Math.max(1.25, d) : d >= 4 ? 2 : 1.5; }

  /* ---------- le dessin : nœuds (position provisoire en mm, ancre = sortie d'une pièce) et traits ---------- */
  function creerDessin() { return { n: [], e: [], seq: 1 }; }
  function noeud(G, id) { for (var i = 0; i < G.n.length; i++) if (G.n[i].id === id) return G.n[i]; return null; }
  function traitsDe(G, id) { return G.e.filter(function (e) { return e.a === id || e.b === id; }); }
  /* direction sortante (unitaire, sur un axe) du trait e vu depuis le nœud id */
  function sortante(e, id) { return e.a === id ? e.d : neg(e.d); }
  function autre(e, id) { return e.a === id ? e.b : e.a; }

  /* ---------- règles : un ensemble de directions à un nœud est-il faisable avec un raccord ? ---------- */
  function directionsOk(dirs) {
    for (var i = 0; i < dirs.length; i++) for (var j = i + 1; j < dirs.length; j++) if (v.dot(dirs[i], dirs[j]) > .99) return 'deux traits dans la même direction se superposent';
    if (dirs.length > 3) return 'quatre branches au même point : aucun raccord d\'évacuation ne fait ça (fais deux raccords séparés)';
    if (dirs.length === 2) {
      var c = v.dot(dirs[0], dirs[1]);
      if (Math.abs(c - .7071) < .02) return 'le trait revient en arrière à 135° : un coude 45° ne tourne que de 45°';
      if (!(c < -.99 || Math.abs(c) < .02 || Math.abs(c + .7071) < .02)) return 'cet angle ne se fait avec aucun coude (seulement 45° ou 90°)';
    }
    if (dirs.length === 3) {
      var run = null;
      for (var a = 0; a < 3 && !run; a++) for (var b = a + 1; b < 3; b++) if (v.dot(dirs[a], dirs[b]) < -.99) { run = [a, b]; break; }
      if (!run) return 'trois directions en coin : aucun té ne fait ça (le té a deux sorties alignées et une branche)';
      var cb = Math.abs(v.dot(dirs[3 - run[0] - run[1]], dirs[run[0]]));
      if (!(cb < .02 || Math.abs(cb - .7071) < .02)) return 'la branche n\'arrive ni d\'équerre (té) ni à 45° (Y)';
    }
    return null;
  }

  /* ---------- analyse du dessin : sortie, chemins de l'eau, évents, diamètres ---------- */
  function analyser(G, ctx, Y) {
    var err = [], yOf = function (n) { return Y ? Y[n.id] : n.p[1]; };
    var ends = G.n.filter(function (n) { return traitsDe(G, n.id).length === 1; });
    var sources = G.n.filter(function (n) { return n.ancre && n.ancre.source; });
    var libres = ends.filter(function (n) { return !n.ancre || !n.ancre.source; });
    /* 8 déc. : tracé sans appareil = on décide tout seul. Bouts de tuyau qui regardent en haut seulement : c'est un évent.
       Sinon : évacuation, l'eau va du bout le plus haut vers le bout le plus bas. */
    var libre = false, ventSeul = false, dnS = {}, deS = {}, ancs = G.n.filter(function (n) { return n.ancre; });
    sources.forEach(function (s) { dnS[s.id] = s.ancre.dn; deS[s.id] = s.ancre.de; });
    var dnLibre = Math.max.apply(null, [1.5].concat(ancs.map(function (n) { return n.ancre.dn || 0; })));
    if (!sources.length) {
      if (ancs.length && ancs.every(function (n) { return n.ancre.dir[1] > .5; })) ventSeul = true;
      else {
        libre = true;
        sources = ancs.filter(function (n) { return n.ancre.dir[1] <= .5; });
        sources.forEach(function (s) { dnS[s.id] = s.ancre.dn; deS[s.id] = s.ancre.de; });
        libres = ends.filter(function (n) { return sources.indexOf(n) < 0; });
      }
    }
    if (ventSeul) libres = ancs;
    if (!libres.length || (libre && !sources.length && libres.length < 2)) return { err: ['Il manque la sortie : ajoute un trait qui descend vers l\'égout et laisse son bout libre.'] };
    var sortie = libres.reduce(function (m, n) { return (libre ? yOf(n) < yOf(m) + 1 : yOf(n) < yOf(m) - 1) ? n : m; }, libres[0]);
    function descendVers(s) {   // l'eau peut-elle aller de s à la sortie sans monter ?
      var vu = {}, file = [s.id]; vu[s.id] = 1;
      while (file.length) { var c = file.shift(); if (c === sortie.id) return true; traitsDe(G, c).forEach(function (e) { var m = autre(e, c); if (sortante(e, c)[1] > .1 || vu[m]) return; vu[m] = 1; file.push(m); }); }
      return false;
    }
    if (libre && !sources.length) {
      var cand = libres.filter(function (n) { return n !== sortie && sortante(traitsDe(G, n.id)[0], n.id)[1] > -.99 && descendVers(n); });
      if (!cand.length) {   // que des bouts verticaux : le plus haut est le départ de l'eau
        var hautN = libres.filter(function (n) { return n !== sortie; }).reduce(function (m, n) { return !m || yOf(n) > yOf(m) + 1 ? n : m; }, null);
        if (hautN && descendVers(hautN)) cand = [hautN];
      }
      if (!cand.length) return { err: ['Ce tracé remonte : l\'eau ne peut pas s\'en aller. Fais-le descendre ou rester à plat.'] };
      sources = cand; sources.forEach(function (s) { dnS[s.id] = dnLibre; deS[s.id] = 'de ce bout'; });
    }
    // chemin de l'eau : de chaque appareil jusqu'à la sortie sans jamais monter
    var mouille = {}, suiv = {};
    sources.forEach(function (s) {
      var prev = {}, vu = {}, file = [s.id]; vu[s.id] = 1;
      while (file.length) {
        var c = file.shift(); if (c === sortie.id) break;
        traitsDe(G, c).forEach(function (e) {
          var d = sortante(e, c), m = autre(e, c); if (d[1] > .1 || vu[m]) return;
          var nm = noeud(G, m); if (((nm.ancre && nm.ancre.source) || (libre && sources.indexOf(nm) >= 0)) && m !== sortie.id) return;
          vu[m] = 1; prev[m] = { de: c, e: e }; file.push(m);
        });
      }
      if (!vu[sortie.id]) { err.push('L\'eau ' + deS[s.id] + ' n\'a pas encore de sortie : ajoute un trait qui descend ou qui reste à plat.'); return; }
      for (var x = sortie.id; x !== s.id; x = prev[x].de) {
        var p = prev[x], w = mouille[p.e.id];
        if (w && w.de !== p.de) err.push('L\'eau passerait dans les deux sens dans un même tuyau.');
        mouille[p.e.id] = { de: p.de, a: x, src: (w ? w.src : []).concat([s]) };
        if (suiv[p.de] && suiv[p.de] !== p.e.id) err.push('L\'eau aurait deux chemins à partir d\'un même point : un seul départ par raccord.');
        suiv[p.de] = p.e.id;
      }
    });
    // diamètres : évacuation = plus gros appareil en amont ; ventilation = prolongement ou demi-diamètre (min. 1-1/4)
    var dn = {};
    G.e.forEach(function (e) { var w = mouille[e.id]; if (w) dn[e.id] = Math.max.apply(null, w.src.map(function (s) { return dnS[s.id]; })); });
    G.e.forEach(function (e) { if (mouille[e.id]) return; [e.a, e.b].forEach(function (nid) { var nn = noeud(G, nid); if (nn.ancre && nn.ancre.dn && !(dn[e.id] >= nn.ancre.dn)) dn[e.id] = nn.ancre.dn; }); });   // 8 déc. : un évent garde le diamètre du bout d'où il part
    for (var it = 0; it < 6; it++) G.e.forEach(function (e) {
      if (mouille[e.id]) return;
      [e.a, e.b].forEach(function (nid) {
        traitsDe(G, nid).forEach(function (f) {
          if (f === e || !dn[f.id]) return;
          var droit = cle(sortante(f, nid)) === cle(neg(sortante(e, nid))), deg = traitsDe(G, nid).length;
          var c = (droit || deg === 2) ? dn[f.id] : ventDn(dn[f.id]);
          if (!dn[e.id] || c > dn[e.id]) dn[e.id] = c;
        });
      });
    });
    G.e.forEach(function (e) { if (!dn[e.id]) dn[e.id] = 1.5; });
    // une colonne (traits verticaux alignés, prolongement en évent compris) garde le même diamètre sur toute sa hauteur
    var parC = {}; G.e.forEach(function (e) { parC[e.id] = e.id; });
    function fc(x) { while (parC[x] !== x) x = parC[x] = parC[parC[x]]; return x; }
    G.n.forEach(function (n) {
      var vs = traitsDe(G, n.id).filter(function (e) { return estV(e.d); });
      if (vs.length === 2 && cle(sortante(vs[0], n.id)) === cle(neg(sortante(vs[1], n.id)))) parC[fc(vs[0].id)] = fc(vs[1].id);
    });
    var maxC = {}; G.e.forEach(function (e) { if (estV(e.d)) maxC[fc(e.id)] = Math.max(maxC[fc(e.id)] || 0, dn[e.id]); });
    G.e.forEach(function (e) { if (estV(e.d)) dn[e.id] = maxC[fc(e.id)]; });
    G.e.forEach(function (e) {   // pas d'évent couché sur un drain horizontal ni d'évent qui descend d'un drain
      if (mouille[e.id]) return;
      [e.a, e.b].forEach(function (nid) {
        var d = sortante(e, nid), wet = traitsDe(G, nid).filter(function (f) { return mouille[f.id]; });
        if (!wet.length) return;
        if (d[1] < -.1) err.push('Un évent ne peut pas partir vers le bas d\'un tuyau d\'évacuation.');
        else if (d[1] < .1 && wet.every(function (f) { return estH(f.d); })) err.push('Un évent doit partir vers le haut d\'un drain horizontal, pas à plat.');
      });
    });
    return { err: err, sortie: sortie, mouille: mouille, dn: dn, libre: libre, ventSeul: ventSeul, dnLibre: dnLibre };
  }

  /* ---------- géométrie : positions réelles (x, z exacts ; y avec la pente) ---------- */
  function resoudre(G, ctx, an) {
    var err = [], X = {}, Z = {}, Y = {}, depl = {};   // depl[composante] = [dx, 0, dz]
    function groupe(k) {
      var par = {}; G.n.forEach(function (n) { par[n.id] = n.id; });
      function f(x) { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }
      G.e.forEach(function (e) { if (Math.abs(e.d[k]) < .01) par[f(e.a)] = f(e.b); });
      return f;
    }
    [0, 2].forEach(function (k) {
      var f = groupe(k), val = {}, file = [];
      G.n.forEach(function (n) {   // ancres : la pièce garde sa place si elle est déjà fixée, sinon elle se déplacera
        if (!n.ancre) return; var g = f(n.id), c = n.ancre.comp;
        if (val[g] !== undefined) return;
        if (depl[c] && depl[c][k] !== undefined) { val[g] = n.ancre.pos[k] + depl[c][k]; file.push(g); }
        else if (!file.length) { depl[c] = depl[c] || [0, 0, 0]; depl[c][k] = 0; val[g] = n.ancre.pos[k]; file.push(g); }
      });
      if (!file.length && G.n.length) { var g0 = f(G.n[0].id); val[g0] = G.n[0].p[k]; file.push(g0); }
      while (file.length || G.n.some(function (n) { return val[f(n.id)] === undefined; })) {
        if (!file.length) { var nn = G.n.filter(function (n) { return val[f(n.id)] === undefined; })[0]; val[f(nn.id)] = nn.p[k]; file.push(f(nn.id)); }
        var g = file.shift();
        G.n.forEach(function (n) {   // ancres d'autres pièces dans ce groupe : la pièce se déplace pour s'aligner
          if (f(n.id) !== g || !n.ancre) return; var c = n.ancre.comp; depl[c] = depl[c] || [0, 0, 0];
          if (depl[c][k] === undefined || depl[c].fixe !== true) { if (depl[c][k] === undefined) depl[c][k] = val[g] - n.ancre.pos[k]; }
          if (Math.abs(n.ancre.pos[k] + depl[c][k] - val[g]) > 2) err.push(n.ancre.nomPiece + ' ne peut pas s\'aligner sur le dessin : déplace-le ou change le tracé.');
        });
        G.e.forEach(function (e) {
          if (Math.abs(e.d[k]) < .01) return; var ga = f(e.a), gb = f(e.b);
          if (ga === g && val[gb] === undefined) { val[gb] = val[g] + (noeud(G, e.b).p[k] - noeud(G, e.a).p[k]); file.push(gb); }
          else if (gb === g && val[ga] === undefined) { val[ga] = val[g] - (noeud(G, e.b).p[k] - noeud(G, e.a).p[k]); file.push(ga); }
        });
      }
      G.n.forEach(function (n) { (k === 0 ? X : Z)[n.id] = val[f(n.id)]; });
    });
    G.n.forEach(function (n) { if (n.ancre) { var c = depl[n.ancre.comp] || [0, 0, 0]; depl[n.ancre.comp] = [c[0] || 0, 0, c[2] || 0]; } });
    G.e.forEach(function (e) {   // les longueurs dessinées peuvent changer, pas le sens
      [0, 2].forEach(function (k) {
      if (Math.abs(e.d[k]) < .01) return; var T = k === 0 ? X : Z, dl = (T[e.b] - T[e.a]) * Math.sign(e.d[k]) / Math.abs(e.d[k]);
      if (dl < MIN_TRAIT - 1) err.push('Un trait ' + nomDir(e.d) + ' devient ' + (dl < 0 ? 'inversé' : 'trop court (' + O.piPo(Math.max(0, dl)) + ')') + ' une fois les appareils alignés : allonge-le ou change le tracé.');
      });
      if (Math.abs(e.d[0]) > .01 && Math.abs(e.d[2]) > .01 && Math.abs(Math.abs(X[e.b] - X[e.a]) - Math.abs(Z[e.b] - Z[e.a])) > 3) err.push('Un trait à 45° ne tombe plus à 45° une fois les appareils alignés : change le tracé ou déplace l\'appareil.');
    });
    // hauteurs : l'eau descend ; 1/50 sur les horizontaux, les verticaux s'allongent au besoin
    var M = an.mouille, entrants = {}, ordre = [], deg = {};
    G.n.forEach(function (n) { entrants[n.id] = []; deg[n.id] = 0; });
    Object.keys(M).forEach(function (eid) { var w = M[eid]; entrants[w.a].push(eid); deg[w.a]++; });
    var pret = G.n.filter(function (n) { return deg[n.id] === 0; }).map(function (n) { return n.id; });
    var sortants = {}; Object.keys(M).forEach(function (eid) { (sortants[M[eid].de] = sortants[M[eid].de] || []).push(eid); });
    while (pret.length) { var c0 = pret.shift(); ordre.push(c0); (sortants[c0] || []).forEach(function (eid) { if (--deg[M[eid].a] === 0) pret.push(M[eid].a); }); }
    var eDe = {}; G.e.forEach(function (e) { eDe[e.id] = e; });
    ordre.forEach(function (nid) {
      var n = noeud(G, nid);
      if (n.ancre) { Y[nid] = n.ancre.pos[1]; return; }
      if (!entrants[nid].length) { if (sortants[nid]) Y[nid] = n.p[1]; return; }   // 8 déc. : départ sans appareil = hauteur dessinée
      var hz = [], vt = [];
      entrants[nid].forEach(function (eid) {
        var e = eDe[eid], u = M[eid].de, L = Math.hypot(X[nid] - X[u], Z[nid] - Z[u]);
        if (estV(e.d)) vt.push([Y[u] - Math.abs(noeud(G, nid).p[1] - noeud(G, u).p[1]), Y[u] - MIN_V]);
        else if (estH(e.d)) hz.push(Y[u] - L * PENTE);
        else hz.push(Y[u] - L);   // 45° qui descend : la chute égale l'avancée
      });
      var y = hz.length ? Math.min.apply(null, hz) : Math.min.apply(null, vt.map(function (c) { return c[0]; }));
      vt.forEach(function (c) { y = Math.min(y, c[1]); });
      Y[nid] = Math.round(y * 10) / 10;
    });
    G.n.forEach(function (n) {   // 8 déc. : départ sans appareil : son premier tuyau prend juste la pente de 1/50
      var so = sortants[n.id]; if (n.ancre || entrants[n.id].length || !so || so.length !== 1) return;
      var e = eDe[so[0]], m = M[so[0]].a, L = Math.hypot(X[m] - X[n.id], Z[m] - Z[n.id]);
      if (estH(e.d)) Y[n.id] = Math.round((Y[m] + L * PENTE) * 10) / 10; else if (!estV(e.d)) Y[n.id] = Y[m] + L;
    });
    // évents : à plat entre eux (même hauteur), les verticaux prennent la longueur dessinée
    var par = {}; G.n.forEach(function (n) { par[n.id] = n.id; });
    function f(x) { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }
    G.e.forEach(function (e) { if (!M[e.id] && estH(e.d) && Y[e.a] === undefined && Y[e.b] === undefined) par[f(e.a)] = f(e.b); });
    G.e.forEach(function (e) { if (!M[e.id] && estH(e.d) && (Y[e.a] === undefined) !== (Y[e.b] === undefined)) { var fx = Y[e.a] === undefined ? e.a : e.b, ok = fx === e.a ? e.b : e.a; Y[fx] = Y[ok]; } });
    var gy = {}; G.n.forEach(function (n) { if (Y[n.id] !== undefined) gy[f(n.id)] = Math.max(gy[f(n.id)] === undefined ? -1e9 : gy[f(n.id)], Y[n.id]); });
    for (var tour = 0; tour < G.n.length + 2; tour++) {
      var change = false;
      G.e.forEach(function (e) {
        if (M[e.id] || estH(e.d)) return;
        var ya = Y[e.a] !== undefined ? Y[e.a] : gy[f(e.a)], yb = Y[e.b] !== undefined ? Y[e.b] : gy[f(e.b)];
        var dl = estV(e.d) ? noeud(G, e.b).p[1] - noeud(G, e.a).p[1] : Math.sign(e.d[1]) * Math.hypot(X[e.b] - X[e.a], Z[e.b] - Z[e.a]);
        if (ya !== undefined && yb === undefined) { gy[f(e.b)] = ya + dl; change = true; }
        else if (yb !== undefined && ya === undefined) { gy[f(e.a)] = yb - dl; change = true; }
      });
      G.e.forEach(function (e) { if (!M[e.id] && estH(e.d)) { [e.a, e.b].forEach(function (x) { if (Y[x] === undefined && gy[f(x)] !== undefined) { Y[x] = gy[f(x)]; change = true; } }); } });
      if (!change) break;
    }
    G.n.forEach(function (n) { if (Y[n.id] === undefined) Y[n.id] = gy[f(n.id)] !== undefined ? gy[f(n.id)] : n.p[1]; });
    G.e.forEach(function (e) {
      if (!estV(e.d)) { if (!estH(e.d) && Math.abs(Math.abs(Y[e.b] - Y[e.a]) - Math.hypot(X[e.b] - X[e.a], Z[e.b] - Z[e.a])) > 3) err.push('Un trait à 45° qui monte ou descend ne tombe plus à 45° avec les hauteurs réelles : allonge le vertical voisin.'); return; }
      var dl = (Y[e.b] - Y[e.a]) * e.d[1];
      if (dl < MIN_TRAIT - 1) err.push('Un trait vertical ' + nomDir(e.d) + ' devient ' + (dl < 0 ? 'inversé' : 'trop court') + ' avec les hauteurs réelles (pente de 1/50, sorties des appareils) : allonge-le.');
    });
    G.e.forEach(function (e) {
      if (!estH(e.d)) return; var L = Math.hypot(X[e.b] - X[e.a], Z[e.b] - Z[e.a]), dy = Math.abs(Y[e.b] - Y[e.a]);
      if (L > 1 && dy / L > .2) err.push('Un tuyau horizontal aurait une pente trop forte (' + Math.round(dy / L * 100) + ' %) : les hauteurs se contredisent ; allonge le vertical qui y mène.');
    });
    var P = {}; G.n.forEach(function (n) { P[n.id] = [X[n.id], Y[n.id], Z[n.id]]; });
    return { err: err, P: P, depl: depl };
  }

  /* ---------- raccords : choix et orientation ---------- */
  function rotDeux(l1, w1, l2, w2) {   // rotation qui amène l1 sur w1 et l2 (⟂) sur w2
    var Q1 = q.entre(l1, w1), l2p = q.rot(Q1, l2);
    var a2 = v.sub(l2p, v.mul(w1, v.dot(l2p, w1))), b2 = v.sub(w2, v.mul(w1, v.dot(w2, w1)));
    var ang = Math.atan2(v.dot(w1, v.cross(a2, b2)), v.dot(a2, b2));
    return q.norm(q.mul(q.axe(w1, ang), Q1));
  }
  function croisement(p1, d1, p2, d2) {   // point de la droite 1 le plus près de la droite 2
    var w = v.sub(p1, p2), a = v.dot(d1, d1), b = v.dot(d1, d2), c = v.dot(d2, d2), d = v.dot(d1, w), e = v.dot(d2, w), den = a * c - b * b;
    if (Math.abs(den) < 1e-9) return p1; var s = (b * e - c * d) / den; return v.add(p1, v.mul(d1, s));
  }
  function raccords(G, ctx, an, geo) {
    var cat = ctx.cat, err = [], pieces = [], bout = {};   // bout[eid + ':' + nid] = {pos, dn}
    function get(id) { return cat.get(id); }
    function teId(sorte, dn, dnb) {
      var pre = sorte === 'sanitaire' ? 'abs-te-sanitaire-' : sorte === 'combinaison' ? 'abs-combinaison-' : sorte === 'y' ? 'abs-y-' : 'abs-te-';
      for (var i = TAILLES.indexOf(dnb); i >= 0 && i < TAILLES.length && TAILLES[i] <= dn; i++) {
        var b = TAILLES[i], id = pre + sl(dn) + (b === dn ? '' : 'x' + sl(dn) + 'x' + sl(b));
        if (get(id)) return { id: id, dnb: b };
      }
      return null;
    }
    G.n.forEach(function (n) {
      var es = traitsDe(G, n.id), P = geo.P[n.id];
      if (n.ancre || es.length === 1) { es.forEach(function (e) { bout[e.id + ':' + n.id] = { pos: n.ancre ? v.add(n.ancre.pos, geo.depl[n.ancre.comp]) : P, dn: n.ancre ? n.ancre.dn : an.dn[e.id], libre: !n.ancre }; }); return; }
      var mo = an.mouille, ref = null, map = {}, nom = '';
      if (es.length === 2) {
        var d1 = sortante(es[0], n.id), d2 = sortante(es[1], n.id), dn = Math.max(an.dn[es[0].id], an.dn[es[1].id]), cs = v.dot(d1, d2);
        if (cs < -.99) { err.push('Point intermédiaire inutile.'); return; }
        if (Math.abs(cs + .7071) < .02) {
          ref = 'abs-coude-18-' + sl(dn); if (!get(ref)) { err.push('Pas de coude 45° ' + O.dnTxt(dn) + ' dans la banque.'); return; }
        } else {
          var rayon = 'court', w0 = mo[es[0].id], w1 = mo[es[1].id];
          if (w0 || w1) {
            var ein = (w0 && w0.a === n.id) ? es[0] : es[1], eout = ein === es[0] ? es[1] : es[0];
            var dIn = neg(sortante(ein, n.id)), dOut = sortante(eout, n.id);   // sens de l'eau
            rayon = (estH(dIn) && dOut[1] < -.5) ? 'court' : 'grand';
          }
          ref = 'abs-coude-14-' + rayon + '-' + sl(dn); if (!get(ref)) { err.push('Pas de coude ' + O.dnTxt(dn) + ' dans la banque.'); return; }
        }
        map.a = es[0]; map.b = es[1]; nom = 'coude';
      } else {
        var run = null, br = null;
        for (var i = 0; i < 3 && !run; i++) for (var j = i + 1; j < 3; j++) if (v.dot(sortante(es[i], n.id), sortante(es[j], n.id)) < -.99) { run = [es[i], es[j]]; br = es[3 - i - j]; break; }
        if (!run) { err.push('Coin à trois directions.'); return; }
        var dRun = sortante(run[0], n.id), vert = estV(dRun), bW = mo[br.id], bIn = bW && bW.a === n.id, dBr = sortante(br, n.id);
        var y45 = Math.abs(Math.abs(v.dot(dBr, dRun)) - .7071) < .02;
        var rW = run.filter(function (e) { return mo[e.id]; }), haut, bas, sorte;
        if (y45) {   // Y : la branche penche vers « haut » ; l'eau va vers « bas »
          haut = v.dot(dBr, sortante(run[0], n.id)) > 0 ? run[0] : run[1]; bas = haut === run[0] ? run[1] : run[0];
          if (mo[bas.id] && mo[bas.id].de !== n.id) { err.push('Le Y est à l\'envers : sa branche doit pencher dans le sens où l\'eau s\'en va.'); return; }
          if (bW && !bIn) { err.push('Un Y ne peut pas envoyer l\'eau dans sa branche : change le sens du trait.'); return; }
          sorte = 'y';
        } else {
          if (vert) { haut = sortante(run[0], n.id)[1] > 0 ? run[0] : run[1]; bas = haut === run[0] ? run[1] : run[0]; }
          else { var sortant = run.filter(function (e) { return mo[e.id] && mo[e.id].de === n.id; })[0]; bas = sortant || run[0]; haut = bas === run[0] ? run[1] : run[0]; }
          if (bW && !bIn) { err.push('Un té ne peut pas envoyer l\'eau dans sa branche : utilise un coude (ou change le sens du trait).'); return; }
          if (vert) sorte = bIn ? 'sanitaire' : 'ventilation';
          else sorte = bIn ? 'combinaison' : 'ventilation';
          if (vert && mo[bas.id] && mo[bas.id].de !== n.id) { err.push('L\'eau remonterait dans la colonne.'); return; }
        }
        void rW;
        var dnR = Math.max(an.dn[run[0].id], an.dn[run[1].id], an.dn[br.id]), dnB = an.dn[br.id], t = teId(sorte, dnR, dnB);
        if (!t && (sorte === 'combinaison' || sorte === 'y')) { var r2 = TAILLES.filter(function (x) { return x > dnR && teId(sorte, x, dnB); })[0]; if (r2) { dnR = r2; t = teId(sorte, r2, dnB); } }
        if (!t) { err.push('Pas de ' + (sorte === 'sanitaire' ? 'té sanitaire' : sorte === 'combinaison' ? 'combinaison Y + 45°' : sorte === 'y' ? 'Y' : 'té') + ' ' + O.dnTxt(dnR) + ' x ' + O.dnTxt(dnB) + ' dans la banque.'); return; }
        ref = t.id; map.haut = haut; map.bas = bas; map.branche = br; nom = sorte;
      }
      var ent = get(ref), pt = function (nm) { return ent.ports.filter(function (x) { return x.nom === nm; })[0]; };
      var k1 = nom === 'coude' ? 'a' : 'haut', k2 = nom === 'coude' ? 'b' : 'branche';
      var Q = rotDeux(pt(k1).dir, sortante(map[k1], n.id), pt(k2).dir, sortante(map[k2], n.id));
      var I = croisement([0, 0, 0], pt(k1).dir, pt(k2).pos, pt(k2).dir);
      if (nom === 'coude') I = croisement(pt('a').pos, pt('a').dir, pt('b').pos, pt('b').dir);
      var pos = v.sub(P, q.rot(Q, I));
      pieces.push({ ref: ref, pos: pos, quat: Q });
      Object.keys(map).forEach(function (nm) { var p = pt(nm); bout[map[nm].id + ':' + n.id] = { pos: v.add(pos, q.rot(Q, p.pos)), dir: q.rot(Q, p.dir), dn: O.dnNum(p.dn) }; });
    });
    // tuyaux (et bagues de réduction quand le raccord est plus gros que le tuyau)
    var tuyaux = [];
    G.e.forEach(function (e) {
      var A1 = bout[e.id + ':' + e.a], B1 = bout[e.id + ':' + e.b]; if (!A1 || !B1) return;
      var dn = an.dn[e.id];
      [A1, B1].forEach(function (Bt) {
        if (!Bt.dir) return;
        while (Bt.dn > dn + 1e-6) {
          var bg = BAGUES.filter(function (b) { return b[0] === Bt.dn && b[1] >= dn; }).sort(function (x, y) { return x[1] - y[1]; })[0];
          if (!bg) { err.push('Pas de bague de réduction ' + O.dnTxt(Bt.dn) + ' x ' + O.dnTxt(dn) + '.'); return; }
          var be = get('abs-bague-' + sl(bg[0]) + 'x' + sl(bg[1])), pa = be.ports[0], pb = be.ports[1];
          var Qb = q.entre(pb.dir, Bt.dir), posb = v.sub(Bt.pos, q.rot(Qb, pa.pos));
          pieces.push({ ref: be.id, pos: posb, quat: Qb });
          Bt.pos = v.add(posb, q.rot(Qb, pb.pos)); Bt.dn = bg[1];
        }
      });
      var L = v.dist(A1.pos, B1.pos), dir = v.norm(v.sub(B1.pos, A1.pos));
      if (L < 25 || v.dot(dir, e.d) < .97) { err.push('Un trait ' + nomDir(e.d) + ' est trop court pour ses raccords (' + O.piPo(Math.max(0, L)) + ' de tuyau) : allonge-le.'); return; }
      tuyaux.push({ a: A1.pos, b: B1.pos, dn: dn, usage: an.mouille[e.id] ? 'evacuation' : 'ventilation' });
    });
    return { err: err, pieces: pieces, tuyaux: tuyaux };
  }

  /* ---------- conversion complète ---------- */
  /* 8 déc. : le dessin est coupé en lots indépendants (traits qui se touchent, ou qui partent de pièces déjà assemblées ensemble) :
     une erreur dans un lot n'empêche plus les autres de devenir des tuyaux. */
  function lots(G) {
    var par = {}, parComp = {}, out = {}, liste = [];
    G.n.forEach(function (n) { par[n.id] = n.id; });
    function f(x) { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }
    G.e.forEach(function (e) { par[f(e.a)] = f(e.b); });
    G.n.forEach(function (n) { if (!n.ancre || !traitsDe(G, n.id).length) return; var c = n.ancre.comp; if (parComp[c] === undefined) parComp[c] = n.id; else par[f(n.id)] = f(parComp[c]); });
    G.n.forEach(function (n) { if (!traitsDe(G, n.id).length) return; var g = f(n.id); if (!out[g]) { out[g] = { n: [], e: [], seq: 1 }; liste.push(out[g]); } out[g].n.push(n); });
    G.e.forEach(function (e) { out[f(e.a)].e.push(e); });
    return liste;
  }
  function analyserTout(G, ctx) {   // pour l'affichage : eau / évent / diamètre de chaque trait, lot par lot
    var R = { mouille: {}, dn: {}, err: [], libre: false };
    lots(G).forEach(function (S) {
      var an = null; try { an = analyser(S, ctx || {}); } catch (er) { an = null; }
      if (!an || !an.mouille) { if (an && an.err) R.err = R.err.concat(an.err); return; }
      Object.keys(an.mouille).forEach(function (k) { R.mouille[k] = an.mouille[k]; }); Object.keys(an.dn).forEach(function (k) { R.dn[k] = an.dn[k]; });
      R.err = R.err.concat(an.err); if (an.libre) R.libre = true;
    });
    return R;
  }
  function convertirLot(G, ctx) {
    var an0 = analyser(G, ctx); if (an0.err.length) return { ok: false, err: an0.err };
    var geo = resoudre(G, ctx, an0); if (geo.err.length) return { ok: false, err: geo.err };
    var Y = {}; Object.keys(geo.P).forEach(function (k) { Y[k] = geo.P[k][1]; });
    var an = analyser(G, ctx, Y); if (an.err.length) return { ok: false, err: an.err };
    if (an.sortie.id !== an0.sortie.id) { geo = resoudre(G, ctx, an); if (geo.err.length) return { ok: false, err: geo.err }; }
    var rc = raccords(G, ctx, an, geo); if (rc.err.length) return { ok: false, err: rc.err };
    return { ok: true, an: an, geo: geo, rc: rc };
  }
  function convertir(G, ctx) {
    var err = [], bons = [], restants = {}, anT = { mouille: {}, dn: {} }, libre = null;
    lots(G).forEach(function (S) {
      var r; try { r = convertirLot(S, ctx); } catch (er) { r = { ok: false, err: ['Erreur : ' + er.message] }; }
      if (!r.ok) { err = err.concat(r.err); S.e.forEach(function (e) { restants[e.id] = 1; }); return; }
      r.S = S; bons.push(r); if (r.an.libre) libre = { dn: r.an.dnLibre };
      Object.keys(r.an.mouille).forEach(function (k) { anT.mouille[k] = r.an.mouille[k]; }); Object.keys(r.an.dn).forEach(function (k) { anT.dn[k] = r.an.dn[k]; });
    });
    if (!G.e.length) err.push('Aucun trait.');
    var M = ctx.M, j = M.json(), seq = 1, depl = {}, nb = { raccords: 0, tuyaux: 0 };
    j.pieces = j.pieces.filter(function (p) { return !/^iso/.test(p.id); });
    bons.forEach(function (r) {
      r.S.n.forEach(function (n) { if (n.ancre) depl[n.ancre.comp] = r.geo.depl[n.ancre.comp]; });
      r.rc.pieces.forEach(function (p) { j.pieces.push({ id: 'iso' + (seq++), ref: p.ref, pos: v.rond(p.pos, 2), quat: q.rond(q.norm(p.quat)) }); });
      r.rc.tuyaux.forEach(function (t) { j.pieces.push({ id: 'iso' + (seq++), type: 'tuyau', materiau: 'ABS', dn: O.normDn(t.dn), usage: t.usage, a: v.rond(t.a, 2), b: v.rond(t.b, 2) }); });
      nb.raccords += r.rc.pieces.length; nb.tuyaux += r.rc.tuyaux.length;
    });
    Object.keys(depl).forEach(function (c) {
      var d = depl[c]; if (!d || (!d[0] && !d[2])) return;
      var ids = {}; ctx.composantes[c].forEach(function (id) { ids[id] = 1; });
      j.pieces.forEach(function (p) { if (!ids[p.id]) return; if (p.type === 'tuyau') { p.a = v.add(p.a, d); p.b = v.add(p.b, d); } else p.pos = v.add(p.pos, d); });
    });
    /* ok = tout le dessin est converti ; partiel = au moins un lot l'est (json contient alors ses tuyaux) */
    return { ok: !err.length, err: err, partiel: bons.length > 0, json: j, nb: nb, depl: depl, an: anT, restants: restants, libre: libre };
  }

  /* =====================================================================  Interface (grille iso)  */
  function creerUI(app) {
    var M = app.M, D = app.D, cat = app.cat, fig = document.getElementById('fig');
    var sur3D = true, G = creerDessin(), hist = [], courant = null, curseur = null, gomme = false, mode45 = false, aPoser = null, vue = { s: .18, ox: 0, oy: 0 }, ouvert = false, dernierClic = { t: 0, x: 0, y: 0 };
    var el = document.createElement('div'); el.className = 'iso'; el.hidden = true;
    el.innerHTML = '<svg class="iso-svg" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="isoGr" patternUnits="userSpaceOnUse" width="1" height="1"></pattern></defs><g class="iso-grille"></g><g class="iso-monde"></g></svg>' +
      '<p class="iso-aide">' + (window.matchMedia && matchMedia('(pointer:coarse)').matches ? 'Trace tes tuyaux sur la grille : touche n\'importe où (ou le point orange d\'un appareil), glisse le doigt, lève-le pour poser. Deux doigts : déplacer et zoomer.' : 'Trace tes tuyaux sur la grille : clique n\'importe où pour commencer (ou sur le point orange d\'un appareil) ; chaque clic fait un coude ; clique sur un tuyau pour t\'y raccorder ; double-clic ou Entrée : fin du trait.') + '</p>' +
      '<p class="iso-msg" role="status" aria-live="polite"></p><div class="iso-apps" hidden></div>' +
      '<div class="outils3d iso-outils" role="toolbar" aria-label="Dessin en iso">' +
      '<button data-a="annuler" title="Annuler (Ctrl+Z)" aria-label="Annuler">↶</button><span class="sep" aria-hidden="true"></span>' +
      '<button data-a="app" aria-pressed="false">Appareils</button><button data-a="m45" aria-pressed="false" title="Tracer à 45° (touche 4)">45°</button><button data-a="fin" hidden>Finir le trait</button><button data-a="gomme" aria-pressed="false">Effacer un trait</button><button data-a="vider" class="mal">Tout effacer</button><span class="sep" aria-hidden="true"></span>' +
      '<button data-a="cadrer" title="Voir tout" aria-label="Voir tout">⟲</button><button data-a="convertir" class="acc">Terminé</button></div>';
    fig.appendChild(el);
    var svg = el.querySelector('svg'), monde = el.querySelector('.iso-monde'), grille = el.querySelector('.iso-grille'), msg = el.querySelector('.iso-msg');
    var NS = 'http://www.w3.org/2000/svg';
    function mk(tag, at, par) { var e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); if (par) par.appendChild(e); return e; }
    var RT = A.app ? null : null, camAvant = null;
    var DROITE = v.norm([1, 0, -1]), HAUT = v.norm([-1, 2, -1]), VISEE = v.norm([1, 1, 1]);
    function camSync() {
      var R = app.R; if (!R || !R.cam || !ouvert) return;
      var W = fig.clientWidth, H = fig.clientHeight, U = A.U_MM || 50.8, ppu = vue.s * U * 1.2247449, cam = R.cam;
      var a = (W / 2 - vue.ox) / ppu, b = (vue.oy - H / 2) / ppu, t = v.add(v.mul(DROITE, a), v.mul(HAUT, b));
      if (R.ctl) { R.ctl.target.set(t[0], t[1], t[2]); }
      cam.up.set(0, 1, 0); cam.position.set(t[0] + VISEE[0] * 180, t[1] + VISEE[1] * 180, t[2] + VISEE[2] * 180); cam.lookAt(t[0], t[1], t[2]);
      cam.zoom = ppu * (cam.top - cam.bottom) / H; cam.updateProjectionMatrix();
      if (R.ctl) R.ctl.update();
    }
    function ecr(p3) { var p = proj(p3); return [p[0] * vue.s + vue.ox, p[1] * vue.s + vue.oy]; }
    function dire(t, mal) { msg.textContent = t || ''; msg.classList.toggle('mal', !!mal); }
    function sauver() { hist.push(JSON.stringify(G)); if (hist.length > 80) hist.shift(); }

    /* ancres : sorties libres d'évacuation des pièces du montage */
    var composantes = {};
    function ancres() {
      composantes = {};
      function compSansIso(id0) {
        var vu = {}, pile = [id0], out = [];
        while (pile.length) { var id = pile.pop(); if (vu[id] || /^iso/.test(id)) continue; vu[id] = 1; out.push(id); M.voisins(id).forEach(function (n) { if (n && !vu[n.piece]) pile.push(n.piece); }); }
        return out;
      }
      return M.libres().filter(function (p) { return p.usage !== 'alimentation' && !/^iso/.test(p.piece); }).map(function (p) {
        var pc = M.piece(p.piece), e = M.entree(pc), cs = compSansIso(p.piece), comp = cs.slice().sort().join('|');
        composantes[comp] = cs;
        var app = e && e.famille === 'appareil' ? e : null;
        if (!app) cs.forEach(function (id) { var x = M.entree(M.piece(id)); if (x && x.famille === 'appareil') app = x; });
        var nomA = app ? app.nom.replace(/ — «.*$/, '').replace(/\s*\(.*$/, '').replace(/ (à|avec|sur|en) .*$/, '') : (e ? e.nom.replace(/ — «.*$/, '') : 'Tuyau');
        var deTuyau = !(e && (e.famille === 'appareil' || e.famille === 'siphon'));
        /* source d'eau : sortie d'un appareil ou bout libre d'un tuyau d'évacuation existant (sauf s'il regarde vers le haut : c'est la suite d'un évent) */
        var src = p.usage === 'evacuation' && (deTuyau ? p.dir[1] < .5 : !!app);
        return { piece: p.piece, nom: p.nom, pos: p.pos, dir: p.dir, dn: O.dnNum(p.dn), comp: comp, source: src,
          nomPiece: nomA, de: deTuyau ? 'du tuyau existant' : app ? ({ toilette: 'de la toilette', lavabo: 'du lavabo' }[app.construire.fonction] || 'de l\'appareil (' + nomA.toLowerCase() + ')') : 'du tuyau',
          sansSiphon: e && e.famille === 'appareil' && !e.siphonIntegre, entree: e };
      });
    }

    /* ---------- dessin à l'écran ---------- */
    function dessinerGrille() {
      grille.textContent = '';
      var W = svg.clientWidth, H = svg.clientHeight, pas = 304.8 * vue.s; if (pas < 6) return;
      var g = mk('g', { class: 'iso-lignes' }, grille);
      // trois familles : verticales, +30°, −30° (tracées en coordonnées écran)
      var x0 = vue.ox % (pas * C30), t = Math.tan(Math.PI / 6);
      for (var x = x0 - pas * C30; x < W + pas; x += pas * C30) mk('line', { x1: x, y1: 0, x2: x, y2: H }, g);
      var dy = pas, b0 = (vue.oy - vue.ox * t) % dy, b1 = (vue.oy + vue.ox * t) % dy;
      for (var c = b0 - dy * Math.ceil(W * t / dy + 1); c < H + dy; c += dy) mk('line', { x1: 0, y1: c, x2: W, y2: c + W * t }, g);
      for (var c2 = b1 - dy; c2 < H + W * t + dy; c2 += dy) mk('line', { x1: 0, y1: c2, x2: W, y2: c2 - W * t }, g);
    }
    var cible = null, apercu = null;
    function rendre() {
      G.n = G.n.filter(function (n) { return n === courant || traitsDe(G, n.id).length; });   // 8 déc. : pas de point seul oublié
      camSync(); dessinerGrille(); monde.textContent = ''; el.querySelector('.iso-aide').hidden = G.e.length > 0 || !!courant;
      // pièces du montage (boîtes iso légères) ; tuyaux existants en gris
      M.pieces.forEach(function (p) {
        if (sur3D) return;
        if (M.estTuyau(p)) { var a = ecr(p.a), b = ecr(p.b); mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'iso-existant' }, monde); return; }
        var e = M.entree(p); if (!e || e.famille !== 'appareil') return;
        var o = D.objet(p.id); if (!o || !window.THREE) return;
        var bb = new THREE.Box3().setFromObject(o); if (bb.isEmpty()) return;
        var U = A.U_MM || 50.8, mn = bb.min.toArray().map(function (x) { return x * U; }), mx = bb.max.toArray().map(function (x) { return x * U; });
        var C = function (i, j, k) { return ecr([i ? mx[0] : mn[0], j ? mx[1] : mn[1], k ? mx[2] : mn[2]]); };
        var f = [[C(0, 1, 0), C(1, 1, 0), C(1, 1, 1), C(0, 1, 1)], [C(0, 0, 1), C(1, 0, 1), C(1, 1, 1), C(0, 1, 1)], [C(1, 0, 0), C(1, 0, 1), C(1, 1, 1), C(1, 1, 0)]];
        var g = mk('g', { class: 'iso-app' }, monde);
        f.forEach(function (pp, i) { mk('polygon', { points: pp.map(function (x) { return x.join(','); }).join(' '), class: 'f' + i }, g); });
        var t = C(0, 1, 1), t2 = C(1, 1, 0), tx = mk('text', { x: (t[0] + t2[0]) / 2, y: Math.min(t[1], t2[1]) - 8, 'text-anchor': 'middle' }, g);
        tx.textContent = e.nom.replace(/ — «.*$/, '').replace(/\s*\(.*$/, '').replace(/ (à|avec|sur|en) .*$/, '');
      });
      // traits
      var an = null; try { an = analyserTout(G, {}); } catch (er) { an = null; }
      G.e.forEach(function (e) {
        var a = ecr(noeud(G, e.a).p), b = ecr(noeud(G, e.b).p), w = an && an.mouille && an.mouille[e.id];
        var cl = 'iso-trait ' + (an && an.dn[e.id] ? (w ? 'evac' : 'event') : 'neutre') + (restants[e.id] ? ' attente' : '') + (gomme ? ' gommable' : '');
        var l = mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, monde); l.dataset.e = e.id;
        if (restants[e.id]) { l.style.stroke = '#b45309'; l.style.strokeDasharray = '2 8'; l.style.opacity = '.9'; }   // 8 déc. : trait gardé, pas encore un tuyau
        if (an && an.dn && an.dn[e.id] && v.dist(a, b) > 60) { var tx = mk('text', { x: (a[0] + b[0]) / 2 + 6, y: (a[1] + b[1]) / 2 - 6, class: 'iso-dn' }, monde); tx.textContent = O.dnTxt(an.dn[e.id]); }
      });
      G.n.forEach(function (n) { var p = ecr(n.p); mk('circle', { cx: p[0], cy: p[1], r: (n.ancre ? 6 : 4) * (TACT ? 1.6 : 1), class: 'iso-noeud' + (n.ancre ? ' ancre' : '') }, monde); });
      ancres().forEach(function (a) {
        if (G.n.some(function (n) { return n.ancre && n.ancre.piece === a.piece && n.ancre.nom === a.nom; })) return;
        var p = ecr(a.pos); mk('circle', { cx: p[0], cy: p[1], r: TACT ? 13 : 8, class: 'iso-port' + (a.source ? '' : ' secondaire') }, monde);
      });
      if (courant && apercu && apercu.fin) {
        var s = ecr(courant.p), e2 = ecr(apercu.fin), pp = [courant.p], cur = courant.p;
        (apercu.segs || []).forEach(function (g) { cur = v.add(cur, v.mul(g.d, g.L)); pp.push(cur); });
        if (pp.length < 2) pp.push(apercu.fin);
        mk('polyline', { points: pp.map(function (p3) { return ecr(p3).join(','); }).join(' '), class: 'iso-apercu' + (apercu.raison ? ' mal' : ''), fill: 'none' }, monde);
        var lb = mk('text', { x: e2[0] + 10, y: e2[1] - 10, class: 'iso-lab' + (apercu.raison ? ' mal' : '') }, monde);
        var txt = (apercu.segs || (apercu.d ? [{ d: apercu.d, L: apercu.L }] : [])).map(function (g) { return O.piPo(g.L) + ' ' + nomDir(g.d); }).join(', puis ');
        lb.textContent = apercu.raison ? 'Impossible' : txt;
        dire(apercu.raison ? apercu.raison : 'Trait de ' + txt + (apercu.note ? ' (' + apercu.note + ')' : apercu.segs && apercu.segs.length > 1 ? ' (coude ajouté)' : '') + (apercu.cible ? ' : raccordé ici.' : '.'), !!apercu.raison);
      }
      if (cible) { var pc = ecr(cible.p); mk('circle', { cx: pc[0], cy: pc[1], r: 11, class: 'iso-cible' }, monde); }
      el.querySelector('[data-a=fin]').hidden = !courant;
      el.querySelector('[data-a=annuler]').disabled = !hist.length;
    }

    /* ---------- trouver ce qui est sous le curseur ---------- */
    var TACT = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);   /* au doigt : cibles plus grandes */
    function sous(x, y, large) {
      var R0 = large ? 56 : TACT ? 30 : 16, best = null, bd = R0;
      G.n.forEach(function (n) { var p = ecr(n.p), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = { type: 'noeud', n: n, p: n.p }; } });
      if (!best) ancres().forEach(function (a) {
        if (G.n.some(function (n) { return n.ancre && n.ancre.piece === a.piece && n.ancre.nom === a.nom; })) return;
        var p = ecr(a.pos), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd + (best ? 0 : 6)) { bd = d; best = { type: 'port', a: a, p: a.pos }; }
      });
      if (!best) G.e.forEach(function (e) {
        var A3 = noeud(G, e.a).p, B3 = noeud(G, e.b).p, a = ecr(A3), b = ecr(B3), ab = v.sub(b, a), l2 = ab[0] * ab[0] + ab[1] * ab[1]; if (l2 < 1) return;
        var t = ((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / l2; if (t < .05 || t > .95) return;
        var px = a[0] + ab[0] * t, py = a[1] + ab[1] * t, d = Math.hypot(px - x, py - y);
        if (d < (TACT ? 18 : 10) && d < bd) {
          var L = v.dist(A3, B3), s = Math.round(t * L / PAS) * PAS; s = Math.max(MIN_TRAIT, Math.min(L - MIN_TRAIT, s));
          if (L >= 2 * MIN_TRAIT) { bd = d; best = { type: 'trait', e: e, p: v.add(A3, v.mul(e.d, s)), s: s }; }
        }
      });
      return best;
    }
    function poserSiphon(a) {   // siphon en P sous un appareil qui n'en a pas ; rend la sortie libre du siphon
      var ref = cat.trouver({ famille: 'siphon', fonction: 'siphonP', dn: O.normDn(a.dn) });
      var r = ref && M.emboiter(a.piece, a.nom, ref.id);
      if (!r || r.ok === false) { dire('Le siphon ne se pose pas sous ' + a.nomPiece.toLowerCase() + '. Pose-le à la main dans la vue 3D.', true); return null; }
      var lib = M.ports(r.id).filter(function (p) { return !M.voisin(r.id, p.nom); })[0];
      var a2 = lib && ancres().filter(function (x) { return x.piece === r.id && x.nom === lib.nom; })[0];
      if (!a2) return null;
      app.ui.rafraichir(); return a2;
    }
    function dirsAu(nid) { return traitsDe(G, nid).map(function (e) { return sortante(e, nid); }); }
    /* point de départ : sortie d'appareil (siphon ajouté sous un lavabo), nœud, ou milieu d'un trait */
    function demarrer(h) {
      if (h.type === 'port') {
        var a = h.a;
        if (a.sansSiphon) { a = poserSiphon(a); if (!a) return null; dire('Siphon ' + O.dnTxt(a.dn) + ' ajouté sous ' + a.nomPiece.toLowerCase() + '. Trace son bras.'); }
        var dA = a.dir.map(function (x) { return Math.round(x * 1000) / 1000; });
        if (Math.max(Math.abs(dA[0]), Math.abs(dA[1]), Math.abs(dA[2])) < .99) { dire('Cette sortie est de travers par rapport à la grille. Tourne la pièce de 45° dans la vue 3D, puis reviens.', true); return null; }
        sauver();
        var n = { id: 'n' + (G.seq++), p: a.pos.slice(), ancre: { piece: a.piece, nom: a.nom, pos: a.pos.slice(), dir: dA.map(Math.round), dn: a.dn, comp: a.comp, source: a.source, nomPiece: a.nomPiece, de: a.de } };
        G.n.push(n); return n;
      }
      if (h.type === 'vide') { var nv = { id: 'n' + (G.seq++), p: h.p.slice(), ancre: null }; G.n.push(nv); return nv; }   // 8 déc. : on part de n'importe où
      if (h.type === 'noeud') {
        if (plein(h.n)) {   // 8 déc. : sortie déjà prise ou point à trois branches : on part du tuyau juste à côté
          var h2 = aCote(h.n);
          if (!h2) { dire(h.n.ancre ? 'Cette sortie est déjà prise et son tuyau est trop court pour s\'y raccorder. Allonge-le d\'abord.' : 'Ce point a déjà trois tuyaux et ils sont trop courts pour en ajouter un. Allonge-les d\'abord.', true); return null; }
          if (h2.type === 'noeud') return h2.n;
          sauver(); dire(h.n.ancre ? 'Cette sortie est déjà prise : je pars du tuyau juste à côté.' : 'Ce point a déjà trois tuyaux : je pars du tuyau juste à côté.'); return couper(h2.e, h2.s);
        }
        return h.n;
      }
      if (h.type === 'trait') { sauver(); return couper(h.e, h.s); }
      return null;
    }
    /* 8 déc. : un point « plein » (sortie d'appareil déjà raccordée, ou trois branches) ne prend plus de trait ;
       aCote donne le point le plus proche où un raccord se pose : sur son plus long tuyau, sinon à l'autre bout de ce tuyau */
    function plein(n) { var k = traitsDe(G, n.id).length; return (n.ancre && k >= 1) || k >= 3; }
    function aCote(n) {
      var es = traitsDe(G, n.id).map(function (e) { return { e: e, L: v.dist(noeud(G, e.a).p, noeud(G, e.b).p) }; }).sort(function (x, y) { return y.L - x.L; });
      if (!es.length) return null;
      var e = es[0].e, L = es[0].L;
      if (L >= 2 * MIN_TRAIT - 1) {
        var dist = Math.min(L - MIN_TRAIT, Math.max(MIN_TRAIT, Math.min(4 * PAS, Math.round(L / 2 / PAS) * PAS))), st = e.a === n.id ? dist : L - dist;
        return { type: 'trait', e: e, s: st, p: v.add(noeud(G, e.a).p, v.mul(e.d, st)) };
      }
      var o = noeud(G, autre(e, n.id)); if (plein(o)) return null;
      return { type: 'noeud', n: o, p: o.p };
    }
    function couper(e, s) {
      var A3 = noeud(G, e.a).p, n = { id: 'n' + (G.seq++), p: v.add(A3, v.mul(e.d, s)), ancre: null };
      G.n.push(n); var e2 = { id: 'e' + (G.seq++), a: n.id, b: e.b, d: e.d.slice() }; e.b = n.id; G.e.push(e2); return n;
    }
    /* aperçu du trait depuis « courant » vers le curseur : direction sur un des 3 axes, longueur au 2 po */
    /* ---------- chercheur de chemin « comme un plombier » ---------- */
    var STUB = 150;
    function typeDepart(depart) {   // « evac » : l'eau passe par ce départ ; « event » : sinon
      if (depart.ancre) return depart.ancre.source ? 'evac' : 'event';
      var an = null, es = traitsDe(G, depart.id); try { an = analyserTout(G, {}); } catch (er) { an = null; }
      if (!an || !es.length || es.some(function (e) { return !an.dn[e.id]; })) return 'evac';
      return es.some(function (e) { return an.mouille[e.id]; }) ? 'evac' : 'event';
    }
    function fusionSegs(l) {
      var out = [];
      l.forEach(function (g) { if (g.L < 1) return; var p = out[out.length - 1]; if (p && egal(p.d, g.d)) p.L += g.L; else out.push({ d: g.d.slice(), L: g.L }); });
      return out;
    }
    function permutations(l) {
      if (l.length < 2) return [l.slice()];
      var out = [];
      l.forEach(function (x, i) { permutations(l.slice(0, i).concat(l.slice(i + 1))).forEach(function (p) { out.push([x].concat(p)); }); });
      return out;
    }
    /* 8 déc. : le chercheur essaie plusieurs ordres (à plat d'abord, vertical d'abord…) et garde le premier qui se fait avec de vrais raccords ;
       il déplace aussi tout seul le point d'arrivée sur le tuyau visé, au plus près. */
    function chemin(depart, h, dx, dy, sansRetour) {
      var res = { d: null, L: 0, fin: null, cible: h, raison: null, segs: null, allonger: null, note: null };
      var frais = depart.ancre && !traitsDe(G, depart.id).length, force = frais ? depart.ancre.dir : null;
      var type = depart.ancre ? typeDepart(depart) : (h.p[1] > depart.p[1] + 40 ? 'event' : typeDepart(depart));
      var auSol = force && force[1] < -.5, pt = h.p, post = [];
      function alignCurseur(d) { var u = proj(d); return u[0] * dx + u[1] * dy; }
      function versBout(bout) {   // le tuyau visé ne peut pas recevoir le trait de côté : on vise son bout
        if (sansRetour || bout === depart || plein(bout)) return null;
        var r2 = chemin(depart, { type: 'noeud', n: bout, p: bout.p }, dx, dy, true);
        if (!r2.raison) r2.note = 'raccordé au bout du tuyau';
        return r2;
      }
      if (h.type === 'trait' && estAxe(h.e.d)) {
        var e = h.e, nA = noeud(G, e.a), nB = noeud(G, e.b), A3 = nA.p, Lt = v.dist(A3, nB.p), k = axeDe(e.d), st;
        if (k === 1 && type === 'event') st = (Math.max(h.p[1], depart.p[1] + STUB) - A3[1]) * e.d[1];        // évent : à la hauteur visée, plus haut que le départ
        else if (k === 1 && auSol) st = (Math.min(h.p[1], depart.p[1] - STUB - MIN_TRAIT) - A3[1]) * e.d[1];  // sortie au plancher : plus bas que le départ
        else st = (depart.p[k] - A3[k]) * e.d[k];                                                             // bras de siphon : à sa hauteur (ou dans l'axe)
        if (st < MIN_TRAIT || st > Lt - MIN_TRAIT) {
          var bout = st > Lt - MIN_TRAIT ? nB : nA, libre = !bout.ancre && traitsDe(G, bout.id).length === 1;
          if (libre && bout !== depart) res.allonger = { e: e.id, s: st };
          else if (Lt >= 2 * MIN_TRAIT - 1) { st = Math.max(MIN_TRAIT, Math.min(Lt - MIN_TRAIT, st)); res.note = 'arrivée au plus près sur le tuyau'; }   // 8 déc. : au lieu de refuser
          else { var rb = versBout(bout) || versBout(bout === nA ? nB : nA); if (rb) return rb; res.raison = 'Ce tuyau est trop court pour s\'y raccorder. Allonge-le d\'abord, ou vise un autre tuyau.'; res.fin = h.p; return res; }
        }
        pt = v.add(A3, v.mul(e.d, st)); h = { type: 'trait', e: e, s: st, p: pt }; res.cible = h;
      } else if (h.type === 'port') {
        var pd = h.a.dir.map(Math.round); post = [{ d: neg(pd), L: STUB }]; pt = v.add(h.p, v.mul(pd, STUB));
      }
      var start = depart.p, pre = [];
      if (force) { pre = [{ d: force, L: STUB }]; start = v.add(start, v.mul(force, STUB)); }
      var d3 = v.sub(pt, start);
      /* seul vrai refus de hauteur : l'eau qui sort d'un appareil ne remonte pas */
      if (type === 'evac' && d3[1] > 40) { res.raison = 'L\'eau ne monte pas. Ce point est plus haut que le départ : vise plus bas ou à la même hauteur.'; res.fin = h.p; return res; }
      if (type === 'event' && d3[1] < -40) type = 'evac';   // 8 déc. : un évent qui rejoint un point plus bas se trace comme un drain (à plat, puis en descendant)
      var comps = [0, 1, 2].filter(function (i) { return Math.abs(d3[i]) >= 60; }).map(function (i) { var d = [0, 0, 0]; d[i] = d3[i] > 0 ? 1 : -1; return { d: d, L: Math.abs(d3[i]) }; });
      var vert = comps.filter(function (c) { return estV(c.d); }), hor = comps.filter(function (c) { return !estV(c.d); });
      hor.sort(function (a, b) { return (force && egal(b.d, force) ? 1e9 : alignCurseur(b.d)) - (force && egal(a.d, force) ? 1e9 : alignCurseur(a.d)); });
      var versPortBas = h.type === 'port' && post[0].d[1] > .5;   // 8 déc. : on arrive sous un appareil : à plat d'abord, puis on monte dans sa sortie
      var ordre = ((type === 'event' && !versPortBas) || auSol) ? vert.concat(hor) : hor.concat(vert);   // évent : monter d'abord ; plancher : descendre d'abord ; bras : horizontal d'abord
      if (!fusionSegs(pre.concat(ordre, post)).length) { res.raison = 'Tu es déjà à cet endroit.'; res.fin = h.p; return res; }
      function essai(ord) {
        var segs = fusionSegs(pre.concat(ord, post)), r = { segs: segs, raison: null, axe: false };
        for (var i = 1; i < segs.length; i++) if (egal(segs[i].d, neg(segs[i - 1].d))) {
          r.raison = force && i === 1 ? 'La sortie ' + depart.ancre.de + ' part ' + nomDir(force) + ' et ce point est de l\'autre côté. Vise un point de ce côté-là, ou tourne l\'appareil.' : 'Ce point est juste derrière. Fais d\'abord un trait pour t\'en approcher de côté.';
          return r;
        }
        segs.forEach(function (g) { g.L = Math.max(g.L, MIN_TRAIT); });
        if (h.type === 'trait' && Math.abs(v.dot(segs[segs.length - 1].d, h.e.d)) > .99) { r.raison = 'Le trait arrive bout à bout sur ce tuyau. Vise-le de côté, ou vise son bout libre.'; r.axe = true; return r; }
        var t = { d: segs[0].d, L: segs[0].L, segs: segs, cible: res.cible }; r.raison = valider(depart, t); r.siphon = t.siphon;
        return r;
      }
      var ords = [ordre].concat(permutations(comps).filter(function (p) { return p.some(function (c, i) { return c !== ordre[i]; }); })), bon = null, premier = null;
      for (var oi = 0; oi < ords.length && !bon; oi++) { var t = essai(ords[oi]); if (!premier) premier = t; if (!t.raison) bon = t; }
      if (!bon && premier.axe && h.type === 'trait') {   // arrivée bout à bout : on vise le bout libre le plus proche
        var b1 = noeud(G, h.e.a), b2 = noeud(G, h.e.b), pr = v.dist(b1.p, depart.p) < v.dist(b2.p, depart.p) ? b1 : b2;
        var rb2 = (traitsDe(G, pr.id).length === 1 && !pr.ancre) ? versBout(pr) : null; if (rb2 && !rb2.raison) return rb2;
      }
      var ch = bon || premier;
      if (bon && bon !== premier && !res.note) res.note = 'chemin changé pour que les raccords se fassent';
      res.segs = ch.segs; res.d = ch.segs[0].d; res.L = ch.segs[0].L; res.fin = h.type === 'port' ? h.p : pt; res.raison = ch.raison; res.siphon = ch.siphon;
      return res;
    }
    /* 8 déc. : la direction la plus proche du geste PARMI celles qu'un raccord permet au point de départ */
    function meilleure(liste, dx, dy, filtre) {
      var lv = Math.hypot(dx, dy) || 1, c = liste.map(function (d) { var u = proj(d), lu = Math.hypot(u[0], u[1]); return { d: d, sc: (u[0] * dx + u[1] * dy) / (lv * lu) }; }).sort(function (a, b) { return b.sc - a.sc; });
      var dirs = dirsAu(courant.id);
      for (var i = 0; i < c.length; i++) if (c[i].sc > .05 && (!filtre || filtre(c[i].d)) && !directionsOk(dirs.concat([c[i].d]))) return { d: c[i].d, corrige: i > 0 };
      return { d: c[0].d, corrige: false };
    }
    function detourner(h) {   // viser un point plein = viser le tuyau juste à côté
      if (h && h.type === 'noeud' && plein(h.n)) { var h2 = aCote(h.n); if (h2 && !(h2.type === 'noeud' && h2.n === courant)) return h2; }
      return h;
    }
    function calculerApercu(x, y) {
      var s = ecr(courant.p), dx = (x - s[0]) / vue.s, dy = (y - s[1]) / vue.s, h = sous(x, y);
      if (h && (h.type === 'noeud' && h.n === courant)) h = null;
      if (h && h.type === 'trait' && (h.e.a === courant.id || h.e.b === courant.id)) h = null;   // 8 déc. : repasser sur son propre tuyau n'est pas « s'y raccorder »
      h = detourner(h);
      if (mode45) return apercu45(dx, dy, h);
      if (h) return chemin(courant, h, dx, dy);
      var frais = courant.ancre && !traitsDe(G, courant.id).length, force = frais ? courant.ancre.dir : null;
      var m = meilleure(AXES, dx, dy, null), best = m.d;
      var u = proj(best), L = Math.max(0, u[0] * dx + u[1] * dy), res = { d: best, L: 0, fin: null, cible: null, raison: null, segs: null, note: m.corrige ? 'direction permise la plus proche' : null };
      res.L = Math.max(MIN_TRAIT, Math.round(L / PAS) * PAS);
      if (force && egal(best, neg(force))) {   // 8 déc. : geste à l'envers de la sortie : le trait part quand même du bon côté
        if (force[1] < -.5) { res.raison = 'L\'eau ne monte pas. La sortie ' + courant.ancre.de + ' part vers le bas : trace vers le bas ou de côté.'; res.fin = v.add(courant.p, v.mul(best, res.L)); res.segs = [{ d: best, L: res.L }]; return res; }
        best = force; res.d = force; res.note = 'la sortie part de ce côté';
      }
      if (force && !egal(best, force)) {   // départ d'un appareil dans une autre direction : petit bout dans le sens de la sortie, puis le coude
        res.segs = [{ d: force, L: STUB }, { d: best, L: res.L }];
        res.fin = v.add(v.add(courant.p, v.mul(force, STUB)), v.mul(best, res.L)); res.d = force; res.L = STUB;
      } else { res.fin = v.add(courant.p, v.mul(best, res.L)); res.segs = [{ d: best, L: res.L }]; }
      res.raison = valider(courant, res);
      return res;
    }
    /* mode 45° : les 12 diagonales (elles tombent à 30° l'une de l'autre à l'écran).
       8 déc. : si la diagonale seule ne se rend pas au point visé, on ajoute le bout droit (trait droit + 45°), sinon on prend le chemin droit ordinaire. */
    function apercu45(dx, dy, h) {
      var frais = courant.ancre && !traitsDe(G, courant.id).length, force = frais ? courant.ancre.dir : null;
      var pre = force ? [{ d: force, L: STUB }] : [], dep = force ? v.add(courant.p, v.mul(force, STUB)) : courant.p;
      var res = { d: null, L: 0, fin: null, cible: null, raison: null, segs: null, note: null };
      function fini(segs, cible, fin, note) { var r = { d: segs[0].d, L: segs[0].L, segs: segs, cible: cible, fin: fin, raison: null, note: note || null }; r.raison = valider(courant, r); return r; }
      if (h) {
        var essais = [];
        if (h.type === 'trait') {   // croisement d'une diagonale avec le trait visé
          var e = h.e, A3 = noeud(G, e.a).p, Lt = v.dist(A3, noeud(G, e.b).p), bd = 1e9, bon = null;
          DIAG.forEach(function (d) {
            if (force && v.dot(d, force) < -.1) return;
            var P1 = croisement(dep, d, A3, e.d), P2 = croisement(A3, e.d, dep, d), st = v.dot(v.sub(P2, A3), e.d), t = v.dot(v.sub(P1, dep), d);
            if (!(v.dist(P1, P2) < 25 && st >= MIN_TRAIT && st <= Lt - MIN_TRAIT && t >= MIN_TRAIT)) return;
            var pc = v.add(A3, v.mul(e.d, st)), dd = v.dist(pc, h.p); if (dd < bd) { bd = dd; bon = { d: d, t: t, st: st, p: pc }; }
          });
          if (bon) essais.push(fini(pre.concat([{ d: bon.d, L: bon.t }]), { type: 'trait', e: e, s: bon.st, p: bon.p }, bon.p));
        } else {
          var post = [], pt = h.p;
          if (h.type === 'port') { var pd = h.a.dir.map(Math.round); post = [{ d: neg(pd), L: STUB }]; pt = v.add(h.p, v.mul(pd, STUB)); }
          var d3 = v.sub(pt, dep), nz = [0, 1, 2].filter(function (i) { return Math.abs(d3[i]) >= 30; });
          if (nz.length === 2) {
            var ia = Math.abs(d3[nz[0]]) >= Math.abs(d3[nz[1]]) ? nz[0] : nz[1], ib = ia === nz[0] ? nz[1] : nz[0], la = Math.abs(d3[ia]), lb = Math.abs(d3[ib]);
            var dg = [0, 0, 0]; dg[ia] = Math.sign(d3[ia]) * Math.SQRT1_2; dg[ib] = Math.sign(d3[ib]) * Math.SQRT1_2;
            var dr = [0, 0, 0]; dr[ia] = Math.sign(d3[ia]);
            var sDiag = { d: dg, L: lb * Math.SQRT2 }, sDroit = { d: dr, L: la - lb };
            if (sDiag.L >= MIN_TRAIT - 1) {
              if (sDroit.L < 30) essais.push(fini(fusionSegs(pre.concat([sDiag], post)), h, h.p));
              else if (sDroit.L >= MIN_TRAIT - 1) {
                essais.push(fini(fusionSegs(pre.concat([sDroit, sDiag], post)), h, h.p, 'bout droit ajouté avant le 45°'));
                essais.push(fini(fusionSegs(pre.concat([sDiag, sDroit], post)), h, h.p, 'bout droit ajouté après le 45°'));
              }
            }
          }
        }
        for (var i = 0; i < essais.length; i++) if (!essais[i].raison) return essais[i];
        var rc = chemin(courant, h, dx, dy);   // pas de 45° possible vers ce point : chemin droit ordinaire
        if (!rc.raison) { rc.note = rc.note || 'pas de 45° possible ici : traits droits'; return rc; }
        return essais[0] || rc;
      }
      var m = meilleure(DIAG, dx, dy, force ? function (d) { return v.dot(d, force) > -.1; } : null), best = m.d;
      var u = proj(best), lu = Math.hypot(u[0], u[1]), L = Math.max(0, (u[0] * dx + u[1] * dy) / lu) / lu;   // longueur réelle le long de la diagonale (raccourcie à l'écran)
      L = Math.max(2 * PAS, Math.round(L / PAS) * PAS);
      var segs = pre.concat([{ d: best, L: L }]), fin = v.add(dep, v.mul(best, L));
      res = fini(segs, null, fin, m.corrige ? 'direction permise la plus proche' : null);
      return res;
    }
    function valider(depart, r) {
      var d = r.d, segs = r.segs || [{ d: r.d, L: r.L }];
      for (var si = 0; si < segs.length; si++) if (segs[si].L < MIN_TRAIT - 1) return 'Trait trop court (' + O.piPo(segs[si].L) + '). Il faut au moins ' + O.piPo(MIN_TRAIT) + ' entre deux raccords : vise un peu plus loin.';
      var dFin = segs[segs.length - 1].d;
      if (depart.ancre && !traitsDe(G, depart.id).length && !egal(d, depart.ancre.dir)) return 'La sortie ' + depart.ancre.de + ' part ' + nomDir(depart.ancre.dir) + '. Commence le trait de ce côté.';
      if (r.L < MIN_TRAIT - 1) return 'Trait trop court. Il faut au moins ' + O.piPo(MIN_TRAIT) + ' entre deux raccords : vise un peu plus loin.';
      var x = directionsOk(dirsAu(depart.id).concat([d])); if (x) return 'Au point de départ : ' + x + '.';
      if (r.cible) {
        var c = r.cible, dIn = neg(dFin); d = dFin;
        if (c.type === 'port') { if (!egal(dIn, c.a.dir.map(Math.round))) return 'Cette sortie part ' + nomDir(c.a.dir.map(Math.round)) + '. Arrive par ce côté-là.'; if (c.a.sansSiphon) r.siphon = true; }
        else if (c.type === 'noeud') {
          if (c.n.ancre && traitsDe(G, c.n.id).length) return 'Cette sortie est déjà prise. Vise son tuyau, un peu plus loin.';
          x = directionsOk(dirsAu(c.n.id).concat([dIn])); if (x) return 'À l\'arrivée : ' + x + '.';
        } else if (c.type === 'trait') {
          var ct = Math.abs(v.dot(c.e.d, d));
          if (ct > .02 && Math.abs(ct - .7071) > .02 && ct < .99) return 'Le trait arrive de travers sur ce tuyau. Il doit arriver à 90° ou à 45°.';
          if (ct > .99) return 'Le trait arrive bout à bout sur ce tuyau. Vise-le de côté, ou vise son bout libre.';
        }
      }
      return null;
    }
    function ajouterTrait(r) {
      sauver();
      var fin;
      if (r.cible && r.cible.type === 'noeud') fin = r.cible.n;
      else if (r.cible && r.cible.type === 'trait') {
        var ec = r.cible.e, s0 = r.cible.s;
        if (r.allonger) {   // le tuyau visé est trop court : on l'allonge par son bout libre
          var A0 = noeud(G, ec.a), B0 = noeud(G, ec.b), Lt0 = v.dist(A0.p, B0.p);
          if (s0 > Lt0 - MIN_TRAIT) B0.p = v.add(A0.p, v.mul(ec.d, s0 + MIN_TRAIT));
          else { var dec = MIN_TRAIT - s0; A0.p = v.sub(A0.p, v.mul(ec.d, dec)); s0 = MIN_TRAIT; }
        }
        fin = couper(ec, s0);
      }
      else if (r.cible && r.cible.type === 'port') { var a = r.cible.a; fin = { id: 'n' + (G.seq++), p: a.pos.slice(), ancre: { piece: a.piece, nom: a.nom, pos: a.pos.slice(), dir: a.dir.map(Math.round), dn: a.dn, comp: a.comp, source: a.source, nomPiece: a.nomPiece, de: a.de } }; G.n.push(fin); }
      else { fin = { id: 'n' + (G.seq++), p: r.fin.slice(), ancre: null }; G.n.push(fin); }
      var segs = r.segs || [{ d: r.d, L: r.L }], de = courant;
      for (var i = 0; i < segs.length - 1; i++) {
        var coin = { id: 'n' + (G.seq++), p: v.add(de.p, v.mul(segs[i].d, segs[i].L)), ancre: null }; G.n.push(coin);
        G.e.push({ id: 'e' + (G.seq++), a: de.id, b: coin.id, d: segs[i].d.slice() }); de = coin;
      }
      G.e.push({ id: 'e' + (G.seq++), a: de.id, b: fin.id, d: segs[segs.length - 1].d.slice() });
      return { fin: fin, ferme: !!r.cible };
    }
    function effacerTrait(id) {
      sauver(); G.e = G.e.filter(function (e) { return e.id !== id; });
      G.n = G.n.filter(function (n) { return traitsDe(G, n.id).length; });
      fusionner(); live();
    }
    function fusionner() {   // points intermédiaires alignés (deux traits dans le même axe) : un seul trait
      var ch = true;
      while (ch) {
        ch = false;
        G.n.forEach(function (n) {
          if (ch || n.ancre) return; var es = traitsDe(G, n.id);
          if (es.length !== 2 || cle(sortante(es[0], n.id)) !== cle(neg(sortante(es[1], n.id)))) return;
          var a = autre(es[0], n.id), b = autre(es[1], n.id), d = es[0].a === n.id ? neg(es[0].d) : es[0].d;
          G.e = G.e.filter(function (e) { return e !== es[0] && e !== es[1]; }); G.n = G.n.filter(function (x) { return x !== n; });
          G.e.push({ id: 'e' + (G.seq++), a: a, b: b, d: d }); ch = true;
        });
      }
    }
    var etatLive = '', restants = {}, infoLibre = null, libreDit = false;
    function retirerIso() { var j = M.json(); var n0 = j.pieces.length; j.pieces = j.pieces.filter(function (p) { return !/^iso/.test(p.id); }); if (j.pieces.length !== n0) { M.charger(j, true); app.ui.rafraichir(); } }
    /* 8 déc. : chaque lot valide devient des tuyaux tout de suite ; un lot pas encore faisable reste en traits (restants) sans bloquer les autres */
    function live() {
      restants = {}; infoLibre = null;
      if (!G.e.length) { retirerIso(); etatLive = ''; libreDit = false; return; }
      ancres();
      coinsCoupes();
      var r; try { r = convertir(G, { M: M, cat: cat, composantes: composantes }); } catch (er) { r = { ok: false, err: ['Erreur : ' + er.message], partiel: false }; }
      etatLive = r.ok ? '' : r.err[0];
      if (r.restants) restants = r.restants; else G.e.forEach(function (e) { restants[e.id] = 1; });
      if (!r.partiel) { retirerIso(); libreDit = false; return; }
      infoLibre = r.libre; if (!infoLibre) libreDit = false;
      M.charger(r.json, true);
      G.n.forEach(function (n) { if (n.ancre) { var d = r.depl[n.ancre.comp]; if (d) n.ancre.pos = v.add(n.ancre.pos, d); } });
      app.ui.rafraichir();
    }
    /* 9 déc. : en évacuation, un virage de 90° à plat se fait avec deux coudes de 45° (coin coupé). Le dessin est corrigé tout seul. */
    function coinsCoupes() {
      var an; try { an = analyserTout(G, { M: M, cat: cat, composantes: composantes }); } catch (er) { return 0; }
      if (!an || !an.mouille) return 0;
      var C = Math.ceil(MIN_TRAIT * Math.SQRT1_2 / PAS) * PAS, nb = 0;
      G.n.slice().forEach(function (n) {
        if (n.ancre) return;
        var es = traitsDe(G, n.id); if (es.length !== 2) return;
        var d1 = sortante(es[0], n.id), d2 = sortante(es[1], n.id);
        if (!estH(d1) || !estH(d2) || !estAxe(d1) || !estAxe(d2) || Math.abs(v.dot(d1, d2)) > .01) return;
        if (!an.mouille[es[0].id] && !an.mouille[es[1].id]) return;
        var o1 = noeud(G, autre(es[0], n.id)), o2 = noeud(G, autre(es[1], n.id));
        if (v.dist(o1.p, n.p) < C + MIN_TRAIT - 1 || v.dist(o2.p, n.p) < C + MIN_TRAIT - 1) return;
        var p = n.p, n2 = { id: 'n' + (G.seq++), p: v.add(p, v.mul(d2, C)), ancre: null };
        n.p = v.add(p, v.mul(d1, C)); G.n.push(n2);
        if (es[1].a === n.id) es[1].a = n2.id; else es[1].b = n2.id;
        G.e.push({ id: 'e' + (G.seq++), a: n.id, b: n2.id, d: v.norm(v.sub(d2, d1)) }); nb++;
      });
      return nb;
    }
    /* 9 déc. : tracé continu au doigt. Quand le doigt tourne, le trait en cours est posé jusqu'au coin et le suivant part du coin (le coude se met tout seul). */
    var verrou = null;
    function virage(x, y) {
      if (!courant || gomme || aPoser) return;
      if (sous(x, y)) return;   // on vise un point ou un tuyau : le chemin s'en occupe
      var s = ecr(courant.p), dx = x - s[0], dy = y - s[1];
      if (!verrou || verrou.n !== courant.id) {
        var a0 = calculerApercu(x, y);
        verrou = (a0 && !a0.raison && !a0.cible && a0.segs && a0.segs.length === 1 && Math.hypot(dx, dy) >= 56) ? { n: courant.id, d: a0.d, pic: 0 } : null;
        if (!verrou) return;
      }
      var u = proj(verrou.d), lu = Math.hypot(u[0], u[1]); u = [u[0] / lu, u[1] / lu];
      var al = u[0] * dx + u[1] * dy, rx = dx - u[0] * verrou.pic, ry = dy - u[1] * verrou.pic, lr = Math.hypot(rx, ry);
      if (lr < 1 || Math.abs(u[0] * rx + u[1] * ry) / lr > .8) { verrou.pic = Math.max(0, al); return; }   // on suit encore l'axe
      if (lr < 40) return;
      var a = calculerApercu(s[0] + u[0] * verrou.pic, s[1] + u[1] * verrou.pic);
      if (!a || a.raison || a.cible || !a.segs || a.segs.length !== 1 || !egal(a.d, verrou.d)) { verrou = null; return; }
      var res = ajouterTrait(a); courant = res.fin; verrou = null; apercu = null;
      live(); dire(msgApres('Virage : le coude se met tout seul. Continue, puis lève le doigt.'), false);
    }
    function msgApres(base) {   // message d'état après un trait : ce qui reste à faire, ou la décision prise toute seule
      if (etatLive) return 'Trait gardé en pointillé. À compléter : ' + etatLive;
      if (infoLibre && !libreDit) { libreDit = true; return 'Pas d\'appareil sur ce tracé : j\'en fais une évacuation en ABS de ' + O.dnTxt(infoLibre.dn) + '. L\'eau va du bout le plus haut au bout le plus bas.'; }
      return base;
    }
    function finirTrait() { courant = null; apercu = null; fusionner(); dire(G.e.length ? 'Trait fini. Continue depuis un point ou un tuyau, ou touche Terminé.' : ''); rendre(); }

    /* ---------- souris / doigt ---------- */
    var panne = null, doigts = {}, pince = null, enAttente = null;
    /* action d'un clic (souris) ou d'un doigt levé (tactile) au point x, y */
    function surPlancher(x, y) {   // écran → plancher (y = 0), au 2 po
      var px = (x - vue.ox) / vue.s, py = (y - vue.oy) / vue.s, a = px / C30, b = 2 * py;
      return [Math.round((a + b) / 2 / PAS) * PAS, 0, Math.round((b - a) / 2 / PAS) * PAS];
    }
    function poserAppareil(x, y) {
      var e = cat.get(aPoser), pos = surPlancher(x, y), r = M.ajouter(aPoser, pos);
      if (!r || r.ok === false) { dire('Impossible de poser cet appareil : ' + ((r && r.raison) || 'erreur'), true); return; }
      app.ui.rafraichir(); aPoser = null; el.querySelector('.iso-apps').hidden = true; majApps();
      dire('Appareil posé (' + e.nom.replace(/ — «.*$/, '').replace(/\s*\(.*$/, '').replace(/ (à|avec|sur|en|et) .*$/, '').toLowerCase() + ') : touche son point orange pour tracer son raccordement.');
      rendre();
    }
    function majApps() {
      var bt = el.querySelector('[data-a=app]'), z = el.querySelector('.iso-apps');
      z.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ref === aPoser)); });
      bt.setAttribute('aria-pressed', String(!z.hidden));
    }
    function construireApps() {
      var z = el.querySelector('.iso-apps'); z.textContent = '';
      cat.filtrer({ famille: 'appareil' }).forEach(function (e) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.ref = e.id;
        b.textContent = e.nom.replace(/ — «.*$/, '').replace(/\s*\(.*$/, '').replace(/ (à|avec|sur|en|et) .*$/, '').replace(/^Boîte murale.*/, 'Laveuse');
        b.addEventListener('click', function () { aPoser = aPoser === e.id ? null : e.id; courant = null; apercu = null; gomme = false; majApps(); dire(aPoser ? 'Touche la grille à l\'endroit où poser : ' + b.textContent.toLowerCase() + '.' : ''); rendre(); });
        z.appendChild(b);
      });
    }
    function agir(x, y, dbl, cibleEl) {
      if (aPoser) { poserAppareil(x, y); return; }
      if (gomme) { var t = cibleEl && cibleEl.closest && cibleEl.closest('.iso-trait'); if (t) { effacerTrait(t.dataset.e); rendre(); } return; }
      if (!courant) {
        var h = sous(x, y) || sous(x, y, true);
        if (!h) { h = { type: 'vide', p: surPlancher(x, y) }; dire('Départ ici, au plancher. Trace ton tuyau.'); }   // 8 déc. : on part de n'importe où
        courant = demarrer(h); apercu = null;
        if (courant) { var za = el.querySelector('.iso-apps'); if (!za.hidden) { za.hidden = true; majApps(); } }   // 8 déc. : la liste d'appareils ne cache plus la grille pendant qu'on trace
        rendre(); return;
      }
      if (dbl) { finirTrait(); return; }
      apercu = calculerApercu(x, y);
      if (!apercu.raison && apercu.siphon && apercu.cible && apercu.cible.type === 'port') {   // 8 déc. : on arrive sous un lavabo : son siphon est posé, on se raccorde au siphon
        var a2 = poserSiphon(apercu.cible.a); if (!a2) { apercu = null; rendre(); return; }
        var sc = ecr(courant.p); apercu = chemin(courant, { type: 'port', a: a2, p: a2.pos }, (x - sc[0]) / vue.s, (y - sc[1]) / vue.s);
        if (apercu.raison) { apercu.raison = 'Siphon ajouté sous ' + a2.nomPiece.toLowerCase() + '. ' + apercu.raison; rendre(); return; }
      }
      if (apercu.raison) { rendre(); return; }
      var res = ajouterTrait(apercu); courant = res.ferme ? null : res.fin; apercu = null;
      if (res.ferme) fusionner();
      live();
      dire(msgApres(res.ferme ? 'Raccordé.' : 'Tuyau posé. Continue, ou touche Finir.'), false);
      rendre();
    }
    function pos(ev) { var r = svg.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    svg.addEventListener('pointerdown', function (ev) {
      var p = pos(ev), x = p[0], y = p[1];
      if (ev.pointerType === 'touch') {   // au doigt : le trait suit le doigt et se pose quand on le lève ; deux doigts : déplacer et zoomer
        doigts[ev.pointerId] = p; try { svg.setPointerCapture(ev.pointerId); } catch (er) { /* rien */ }
        var ids = Object.keys(doigts);
        if (ids.length === 2) {
          var a = doigts[ids[0]], b = doigts[ids[1]];
          pince = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s: vue.s, ox: vue.ox, oy: vue.oy };
          if (enAttente && enAttente.parti) { courant = null; fusionner(); }   // 8 déc. : c'était un zoom à deux doigts, pas un trait
          enAttente = null; apercu = null; rendre(); return;
        }
        enAttente = { x: x, y: y, x0: x, y0: y, el: ev.target, suite: !!courant }; verrou = null;
        if (courant && !gomme) { apercu = calculerApercu(x, y); rendre(); }
        return;
      }
      if (ev.button === 1 || ev.button === 2 || ev.shiftKey) { panne = [ev.clientX, ev.clientY, vue.ox, vue.oy]; svg.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
      var maint = Date.now(), dbl = maint - dernierClic.t < 350 && Math.hypot(x - dernierClic.x, y - dernierClic.y) < 8; dernierClic = { t: maint, x: x, y: y };
      agir(x, y, dbl, ev.target);
    });
    svg.addEventListener('pointermove', function (ev) {
      var p = pos(ev), x = p[0], y = p[1];
      if (ev.pointerType === 'touch') {
        if (!doigts[ev.pointerId]) return; doigts[ev.pointerId] = p;
        if (pince) {
          var ids = Object.keys(doigts); if (ids.length < 2) return;
          var a = doigts[ids[0]], b = doigts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          var s2 = Math.max(.03, Math.min(1.5, pince.s * d / pince.d));
          vue.s = s2; vue.ox = c[0] - (pince.c[0] - pince.ox) * s2 / pince.s; vue.oy = c[1] - (pince.c[1] - pince.oy) * s2 / pince.s; rendre(); return;
        }
        if (enAttente) {
          enAttente.x = x; enAttente.y = y;
          /* 8 déc. : sans trait en cours, glisser le doigt part du point touché et trace tout de suite */
          if (!courant && !gomme && !aPoser && !enAttente.parti && Math.hypot(x - enAttente.x0, y - enAttente.y0) > 24) { enAttente.parti = true; agir(enAttente.x0, enAttente.y0, false, enAttente.el); }
          if (courant && !gomme) { if (enAttente.parti || enAttente.suite) virage(x, y); if (courant) apercu = calculerApercu(x, y); rendre(); }
        }
        return;
      }
      if (panne) { vue.ox = panne[2] + ev.clientX - panne[0]; vue.oy = panne[3] + ev.clientY - panne[1]; rendre(); return; }
      cible = null;
      if (courant) apercu = calculerApercu(x, y); else { var h = sous(x, y); cible = h; }
      rendre();
    });
    function leve(ev, annule) {
      if (ev.pointerType !== 'touch') { panne = null; return; }
      delete doigts[ev.pointerId];
      if (pince) { if (!Object.keys(doigts).length) pince = null; return; }
      var t = enAttente; enAttente = null;
      if (t && !annule) { if (!courant && !gomme && !aPoser) { if (!t.parti) agir(t.x0, t.y0, false, t.el); } else agir(t.x, t.y, false, t.el); }   /* départ : là où le doigt s'est posé */
    }
    svg.addEventListener('pointerup', function (ev) { leve(ev, false); });
    svg.addEventListener('pointercancel', function (ev) { leve(ev, true); });
    svg.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    svg.addEventListener('wheel', function (ev) {
      ev.preventDefault(); var r = svg.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, f = Math.exp(-ev.deltaY * .0015);
      var s2 = Math.max(.03, Math.min(1.5, vue.s * f)); vue.ox = x - (x - vue.ox) * s2 / vue.s; vue.oy = y - (y - vue.oy) * s2 / vue.s; vue.s = s2; rendre();
    }, { passive: false });
    function clavier(ev) {
      if (!ouvert) return;
      if (ev.key === 'Escape') { if (courant) { courant = null; apercu = null; fusionner(); dire('Trait annulé.'); rendre(); } ev.stopPropagation(); }   /* 8 déc. : fusionner retire le point laissé sur un tuyau par un départ annulé */
      else if (ev.key === 'Enter') { if (courant) finirTrait(); }
      else if (ev.key === '4' && !ev.ctrlKey && !ev.metaKey) { el.querySelector('[data-a=m45]').click(); }
      else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { annuler(); ev.preventDefault(); ev.stopPropagation(); }
    }
    document.addEventListener('keydown', clavier, true);
    function annuler() { if (!hist.length) return; G = JSON.parse(hist.pop()); courant = null; apercu = null; live(); dire('Annulé.'); rendre(); }
    function cadrer() {
      var pts = [];
      M.pieces.forEach(function (p) { if (M.estTuyau(p)) { pts.push(p.a, p.b); } else { var o = D.objet(p.id); if (o && window.THREE) { var bb = new THREE.Box3().setFromObject(o); if (!bb.isEmpty()) { var U = A.U_MM || 50.8; pts.push(bb.min.toArray().map(function (x) { return x * U; }), bb.max.toArray().map(function (x) { return x * U; })); } } else pts.push(p.pos); } });
      G.n.forEach(function (n) { pts.push(n.p); });
      if (!pts.length) pts = [[-1000, 0, -1000], [1000, 1500, 1000]];
      var P = pts.map(proj), x0 = Math.min.apply(null, P.map(function (p) { return p[0]; })), x1 = Math.max.apply(null, P.map(function (p) { return p[0]; }));
      var y0 = Math.min.apply(null, P.map(function (p) { return p[1]; })), y1 = Math.max.apply(null, P.map(function (p) { return p[1]; }));
      var W = svg.clientWidth || 800, H = svg.clientHeight || 600, m = 3600;
      vue.s = Math.min(W / (x1 - x0 + m), H / (y1 - y0 + m)); if (!isFinite(vue.s) || vue.s <= 0) vue.s = .18; vue.s = Math.max(.03, Math.min(.6, vue.s)); vue.ox = W / 2 - (x0 + x1) / 2 * vue.s; vue.oy = H / 2 - (y0 + y1) / 2 * vue.s;
      rendre();
    }
    el.querySelector('.iso-outils').addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return; var a = b.dataset.a;
      if (a === 'annuler') annuler();
      else if (a === 'fin') finirTrait();
      else if (a === 'app') { var z = el.querySelector('.iso-apps'); if (!z.childNodes.length) construireApps(); z.hidden = !z.hidden; if (z.hidden) aPoser = null; majApps(); dire(z.hidden ? '' : 'Choisis un appareil, puis touche la grille pour le poser.'); rendre(); }
      else if (a === 'm45') { mode45 = !mode45; b.setAttribute('aria-pressed', String(mode45)); gomme = false; el.querySelector('[data-a=gomme]').setAttribute('aria-pressed', 'false'); dire(mode45 ? 'Mode 45° : le trait suit les diagonales (coude 45°, Y, déport). Retouche 45° pour revenir aux traits droits.' : 'Traits droits.'); rendre(); }
      else if (a === 'gomme') { gomme = !gomme; courant = null; fusionner(); b.setAttribute('aria-pressed', String(gomme)); dire(gomme ? 'Touche un trait pour l\'effacer.' : ''); rendre(); }
      else if (a === 'vider') { if (!G.e.length) return; sauver(); G = creerDessin(); courant = null; live(); dire('Dessin effacé (Annuler le ramène).'); rendre(); }
      else if (a === 'cadrer') cadrer();
      else if (a === 'fermer') fermer();
      else if (a === 'convertir') faire();
    });
    /* 8 déc. : « Terminé » ferme TOUJOURS. Ce qui est faisable est déjà en tuyaux ; le reste est gardé en traits pour la prochaine fois. */
    function avis(t) {
      if (app.ui.toast) { app.ui.toast(t, '', 8000); return; }
      var z = document.getElementById('toast'); if (!z) return;
      z.textContent = t; z.className = 'toast'; z.hidden = false; clearTimeout(avis.t); avis.t = setTimeout(function () { z.hidden = true; }, 8000);
    }
    function faire() {
      if (courant) finirTrait();
      var reste = G.e.length ? etatLive : '', nbR = Object.keys(restants).length, nbT = G.e.length;
      fermer();
      if (reste) { avis('Dessin gardé. ' + (nbR < nbT ? 'Le reste est déjà en tuyaux. ' : '') + 'À compléter plus tard : ' + reste + ' Touche Dessiner pour continuer.'); return; }
      app.ui.ouvrirOnglet('verifier'); var bv = document.getElementById('bLancerVerif'); if (bv) setTimeout(function () { bv.click(); }, 200);
    }
    var avant = null;
    function ouvrir() {
      avant = JSON.stringify(M.json());
      var R = app.R; if (R && R.cam) { camAvant = { p: R.cam.position.clone(), z: R.cam.zoom, t: R.ctl ? R.ctl.target.clone() : null }; if (R.ctl) R.ctl.enabled = false; }
      ouvert = true; el.hidden = false; document.body.classList.add('iso-ouvert'); courant = null; apercu = null; gomme = false;
      el.querySelector('[data-a=gomme]').setAttribute('aria-pressed', 'false');
      // nœuds ancrés : suivre les pièces (si on a bougé un appareil en 3D, le point le suit)
      var an = ancres();
      G.n.forEach(function (n) {
        if (!n.ancre) return;
        var p = M.port(n.ancre.piece, n.ancre.nom);
        if (p) { var d = v.sub(p.pos, n.ancre.pos); n.ancre.pos = p.pos.slice(); if (v.len(d) > .5 && !traitsDe(G, n.id).length) n.p = p.pos.slice(); }
      });
      void an;
      setTimeout(function () { if (ouvert) cadrer(); }, 120);
      requestAnimationFrame(function () { cadrer(); var aApp = M.pieces.some(function (p) { var e = M.entree(p); return e && e.famille === 'appareil'; });
        if (!aApp) { var z = el.querySelector('.iso-apps'); if (!z.childNodes.length) construireApps(); z.hidden = false; majApps(); }
        dire(G.e.length && etatLive ? 'Tes traits sont encore là. À compléter : ' + etatLive : aApp ? 'Pars du point orange d\'un appareil, ou touche n\'importe où pour commencer un trait.' : 'Touche la grille pour commencer un trait, ou choisis un appareil à poser.', false); });
    }
    function fermer() {
      if (!ouvert) return;
      ouvert = false; el.hidden = true; document.body.classList.remove('iso-ouvert'); courant = null; apercu = null;
      var apres = M.json();
      if (avant && JSON.stringify(apres) !== avant) { M.charger(JSON.parse(avant), true); M.charger(apres); app.ui.rafraichir(); }   // un seul Ctrl+Z défait tout le dessin
      var R = app.R; if (R && R.ctl) R.ctl.enabled = true;
      if (R && R.cam && camAvant) { R.cam.position.copy(camAvant.p); R.cam.zoom = camAvant.z; R.cam.updateProjectionMatrix(); if (R.ctl && camAvant.t) { R.ctl.target.copy(camAvant.t); R.ctl.update(); } }
      if (app.D && G.e.length) app.D.cadrer(M);
    }
    window.addEventListener('resize', function () { if (ouvert) rendre(); });
    return { _sous: function (x, y) { var h = sous(x, y); return h && h.type; }, _vue: function () { return vue; }, _etat: function () { return { courant: courant && courant.id, apercu: apercu, gomme: gomme, mode45: mode45 }; }, _ecr: ecr, _restants: function () { return Object.keys(restants); }, _etatLive: function () { return etatLive; }, ouvrir: ouvrir, fermer: fermer, estOuvert: function () { return ouvert; }, dessin: function () { return G; }, _convertir: function () { ancres(); return convertir(G, { M: M, cat: cat, composantes: composantes }); }, _faire: faire };
  }

  A.dessin = { creerUI: creerUI, convertir: convertir, analyser: analyser, analyserTout: analyserTout, lots: lots, directionsOk: directionsOk, proj: proj };
})(Atelier);
