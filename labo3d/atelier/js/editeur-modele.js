/* =====================================================================
   Atelier 3D — modèle du montage (sans Three.js : testable dans Node).
   Pièce de la banque : {id, ref, pos:[mm], quat:[x,y,z,w]} ; tuyau : {id, type:'tuyau', materiau, dn, usage, a:[mm], b:[mm]}.
   Repère : x → droite, y ↑, z vers l'élève ; tout en mm. Les liens entre pièces sont DÉDUITS de la géométrie
   (deux ports au même point, directions opposées) : aucun lien à tenir à jour.
   Chaque opération passe par faire() : instantané pour Annuler / Rétablir.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v, q = O.q;
  var TOL_POS = 3, TOL_DIR = -0.97, HIST_MAX = 120;
  var BOUT_MIN = 50;   // bout de tuyau ajouté entre deux emboîtures femelles (mm, sans compter les emboîtures)

  function creer(cat) {
    var M = { pieces: [], nom: 'Nouveau montage', cat: cat, version: 0 };
    var hist = [], refaire = [], seq = 1, cache = null, ecoute = [];
    M.surChangement = function (f) { ecoute.push(f); };
    function change(raison) { M.version++; cache = null; ecoute.forEach(function (f) { f(raison); }); }
    function nouvelId(prefixe) { var id; do { id = (prefixe || 'p') + (seq++); } while (M.pieces.some(function (p) { return p.id === id; })); return id; }
    M.piece = function (id) { for (var i = 0; i < M.pieces.length; i++) if (M.pieces[i].id === id) return M.pieces[i]; return null; };
    M.estTuyau = function (p) { return p && p.type === 'tuyau'; };
    M.entree = function (p) {
      if (typeof p === 'string') p = M.piece(p);
      if (!p) return null;
      if (p.type === 'tuyau') return { id: 'tuyau', nom: 'Tuyau ' + p.materiau + ' ' + O.dnTxt(p.dn), materiau: p.materiau, famille: 'tuyau', usage: p.usage || 'evacuation', dn: p.dn, ports: [], construire: { fonction: 'tuyau', params: {} } };
      return cat.get(p.ref);
    };
    M.nomPiece = function (p) {
      if (typeof p === 'string') p = M.piece(p); if (!p) return '';
      if (p.type === 'tuyau') return 'Tuyau ' + p.materiau + ' ' + O.dnTxt(p.dn) + ' — ' + O.piPo(M.longueur(p));
      var e = M.entree(p); return e ? e.nom : 'Pièce inconnue (' + p.ref + ')';
    };
    M.longueur = function (p) { return v.dist(p.a, p.b); };

    /* ---------- Ports (monde) ---------- */
    function portsDe(p) {
      if (p.type === 'tuyau') {
        var u = v.norm(v.sub(p.b, p.a)), base = { piece: p.id, dn: p.dn, raccord: 'tuyau', emboiture: 0, materiau: p.materiau, usage: p.usage || 'evacuation', famille: 'tuyau' };
        return [Object.assign({ nom: 'a', pos: p.a.slice(), bouche: p.a.slice(), dir: v.mul(u, -1) }, base), Object.assign({ nom: 'b', pos: p.b.slice(), bouche: p.b.slice(), dir: u }, base)];
      }
      var e = cat.get(p.ref); if (!e || e.famille === 'support') return [];   // support : point d'accroche, pas une sortie
      return e.ports.map(function (pt) {
        return { piece: p.id, nom: pt.nom, pos: v.add(p.pos, q.rot(p.quat, pt.pos)), bouche: v.add(p.pos, q.rot(p.quat, pt.bouche || pt.pos)), dir: v.norm(q.rot(p.quat, pt.dir)), dn: pt.dn, raccord: pt.raccord,
          emboiture: pt.emboiture, materiau: pt.materiau || e.materiau, usage: pt.usage || e.usage, famille: e.famille };
      });
    }
    function calc() {
      if (cache) return cache;
      var ports = [], parPiece = {}, lien = {};
      M.pieces.forEach(function (p) { var l = portsDe(p); parPiece[p.id] = l; ports = ports.concat(l); });
      for (var i = 0; i < ports.length; i++) for (var j = i + 1; j < ports.length; j++) {
        var a = ports[i], b = ports[j]; if (a.piece === b.piece) continue;
        if (Math.abs(a.pos[0] - b.pos[0]) > TOL_POS || Math.abs(a.pos[1] - b.pos[1]) > TOL_POS || Math.abs(a.pos[2] - b.pos[2]) > TOL_POS) continue;
        if (v.dot(a.dir, b.dir) > TOL_DIR) continue;
        var ka = a.piece + ':' + a.nom, kb = b.piece + ':' + b.nom; if (lien[ka] || lien[kb]) continue;
        lien[ka] = b; lien[kb] = a;
      }
      cache = { ports: ports, parPiece: parPiece, lien: lien };
      return cache;
    }
    M.ports = function (id) { return id ? (calc().parPiece[id] || []) : calc().ports; };
    M.port = function (id, nom) { var l = M.ports(id); for (var i = 0; i < l.length; i++) if (l[i].nom === nom) return l[i]; return null; };
    M.voisin = function (id, nom) { return calc().lien[id + ':' + nom] || null; };
    M.libres = function () { var L = calc().lien; return calc().ports.filter(function (p) { return !L[p.piece + ':' + p.nom]; }); };
    M.voisins = function (id) { return M.ports(id).map(function (p) { return M.voisin(id, p.nom); }).filter(Boolean); };

    /* ---------- Historique ---------- */
    function instant() { return JSON.stringify({ pieces: M.pieces, nom: M.nom }); }
    function restaurer(s) { var o = JSON.parse(s); M.pieces = o.pieces; M.nom = o.nom; }
    /* faire(libellé, fonction) : instantané, exécution ; en cas d'erreur, rien n'est changé */
    M.faire = function (lib, f) {
      var avant = instant(), r;
      try { r = f(); } catch (e) { restaurer(avant); cache = null; throw e; }
      if (r && r.ok === false) { restaurer(avant); cache = null; return r; }
      hist.push({ s: avant, lib: lib }); if (hist.length > HIST_MAX) hist.shift(); refaire = [];
      change(lib); return r;
    };
    M.annuler = function () { if (!hist.length) return false; var h = hist.pop(); refaire.push({ s: instant(), lib: h.lib }); restaurer(h.s); change('annuler'); return h.lib; };
    M.retablir = function () { if (!refaire.length) return false; var h = refaire.pop(); hist.push({ s: instant(), lib: h.lib }); restaurer(h.s); change('retablir'); return h.lib; };
    M.peutAnnuler = function () { return hist.length > 0; };
    M.peutRetablir = function () { return refaire.length > 0; };

    /* ---------- Ajout de base ---------- */
    function ajouterPiece(ref, pos, quat) { var p = { id: nouvelId('p'), ref: ref, pos: v.rond(pos, 2), quat: q.rond(q.norm(quat || q.id())) }; M.pieces.push(p); cache = null; return p; }
    function ajouterTuyau(a, b, mat, dn, usage, ref) {
      var t = { id: nouvelId('t'), type: 'tuyau', materiau: mat, dn: O.normDn(dn), usage: usage || 'evacuation', a: v.rond(a, 2), b: v.rond(b, 2) };
      if (ref) t.ref = ref;
      M.pieces.push(t); cache = null; return t;
    }
    M.ajouter = function (ref, pos, quat) {
      var e = cat.get(ref); if (!e) return { ok: false, raison: 'pièce inconnue' };
      if (e.famille === 'tuyau') return M.faire('Ajouter un tuyau', function () { return { ok: true, id: ajouterTuyau(pos, v.add(pos, [610, 0, 0]), e.materiau, e.dn, e.usage, e.id).id }; });
      if (e.famille === 'support') return { ok: false, raison: 'un support se pose sur un tuyau : choisis d\'abord le tuyau' };
      return M.faire('Ajouter ' + e.nom, function () { return { ok: true, id: ajouterPiece(ref, pos, quat).id }; });
    };

    /* ---------- Rotations utiles ---------- */
    /* rotation qui amène a1 → a2 et (autant que possible) b1 → b2 */
    function rotDeux(a1, b1, a2, b2) {
      var q1 = q.entre(a1, a2), bb = q.rot(q1, b1);
      var pb = v.sub(bb, v.mul(a2, v.dot(bb, a2))), pc = v.sub(b2, v.mul(a2, v.dot(b2, a2)));
      if (v.len(pb) < 1e-6 || v.len(pc) < 1e-6) return q1;
      pb = v.norm(pb); pc = v.norm(pc);
      var ang = Math.atan2(v.dot(v.cross(pb, pc), a2), v.dot(pb, pc));
      return q.norm(q.mul(q.axe(a2, ang), q1));
    }
    M._rotDeux = rotDeux;
    /* point d'intersection (ou milieu du plus court segment) de deux droites p + s·d */
    function croisement(p1, d1, p2, d2) {
      var w = v.sub(p1, p2), a = v.dot(d1, d1), b = v.dot(d1, d2), c = v.dot(d2, d2), d = v.dot(d1, w), e = v.dot(d2, w), den = a * c - b * b;
      if (Math.abs(den) < 1e-9) return null;
      var s = (b * e - c * d) / den, t = (a * e - b * d) / den, X1 = v.add(p1, v.mul(d1, s)), X2 = v.add(p2, v.mul(d2, t));
      return { p: v.lerp(X1, X2, .5), ecart: v.dist(X1, X2), s: s, t: t };
    }
    M._croisement = croisement;

    /* ---------- Sous-ensembles et déplacements rigides ---------- */
    /* pièces atteintes depuis depart sans passer par exclu ; cycle = exclu atteint par un autre chemin */
    function sousArbre(depart, exclu) {
      var vu = {}, file = [depart], cycle = false; vu[depart] = 1;
      while (file.length) {
        var id = file.shift();
        M.voisins(id).forEach(function (n) {
          if (n.piece === exclu) { if (id !== depart) cycle = true; return; }
          if (!vu[n.piece]) { vu[n.piece] = 1; file.push(n.piece); }
        });
      }
      return { ids: Object.keys(vu), cycle: cycle };
    }
    M.sousArbre = sousArbre;
    M.composante = function (id) { return sousArbre(id, null).ids; };
    /* applique p → c + R(p − c) + t aux pièces ids */
    function rigide(ids, c, Rq, t) {
      t = t || [0, 0, 0]; Rq = Rq || q.id();
      var f = function (p) { return v.rond(v.add(v.add(c, q.rot(Rq, v.sub(p, c))), t), 2); };
      ids.forEach(function (id) {
        var p = M.piece(id); if (!p) return;
        if (p.type === 'tuyau') { p.a = f(p.a); p.b = f(p.b); }
        else { p.pos = f(p.pos); p.quat = q.rond(q.norm(q.mul(Rq, p.quat))); }
      });
      cache = null;
    }
    M._rigide = rigide;

    /* ---------- Choix du port et de l'orientation pour emboîter ---------- */
    function choisirPort(pA, e, force) {
      var cands = e.ports.map(function (pt, k) { return { k: k, c: O.compat(pA, { materiau: pt.materiau || e.materiau, dn: pt.dn, raccord: pt.raccord }) }; });
      if (force !== undefined && cands[force]) return cands[force];
      var ok = cands.filter(function (x) { return x.c.ok; });
      if (!ok.length) return null;
      var pref = Math.abs(pA.dir[1]) < .5 ? ['branche', 'entree', 'a', 'grand', 'haut', 'bas'] : pA.dir[1] > 0 ? ['bas', 'entree', 'a', 'grand', 'petit'] : ['haut', 'entree', 'a', 'grand'];
      if (e.famille === 'siphon') pref = pA.dir[1] < -.5 ? ['entree'] : ['sortie', 'entree'];
      ok.sort(function (x, y) {
        var dx = x.c.mode === 'direct' ? 0 : 1, dy = y.c.mode === 'direct' ? 0 : 1; if (dx !== dy) return dx - dy;
        var ix = pref.indexOf(e.ports[x.k].nom), iy = pref.indexOf(e.ports[y.k].nom);
        return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
      });
      return ok[0];
    }
    M.portsCompatibles = function (pA, ref) {
      var e = cat.get(ref); if (!e) return [];
      return e.ports.map(function (pt, k) { return { k: k, nom: pt.nom, c: O.compat(pA, { materiau: pt.materiau || e.materiau, dn: pt.dn, raccord: pt.raccord }) }; }).filter(function (x) { return x.c.ok; });
    };
    /* orientation : port k opposé à pA, puis rotation autour de l'axe (crans de 45°) ; tour = null → meilleur cran */
    function orienter(e, k, dirA, tour) {
      var q1 = q.entre(e.ports[k].dir, v.mul(dirA, -1)), best = null;
      for (var i = 0; i < 8; i++) {
        var Q = q.norm(q.mul(q.axe(dirA, i * Math.PI / 4), q1));
        if (tour !== null && tour !== undefined) { if (i === ((tour % 8) + 8) % 8) return Q; continue; }
        var sc = 0;
        e.ports.forEach(function (pt, j) {
          if (j === k) return; var d = q.rot(Q, pt.dir);
          sc -= 3 * Math.abs(d[2]);                                       // reste dans le plan du dessin (z = 0)
          sc += (e.usage === 'ventilation' ? .6 : -.6) * d[1];            // évacuation : vers le bas ; ventilation : vers le haut
          sc += .2 * d[0];                                                // départage : vers la droite
          if (pt.nom === 'haut') sc += 1.5 * d[1];                        // un té reste debout
        });
        if (e.famille === 'appareil') { var up = q.rot(Q, [0, 1, 0]); sc += 5 * up[1]; }
        if (!best || sc > best.sc + 1e-6) best = { sc: sc, Q: Q };
      }
      return redresser(best.Q, e, k);
    }
    /* un port presque vertical (< 2,5°, ex. té posé au bout d'un tuyau en pente) devient exactement vertical :
       la petite différence d'angle au joint est celle de la pente intégrée aux raccords */
    function redresser(Q, e, k) {
      for (var j = 0; j < e.ports.length; j++) {
        if (j === k) continue; var d = q.rot(Q, e.ports[j].dir);
        if (Math.abs(d[1]) > .99905 && Math.abs(d[1]) < .9999999) return q.norm(q.mul(q.entre(d, [0, d[1] > 0 ? 1 : -1, 0]), Q));
      }
      return Q;
    }

    /* propositions de réduction / adaptateur entre pA et la pièce e */
    function proposer(pA, e) {
      var res = [];
      cat.tout.forEach(function (r) {
        if (r.famille !== 'reduction' && r.famille !== 'adaptateur') return;
        r.ports.forEach(function (X, ix) {
          var cX = O.compat(pA, { materiau: X.materiau || r.materiau, dn: X.dn, raccord: X.raccord }); if (!cX.ok) return;
          r.ports.forEach(function (Y, iy) {
            if (iy === ix) return;
            var okY = e.ports.some(function (pt) { return O.compat({ materiau: Y.materiau || r.materiau, dn: Y.dn, raccord: Y.raccord }, { materiau: pt.materiau || e.materiau, dn: pt.dn, raccord: pt.raccord }).ok; });
            if (e.famille === 'tuyau') okY = O.compat({ materiau: Y.materiau || r.materiau, dn: Y.dn, raccord: Y.raccord }, { materiau: e.materiau, dn: e.dn, raccord: 'tuyau' }).ok;
            if (okY && !res.some(function (z) { return z.ref === r.id; })) res.push({ ref: r.id, nom: r.nom, port: ix, sortie: Y.nom, direct: cX.mode === 'direct' });
          });
        });
      });
      res.sort(function (a, b) { return (b.direct ? 1 : 0) - (a.direct ? 1 : 0); });
      return res.slice(0, 4);
    }
    M.proposer = function (idA, nomA, ref) { var pA = M.port(idA, nomA), e = cat.get(ref); return pA && e ? proposer(pA, e) : []; };

    /* compatibilité d'une pièce de la banque avec un port libre : {ok, mode, raison} */
    M.compatAvec = function (idA, nomA, ref) {
      var pA = M.port(idA, nomA), e = cat.get(ref); if (!pA || !e) return { ok: false, raison: '' };
      if (e.famille === 'tuyau') return O.compat(pA, { materiau: e.materiau, dn: e.dn, raccord: 'tuyau' });
      var ch = choisirPort(pA, e);
      if (ch) return ch.c;
      var r = e.ports.map(function (pt) { return O.compat(pA, { materiau: pt.materiau || e.materiau, dn: pt.dn, raccord: pt.raccord }); })[0];
      return r || { ok: false, raison: 'aucune sortie' };
    };

    /* emboiter(idA, nomA, ref, {port, tour}) → {ok, id, idBout, port, compat, propositions} */
    M.emboiter = function (idA, nomA, ref, o) {
      o = o || {}; var pA = M.port(idA, nomA), e = cat.get(ref);
      if (!pA || !e) return { ok: false, raison: 'sortie ou pièce introuvable' };
      if (M.voisin(idA, nomA)) return { ok: false, raison: 'cette sortie est déjà raccordée' };
      if (e.famille === 'support') return { ok: false, raison: 'un support se pose sur un tuyau : choisis le tuyau, puis le support' };
      if (e.famille === 'tuyau') {
        var c0 = O.compat(pA, { materiau: e.materiau, dn: e.dn, raccord: 'tuyau' });
        if (!c0.ok) return { ok: false, raison: c0.raison, propositions: proposer(pA, e) };
        return M.tirerTuyau(idA, nomA, o.longueur || 305, { materiau: e.materiau, ref: e.id });
      }
      var ch = choisirPort(pA, e, o.port);
      if (!ch || !ch.c.ok) {
        var r0 = ch ? ch.c : M.compatAvec(idA, nomA, ref);
        return { ok: false, raison: r0.raison || 'incompatible', propositions: proposer(pA, e) };
      }
      return M.faire('Emboîter ' + e.nom, function () {
        var Q = orienter(e, ch.k, pA.dir, o.tour), base = pA.pos, idBout = null;
        if (ch.c.mode === 'bout') {
          var Lb = BOUT_MIN + 2 * (pA.emboiture || 0);
          var t = ajouterTuyau(pA.pos, v.add(pA.pos, v.mul(pA.dir, Lb)), O.famMat(pA.materiau), pA.dn, pA.usage); idBout = t.id; base = t.b;
        }
        var p = ajouterPiece(e.id, v.sub(base, q.rot(Q, e.ports[ch.k].pos)), Q);
        return { ok: true, id: p.id, idBout: idBout, port: ch.k, compat: ch.c };
      });
    };

    /* ---------- Tuyaux ---------- */
    /* sensFlux(id, nom) : branché par l'interface (analyse) → 'sort' (l'eau sort de la pièce par ce port), 'entre' ou null */
    M.sensFlux = null;
    function sensPenteDefaut(pA) {
      var f = M.sensFlux ? M.sensFlux(pA.piece, pA.nom) : null;
      if (f === 'sort') return 1; if (f === 'entre') return -1;
      var e = M.entree(pA.piece);
      if (e && (e.famille === 'te' || e.famille === 'y') && pA.nom === 'branche') return -1;
      return 1;
    }
    /* direction d'un tuyau tiré depuis pA : pente appliquée si horizontal et en évacuation */
    function dirTirage(pA, pente, sens) {
      var d = pA.dir;
      if ((pA.usage === 'evacuation' || pA.usage === 'egout') && Math.abs(d[1]) < .2 && pente) {
        var h = v.norm([d[0], 0, d[2]]); d = v.norm([h[0], -sens * pente, h[2]]);
      }
      return d;
    }
    M.dirTirage = function (idA, nomA, o) {
      o = o || {}; var pA = M.port(idA, nomA); if (!pA) return null;
      return dirTirage(pA, o.pente === undefined ? 1 / 50 : o.pente, o.sens || sensPenteDefaut(pA));
    };
    /* tirerTuyau(idA, nomA, longueurMm, {pente, sens}) */
    M.tirerTuyau = function (idA, nomA, L, o) {
      o = o || {}; var pA = M.port(idA, nomA);
      if (!pA) return { ok: false, raison: 'sortie introuvable' };
      if (M.voisin(idA, nomA)) return { ok: false, raison: 'cette sortie est déjà raccordée' };
      var mat = o.materiau || pA.materiau, c = O.compat(pA, { materiau: mat, dn: pA.dn, raccord: 'tuyau' });
      if (!c.ok) return { ok: false, raison: pA.raccord === 'CM' || pA.raccord === 'souder-M' || pA.raccord === 'filet-M' ? 'cette sortie est mâle : emboîte-la dans un raccord (ex. un siphon), pas dans un tuyau' : c.raison };
      L = Math.max(10, +L || 0);
      return M.faire('Tirer un tuyau', function () {
        var d = dirTirage(pA, o.pente === undefined ? 1 / 50 : o.pente, o.sens || sensPenteDefaut(pA));
        var t = ajouterTuyau(pA.pos, v.add(pA.pos, v.mul(d, L)), O.famMat(mat), pA.dn, pA.usage === 'egout' ? 'egout' : pA.usage, o.ref);
        return { ok: true, id: t.id };
      });
    };

    /* allonger(tid, 'a'|'b', mm) : prolonge un tuyau par son bout libre (glisser depuis le bout d'un tuyau) */
    M.allonger = function (tid, nom, d) {
      var t = M.piece(tid); if (!t || t.type !== 'tuyau' || (nom !== 'a' && nom !== 'b')) return { ok: false };
      if (M.voisin(tid, nom)) return { ok: false, raison: 'ce bout est déjà raccordé' };
      return M.faire('Allonger le tuyau', function () {
        var u = v.norm(v.sub(t[nom], t[nom === 'a' ? 'b' : 'a'])); t[nom] = v.rond(v.add(t[nom], v.mul(u, d)), 2); cache = null; return { ok: true, id: tid };
      });
    };

    /* ---------- Relier deux sorties ---------- */
    function coudesPour(mat, dn, angleDeg) {
      return cat.tout.filter(function (e) {
        if (e.famille !== 'coude' || O.famMat(e.materiau) !== O.famMat(mat) || e.ports.length !== 2 || e.ports[0].dn !== dn || e.ports[1].dn !== dn) return false;
        var a = Math.acos(Math.max(-1, Math.min(1, v.dot(e.ports[0].dir, e.ports[1].dir)))) * 180 / Math.PI;   // 90° : ports ⟂ ; 45° : 135° entre ports
        return Math.abs((180 - a) - angleDeg) < 4;
      }).sort(function (a, b) { return (b.rayon === 'grand' ? 1 : 0) - (a.rayon === 'grand' ? 1 : 0); });
    }
    /* centre (croisement des axes) d'un coude, repère local */
    function centreCoude(e) { var c = croisement(e.ports[0].pos, e.ports[0].dir, e.ports[1].pos, e.ports[1].dir); return c ? c.p : [0, 0, 0]; }
    /* plan : liste d'étapes {coude: entrée, X: point de croisement, dIn (sens de l'écoulement entrant), dOut} */
    function planCoudes(pA, pB, pts) {
      // pts : sommets [A, X1, (X2), B] ; renvoie la liste des coudes et des tuyaux, ou null si impossible
      var mat = pA.materiau, dn = pA.dn, coudes = [], segs = [];
      /* 8 déc. (Jeremy : « le choix automatique doit respecter le code : deux 45 ») : en évacuation, un virage de 90° à l'horizontale
         se fait avec deux coudes de 45° (coin coupé) quand il y a la place ; le pied de colonne garde son coude à grand rayon */
      if (pA.usage === 'evacuation' || pA.usage === 'egout') {
        var np = [pts[0]], horiz = function (d) { return Math.abs(d[1]) < .3; };
        for (var j = 1; j < pts.length - 1; j++) {
          var di = v.sub(pts[j], pts[j - 1]), dout = v.sub(pts[j + 1], pts[j]), li = v.len(di), lo = v.len(dout), ui = v.mul(di, 1 / (li || 1)), uo = v.mul(dout, 1 / (lo || 1));
          var a90 = Math.abs(v.dot(ui, uo)) < .05, cc = Math.min(110 + O.dnNum(dn) * 45, li * .42, lo * .42);
          if (a90 && horiz(ui) && horiz(uo) && cc >= 90 && coudesPour(mat, dn, 45).length) { np.push(v.sub(pts[j], v.mul(ui, cc)), v.add(pts[j], v.mul(uo, cc))); }
          else np.push(pts[j]);
        }
        np.push(pts[pts.length - 1]); pts = np;
      }
      for (var i = 1; i < pts.length - 1; i++) {
        var dIn = v.norm(v.sub(pts[i], pts[i - 1])), dOut = v.norm(v.sub(pts[i + 1], pts[i]));
        var ang = Math.acos(Math.max(-1, Math.min(1, v.dot(dIn, dOut)))) * 180 / Math.PI;
        var cs = coudesPour(mat, dn, ang); if (!cs.length) return { erreur: 'aucun coude de ' + Math.round(ang) + '° en ' + mat + ' ' + O.dnTxt(dn) + ' dans la banque' };
        var e = cs[0], c = centreCoude(e), Q = rotDeux(e.ports[0].dir, e.ports[1].dir, v.mul(dIn, -1), dOut);
        var pos = v.sub(pts[i], q.rot(Q, c));
        coudes.push({ ref: e.id, nom: e.nom, pos: pos, quat: Q, p0: v.add(pos, q.rot(Q, e.ports[0].pos)), p1: v.add(pos, q.rot(Q, e.ports[1].pos)) });
      }
      var bouts = [pA.pos].concat(coudes.reduce(function (l, c) { return l.concat([c.p0, c.p1]); }, []), [pB.pos]);
      for (i = 0; i < bouts.length; i += 2) {
        var L = v.dist(bouts[i], bouts[i + 1]), k = i / 2, dir = v.norm(v.sub(pts[k + 1], pts[k]));
        var bord = (i === 0 && pA.raccord === 'tuyau') || (i === bouts.length - 2 && pB.raccord === 'tuyau');
        if (L < .5) { if (!bord) return { erreur: 'pas assez de place pour les coudes et un bout de tuyau' }; continue; }
        if (v.dot(v.norm(v.sub(bouts[i + 1], bouts[i])), dir) < .99) return { erreur: 'pas assez de place pour les coudes' };
        segs.push([bouts[i], bouts[i + 1]]);
      }
      return { coudes: coudes, segs: segs, mat: mat, dn: dn };
    }
    /* solutionsRelier(A, B) → [{label, plan}] (vide si rien de simple) ; {erreur} en cas d'incompatibilité */
    M.solutionsRelier = function (idA, nomA, idB, nomB) {
      var pA = M.port(idA, nomA), pB = M.port(idB, nomB);
      if (!pA || !pB) return { erreur: 'sortie introuvable' };
      if (idA === idB) return { erreur: 'choisis une sortie d\'une autre pièce' };
      if (M.voisin(idA, nomA) || M.voisin(idB, nomB)) return { erreur: 'une des sorties est déjà raccordée' };
      var tA = { materiau: pA.materiau, dn: pA.dn, raccord: 'tuyau' };
      var memeTuyau = function (p) { return O.famMat(p.materiau) === O.famMat(pA.materiau) && p.dn === pA.dn ? { ok: true } : { ok: false, raison: 'matériau ou diamètre différent (' + p.materiau + ' ' + O.dnTxt(p.dn) + ')' }; };
      var cA = pA.raccord === 'tuyau' ? memeTuyau(pA) : O.compat(pA, tA), cB = pB.raccord === 'tuyau' ? memeTuyau(pB) : O.compat(pB, tA);
      if (pA.raccord === 'tuyau' && pB.raccord === 'tuyau' && v.dot(pA.dir, pB.dir) < -.996) return { erreur: 'deux bouts de tuyau face à face : il faut un manchon (ou allonge un des tuyaux)' };
      if (!cA.ok) return { erreur: 'sortie de départ : ' + cA.raison };
      if (!cB.ok) return { erreur: 'sortie d\'arrivée : ' + cB.raison + (pA.dn !== pB.dn ? ' (ajoute d\'abord une réduction)' : '') };
      var w = v.sub(pB.pos, pA.pos), L = v.len(w), u = v.mul(w, 1 / (L || 1)), sol = [];
      if (L > 1 && v.dot(u, pA.dir) > .996 && v.dot(v.mul(u, -1), pB.dir) > .996) {
        var pl0 = { coudes: [], segs: [[pA.pos, pB.pos]], mat: pA.materiau, dn: pA.dn, usage: pA.usage };
        if (pA.raccord === 'tuyau') pl0.etirerA = { id: pA.piece, nom: pA.nom }; else if (pB.raccord === 'tuyau') pl0.etirerB = { id: pB.piece, nom: pB.nom };
        sol.push({ label: (pl0.etirerA || pl0.etirerB ? 'Tuyau allongé de ' : 'Tuyau droit de ') + O.longueurTxt(L), plan: pl0 });
        return sol;
      }
      var X = croisement(pA.pos, pA.dir, pB.pos, pB.dir);
      if (X && X.ecart < 3 && X.s > 1 && X.t > 1) {
        var p1 = planCoudes(pA, pB, [pA.pos, X.p, pB.pos]);
        if (p1.coudes) sol.push({ label: '1 ' + p1.coudes[0].nom, plan: p1 }); else if (p1.erreur) sol.erreur = p1.erreur;
      }
      if (v.dot(pA.dir, pB.dir) < -.996) {   // axes parallèles décalés (face à face) : 2 coudes
        var along = v.dot(w, pA.dir), lat = v.sub(w, v.mul(pA.dir, along)), off = v.len(lat);
        if (off > 5 && along > 0) {
          var s45 = (along - off) / 2;
          if (s45 > 0) {
            var a1 = v.add(pA.pos, v.mul(pA.dir, s45)), a2 = v.add(a1, v.add(lat, v.mul(pA.dir, off)));
            var p45 = planCoudes(pA, pB, [pA.pos, a1, a2, pB.pos]); if (p45.coudes) sol.push({ label: '2 coudes 45° (déport de ' + O.piPo(off) + ')', plan: p45 });
          }
          var b1 = v.add(pA.pos, v.mul(pA.dir, along / 2)), b2 = v.add(b1, lat);
          var p90 = planCoudes(pA, pB, [pA.pos, b1, b2, pB.pos]); if (p90.coudes) sol.push({ label: '2 coudes 90° (déport de ' + O.piPo(off) + ')', plan: p90 });
          else if (p90.erreur && !sol.length) sol.erreur = p90.erreur;
        }
      } else if (!sol.length && Math.abs(v.dot(pA.dir, pB.dir)) < .05) {   // axes perpendiculaires qui ne se croisent pas : 2 coudes 1/4
        var dB = v.mul(pB.dir, -1), k = v.dot(w, pA.dir);
        var third = v.norm(v.cross(pA.dir, dB)), h = v.dot(w, third);
        if (Math.abs(h) > 5 && k > 0) {
          var c1 = v.add(pA.pos, v.mul(pA.dir, k)), c2 = v.add(c1, v.mul(third, h));
          var pp = planCoudes(pA, pB, [pA.pos, c1, c2, pB.pos]); if (pp.coudes) sol.push({ label: '2 coudes 90°', plan: pp });
        }
      }
      if (!sol.length) {   // chemin d'équerre trouvé automatiquement : un bout droit à chaque sortie, puis des coudes 90°
        var axeOk = function (d) { return Math.max(Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2])) > .999; };
        var perms = function (l) { return l.length <= 1 ? [l] : l.reduce(function (r, x, i) { return r.concat(perms(l.slice(0, i).concat(l.slice(i + 1))).map(function (p) { return [x].concat(p); })); }, []); };
        if (axeOk(pA.dir) && axeOk(pB.dir)) [150, 300, 500].some(function (sA) {
          var P1 = v.add(pA.pos, v.mul(pA.dir, sA)), P2 = v.add(pB.pos, v.mul(pB.dir, sA)), w2 = v.sub(P2, P1);
          var cps = [0, 1, 2].filter(function (i) { return Math.abs(w2[i]) > 1; });
          if (pA.usage !== 'ventilation') cps.sort(function (i, j) { return (j === 1 && w2[1] < 0 ? 1 : 0) - (i === 1 && w2[1] < 0 ? 1 : 0); });   // évacuation : descendre d'abord
          return perms(cps).some(function (pm) {
            var pts = [pA.pos, P1], cur = P1;
            pm.forEach(function (i) { var nx = cur.slice(); nx[i] = P2[i]; pts.push(nx); cur = nx; });
            pts.push(pB.pos);
            var pp = [pts[0]];
            for (var k = 1; k < pts.length - 1; k++) {
              if (v.dist(pts[k], pp[pp.length - 1]) < 1) continue;
              if (v.dot(v.norm(v.sub(pts[k], pp[pp.length - 1])), v.norm(v.sub(pts[k + 1], pts[k]))) > .999) continue;
              pp.push(pts[k]);
            }
            pp.push(pts[pts.length - 1]);
            for (k = 1; k < pp.length - 1; k++) if (v.dot(v.norm(v.sub(pp[k], pp[k - 1])), v.norm(v.sub(pp[k + 1], pp[k]))) < -.99) return false;
            var pl = planCoudes(pA, pB, pp); if (!pl.coudes) return false;
            sol.push({ label: 'chemin trouvé : ' + pl.coudes.length + ' coude' + (pl.coudes.length > 1 ? 's' : ''), plan: pl }); return true;
          });
        });
      }
      sol.forEach(function (x) { x.plan.usage = pA.usage; if (pA.raccord === 'tuyau') x.plan.etirerA = { id: pA.piece, nom: pA.nom }; if (pB.raccord === 'tuyau') x.plan.etirerB = { id: pB.piece, nom: pB.nom }; });
      return sol;
    };
    M.appliquerRelier = function (plan) {
      return M.faire('Relier deux sorties', function () {
        var ids = [];
        plan.coudes.forEach(function (c) { ids.push(ajouterPiece(c.ref, c.pos, c.quat).id); });
        plan.segs.forEach(function (s, i) {
          // un bout de tuyau existant (A ou B) est allongé au lieu d'ajouter un tuyau bout à bout
          var E0 = plan.etirerA && v.dist(s[0], M.port(plan.etirerA.id, plan.etirerA.nom).pos) < .5 ? plan.etirerA : null;
          var E1 = plan.etirerB && v.dist(s[1], M.port(plan.etirerB.id, plan.etirerB.nom).pos) < .5 ? plan.etirerB : null;
          if (E0) { M.piece(E0.id)[E0.nom] = v.rond(s[1], 2); cache = null; return; }
          if (E1) { M.piece(E1.id)[E1.nom] = v.rond(s[0], 2); cache = null; return; }
          ids.push(ajouterTuyau(s[0], s[1], plan.mat, plan.dn, plan.usage || 'evacuation').id);
        });
        return { ok: true, ids: ids };
      });
    };
    /* relier : applique directement si une seule solution, sinon renvoie les choix */
    M.relier = function (idA, nomA, idB, nomB) {
      var s = M.solutionsRelier(idA, nomA, idB, nomB);
      if (s.erreur && !s.length) return { ok: false, raison: s.erreur };
      if (!s.length) return { ok: false, raison: 'aucune solution automatique : ajoute un coude depuis une des sorties, puis relie de nouveau' };
      var r;
      if (s.length === 1) { r = M.appliquerRelier(s[0].plan); if (r.ok && !r.ids.length) r.ids = [s[0].plan.etirerA ? s[0].plan.etirerA.id : s[0].plan.etirerB.id]; return Object.assign({ solution: s[0].label }, r); }
      r = M.appliquerRelier(s[0].plan); if (r.ok && !r.ids.length) r.ids = [s[0].plan.etirerA ? s[0].plan.etirerA.id : s[0].plan.etirerB.id];   // la meilleure façon s'applique tout de suite
      return Object.assign({ solution: s[0].label, autres: s.slice(1) }, r);
    };

    /* ---------- Couper un tuyau pour insérer un raccord (té, Y, regard) ---------- */
    M.insererSurTuyau = function (tid, ref, dist, o) {
      o = o || {}; var t = M.piece(tid), e = cat.get(ref);
      if (!t || t.type !== 'tuyau' || !e) return { ok: false, raison: 'choisis un tuyau et une pièce' };
      var L = M.longueur(t), u = v.norm(v.sub(t.b, t.a)), paires = [];
      e.ports.forEach(function (pi, i) { e.ports.forEach(function (pj, j) {
        if (j <= i || v.dot(pi.dir, pj.dir) > -.99) return;
        var ok = [pi, pj].every(function (p) { return O.compat({ materiau: t.materiau, dn: t.dn, raccord: 'tuyau' }, { materiau: p.materiau || e.materiau, dn: p.dn, raccord: p.raccord }).ok; });
        if (ok) paires.push([i, j]);
      }); });
      if (!paires.length) return { ok: false, raison: e.nom + ' ne se pose pas sur un tuyau ' + t.materiau + ' ' + O.dnTxt(t.dn) };
      var pr = paires[0], hautEnA = t.a[1] > t.b[1] + 1 || (Math.abs(t.a[1] - t.b[1]) <= 1);
      var iA = pr[0], iB = pr[1];
      var nA0 = e.ports[iA].nom, nB0 = e.ports[iB].nom;
      if ((hautEnA && (nB0 === 'haut' || nA0 === 'bas')) || (!hautEnA && (nA0 === 'haut' || nB0 === 'bas'))) { iA = pr[1]; iB = pr[0]; }
      if (o.inverser) { var z = iA; iA = iB; iB = z; }
      var aDir = v.mul(u, -1), bDir = u, autres = e.ports.filter(function (p, k) { return k !== iA && k !== iB; });
      var best = null;
      for (var k = 0; k < 8; k++) {
        var Q0 = q.entre(e.ports[iA].dir, aDir), Q = q.norm(q.mul(q.axe(aDir, k * Math.PI / 4), Q0));
        if (v.dot(q.rot(Q, e.ports[iB].dir), bDir) < .99) continue;
        var sc = 0; autres.forEach(function (p) { var d = q.rot(Q, p.dir); sc += -3 * Math.abs(d[2]) + .5 * d[1] + .2 * d[0]; });
        if (o.tour !== undefined && o.tour !== null) { if (k === ((o.tour % 8) + 8) % 8) { best = { Q: Q }; break; } continue; }
        if (!best || sc > best.sc + 1e-6) best = { sc: sc, Q: Q };
      }
      if (!best) return { ok: false, raison: 'orientation impossible' };
      var Q2 = redresser(best.Q, e, iA), mil = v.lerp(e.ports[iA].pos, e.ports[iB].pos, .5);
      dist = Math.max(0, Math.min(L, dist === undefined ? L / 2 : dist));
      var P = v.add(t.a, v.mul(u, dist)), pos = v.sub(P, q.rot(Q2, mil));
      var pa = v.add(pos, q.rot(Q2, e.ports[iA].pos)), pb = v.add(pos, q.rot(Q2, e.ports[iB].pos));
      if (v.dot(v.sub(pa, t.a), u) < 5 || v.dot(v.sub(t.b, pb), u) < 5) return { ok: false, raison: 'le tuyau est trop court à cet endroit' };
      return M.faire('Insérer ' + e.nom, function () {
        var a = t.a, b = t.b;
        M.pieces.splice(M.pieces.indexOf(t), 1);
        var p = ajouterPiece(e.id, pos, Q2);
        var t1 = ajouterTuyau(a, pa, t.materiau, t.dn, t.usage), t2 = ajouterTuyau(pb, b, t.materiau, t.dn, t.usage);
        return { ok: true, id: p.id, tuyaux: [t1.id, t2.id] };
      });
    };

    /* ---------- Support (courroie, crochet, collier…) posé au milieu d'un tuyau ---------- */
    M.poserSupport = function (tid, ref, dist) {
      var t = M.piece(tid), e = cat.get(ref);
      if (!t || t.type !== 'tuyau' || !e || e.famille !== 'support') return { ok: false, raison: 'choisis un tuyau, puis un support' };
      var ax = e.ports[0] || { pos: [0, 0, 0], dir: [1, 0, 0] }, u = v.norm(v.sub(t.b, t.a)), L = M.longueur(t);
      var Q = q.entre(ax.dir, u), up = q.rot(Q, [0, 1, 0]), pu = v.sub([0, 1, 0], v.mul(u, u[1]));   // garder le haut du support vers le haut
      if (v.len(pu) > .1) { pu = v.norm(pu); var upp = v.norm(v.sub(up, v.mul(u, v.dot(up, u)))); var ang = Math.atan2(v.dot(v.cross(upp, pu), u), v.dot(upp, pu)); Q = q.norm(q.mul(q.axe(u, ang), Q)); }
      var P = v.add(t.a, v.mul(u, dist === undefined ? L / 2 : dist));
      return M.faire('Poser ' + e.nom, function () { return { ok: true, id: ajouterPiece(e.id, v.sub(P, q.rot(Q, ax.pos)), Q).id }; });
    };

    /* ---------- Modifier ---------- */
    M.supprimer = function (id) {
      var p = M.piece(id); if (!p) return { ok: false };
      return M.faire('Supprimer ' + M.nomPiece(p), function () { M.pieces.splice(M.pieces.indexOf(p), 1); return { ok: true }; });
    };
    M.dupliquer = function (id) {
      var p = M.piece(id); if (!p) return { ok: false };
      return M.faire('Dupliquer', function () {
        var c = JSON.parse(JSON.stringify(p)); c.id = nouvelId(p.type === 'tuyau' ? 't' : 'p');
        var d = [0, 0, -300];
        if (c.type === 'tuyau') { c.a = v.add(c.a, d); c.b = v.add(c.b, d); } else c.pos = v.add(c.pos, d);
        M.pieces.push(c); cache = null; return { ok: true, id: c.id };
      });
    };
    /* port d'attache : le premier port relié (sinon null) ; c'est l'axe de rotation */
    M.attache = function (id) {
      var l = M.ports(id); for (var i = 0; i < l.length; i++) { var n = M.voisin(id, l[i].nom); if (n) return { port: l[i], voisin: n }; }
      return null;
    };
    M.tourner = function (id, deg) {
      var p = M.piece(id); if (!p) return { ok: false };
      if (p.type === 'tuyau') return { ok: false, raison: 'un tuyau tourne avec la pièce où il est emboîté : choisis le raccord' };
      var at = M.attache(id), axe, c, ids;
      if (at) {
        axe = at.port.dir; c = at.port.pos;
        var sa = sousArbre(id, at.voisin.piece); if (sa.cycle) return { ok: false, raison: 'cette pièce fait partie d\'une boucle : détache d\'abord une extrémité' };
        ids = sa.ids;
      } else { axe = [0, 1, 0]; c = p.pos; ids = [id]; }
      return M.faire('Tourner', function () { rigide(ids, c, q.axe(axe, deg * Math.PI / 180)); return { ok: true }; });
    };
    /* longueur d'un tuyau : le bout libre (ou le côté b et tout ce qui y est raccordé) se déplace */
    M.setLongueur = function (tid, L) {
      var t = M.piece(tid); if (!t || t.type !== 'tuyau') return { ok: false };
      L = Math.max(10, +L); var u = v.norm(v.sub(t.b, t.a)), nA = M.voisin(tid, 'a'), nB = M.voisin(tid, 'b');
      return M.faire('Longueur du tuyau', function () {
        if (nB && !nA) { t.a = v.rond(v.sub(t.b, v.mul(u, L)), 2); cache = null; return { ok: true }; }
        var nb = v.add(t.a, v.mul(u, L)), d = v.sub(nb, t.b);
        if (nB) {
          var sa = sousArbre(nB.piece, tid); if (sa.cycle) return { ok: false, raison: 'les deux bouts sont reliés en boucle : détache un bout avant de changer la longueur' };
          rigide(sa.ids, [0, 0, 0], q.id(), d);
        }
        t.b = v.rond(nb, 2); cache = null; return { ok: true };
      });
    };
    /* pente (m/m) d'un tuyau nominalement horizontal, dans le sens de l'écoulement (amont = a par défaut) */
    M.amontTuyau = function (tid) {
      var f = M.sensFlux ? M.sensFlux(tid, 'a') : null;
      return f === 'sort' ? 'b' : 'a';
    };
    M.pente = function (t) {
      if (typeof t === 'string') t = M.piece(t);
      var am = M.amontTuyau(t.id), A0 = am === 'a' ? t.a : t.b, B0 = am === 'a' ? t.b : t.a, d = v.sub(B0, A0), h = Math.hypot(d[0], d[2]);
      return h < 1e-6 ? null : -d[1] / h;
    };
    M.estHorizontal = function (t) { var u = v.norm(v.sub(t.b, t.a)); return Math.abs(u[1]) < .3; };
    M.setPente = function (tid, p) {
      var t = M.piece(tid); if (!t || t.type !== 'tuyau' || !M.estHorizontal(t)) return { ok: false, raison: 'la pente se règle sur un tuyau horizontal' };
      var am = M.amontTuyau(tid), av = am === 'a' ? 'b' : 'a', P0 = t[am], P1 = t[av], L = v.dist(P0, P1), d0 = v.norm(v.sub(P1, P0));
      var h = v.norm([d0[0], 0, d0[2]]), d1 = v.norm([h[0], -p, h[2]]), Rq = q.entre(d0, d1);
      var n = M.voisin(tid, av), sa = n ? sousArbre(n.piece, tid) : { ids: [], cycle: false };
      if (sa.cycle) return { ok: false, raison: 'les deux bouts sont reliés en boucle : détache un bout avant de changer la pente' };
      return M.faire('Pente du tuyau', function () {
        rigide(sa.ids, P0, Rq); t[av] = v.rond(v.add(P0, v.mul(d1, L)), 2); cache = null; return { ok: true };
      });
    };
    /* déplacer toute la partie raccordée à la pièce */
    M.deplacer = function (id, d) {
      if (!M.piece(id)) return { ok: false };
      return M.faire('Déplacer', function () { rigide(M.composante(id), [0, 0, 0], q.id(), d); return { ok: true }; });
    };
    M.renommer = function (n) { return M.faire('Renommer', function () { M.nom = String(n || '').slice(0, 80) || 'Montage'; return { ok: true }; }); };
    M.vider = function () { return M.faire('Nouveau montage', function () { M.pieces = []; M.nom = 'Nouveau montage'; return { ok: true }; }); };

    /* ---------- Enregistrer / ouvrir ---------- */
    M.json = function () {
      return { format: 'atelier3d-montage', version: 1, nom: M.nom, unite: 'mm', banque: cat.source || '', pieces: M.pieces.map(function (p) {
        return p.type === 'tuyau' ? { id: p.id, type: 'tuyau', materiau: p.materiau, dn: p.dn, usage: p.usage, a: v.rond(p.a, 1), b: v.rond(p.b, 1) }
          : { id: p.id, ref: p.ref, pos: v.rond(p.pos, 1), quat: q.rond(p.quat) };
      }) };
    };
    /* charger(objet ou texte) → {ok, inconnues:[ref]} ; annulable */
    M.charger = function (j, sansHistorique) {
      if (typeof j === 'string') { try { j = JSON.parse(j); } catch (e) { return { ok: false, raison: 'ce texte n\'est pas du JSON valide' }; } }
      if (!j || j.format !== 'atelier3d-montage' || !Array.isArray(j.pieces)) return { ok: false, raison: 'ce n\'est pas un montage d\'Atelier 3D (format atelier3d-montage)' };
      var inconnues = [], vus = {};
      var pcs = j.pieces.map(function (p) {
        if (p.type === 'tuyau') return { id: String(p.id), type: 'tuyau', materiau: p.materiau || 'ABS', dn: O.normDn(p.dn), usage: p.usage || 'evacuation', a: v.arr(p.a), b: v.arr(p.b) };
        if (!cat.get(p.ref) && inconnues.indexOf(p.ref) < 0) inconnues.push(p.ref);
        return { id: String(p.id), ref: String(p.ref), pos: v.arr(p.pos), quat: p.quat && p.quat.length === 4 ? p.quat.map(Number) : q.id() };
      }).filter(function (p) { if (vus[p.id]) return false; vus[p.id] = 1; return true; });
      var f = function () { M.pieces = pcs; M.nom = j.nom || 'Montage'; cache = null; return { ok: true, inconnues: inconnues }; };
      if (sansHistorique) { var r = f(); hist = []; refaire = []; change('charger'); return r; }
      return M.faire('Ouvrir un montage', f);
    };

    /* ---------- Exporter en situation (format F.reseau de Plomberie 3D) ---------- */
    var MATS = { ABS: undefined, 'PVC-BNQ': 'pvc', cuivre: 'cuivre', PEX: 'pvcBlanc' };
    var DN_RESEAU = function (mat, dn) { return O.famMat(mat) === 'PVC-BNQ' && dn === '3' ? 'bnq3' : dn; };
    M.exportSituation = function () {
      var out = [], notes = [], r = function (p) { return v.rond(p, 1); }, rd = function (d) { return v.rond(d, 4); };
      M.pieces.forEach(function (p) {
        if (p.type === 'tuyau') { var o = { id: p.id, type: 'tuyau', de: r(p.a), a: r(p.b), dn: DN_RESEAU(p.materiau, p.dn) }; if (MATS[p.materiau]) o.mat = MATS[p.materiau]; out.push(o); return; }
        var e = cat.get(p.ref); if (!e) return;
        var fn = String(e.construire.fonction || ''), W = function (pt) { return v.add(p.pos, q.rot(p.quat, pt)); }, D = function (d) { return q.rot(p.quat, d); };
        var port = function (n) { for (var i = 0; i < e.ports.length; i++) if (e.ports[i].nom === n) return e.ports[i]; return null; };
        if (fn === 'coude' && e.ports.length === 2) {
          var c = centreCoude(e), r0 = v.dist(c, e.ports[0].pos);
          out.push({ id: p.id, type: 'coude', centre: r(W(c)), de: rd(D(v.mul(e.ports[0].dir, -1))), vers: rd(D(e.ports[1].dir)), dn: e.ports[0].dn, rayon: Math.round(r0 * 10) / 10, nom: e.nom });
        } else if (/^(te|teSanitaire|y|teVentilation|regard)$/.test(fn) && port('haut') && port('bas')) {
          var h = port('haut'), b = port('bas'), br = port('branche') || h, axe = h.dir, cb = v.sub(br.dir, v.mul(axe, v.dot(br.dir, axe)));
          var X = croisement(h.pos, h.dir, br.pos, br.dir), o2 = X ? X.p : v.lerp(h.pos, b.pos, .5);
          var t2 = { teSanitaire: 'teSanitaire', y: 'y', teVentilation: 'teVentilation', regard: 'regard', te: 'te' }[fn];
          out.push({ id: p.id, type: t2, centre: r(W(o2)), axe: rd(D(axe)), cote: rd(D(v.norm(cb))), dn: h.dn, dnb: br.dn, nom: e.nom });
        } else if (fn === 'siphonP' || fn === 'siphonS') {
          var en = port('entree') || e.ports[0], so = port('sortie') || e.ports[1], ds = D(so.dir);
          if (Math.abs(ds[2]) > .05) notes.push(e.nom + ' (' + p.id + ') : siphon hors du plan x-y, exporté de face');
          out.push({ id: p.id, type: fn, entree: r(W(e.construire.params.entree || en.bouche || en.pos)), dn: so.dn, sens: ds[0] >= 0 ? 1 : -1 });
        } else if (fn === 'bouchon') {
          var bp = e.ports[0]; out.push({ id: p.id, type: 'bouchon', en: r(W(bp.pos)), dir: rd(D(v.mul(bp.dir, -1))), dn: bp.dn });
        } else if (fn === 'adaptateurBNQ') {
          var ab = e.ports.filter(function (x) { return x.raccord === 'CM'; })[0] || e.ports[0]; out.push({ id: p.id, type: 'adaptateurBNQ', en: r(W(ab.pos)), dir: rd(D(v.mul(ab.dir, -1))) });
        } else if (e.famille === 'appareil' && /^(lavabo|toilette|evierCuisine|baignoire|receveurDouche|bacALaver|colonneLaveuse|avaloirSol)$/.test(fn)) {
          var up = D([0, 1, 0]); if (up[1] < .99) notes.push(e.nom + ' (' + p.id + ') : appareil incliné, exporté droit');
          var ax = D([1, 0, 0]); if (ax[0] < .99) notes.push(e.nom + ' (' + p.id + ') : appareil tourné ; Plomberie 3D le dessine de profil');
          var oa = { id: p.id, type: fn, x: Math.round(p.pos[0] * 10) / 10, y: Math.round(p.pos[1] * 10) / 10 };
          if (e.construire.params && e.construire.params.siphon !== undefined) oa.siphon = e.construire.params.siphon;
          if (fn === 'toilette') oa.alimentation = false;
          out.push(oa);
        } else {   // raccord sans équivalent dans F.reseau : bouts de tuyau du port au centre
          notes.push(e.nom + ' (' + p.id + ') : pas d\'équivalent dans F.reseau ; exporté comme bouts de tuyau');
          e.ports.forEach(function (pt, i) { out.push({ id: p.id + '_' + i, type: 'tuyau', de: r(W(pt.pos)), a: r(p.pos), dn: DN_RESEAU(e.materiau, pt.dn), nom: e.nom, mat: e.materiau === 'ABS' ? 'metal' : MATS[e.materiau] }); });
        }
      });
      return { format: 'plomb3d-reseau', version: 1, unite: 'mm', nom: M.nom, source: 'Atelier 3D', notes: notes, pieces: out };
    };

    /* ---------- Listes ---------- */
    M.listeCoupe = function () {
      var g = {};
      M.pieces.forEach(function (p) {
        if (p.type !== 'tuyau') return; var k = p.materiau + ' ' + O.dnTxt(p.dn);
        (g[k] = g[k] || { materiau: p.materiau, dn: p.dn, bouts: [], total: 0 }).bouts.push({ id: p.id, longueur: M.longueur(p) }); g[k].total += M.longueur(p);
      });
      return Object.keys(g).sort().map(function (k) { g[k].bouts.sort(function (a, b) { return b.longueur - a.longueur; }); return g[k]; });
    };
    M.listeMateriel = function () {
      var r = {};
      M.pieces.forEach(function (p) {
        if (p.type === 'tuyau') return; var e = cat.get(p.ref), n = e ? e.nom : p.ref;
        (r[n] = r[n] || { nom: n, nb: 0, famille: e ? e.famille : '', magasin: e && e.magasin }).nb++;
      });
      return { raccords: Object.keys(r).sort().map(function (k) { return r[k]; }), tuyaux: M.listeCoupe().map(function (g) { return { materiau: g.materiau, dn: g.dn, total: g.total, nb: g.bouts.length }; }) };
    };
    /* boîte englobante (mm) */
    M.boite = function () {
      var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      var add = function (p) { for (var i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } };
      M.pieces.forEach(function (p) {
        if (p.type === 'tuyau') { add(p.a); add(p.b); return; }
        add(p.pos); M.ports(p.id).forEach(function (pt) { add(pt.pos); });
        var e = cat.get(p.ref); if (e && e.famille === 'appareil') { add(v.add(p.pos, [-450, 0, -300])); add(v.add(p.pos, [450, 900, 300])); }
      });
      if (mn[0] === Infinity) return null; return { min: mn, max: mx };
    };
    M._BOUT_MIN = BOUT_MIN;
    return M;
  }

  A.modele = Object.freeze({ creer: creer });
})(Atelier);
