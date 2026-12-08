/* =====================================================================
   Atelier 3D — analyse du réseau d'évacuation (sans Three.js).
   1) Écoulement : depuis la sortie de chaque appareil, on suit le graphe des ports vers le bas (port le plus bas
      parmi ceux qui ne montent pas) jusqu'à une sortie libre : ce sont les chemins MOUILLÉS. Le reste est sec (ventilation).
   2) Vérifications du code : seulement des articles marqués [V] dans spec-physique-code.md.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, q = O.q;
  var BRAS_MAX = { '1-1/4': 1.5, '1-1/2': 1.8, '2': 2.4, '3': 3.6, '4': 9.8 };   // m — 2.5.6.3 4), tableau 2.5.6.3 [V]
  var PENTE_MIN = 1 / 50;                                                         // 2.4.8.1 1) DN 3 ou moins [V]
  var NOMS_APP = { lavabo: 'du lavabo', toilette: 'de la toilette', baignoire: 'de la baignoire', receveurDouche: 'de la douche', evierCuisine: "de l'évier",
    bacALaver: 'du bac à laver', colonneLaveuse: 'de la laveuse', avaloirSol: "de l'avaloir de sol", urinoir: "de l'urinoir", evierLaveVaisselle: "de l'évier", vidoir: 'du vidoir', chauffeEau: 'du chauffe-eau' };

  function analyser(M) {
    var cat = M.cat, res = { chemins: [], mouille: {}, defauts: [], infos: [] };
    var ent = function (id) { return M.entree(id); };
    var nomApp = function (e) { return NOMS_APP[e.construire.fonction] || ('de « ' + e.nom + ' »'); };

    /* centre de passage d'un raccord entre deux ports (pour les longueurs développées et l'eau) */
    function axePts(pid, pin, pout) {
      if (M.estTuyau(M.piece(pid))) return [pin.pos, pout.pos];
      if (v.dot(pin.dir, pout.dir) < -.99) return [pin.pos, pout.pos];
      var X = M._croisement(pin.pos, pin.dir, pout.pos, pout.dir);
      if (X && X.ecart < 3 && X.s < 0 && X.t < 0) return [pin.pos, X.p, pout.pos];
      return [pin.pos, pout.pos];
    }
    function longueur(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += v.dist(pts[i - 1], pts[i]); return L; }

    /* suivre l'eau depuis (id, port d'entrée) */
    function suivre(id, entreeNom, vus) {
      var etapes = [], fin = null;
      for (var garde = 0; garde < 500; garde++) {
        if (vus[id]) { fin = { boucle: true }; break; }
        vus[id] = 1;
        var e = ent(id), ports = M.ports(id), pin = M.port(id, entreeNom);
        if (!e || !pin) break;
        if (e.famille === 'appareil') { etapes.push({ id: id, entree: entreeNom, sortie: null, pts: [pin.pos], L: 0, dn: pin.dn, refoule: true }); fin = { appareil: id }; break; }
        var c = ports.filter(function (p) { return p.nom !== entreeNom; });
        if (!c.length) { etapes.push({ id: id, entree: entreeNom, sortie: null, pts: [pin.pos], L: 0, dn: pin.dn }); fin = { bouche: id }; break; }
        var bas = c.filter(function (p) { return p.dir[1] <= .5; }); if (!bas.length) bas = c;
        bas.sort(function (a, b) { return a.pos[1] - b.pos[1] || v.dot(b.dir, v.mul(pin.dir, -1)) - v.dot(a.dir, v.mul(pin.dir, -1)); });
        var pout = bas[0], pts = axePts(id, pin, pout);
        etapes.push({ id: id, entree: entreeNom, sortie: pout.nom, pts: pts, L: longueur(pts), dn: O.dnNum(pin.dn) < O.dnNum(pout.dn) ? pin.dn : pout.dn, dnIn: pin.dn, dnOut: pout.dn });
        var n = M.voisin(id, pout.nom);
        if (!n) { fin = { libre: true, id: id, nom: pout.nom, pos: pout.pos, dir: pout.dir }; break; }
        id = n.piece; entreeNom = n.nom;
      }
      return { etapes: etapes, fin: fin };
    }

    /* recherche d'une prise d'air (évent) depuis un port d'un raccord : chemin vers une sortie ouverte vers le haut,
       sans traverser de siphon ni d'appareil (la garde d'eau bloque l'air). Renvoie la liste des pièces ou null. */
    function priseAir(fid, port) {
      if (!M.voisin(fid, port.nom)) return port.dir[1] > .5 ? { route: [], ouvert: true } : null;
      var n0 = M.voisin(fid, port.nom), par = {}, file = [n0.piece]; par[n0.piece] = fid;
      while (file.length) {
        var id = file.shift(), e = ent(id);
        if (!e || e.famille === 'siphon' || e.famille === 'appareil' || e.famille === 'bouchon') continue;
        var ports = M.ports(id);
        for (var i = 0; i < ports.length; i++) {
          var n = M.voisin(id, ports[i].nom);
          if (!n) {
            if (ports[i].dir[1] > .5) { var route = [], x = id; while (x !== fid) { route.unshift(x); x = par[x]; } return { route: route, ouvert: false, bout: ports[i] }; }
            continue;
          }
          if (par[n.piece] === undefined && n.piece !== fid) { par[n.piece] = id; file.push(n.piece); }
        }
      }
      return null;
    }

    /* ---------- 1) chemins depuis chaque appareil ---------- */
    M.pieces.forEach(function (p) {
      var e = ent(p); if (!e || e.famille !== 'appareil') return;
      M.ports(p.id).forEach(function (sp) {
        if (sp.usage === 'alimentation' || /souder|sertir|filet/.test(sp.raccord)) return;
        var n = M.voisin(p.id, sp.nom), ch = { source: p.id, port: sp.nom, dnApp: sp.dn, appareil: e, etapes: [], fin: null, trap: null, vent: null };
        if (n) { var s = suivre(n.piece, n.nom, (function () { var o = {}; o[p.id] = 1; return o; })()); ch.etapes = s.etapes; ch.fin = s.fin; }
        else ch.fin = { libre: true, id: p.id, nom: sp.nom, pos: sp.pos, dir: sp.dir, direct: true };
        ch.etapes.forEach(function (st) { res.mouille[st.id] = 1; });
        // siphon : intégré à l'appareil, ou première pièce « siphon » du chemin
        if (e.siphonIntegre) ch.trap = { id: p.id, index: -1, dn: sp.dn, sortie: sp.pos, integre: true };
        else ch.etapes.some(function (st, i) { var es = ent(st.id); if (es && es.famille === 'siphon') { ch.trap = { id: st.id, index: i, dn: st.dnOut || st.dn, sortie: M.port(st.id, st.sortie) ? M.port(st.id, st.sortie).pos : st.pts[st.pts.length - 1] }; return true; } return false; });
        // évent : premier raccord après le siphon qui a une prise d'air sur un autre port
        if (ch.trap) {
          var Lb = 0;
          for (var i = ch.trap.index + 1; i < ch.etapes.length; i++) {
            var st = ch.etapes[i], es = ent(st.id);
            if (!M.estTuyau(M.piece(st.id)) && st.sortie) {
              var autres = M.ports(st.id).filter(function (pp) { return pp.nom !== st.entree && pp.nom !== st.sortie; }), trouve = null;
              autres.some(function (pp) { var r = priseAir(st.id, pp); if (r) { trouve = { port: pp, r: r }; return true; } return false; });
              if (trouve) {
                var demi = st.pts.length > 2 ? v.dist(st.pts[0], st.pts[1]) : st.L / 2;
                ch.vent = { index: i, id: st.id, port: trouve.port.nom, route: trouve.r.route, ouvert: trouve.r.ouvert, bras: Lb + demi, centre: st.pts.length > 2 ? st.pts[1] : v.lerp(st.pts[0], st.pts[st.pts.length - 1], .5) };
                break;
              }
            }
            Lb += st.L; void es;
          }
          if (!ch.vent) ch.brasTotal = Lb;
        }
        res.chemins.push(ch);
      });
    });

    /* ---------- 2) vérifications ---------- */
    var D = res.defauts, deja = {};
    function defaut(cle, o) { if (deja[cle]) return; deja[cle] = 1; D.push(o); }
    function centre(id) { var p = M.piece(id); if (!p) return [0, 0, 0]; return M.estTuyau(p) ? v.lerp(p.a, p.b, .5) : p.pos; }
    res.chemins.forEach(function (ch) {
      var e = ch.appareil, nA = nomApp(e);
      if (!ch.etapes.length && !ch.fin) return;
      if (!ch.trap) {
        if (ch.etapes.length) defaut('sans-siphon-' + ch.source, { article: 'à confirmer', titre: 'Aucun siphon après l\'appareil', texte: 'L\'eau ' + nA + ' entre dans le réseau sans passer par un siphon : ajoute un siphon sous l\'appareil.', ids: [ch.source], niveau: 'mal', aConfirmer: true });
        return;
      }
      var dnT = O.normDn(ch.trap.dn), max = BRAS_MAX[dnT];
      var trapIds = [ch.trap.id], brasIds = ch.etapes.slice(ch.trap.index + 1, ch.vent ? ch.vent.index + 1 : ch.etapes.length).map(function (s) { return s.id; });
      if (!ch.vent) {
        defaut('nonv-' + ch.trap.id, { article: 'Tableau 2.5.6.3', titre: 'Siphon non ventilé', texte: 'Le siphon ' + nA + ' n\'a aucun évent avant la sortie du réseau : une vidange peut le siphonner (glouglou) et laisser entrer les gaz d\'égout. Exigence générale de ventiler chaque siphon : article à confirmer.', ids: trapIds.concat(brasIds), niveau: 'mal' });
      } else {
        var Lm = ch.vent.bras / 1000;
        if (max && Lm > max + 1e-3) defaut('bras-' + ch.trap.id, { article: '2.5.6.3 4), tableau 2.5.6.3', titre: 'Bras de siphon trop long', texte: 'Bras de siphon ' + nA + ' : ' + O.longueurTxt(ch.vent.bras) + ' ; maximum ' + String(max).replace('.', ',') + ' m en ' + O.dnTxt(dnT) + ' (2.5.6.3 4), tableau 2.5.6.3).', ids: brasIds, niveau: 'mal' });
        var dMin = 2 * O.dnNum(dnT) * 25.4;
        if (!ch.trap.integre && ch.vent.bras < dMin - 1) defaut('court-' + ch.trap.id, { article: '2.5.6.3 1)a)', titre: 'Bras de siphon trop court', texte: 'Bras ' + nA + ' : ' + O.mmTxt(ch.vent.bras) + ', moins de 2 × le diamètre (' + O.mmTxt(dMin) + ') : siphon ventilé à la couronne (2.5.6.3 1)a)).', ids: trapIds.concat(brasIds), niveau: 'mal' });
        // 2.5.6.4 : l'évent monte au-dessus du niveau de débordement avant de se raccorder à un autre évent
        var deb = e.debordement !== null ? M.piece(ch.source).pos[1] + q.rot(M.piece(ch.source).quat, [0, e.debordement, 0])[1] : null;
        if (deb !== null) {
          var route = [ch.vent.id].concat(ch.vent.route), mauvais = null;
          for (var k = 1; k < route.length; k++) {
            var rp = M.piece(route[k]); if (!rp) continue;
            if (res.mouille[rp.id]) break;   // ventilation par la colonne (tuyau mouillé) : pas un évent individuel
            if (M.estTuyau(rp)) {
              var u = v.norm(v.sub(rp.b, rp.a));
              if (Math.abs(u[1]) < .5 && Math.max(rp.a[1], rp.b[1]) < deb - 1) { mauvais = { id: rp.id, pourquoi: 'horizontal sous le niveau de débordement' }; break; }
              if (Math.max(rp.a[1], rp.b[1]) >= deb) break;
            } else {
              var lies = M.ports(rp.id).filter(function (pp) { return M.voisin(rp.id, pp.nom); }).length;
              if (lies >= 3 && rp.pos[1] < deb - 1) { mauvais = { id: rp.id, pourquoi: 'raccordé à un autre tuyau sous le niveau de débordement' }; break; }
              if (rp.pos[1] >= deb) break;
            }
          }
          if (mauvais) defaut('evdeb-' + ch.trap.id, { article: '2.5.6.4 1)', titre: 'Évent raccordé sous le niveau de débordement', texte: 'L\'évent ' + nA + ' est ' + mauvais.pourquoi + ' (' + O.piPo(deb) + ' au-dessus du plancher) : s\'il se bouche, il servira de drain (2.5.6.4 1) et 2)).', ids: [mauvais.id], niveau: 'mal' });
        }
      }
      // 2.4.9.3 : aucun tuyau ni raccord en aval plus petit que la sortie de l'appareil
      var dApp = O.dnNum(ch.dnApp);
      ch.etapes.forEach(function (st, i) {
        var pp = M.piece(st.id), es = ent(st.id); if (!pp || i <= ch.trap.index && !ch.trap.integre && es && es.famille === 'siphon') return;
        var dmin = Math.min(O.dnNum(st.dnIn || st.dn), O.dnNum(st.dnOut || st.dn));
        if (dmin && dmin < dApp - 1e-6) defaut('dn-' + st.id, { article: 'Tableau 2.4.9.3', titre: 'Diamètre inférieur au minimum', texte: (M.estTuyau(pp) ? 'Tuyau ' : (es ? es.nom : 'Raccord') + ' : ') + O.dnTxt(st.dn) + ' en aval de la sortie ' + nA + ' (' + O.dnTxt(ch.dnApp) + ') : le diamètre ne doit pas diminuer (tableau 2.4.9.3).', ids: [st.id], niveau: 'mal' });
      });
      // 2.2.4.3 : coude court au pied de colonne (vertical → horizontal), en aval de l'évent
      var debut = ch.vent ? ch.vent.index + 1 : ch.etapes.length;
      for (var j = debut; j < ch.etapes.length; j++) {
        var st2 = ch.etapes[j], ec = ent(st2.id);
        if (!ec || ec.famille !== 'coude' || ec.rayon !== 'court' || !st2.sortie) continue;
        var pin = M.port(st2.id, st2.entree), pout = M.port(st2.id, st2.sortie);
        if (O.dnNum(pin.dn) <= 4 && pin.dir[1] > .7 && Math.abs(pout.dir[1]) < .3)
          defaut('pied-' + st2.id, { article: '2.2.4.3 1) et 2)', titre: 'Coude court au pied de colonne', texte: 'Changement de direction vertical → horizontal avec un coude 90° court : il faut deux coudes 45° ou un coude 90° à grand rayon (2.2.4.3).', ids: [st2.id], niveau: 'mal' });
      }
    });
    // pentes et tés sanitaires : sur toutes les pièces mouillées
    var vusP = {};
    res.chemins.forEach(function (ch) {
      ch.etapes.forEach(function (st) {
        if (vusP[st.id + st.entree]) return; vusP[st.id + st.entree] = 1;
        var pp = M.piece(st.id); if (!pp) return;
        if (M.estTuyau(pp) && st.sortie) {
          var A0 = pp[st.entree], B0 = pp[st.sortie], d = v.sub(B0, A0), h = Math.hypot(d[0], d[2]), L = v.len(d);
          if (h > 1 && Math.abs(d[1]) / L < .3 && O.dnNum(pp.dn) <= 3) {
            var p = -d[1] / h, chute = -d[1];
            if (p < -2e-4) defaut('pente-' + pp.id, { article: '2.4.8.1 1)', titre: 'Contre-pente', texte: 'Tuyau ' + O.dnTxt(pp.dn) + ' en contre-pente (' + O.penteTxt(p) + ', remonte de ' + O.mmTxt(-chute) + ') : l\'eau stagne et les solides se déposent. Minimum 1/50 (2.4.8.1 1)).', ids: [pp.id], niveau: 'mal' });
            else if (p < PENTE_MIN - 2e-4) defaut('pente-' + pp.id, { article: '2.4.8.1 1)', titre: 'Pente insuffisante', texte: 'Tuyau ' + O.dnTxt(pp.dn) + ' : pente ' + O.penteTxt(p) + ' (chute ' + O.mmTxt(chute) + ' sur ' + O.piPo(h) + '). Minimum 1/50, 1/4 po/pi (2.4.8.1 1)).', ids: [pp.id], niveau: 'mal' });
          }
        }
        var e = ent(st.id);
        if (e && e.famille === 'te' && e.sanitaire) {
          var ph = M.port(st.id, 'haut') || M.ports(st.id)[0], pb = M.port(st.id, 'branche');
          if (ph && Math.abs(ph.dir[1]) < .7) {
            var nb = pb && M.voisin(st.id, 'branche'), brancheSeche = nb && !res.mouille[nb.piece];
            if (!brancheSeche) defaut('tesan-' + st.id, { article: '2.2.4.2 1)', titre: 'Té sanitaire couché à l\'horizontale', texte: 'Un té sanitaire est interdit dans un tuyau d\'évacuation nominalement horizontal (sauf pour raccorder un évent) : utilise un « Y » (2.2.4.2 1)).', ids: [st.id], niveau: 'mal' });
          }
        }
      });
    });
    D.forEach(function (d) { d.ancre = centre(d.ids[0]); });
    if (!res.chemins.length && M.pieces.length) res.infos.push('Ajoute un appareil (lavabo, toilette…) : l\'app suit l\'écoulement depuis sa sortie pour vérifier le réseau.');
    res.chemins.forEach(function (ch) {
      if (ch.fin && ch.fin.appareil) res.infos.push('L\'eau ' + nomApp(ch.appareil) + ' arrive dans un autre appareil : vérifie le sens des raccords.');
    });
    return res;
  }

  /* sensFlux pour le modèle : 'sort' si l'eau quitte la pièce par ce port, 'entre' si elle y entre */
  function sensFlux(res) {
    var m = {};
    res.chemins.forEach(function (ch) { ch.etapes.forEach(function (st) { if (st.entree) m[st.id + ':' + st.entree] = 'entre'; if (st.sortie) m[st.id + ':' + st.sortie] = 'sort'; }); });
    return function (id, nom) { return m[id + ':' + nom] || null; };
  }

  A.analyse = Object.freeze({ analyser: analyser, sensFlux: sensFlux, BRAS_MAX: BRAS_MAX });
})(Atelier);
