/* =====================================================================
   Atelier.raccords — raccords d'alimentation (CUIVRE à souder, PEX à sertir)
   et raccords ABS / PVC BNQ que core/fittings.js ne fait pas (réducteurs, bagues,
   combinaison Y + 1/8, adaptateurs, couplage ABS x fonte, raccords BNQ 3" et 4").
   Atelier 3D (Labo 3D — Métier+). Three.js r128, script classique.

   Deux étages :
   1) Atelier.raccords.plan(fonction, params) : géométrie PURE en mm (aucun THREE) :
        { ports:[{nom,pos,dir,dn,raccord,emboiture}], pieces:[…] }
      Les ports du catalogue (catalogue/catalogue.json) sont calculés par cette même
      fonction (catalogue/generer.js) : le rendu 3D et les ports ne peuvent pas diverger.
   2) Atelier.raccords.creer(R, {echelle}) → { construire(fonction, params, {par, nom}) , … }
      Rendu dans le style CAD de fittings.js : arêtes CAD, faces de coupe hachurées
      (R.secMesh, plan z = 0 du raccord, visibles en vue en coupe), matériaux soumis
      au plan de coupe (R.cm). R = objet de rendu de plomberie3d (core/render.js) ;
      sans R, un rendu minimal autonome est créé (vignettes, tests).
      echelle = unités 3D par mm (défaut 1/50,8 : 1 u = 2 po, comme fittings.js).
      construire renvoie {g, ports:[{nom, pos:Vector3, dir:Vector3, dn, raccord, emboiture}]}
      (pos en unités 3D, repère local du raccord).
   Repère local : origine = centre du raccord (intersection des axes pour coudes et tés),
   écoulement dans le plan x-y, z = 0 = plan de coupe. pos d'un port = centre de la face
   d'emboîture (là où le tuyau entre) ; le bout du tuyau s'arrête à pos − dir × emboiture.
   Valeurs [E] = estimées (voir catalogue/SOURCES.md).
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var PO = 25.4;

  /* ---------------- Dimensions (mm) ---------------- */
  // Cuivre ASTM B88 (DE réel = nominal + 1/8 po), emboîture à souder ASME B16.22 (NIBCO, [V]).
  // t = paroi du raccord corroyé [E] ; g90/g45/gTe = centre → fond d'emboîture [E].
  var CU = {
    '1/2': { dn: .5, de: 15.875, diL: 13.843, diM: 14.453, emb: 12.70, t: 1.0, g90: 10, g45: 5, gTe: 11 },
    '3/4': { dn: .75, de: 22.225, diL: 19.939, diM: 20.599, emb: 19.05, t: 1.2, g90: 13, g45: 6.5, gTe: 14 },
    '1': { dn: 1, de: 28.575, diL: 26.035, diM: 26.797, emb: 23.11, t: 1.3, g90: 17, g45: 8, gTe: 17.5 }
  };
  // PEX ASTM F876 SDR 9 (DE = cuivre CTS, paroi min.) [V] ; raccord à sertir ASTM F1807 (laiton) :
  // longueur de l'insert, bague de sertissage [E].
  var PEX = {
    '1/2': { dn: .5, de: 15.875, paroi: 1.778, ins: 17, bague: 9, g90: 12, gTe: 13 },
    '3/4': { dn: .75, de: 22.225, paroi: 2.464, ins: 19, bague: 9.5, g90: 15, gTe: 16 },
    '1': { dn: 1, de: 28.575, paroi: 3.175, ins: 22, bague: 11, g90: 19, gTe: 20 }
  };
  Object.keys(PEX).forEach(function (k) { PEX[k].di = PEX[k].de - 2 * PEX[k].paroi; });
  // Filet NPT (ASME B1.20.1) : DE du tuyau d'acier, pas, engagement à la main + clé [E]
  var NPT = {
    '3/8': { dn: .375, de: 17.145, pas: 1.814, eng: 10.4 }, '1/2': { dn: .5, de: 21.336, pas: 1.814, eng: 13.6 },
    '3/4': { dn: .75, de: 26.670, pas: 1.814, eng: 13.9 }, '1': { dn: 1, de: 33.401, pas: 2.209, eng: 17.3 }
  };
  // ABS DWV annexe 40 (CSA B181.1 / ASTM D2661) : DE, DI [V], emboîture [E] — mêmes valeurs que fittings.js
  var ABS = {
    '1-1/4': { dn: 1.25, de: 42.164, di: 35.179, emb: 17.27 }, '1-1/2': { dn: 1.5, de: 48.26, di: 41.021, emb: 17.53 },
    '2': { dn: 2, de: 60.325, di: 52.629, emb: 19.05 }, '3': { dn: 3, de: 88.9, di: 78.105, emb: 38.1 }, '4': { dn: 4, de: 114.3, di: 102.438, emb: 44.45 }
  };
  Object.keys(ABS).forEach(function (k) { ABS[k].hub = 4.572; });
  // PVC d'égout BNQ 3624-135 : 4" DE 4,215 po (Westlake [V]) ; 3" DE 3,25 po (fittings.js) [E] ; emboîture [E]
  var BNQ = {
    '3': { dn: 3, de: 82.55, di: 76.96, emb: 76.2, hub: 4.064 },
    '4': { dn: 4, de: 107.06, di: 100.97, emb: 88.9, hub: 4.3 }
  };
  // Fonte sans emboîture (CISPI 301) : DE [E]
  var FONTE = { '2': { dn: 2, de: 59.7, di: 50.8 }, '3': { dn: 3, de: 83.8, di: 76.2 }, '4': { dn: 4, de: 109.2, di: 101.6 } };
  var TABLES = { CU: CU, PEX: PEX, NPT: NPT, ABS: ABS, BNQ: BNQ, FONTE: FONTE };

  function D(cle) {   // 'CU:1/2' → dimensions
    var k = String(cle).split(':'), t = TABLES[k[0]]; if (!t || !t[k[1]]) throw new Error('Atelier.raccords : dimension inconnue ' + cle);
    var d = t[k[1]]; return Object.assign({ fam: k[0], cle: cle, nominal: k[1] }, d, { di: d.di || d.diL || (d.de - 2) });
  }

  /* ---------------- Petits outils vectoriels (mm) ---------------- */
  function add(a, b, s) { s = s === undefined ? 1 : s; return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function rnd(a) { return a.map(function (v) { return Math.round(v * 100) / 100 + 0; }); }
  function dirA(deg) { var r = deg * Math.PI / 180; return [Math.cos(r), Math.sin(r), 0]; }
  function zigzag(r0, r1, a0, a1, pas) {   // profil de filet (dents de scie) de a0 à a1
    var out = [], n = Math.max(2, Math.round((a1 - a0) / pas)), st = (a1 - a0) / n;
    for (var i = 0; i < n; i++) { out.push([r0, a0 + i * st]); out.push([r1, a0 + (i + .5) * st]); }
    out.push([r0, a1]); return out;
  }

  /* ---------------- Rayons du corps selon la famille ---------------- */
  function corps(d) {
    if (d.fam === 'CU') return { R: d.de / 2 + d.t, ri: d.diL / 2, mat: 'cuivre' };
    if (d.fam === 'PEX') return { R: d.de / 2 - .3, ri: d.di / 2 - 1.3, mat: 'laiton' };
    if (d.fam === 'ABS') return { R: d.de / 2, ri: d.di / 2, mat: 'abs' };
    if (d.fam === 'BNQ') return { R: d.de / 2, ri: d.di / 2, mat: 'bnq' };
    if (d.fam === 'NPT') return { R: d.de / 2 + 1.5, ri: d.de / 2 - 3.5, mat: 'laiton' };
    return { R: d.de / 2, ri: d.di / 2, mat: 'caoutchouc' };
  }
  function embDe(t, d) {   // longueur d'emboîture d'un bout
    if (t === 'souder-F' || t === 'souder-M') return d.emb;
    if (t === 'CF' || t === 'CM') return d.emb;
    if (t === 'sertir') return d.ins;
    if (t === 'filet-F' || t === 'filet-M') return (NPT[d.nominal] || NPT['1/2']).eng;
    return d.emb || 10;
  }

  /* ---------------- Plan : bouts (ports + pièces) ----------------
     bout(pl, nom, fond, dir, type, cle, o) : fond = fond d'emboîture (là où s'arrête le tuyau),
     embouchure = fond + dir × emboîture.  o.mat force le matériau ; o.dn force le DN du port. */
  function bout(pl, nom, fond, dir, type, cle, o) {
    o = o || {}; dir = nrm(dir); var d = D(cle), e = o.emb || embDe(type, d), pc = { k: 'lathe', o: fond, d: dir }, C = corps(d);
    var mat = o.mat || C.mat;
    if (type === 'souder-F') {
      var rc = d.de / 2 + .05, Ro = d.de / 2 + d.t;
      pc.prof = [[d.diL / 2, -.6], [Ro, -.6], [Ro, e - .9], [Ro + .35, e - .3], [Ro + .35, e], [rc, e], [rc, 0], [d.diL / 2, 0]]; pc.mat = mat;
      pl.pieces.push(pc, { k: 'tore', o: add(fond, dir, e), d: dir, R: rc + .15, r: .5, mat: 'soudure' });
    } else if (type === 'souder-M') {
      pc.prof = [[d.diL / 2, 0], [d.de / 2, 0], [d.de / 2, e], [d.diL / 2, e]]; pc.mat = mat; pl.pieces.push(pc);
    } else if (type === 'CF') {
      var R = d.de / 2, ri = d.di / 2, rh = R + d.hub, k = .76;
      pc.prof = [[ri, -3.05], [R, -3.05], [rh, -k], [rh, e - k], [rh - k, e], [R, e], [R, 0], [ri, 0]]; pc.mat = mat; pl.pieces.push(pc);
    } else if (type === 'CM') {
      pc.prof = [[d.di / 2, 0], [d.de / 2, 0], [d.de / 2, e], [d.di / 2, e]]; pc.mat = mat; pl.pieces.push(pc);
    } else if (type === 'filet-M') {
      var n = NPT[d.nominal] || NPT['1/2'], rM = n.de / 2, rm = rM - .9, rb = Math.min(rm - 1.2, d.di / 2);
      pc.prof = [[rb, 0]].concat(zigzag(rm, rM, 0, e, n.pas).map(function (q) { return [q[0], q[1]]; })).concat([[rm - .4, e], [rb, e]]); pc.mat = mat;
      pl.pieces.push(pc, { k: 'lathe', o: fond, d: dir, seg: 6, mat: mat, prof: [[rb, -o.hexL || -6], [rM * 1.22, -(o.hexL || 6)], [rM * 1.22, 0], [rb, 0]] });
    } else if (type === 'filet-F') {
      var nf = NPT[d.nominal] || NPT['1/2'], rf = nf.de / 2, rx = rf * 1.38, zz = zigzag(rf - .9, rf, 0, e, nf.pas).reverse();
      pc.prof = [[Math.min(rf - 2.5, d.di / 2), -1.5], [rx, -1.5], [rx, e]].concat(zz.map(function (q) { return [q[0], q[1]]; })).concat([[rf - .9, 0], [Math.min(rf - 2.5, d.di / 2), 0]]);
      pc.mat = mat; pc.seg = 6; pl.pieces.push(pc);
    } else if (type === 'sertir') {
      var ri2 = d.di / 2 - 1.3, rIns = d.di / 2 - .2, rBarb = d.di / 2 + .45, ins = [[ri2, 0], [rIns, 0]];
      for (var i = 0; i < 3; i++) { var a0 = e * (.2 + i * .25); ins.push([rIns, a0], [rBarb, a0 + e * .17], [rIns, a0 + e * .18]); }
      ins.push([rIns, e - .8], [rIns - .6, e], [ri2, e]); pc.prof = ins; pc.mat = mat;
      pl.pieces.push(pc, { k: 'lathe', o: fond, d: dir, mat: mat, prof: [[ri2, -2.5], [d.de / 2 + .9, -2.5], [d.de / 2 + .9, 0], [ri2, 0]] });   // épaulement
      var b0 = 3, b1 = 3 + d.bague, rb0 = d.de / 2 + .15, rb1 = d.de / 2 + 1.6;
      pl.pieces.push({ k: 'lathe', o: fond, d: dir, mat: 'cuivre', prof: [[rb0, b0], [rb1, b0], [rb1, b1], [rb0, b1]] });   // bague de sertissage en cuivre
    } else throw new Error('Atelier.raccords : bout inconnu ' + type);
    var port = { nom: nom, pos: rnd(add(fond, dir, e)), dir: rnd(dir), dn: o.dn || d.dn, raccord: type, emboiture: Math.round(e * 10) / 10 };
    pl.ports.push(port); return port;
  }
  function tube(pl, pts, R, ri, mat, courbe) { pl.pieces.push({ k: 'tube', pts: pts, R: R, ri: ri, mat: mat, courbe: courbe || 'ligne' }); }
  function cone(pl, a, b, Ra, ria, Rb, rib, mat) {
    var L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (L < .01) return;
    pl.pieces.push({ k: 'lathe', o: a, d: nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), mat: mat, prof: [[ria, 0], [Ra, 0], [Rb, L], [rib, L]] });
  }
  function bouts(p, n) { var b = p.bouts || []; while (b.length < n) b.push(b[b.length - 1] || 'souder-F'); return b; }
  function cles(p) { var fam = p.fam || ({ cuivre: 'CU', PEX: 'PEX', ABS: 'ABS', 'PVC-BNQ': 'BNQ' })[p.materiau] || 'CU'; return function (dn) { return fam + ':' + dn; }; }

  /* ---------------- Plans par fonction ---------------- */
  var PLANS = {
    /* coude {materiau, dn, angle (°), g (mm), bouts:[a, b]} : a vers −x, b vers (cos θ, sin θ) */
    coude: function (p) {
      var pl = { ports: [], pieces: [] }, c = cles(p)(p.dn), d = D(c), C = corps(d), th = p.angle || 90, b = bouts(p, 2);
      var g = p.g || (th >= 80 ? d.g90 : d.g45 || d.g90 * .5) || 1.2 * d.de;
      var A0 = [-g, 0, 0], u = dirA(th), B0 = [u[0] * g, u[1] * g, 0];
      tube(pl, [A0, [0, 0, 0], B0], C.R, C.ri, C.mat, 'bezier');
      bout(pl, 'a', A0, [-1, 0, 0], b[0], c); bout(pl, 'b', B0, u, b[1], c);
      return pl;
    },
    /* te {materiau, dn, dnb, basDn (té réduit sur le passage), sorte:'te'|'Y'|'combinaison', bouts:[haut, bas, branche], gHaut, gBas, gBranche}
       corps vertical (haut +y, bas −y), branchement vers +x (té), à 45° vers le haut (Y),
       ou Y + coude 1/8 : branchement horizontal (+x) arrivant à 45° dans le corps (combinaison). */
    te: function (p) {
      var pl = { ports: [], pieces: [] }, k = cles(p), c = k(p.dn), cb = k(p.dnb || p.dn), d = D(c), db = D(cb), C = corps(d), Cb = corps(db), b = bouts(p, 3);
      var R = C.R, rb = Cb.R, s = p.sorte || 'te', cl = [], Hu, Hd, n, j;
      if (s === 'Y') {
        var L = p.gBranche || 2.86 * Math.max(R, rb * 1.1); for (j = 0; j <= 8; j++) cl.push([-Math.SQRT1_2 * L * (1 - j / 8), Math.SQRT1_2 * L * (1 - j / 8)]);
        Hu = p.gHaut || R + rb * Math.SQRT2 + 4; Hd = p.gBas || rb * Math.SQRT2 + 3;
      } else if (s === 'combinaison') {
        var a = p.gBranche || 1.9 * Math.max(R, rb * 1.1), G2 = .9 * rb + 6, P0 = [-(a + G2), a], P1 = [-a, a];
        for (j = 0; j <= 16; j++) { var t = j / 16, m = 1 - t; cl.push([m * m * P0[0] + 2 * m * t * P1[0], m * m * P0[1] + 2 * m * t * P1[1]]); }
        Hu = p.gHaut || a + rb * 1.25 + 4; Hd = p.gBas || rb * Math.SQRT2 + 3;
      } else {
        var L2 = p.gBranche || (d.gTe || R + 4); for (j = 0; j <= 6; j++) cl.push([-L2 * (1 - j / 6), 0]);
        Hu = Hd = p.gHaut || Math.max(d.gTe || 0, rb + 4);
      }
      // repère du té (comme fittings.js) : axe = +y, branchement vers −X local = +x du raccord
      pl.pieces.push({ k: 'te', R: R, ri: C.ri, rb: rb, rbi: Cb.ri, Hu: Hu, Hd: Hd, cl: cl, mat: C.mat });
      var W = function (q) { return [-q[0], q[1], 0]; };
      var u = s === 'combinaison' ? [1, 0, 0] : nrm([-(cl[0][0] - cl[1][0]), cl[0][1] - cl[1][1], 0]);   // sens sortant du branchement (raccord)
      bout(pl, 'haut', [0, Hu, 0], [0, 1, 0], b[0], c); bout(pl, 'bas', [0, -Hd, 0], [0, -1, 0], b[1], p.basDn ? k(p.basDn) : c); bout(pl, 'branche', W(cl[0]), u, b[2], cb);
      return pl;
    },
    /* droit {a:{type, cle}, b:{type, cle}, c (mm entre les fonds), mat} : manchon, réducteur, adaptateurs */
    droit: function (p) {
      var pl = { ports: [], pieces: [] }, da = D(p.a.cle), db = D(p.b.cle), Ca = corps(da), Cb = corps(db), c = p.c === undefined ? 3 : p.c;
      var mat = p.mat || Ca.mat, A0 = [-c / 2, 0, 0], B0 = [c / 2, 0, 0];
      var Ra = p.a.type === 'CM' ? da.de / 2 : Ca.R, Rb = p.b.type === 'CM' ? db.de / 2 : Cb.R;
      cone(pl, A0, B0, Ra, Math.min(Ca.ri, Cb.ri), Rb, Math.min(Ca.ri, Cb.ri), mat);
      bout(pl, 'a', A0, [-1, 0, 0], p.a.type, p.a.cle, { mat: p.a.mat || (p.a.type.indexOf('filet') === 0 || p.a.type === 'sertir' ? mat : undefined) });
      bout(pl, 'b', B0, [1, 0, 0], p.b.type, p.b.cle, { mat: p.b.mat || (p.b.type.indexOf('filet') === 0 || p.b.type === 'sertir' ? mat : undefined) });
      return pl;
    },
    /* bague {gros, petit} : bague de réduction ABS CM (gros) x CF (petit), affleurante */
    bague: function (p) {
      var pl = { ports: [], pieces: [] }, G = D(p.gros), S = D(p.petit), L = G.emb + 3, mat = corps(G).mat;
      pl.pieces.push({ k: 'lathe', o: [-L / 2, 0, 0], d: [1, 0, 0], mat: mat,
        prof: [[S.di / 2, 0], [G.de / 2, 0], [G.de / 2, L], [S.de / 2, L], [S.de / 2, L - S.emb], [S.di / 2, L - S.emb]] });
      pl.ports.push({ nom: 'a', pos: [-L / 2, 0, 0], dir: [-1, 0, 0], dn: G.dn, raccord: 'CM', emboiture: G.emb });
      pl.ports.push({ nom: 'b', pos: [L / 2, 0, 0], dir: [1, 0, 0], dn: S.dn, raccord: 'CF', emboiture: S.emb });
      return pl;
    },
    /* bouchon {cle, type} : un seul bout, fond fermé */
    bouchon: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), C = corps(d), t = p.type || 'souder-F', ep = Math.max(1.2, d.de * .06);
      var Rx = t === 'CF' ? d.de / 2 + d.hub : t === 'sertir' ? d.de / 2 + .9 : C.R;
      pl.pieces.push({ k: 'lathe', o: [0, 0, 0], d: [1, 0, 0], mat: C.mat, lisse: t === 'souder-F',
        prof: [[0, 0], [Rx, 0], [Rx, ep * .6]].concat(t === 'souder-F' ? [[Rx * .8, ep * 1.4], [Rx * .4, ep * 1.9]] : [[Rx, ep]]).concat([[0, t === 'souder-F' ? ep * 2 : ep]]) });
      bout(pl, 'a', [0, 0, 0], [-1, 0, 0], t, p.cle);
      return pl;
    },
    /* nettoyage {cle} : adaptateur de nettoyage ABS CF + bouchon fileté (tête carrée) */
    nettoyage: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), R = d.de / 2, rh = R + d.hub, L = Math.max(14, d.emb * .5);
      bout(pl, 'a', [0, 0, 0], [-1, 0, 0], 'CF', p.cle);
      pl.pieces.push({ k: 'lathe', o: [0, 0, 0], d: [1, 0, 0], mat: 'abs', prof: [[d.di / 2, 0], [R, 0], [rh, 3], [rh, L], [R - 1, L], [R - 1, 3], [d.di / 2, 3]] });
      pl.pieces.push({ k: 'lathe', o: [L - 6, 0, 0], d: [1, 0, 0], mat: 'abs', prof: [[0, 0], [R - 1.1, 0], [R - 1.1, 6], [R + 1.5, 6], [R + 1.5, 9], [0, 9]] });
      pl.pieces.push({ k: 'boite', c: [L + 3 + R * .18, 0, 0], s: [R * .36, R * .55, R * .55], mat: 'abs' });
      return pl;
    },
    /* siphonAdaptateur {cle, tub} : adaptateur de siphon ABS CF x écrou coulissant (joint coulissant) */
    siphonAdaptateur: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), R = d.de / 2, rh = R + d.hub, L = 14, tub = (p.tub || 1.25) * PO / 2;
      bout(pl, 'a', [0, 0, 0], [-1, 0, 0], 'CF', p.cle);
      pl.pieces.push({ k: 'lathe', o: [0, 0, 0], d: [1, 0, 0], mat: 'abs', prof: [[d.di / 2, 0], [R, 0], [R, L], [d.di / 2, L]] });
      pl.pieces.push({ k: 'lathe', o: [L - 2, 0, 0], d: [1, 0, 0], mat: 'abs', prof: [[tub + .3, 0], [rh + 1, 0], [rh + 1, 16], [rh - 1, 18], [tub + .3, 18]] });   // écrou coulissant
      pl.pieces.push({ k: 'lathe', o: [L + 13, 0, 0], d: [1, 0, 0], mat: 'caoutchouc', prof: [[tub, 0], [tub + 3, 0], [tub + .6, 4], [tub, 4]] });           // rondelle conique
      pl.ports.push({ nom: 'b', pos: [L + 16, 0, 0], dir: [1, 0, 0], dn: p.tub || 1.25, raccord: 'filet-M', emboiture: 25 });
      return pl;
    },
    /* couplageFonte {abs, fonte} : manchon de caoutchouc sans emboîture + 2 colliers d'acier inoxydable */
    couplageFonte: function (p) {
      var pl = { ports: [], pieces: [] }, A1 = D(p.abs), F1 = D(p.fonte), h = Math.max(38, A1.de * .45), e = 3.5, ra = A1.de / 2, rf = F1.de / 2;
      pl.pieces.push({ k: 'lathe', o: [-h, 0, 0], d: [1, 0, 0], mat: 'caoutchouc', prof: [[ra, 0], [ra + e, 0], [Math.max(ra, rf) + e, h], [rf + e, 2 * h], [rf, 2 * h], [rf, h + 2], [Math.min(ra, rf) - 3, h + 2], [Math.min(ra, rf) - 3, h - 2], [ra, h - 2]] });
      [-h * .55, h * .55].forEach(function (x) { pl.pieces.push({ k: 'lathe', o: [x - 6, 0, 0], d: [1, 0, 0], mat: 'acier', prof: [[Math.max(ra, rf) + e, 0], [Math.max(ra, rf) + e + 1, 0], [Math.max(ra, rf) + e + 1, 12], [Math.max(ra, rf) + e, 12]] }); });
      pl.ports.push({ nom: 'a', pos: [-h, 0, 0], dir: [-1, 0, 0], dn: A1.dn, raccord: 'CF', emboiture: h - 2 });
      pl.ports.push({ nom: 'b', pos: [h, 0, 0], dir: [1, 0, 0], dn: F1.dn, raccord: 'CF', emboiture: h - 2 });
      return pl;
    },
    /* robinetBille {cle, bouts:[a, b]} : robinet d'arrêt à bille (levier) */
    robinetBille: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), b = bouts(p, 2), rb = d.de * .78, L = d.de * 1.25, ri = d.di / 2 - 1;
      pl.pieces.push({ k: 'lathe', o: [-L, 0, 0], d: [1, 0, 0], mat: 'laiton', lisse: true,
        prof: [[ri, 0], [d.de / 2 + 2, 0], [rb * .8, L * .35], [rb, L * .75], [rb, L * 1.25], [rb * .8, L * 1.65], [d.de / 2 + 2, 2 * L], [ri, 2 * L]] });
      pl.pieces.push({ k: 'lathe', o: [0, rb - 2, 0], d: [0, 1, 0], mat: 'laiton', prof: [[0, 0], [4, 0], [4, 9], [0, 9]] });
      pl.pieces.push({ k: 'boite', c: [d.de * 1.6, rb + 9, 0], s: [d.de * 3.6 + 10, 3, 9], mat: 'levier' });
      bout(pl, 'a', [-L, 0, 0], [-1, 0, 0], b[0], p.cle, { mat: 'laiton' }); bout(pl, 'b', [L, 0, 0], [1, 0, 0], b[1], p.cle, { mat: 'laiton' });
      return pl;
    },
    /* robinetArret {equerre:true|false} : robinet d'arrêt d'appareil 1/2" à souder x 3/8" compression (chromé) */
    robinetArret: function (p) {
      var pl = { ports: [], pieces: [] }, eq = p.equerre !== false, r = 13;
      pl.pieces.push({ k: 'lathe', o: [0, -r, 0], d: [0, 1, 0], mat: 'chrome', lisse: true, prof: [[0, 0], [r * .7, 0], [r, r * .6], [r, r * 1.4], [r * .7, 2 * r], [0, 2 * r]] });
      pl.pieces.push({ k: 'lathe', o: [0, 0, r - 2], d: [0, 0, 1], mat: 'chrome', prof: [[0, 0], [3.5, 0], [3.5, 10], [0, 10]] });
      pl.pieces.push({ k: 'boite', c: [0, 0, r + 12], s: [30, 14, 6], mat: 'chrome' });
      if (eq) { bout(pl, 'entree', [-r, 0, 0], [-1, 0, 0], 'souder-F', 'CU:1/2', { mat: 'chrome' }); }
      else { bout(pl, 'entree', [0, -r, 0], [0, -1, 0], 'souder-F', 'CU:1/2', { mat: 'chrome' }); }
      // sortie à compression 3/8 DE : écrou (hexagone) + filet mâle
      pl.pieces.push({ k: 'lathe', o: [0, r, 0], d: [0, 1, 0], mat: 'chrome', seg: 6, prof: [[4.8, 0], [8.5, 0], [8.5, 9], [4.8, 9]] });
      pl.ports.push({ nom: 'sortie', pos: [0, r + 9, 0], dir: [0, 1, 0], dn: .375, raccord: 'filet-M', emboiture: 8 });
      return pl;
    },
    /* coudeOreilles {cle} : coude à oreilles PEX à sertir x FNPT (sortie de mur) */
    coudeOreilles: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), g = d.g90;
      tube(pl, [[0, -g, 0], [0, 0, 0], [g, 0, 0]], corps(d).R, corps(d).ri, 'laiton', 'bezier');
      bout(pl, 'pex', [0, -g, 0], [0, -1, 0], 'sertir', p.cle);
      bout(pl, 'filet', [g, 0, 0], [1, 0, 0], 'filet-F', 'NPT:' + d.nominal, { mat: 'laiton' });
      pl.pieces.push({ k: 'boite', c: [g - 2, 0, 0], s: [3, d.de * 1.6, d.de * 3.2], mat: 'laiton' });
      return pl;
    },
    /* collecteur {corps, sortie, n, pas} : collecteur PEX (cuivre) à n sorties à sertir */
    collecteur: function (p) {
      var pl = { ports: [], pieces: [] }, dc = D(p.corps), ds = D(p.sortie), n = p.n || 4, pas = p.pas || 50.8, L = (n - 1) * pas + 2 * 30, Rc = dc.de / 2 + .6;
      pl.pieces.push({ k: 'lathe', o: [-L / 2, 0, 0], d: [1, 0, 0], mat: 'cuivre', prof: [[dc.di / 2 - 1.5, 0], [Rc, 0], [Rc, L], [dc.di / 2 - 1.5, L]] });
      bout(pl, 'entree', [-L / 2, 0, 0], [-1, 0, 0], 'sertir', p.corps); bout(pl, 'bout', [L / 2, 0, 0], [1, 0, 0], 'sertir', p.corps);
      for (var i = 0; i < n; i++) {
        var x = -((n - 1) * pas) / 2 + i * pas, yb = Rc + 14;
        tube(pl, [[x, Rc - 2, 0], [x, yb, 0]], ds.de / 2 + .6, ds.di / 2 - 1.2, 'cuivre');
        bout(pl, 'sortie' + (i + 1), [x, yb, 0], [0, 1, 0], 'sertir', p.sortie);
      }
      return pl;
    },
    /* tuyau {cle, longueur, mat} : tuyau droit (cuivre type L/M, PEX blanc/rouge/bleu), longueur variable */
    tuyau: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), L = p.longueur || 300, di = p.type === 'M' ? d.diM : d.di;
      pl.pieces.push({ k: 'lathe', o: [-L / 2, 0, 0], d: [1, 0, 0], mat: p.mat || corps(d).mat, prof: [[di / 2, 0], [d.de / 2, 0], [d.de / 2, L], [di / 2, L]] });
      var t = d.fam === 'CU' ? 'souder-M' : d.fam === 'PEX' ? 'sertir' : 'CM';
      pl.ports.push({ nom: 'a', pos: [-L / 2, 0, 0], dir: [-1, 0, 0], dn: d.dn, raccord: t, emboiture: 0 });
      pl.ports.push({ nom: 'b', pos: [L / 2, 0, 0], dir: [1, 0, 0], dn: d.dn, raccord: t, emboiture: 0 });
      return pl;
    },
    /* attache {cle, sorte:'collier'|'crochetJ'} : support de tuyau d'alimentation (port « axe » = centre du tuyau tenu) */
    attache: function (p) {
      var pl = { ports: [], pieces: [] }, d = D(p.cle), r = d.de / 2 + 1, mat = p.sorte === 'crochetJ' ? 'acier' : 'cuivre';
      pl.pieces.push({ k: 'tore', o: [0, 0, 0], d: [1, 0, 0], R: r + .8, r: .8, mat: mat });
      pl.pieces.push({ k: 'boite', c: [0, r + 20, 0], s: [1.6, 40, 12], mat: mat });
      pl.ports.push({ nom: 'axe', pos: [0, 0, 0], dir: [1, 0, 0], dn: d.dn, raccord: d.fam === 'CU' ? 'souder-M' : 'sertir', emboiture: 0 });
      return pl;
    }
  };
  function plan(fonction, params) {
    var f = PLANS[fonction]; if (!f) throw new Error('Atelier.raccords : fonction inconnue ' + fonction);
    return f(params || {});
  }

  /* =====================================================================
     Rendu Three.js
     ===================================================================== */
  function creer(R, opts) {
    opts = opts || {}; var THREE = (R && R.THREE) || window.THREE;
    R = R || mini(THREE);
    var s = opts.echelle || 1 / 50.8, RS = R.RS || 28;
    var V = function (a) { return new THREE.Vector3(a[0] * s, a[1] * s, (a[2] || 0) * s); };
    var V2 = function (x, y) { return new THREE.Vector2(x, y); };
    var C = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
    var M = R.mats || {}, Sx = R.sec || {}, cache = R._atelierMats || (R._atelierMats = {});
    function cm(m) { m.userData = m.userData || {}; m.userData.shared = true; return R.cm ? R.cm(m) : m; }
    function hatch(bg, ln, dir) {
      if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: bg });
      var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, 64, 64); g.strokeStyle = ln; g.lineWidth = 3;
      for (var i = -64; i <= 128; i += 32) { g.beginPath(); if (dir > 0) { g.moveTo(i, 64); g.lineTo(i + 64, 0); } else { g.moveTo(i, 0); g.lineTo(i + 64, 64); } g.stroke(); }
      var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.userData = t.userData || {}; t.userData.shared = true;
      var m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }); m.userData.shared = true; m.userData.k = 3; return m;
    }
    // matériaux (créés une fois par R) : [matériau visible, hachure de coupe]
    function mat(nom) {
      if (cache[nom]) return cache[nom];
      var std = function (o) { return cm(new THREE.MeshStandardMaterial(o)); };
      var T = {
        cuivre: function () { return [M.cuivre || std({ color: C(0xc87b4c), metalness: .9, roughness: .3 }), hatch('#f0a57a', '#9a4a1e', 1)]; },
        soudure: function () { return [std({ color: C(0xb9bcc0), metalness: .8, roughness: .35 }), null]; },
        laiton: function () { return [std({ color: C(0xc9a447), metalness: .85, roughness: .32 }), hatch('#f1d98a', '#9a7a1a', -1)]; },
        abs: function () { return [M.fit || std({ color: C(0xc4c9ce), roughness: .3 }), Sx.B || hatch('#f8b569', '#b8640f', -1)]; },
        bnq: function () { return [M.pvc || std({ color: C(0x2e9a4c), roughness: .4 }), Sx.V || hatch('#43b061', '#1b6b31', 1)]; },
        caoutchouc: function () { return [M.rubber || std({ color: C(0x2b2b2b), roughness: .85 }), Sx.G || hatch('#c3c9ce', '#737b82', 1)]; },
        acier: function () { return [std({ color: C(0xb5bbc1), metalness: .8, roughness: .3 }), Sx.G || hatch('#c3c9ce', '#737b82', 1)]; },
        chrome: function () { return [M.chrome || std({ color: C(0xeef0f2), metalness: 1, roughness: .1 }), Sx.G || hatch('#c3c9ce', '#737b82', 1)]; },
        levier: function () { return [std({ color: C(0xd0312d), roughness: .45 }), null]; },
        pexBlanc: function () { return [std({ color: C(0xf3f2ee), roughness: .45 }), hatch('#f7f7f2', '#9aa0a6', 1)]; },
        pexRouge: function () { return [std({ color: C(0xc8312b), roughness: .45 }), hatch('#f08a80', '#8e1d18', 1)]; },
        pexBleu: function () { return [std({ color: C(0x2b63c9), roughness: .45 }), hatch('#8fb0f0', '#1d3f8e', 1)]; }
      };
      return (cache[nom] = (T[nom] || T.abs)());
    }
    var edgeM = M.edge || cm(new THREE.LineBasicMaterial({ color: 0x2b3136, transparent: true, opacity: .5, toneMapped: false }));
    function frame(p, d) {
      d = d.clone().normalize(); var X = Math.abs(d.z) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(d.y, -d.x, 0).normalize();
      return new THREE.Matrix4().makeBasis(X, d, new THREE.Vector3().crossVectors(X, d)).setPosition(p);
    }
    function lathe(pc, par) {
      var mm = mat(pc.mat), Mx = frame(V(pc.o), new THREE.Vector3(pc.d[0], pc.d[1], pc.d[2])), seg = pc.seg || RS + 4;
      var pts = pc.prof.map(function (q) { return V2(q[0] * s, q[1] * s); }), cl = pts.concat([pts[0]]), dup = [];
      cl.forEach(function (q, i) { dup.push(q); if (i > 0 && i < cl.length - 1 && !pc.lisse) dup.push(q.clone()); });
      var g = new THREE.LatheGeometry(dup, seg, seg === 6 ? Math.PI / 6 : 0); g.applyMatrix4(Mx); if (pc.lisse) g.computeVertexNormals();
      var m = new THREE.Mesh(g, mm[0]); m.castShadow = true; par.add(m);
      var eg = new THREE.EdgesGeometry(new THREE.LatheGeometry(cl, seg, seg === 6 ? Math.PI / 6 : 0), 25); eg.applyMatrix4(Mx); par.add(new THREE.LineSegments(eg, edgeM));
      if (mm[1] && Math.abs(pc.d[2]) < .9) {
        var cos = seg === 6 ? Math.cos(Math.PI / 6) : 1;   // hexagone : coupe sur les plats
        [1, -1].forEach(function (sg) { R.secMesh(R.shapeGeo(pc.prof.map(function (q) { return [q[0] * s * sg * (q[0] > pc.prof[0][0] + .01 ? cos : 1), q[1] * s]; })), mm[1], Mx, par); });
      }
    }
    function band(pts, r0, r1) {
      var n = pts.length, pos = [], idx = [];
      [1, -1].forEach(function (sg) {
        var b0 = pos.length / 3;
        for (var i = 0; i < n; i++) {
          var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l * sg, ny = tx / l * sg;
          [r0, r1].forEach(function (r) { pos.push(pts[i].x + nx * r, pts[i].y + ny * r, 0); });
        }
        for (i = 0; i < n - 1; i++) { var q = b0 + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    }
    function tubeP(pc, par) {
      var mm = mat(pc.mat), P = pc.pts.map(V), cu = pc.courbe === 'bezier' && P.length === 3 ? new THREE.QuadraticBezierCurve3(P[0], P[1], P[2]) : new THREE.LineCurve3(P[0], P[P.length - 1]);
      var segs = pc.courbe === 'bezier' ? 24 : 2;
      [pc.R, pc.ri].forEach(function (r) { var m = new THREE.Mesh(new THREE.TubeGeometry(cu, segs, r * s, RS, false), mm[0]); m.castShadow = true; par.add(m); });
      if (mm[1]) R.secMesh(band(cu.getPoints(segs), pc.ri * s, pc.R * s), mm[1], null, par);
    }
    function tore(pc, par) {
      var m = new THREE.Mesh(new THREE.TorusGeometry(pc.R * s, pc.r * s, 8, RS + 4), mat(pc.mat)[0]);
      m.position.copy(V(pc.o)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(pc.d[0], pc.d[1], pc.d[2]).normalize()); par.add(m);
    }
    function boite(pc, par) {
      var mm = mat(pc.mat), m = new THREE.Mesh(new THREE.BoxGeometry(pc.s[0] * s, pc.s[1] * s, pc.s[2] * s), mm[0]); m.position.copy(V(pc.c)); m.castShadow = true; par.add(m);
      var l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edgeM); l.position.copy(m.position); par.add(l);
      if (mm[1]) { var x0 = (pc.c[0] - pc.s[0] / 2) * s, x1 = (pc.c[0] + pc.s[0] / 2) * s, y0 = (pc.c[1] - pc.s[1] / 2) * s, y1 = (pc.c[1] + pc.s[1] / 2) * s; if (Math.abs(pc.c[2]) < pc.s[2] / 2) R.secMesh(R.shapeGeo([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), mm[1], null, par); }
    }
    /* Cylindre percé là où passe le branchement (copie de la méthode de fittings.js) */
    function holed(rad, hr, y0, y1, cl, par, Mx, mtl) {
      var dist = function (x, y, z) {
        var m = 1e9;
        for (var i = 0; i < cl.length - 1; i++) {
          var a = cl[i], b = cl[i + 1], ex = b.x - a.x, ey = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1))),
            dx = x - a.x - ex * t, dy = y - a.y - ey * t, d = dx * dx + dy * dy + z * z; if (d < m) m = d;
        }
        return Math.sqrt(m);
      };
      var NP = 72, NR = 5, N = 150, cols = [], ys = 0, yn = 0, j;
      for (j = 0; j <= NP; j++) {
        var f = j / NP * Math.PI * 2, sx = Math.sin(f), cz = Math.cos(f), x = rad * sx, z = rad * cz, lo = null, hi = null;
        for (var k = 0; k <= N; k++) { var y = y0 + (y1 - y0) * k / N; if (dist(x, y, z) < hr) { if (lo === null) lo = y; hi = y; } }
        if (lo !== null) {
          var st = (y1 - y0) / N, ref = function (a, b) { for (var q = 0; q < 10; q++) { var mm = (a + b) / 2; if (dist(x, mm, z) < hr) a = mm; else b = mm; } return (a + b) / 2; };
          if (lo - st >= y0) lo = ref(lo, lo - st); if (hi + st <= y1) hi = ref(hi, hi + st); ys += lo + hi; yn += 2;
        }
        cols.push([x, z, sx, cz, lo, hi]);
      }
      var ym = yn ? ys / yn : (y0 + y1) / 2, pos = [], nor = [], idx = [], per = 2 * (NR + 1);
      cols.forEach(function (c) {
        var lo = c[4], hi = c[5]; if (lo === null) lo = hi = ym;
        [[y0, lo], [hi, y1]].forEach(function (ab) { for (var q = 0; q <= NR; q++) { pos.push(c[0], ab[0] + (ab[1] - ab[0]) * q / NR, c[1]); nor.push(c[2], 0, c[3]); } });
      });
      for (j = 0; j < NP; j++) [0, NR + 1].forEach(function (off) { for (var q = 0; q < NR; q++) { var a = j * per + off + q, b = a + per; idx.push(a, b, a + 1, b, b + 1, a + 1); } });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.applyMatrix4(Mx);
      var m = new THREE.Mesh(g, mtl); m.castShadow = true; par.add(m);
    }
    /* Corps de té / Y / combinaison (méthode de fittings.te) ; repère : axe +y, branchement vers −X local = +x raccord */
    function teCorps(pc, par) {
      var mm = mat(pc.mat), Rr = pc.R * s, ri = pc.ri * s, rb = pc.rb * s, rbi = pc.rbi * s, Hu = pc.Hu * s, Hd = pc.Hd * s;
      var Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
      var cl = pc.cl.map(function (q) { return new THREE.Vector3(q[0] * s, q[1] * s, 0); });
      holed(Rr, rb, -Hd, Hu, cl, par, Mx, mm[0]); holed(ri, rbi, -Hd, Hu, cl, par, Mx, mm[0]);
      var curve = new THREE.CatmullRomCurve3(cl);
      [[rb, Rr], [rbi, ri]].forEach(function (rr) {
        var tg = new THREE.TubeGeometry(curve, 48, rr[0], RS, false), p = tg.attributes.position;
        for (var i = 0; i < p.count; i++) { var z = p.getZ(i), w = rr[1] * rr[1] - z * z; if (w > 0 && p.getX(i) > -Math.sqrt(w)) p.setX(i, -Math.sqrt(w)); }
        tg.applyMatrix4(Mx); var m = new THREE.Mesh(tg, mm[0]); m.castShadow = true; par.add(m);
      });
      if (!mm[1]) return;
      var n = cl.length, BH = [], BL = [];
      for (var i = 0; i < n; i++) {
        var a = cl[Math.max(0, i - 1)], b = cl[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
        BH.push(new THREE.Vector2(cl[i].x + nx * rbi, cl[i].y + ny * rbi)); BL.push(new THREE.Vector2(cl[i].x - nx * rbi, cl[i].y - ny * rbi));
      }
      var wall = function (B, Hy) {
        var out = [], on = false;
        for (var i = 0; i < B.length; i++) {
          var p = B[i], q;
          if (!on) { if (p.x < -Rr) continue; on = true; if (i > 0) { q = B[i - 1]; var t = (-Rr - q.x) / (p.x - q.x); out.push(V2(-Rr, q.y + (p.y - q.y) * t)); } }
          if (p.x >= -ri) { q = B[i - 1] || p; var t2 = (-ri - q.x) / ((p.x - q.x) || 1); out.push(V2(-ri, q.y + (p.y - q.y) * t2)); break; }
          out.push(p);
        }
        var last = out[out.length - 1]; if (last && last.x < -ri - 1e-4) out.push(V2(-ri, last.y));
        return [V2(-Rr, Hy), V2(-ri, Hy)].concat(out.reverse());
      };
      [[[ri, -Hd], [Rr, -Hd], [Rr, Hu], [ri, Hu]], wall(BL, -Hd), wall(BH, Hu)].forEach(function (q) { R.secMesh(R.shapeGeo(q), mm[1], Mx, par); });
      var bpos = band(cl, rbi, rb), pp = bpos.attributes.position;
      for (i = 0; i < pp.count; i++) if (pp.getX(i) > -Rr) pp.setX(i, -Rr);
      R.secMesh(bpos, mm[1], Mx, par);
    }
    var DESS = { lathe: lathe, tube: tubeP, tore: tore, boite: boite, te: teCorps };
    function construire(fonction, params, o) {
      o = o || {}; var pl = plan(fonction, params), g = R.part(o.nom || params.nom || fonction, o.par);
      pl.pieces.forEach(function (pc) { DESS[pc.k](pc, g); });
      return { g: g, nom: o.nom || params.nom, ports: pl.ports.map(function (q) {
        return { nom: q.nom, pos: V(q.pos), dir: new THREE.Vector3(q.dir[0], q.dir[1], q.dir[2]), dn: q.dn, raccord: q.raccord, emboiture: q.emboiture };
      }) };
    }
    var api = { construire: construire, echelle: s, mat: mat };
    Object.keys(PLANS).forEach(function (k) { api[k] = function (params, o) { return construire(k, params, o); }; });
    return api;
  }

  /* Rendu minimal autonome (sans plomberie3d/core/render.js) : part, secMesh, shapeGeo. */
  function mini(THREE) {
    var R = { THREE: THREE, RS: 28, cut: true, mats: {}, sec: {}, root: new THREE.Group() };
    R.part = function (nom, par) { var g = new THREE.Group(); g.userData.part = nom; (par || R.root).add(g); return g; };
    R.shapeGeo = function (a) { return new THREE.ShapeGeometry(new THREE.Shape(a.map(function (p) { return new THREE.Vector2(p[0] !== undefined ? p[0] : p.x, p[1] !== undefined ? p[1] : p.y); }))); };
    R.secMesh = function (geo, mtl, Mx, par) {
      if (Mx) geo.applyMatrix4(Mx);
      var p = geo.attributes.position, k = mtl.userData.k || 3, uv = new Float32Array(p.count * 2);
      for (var i = 0; i < p.count; i++) { p.setZ(i, 0); uv[2 * i] = p.getX(i) * k; uv[2 * i + 1] = p.getY(i) * k; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      var g = new THREE.Group(); g.add(new THREE.Mesh(geo, mtl)); g.userData.coupe = true; g.visible = R.cut; (par || R.root).add(g); return g;
    };
    return R;
  }

  A.raccords = { DIMS: TABLES, D: D, plan: plan, fonctions: Object.keys(PLANS), creer: creer };
  if (typeof module !== 'undefined' && module.exports) module.exports = A.raccords;
})(Atelier);
