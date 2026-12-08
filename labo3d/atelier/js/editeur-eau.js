/* =====================================================================
   Atelier 3D — « Tester » : l'eau d'un appareil choisi coule dans le réseau d'évacuation construit.
   Chemin = graphe des ports (Atelier.analyse) ; eau, siphon et physique = moteur de Plomberie 3D
   (water.nappe, water.eauSiphon, physics.createModel : piston, autosiphonnage, glouglou si non ventilé).
   v1 : évacuation seulement (l'alimentation cuivre / PEX est affichée, sans simulation de pression).
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, q = O.q, U = 50.8;

  /* débit de vidange par appareil (L/s) [E] ; le lavabo plein suit le modèle calibré (BMS 126) */
  function creer(R, W, P, MG, D) {
    var THREE = R.THREE, V = R.V, PH = P.physics, VV = PH.vitesseVisuelle, K = PH.K;
    var T = null;   // test en cours

    function ri(mat, dn) { return O.dimMm(mat, dn).di / 2 / U; }
    function enU(p) { return V(p[0] / U, p[1] / U, p[2] / U); }
    /* poignée de siphon (repère local d'une pièce) → poignée en coordonnées monde, si la pièce reste dans un plan vertical x-y */
    function siphonMonde(h, piece) {
      if (!h || !h.curve || !piece || !piece.quat) return null;
      var up = q.rot(piece.quat, [0, 1, 0]), z = q.rot(piece.quat, [0, 0, 1]);
      if (up[1] < .999 || Math.abs(Math.abs(z[2]) - 1) > 1e-3) return null;
      var tr = function (p) { var w = v.add(v.mul(piece.pos, 1 / U), q.rot(piece.quat, [p.x, p.y, p.z])); return V(w[0], w[1], w[2]); };
      var pts = h.pts.map(tr), dy = piece.pos[1] / U;
      return Object.assign({}, h, { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), pts: pts, dipY: h.dipY + dy, weirY: h.weirY + dy, sortie: tr(h.sortie) });
    }
    function chaine(etapes) {   // points (mm) et rayons (u) le long des étapes, sans doublons
      var pts = [], ra = [];
      etapes.forEach(function (st) {
        var p = st.piece, mat = p.materiau || 'ABS', r0 = ri(mat, st.dn);
        st.pts.forEach(function (x) { if (!pts.length || v.dist(pts[pts.length - 1], x) > .5) { pts.push(x); ra.push(r0); } });
      });
      return { pts: pts, ra: ra };
    }
    /* profil le long d'une chaîne : pour s (0..1) → {vertical, pente, dn} */
    function profil(pts) {
      var L = [0]; for (var i = 1; i < pts.length; i++) L.push(L[i - 1] + v.dist(pts[i - 1], pts[i]));
      var tot = L[L.length - 1] || 1, segs = [];
      for (i = 1; i < pts.length; i++) {
        var d = v.sub(pts[i], pts[i - 1]), l = v.len(d) || 1, h = Math.hypot(d[0], d[2]);
        segs.push({ a: L[i - 1] / tot, b: L[i] / tot, vertical: Math.abs(d[1]) / l > .7, pente: h > 1 ? -d[1] / h : 0, l: l });
      }
      return { tot: tot, segs: segs, at: function (s) { for (var k = 0; k < segs.length; k++) if (s <= segs[k].b + 1e-9) return segs[k]; return segs[segs.length - 1]; } };
    }

    /* demarrer(M, analyse, idAppareil, rappel(message, fin)) */
    function demarrer(M, an, idApp, msg) {
      arreter();
      var ch = an.chemins.filter(function (c) { return c.source === idApp; })[0];
      if (!ch) return { ok: false, raison: "cet appareil n'a pas de sortie d'évacuation" };
      if (!ch.etapes.length) return { ok: false, raison: "la sortie de l'appareil n'est raccordée à rien : ajoute un siphon ou un tuyau" };
      var e = ch.appareil, trap = ch.trap;
      var etapes = ch.etapes.map(function (st) { return Object.assign({ piece: M.piece(st.id) || {}, entree: M.entree(st.id) }, st); });
      var iT = trap ? trap.index : -1, iV = ch.vent ? ch.vent.index : -1;
      // siphon dessiné (pièce siphon ou siphon intégré à l'appareil)
      var hS = trap ? D.poignee(trap.id) : null; if (hS && hS.siphon) hS = hS.siphon;
      var sipW = trap ? siphonMonde(hS, M.piece(trap.id)) : null;
      var seal = sipW ? W.eauSiphon(sipW, {}) : null;
      // bras (siphon → évent) et aval (évent → sortie)
      var bras = chaine(etapes.slice(iT + 1, iV >= 0 ? iV + 1 : etapes.length)), aval = iV >= 0 ? chaine(etapes.slice(iV)) : { pts: [], ra: [] };
      if (iV >= 0 && bras.pts.length > 1) {   // le bras s'arrête au centre du raccord de l'évent
        var c = ch.vent.centre, n0 = etapes[iV].pts.length === 3 ? 2 : 1; bras.pts[bras.pts.length - 1] = c;
        aval.pts = [c].concat(aval.pts.slice(n0)); aval.ra = [aval.ra[0] || bras.ra[0]].concat(aval.ra.slice(n0));
      }
      if (sipW && bras.pts.length) { bras.pts[0] = [sipW.sortie.x * U, sipW.sortie.y * U, sipW.sortie.z * U]; }
      var nB = bras.pts.length > 1 ? W.nappe(bras.pts.map(enU), bras.ra, { vitesse: 2.5 }) : null;
      var nA = aval.pts.length > 1 ? W.nappe(aval.pts.map(enU), aval.ra, { vitesse: 6, pas: .25 }) : null;
      var pfB = profil(bras.pts.length > 1 ? bras.pts : [[0, 0, 0], [1, 0, 0]]), pfA = profil(aval.pts.length > 1 ? aval.pts : [[0, 0, 0], [1, 0, 0]]);
      // modèle physique : lavabo calibré ; autres appareils : même modèle, vasque équivalente [E]
      var dnT = trap ? O.normDn(trap.dn) : O.normDn(ch.dnApp), Lbras = ch.vent ? ch.vent.bras : (ch.brasTotal || 3000);
      var penteB = (function () { var s = pfB.segs.filter(function (x) { return !x.vertical; }); return s.length ? Math.max(.002, s.reduce(function (a, x) { return a + x.pente * x.l; }, 0) / s.reduce(function (a, x) { return a + x.l; }, 0)) : 1 / 50; })();
      var fn = e.construire.fonction, wc = fn === 'toilette';
      var m = PH.createModel({ gardeMm: 50, diSiphonMm: O.dimMm('ABS', dnT).di, diBrasMm: O.dimMm('ABS', dnT).di, penteBras: penteB,
        event: PH.eventSelonBras({ longueurM: Lbras / 1000, sansEvent: !ch.vent }), vasqueL: wc ? 6 : fn === 'baignoire' ? 12 : 7 });
      m.vasquePleine(); m.start('sink');
      // air, bulles (glouglou), air de l'évent
      var fl = W.flux(), pBub = null, pAir = null;
      if (sipW) {
        var iBas = 0; sipW.pts.forEach(function (p, i) { if (p.y < sipW.pts[iBas].y) iBas = i; });
        var suite = bras.pts.slice(1, 3).map(function (x) { return [x[0] / U, x[1] / U + bras.ra[0] * .55, x[2] / U]; });
        pBub = W.chemin(sipW.pts.slice(iBas).concat(suite));
      }
      if (ch.vent && ch.vent.route.length) {
        var pts = [ch.vent.centre]; ch.vent.route.forEach(function (id) {
          var p = M.piece(id); if (!p) return; var last = pts[pts.length - 1];
          if (p.type === 'tuyau') { var aa = v.dist(p.a, last) < v.dist(p.b, last) ? [p.a, p.b] : [p.b, p.a]; pts.push(aa[0], aa[1]); } else pts.push(p.pos);
        });
        pAir = W.chemin(pts.reverse().map(function (x) { return [x[0] / U, x[1] / U, x[2] / U]; }));
      }
      var rsl = function (s) {   // remplissage de l'aval selon le profil (Manning en pente, film dans les colonnes)
        var sg = pfA.at(s); if (sg.vertical) return .5;
        var r = PH.ecoulementPente({ dn: dnT === '1-1/4' ? '1-1/2' : (O.dnNum(dnT) > 3 ? '4' : dnT), pente: sg.pente || 1e-4, debitLs: Math.max(.1, m.qIn) });
        return r.etat === 'contre-pente' ? .75 : Math.max(.06, r.remplissage);
      };
      T = { m: m, ch: ch, seal: seal, nB: nB, nA: nA, fl: fl, pBub: pBub, pAir: pAir, msg: msg, t: 0, fini: false, contre: pfA.segs.concat(pfB.segs).some(function (x) { return !x.vertical && x.pente < -2e-4; }),
        rsl: rsl, pfB: pfB, nom: e.nom };
      msg('L\'eau ' + (wc ? 'de la chasse' : 'de l\'appareil') + ' descend' + (trap ? ' : siphon ' + O.dnTxt(dnT) + ', bras de ' + O.longueurTxt(Lbras) + (ch.vent ? ', évent raccordé.' : ', AUCUN évent.') : ' (aucun siphon).'));
      return { ok: true };
    }

    function step(dt) {
      if (!T) return;
      var m = T.m; T.t += dt; m.advance(dt);
      var coule = m.qIn > .004, rb = m.remplissageBras !== undefined ? m.remplissageBras : .2;
      if (T.seal) T.seal.maj(m.hIn, m.hOut);
      if (T.nB) {
        var vB = m.vitesseBrasMs > 0 ? m.vitesseBrasMs : .6, len = m.phi, a0 = m.releasing ? 1 - len : 0, a1 = a0 + len;
        T.nB.couler(coule || m.phi > .02, dt, VV(m.phi > .02 ? (K.FRONT_SPEED_MS || 1) : vB));
        T.nB.maj(function (s) {
          if (!T.nB.dans(s)) return 0;
          if (m.phi > .02 && s >= a0 && s <= a1) return 1;   // bouchon d'eau (piston)
          var sg = T.pfB.at(s); return sg.vertical ? .5 : Math.max(.05, rb);
        }, dt, { vit: VV(vB) });
      }
      if (T.nA) {
        var fc = PH.filmColonne({ dn: '3', debitLs: Math.max(.1, m.qIn) });
        T.nA.couler(coule && (!T.nB || T.nB.fenetre().b > .98), dt, VV(Math.max(1, fc.vitesseTerminaleMs * .6)));
        T.nA.maj(function (s) { return T.nA.dans(s) ? T.rsl(s) : 0; }, dt, { film: fc.epaisseurSurRayon * 1.5 });
      }
      var E = W.emettre;
      if (T.pBub && m.airFlow > 0) E(T.fl.bulle, 'b', 10, dt, T.pBub, VV(.3), .1);
      if (T.pAir && m.qIn > .05) E(T.fl.airV, 'v', 16, dt, T.pAir, VV(PH.airEvent ? PH.airEvent({ debitEauLs: m.qIn }).vitesseMs : 1), .25);
      if (!T.fini && T.t > 2 && !m.busy()) {
        T.fini = true;
        var g = m.restSeal(), s = m.stats, txt = MG && MG.phraseGarde ? MG.phraseGarde(g) : 'Garde restante ' + Math.round(g) + ' mm';
        var pre = s.bubbles || s.rupture ? 'Glouglou : le siphon a été siphonné. ' : 'Vidange terminée. ';
        T.msg(pre + txt + (T.contre ? ' — Contre-pente : l\'eau reste au point bas.' : '') + (T.ch.fin && T.ch.fin.libre ? '' : ' — Le chemin ne se rend pas à une sortie libre.'), true);
      } else if (!T.fini && m.stats.rupture && !T.dejaGlou) { T.dejaGlou = true; T.msg('Glouglou! L\'eau qui file dans le bras aspire la garde du siphon (aucun évent assez proche).'); }
    }
    function arreter() { T = null; }
    return { demarrer: demarrer, step: step, arreter: arreter, actif: function () { return !!T; }, fini: function () { return T && T.fini; }, _etat: function () { return T; } };
  }
  A.eau = Object.freeze({ creer: creer });
})(Atelier);
