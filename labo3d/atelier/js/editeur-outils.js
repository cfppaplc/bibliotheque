/* =====================================================================
   Atelier 3D — outils communs (sans Three.js) : vecteurs, quaternions,
   diamètres nominaux, unités (mm ↔ pi-po ↔ unités 3D), compatibilité des raccords.
   Scripts classiques, espace de noms global unique : Atelier.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var U_MM = 50.8;   // 1 unité 3D du moteur Plomberie 3D = 2 po = 50,8 mm

  /* ---------- Vecteurs [x, y, z] ---------- */
  var v = {
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    mul: function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; },
    dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross: function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
    len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    dist: function (a, b) { return v.len(v.sub(a, b)); },
    norm: function (a) { var l = v.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; },
    arr: function (a) { return [+a[0] || 0, +a[1] || 0, +(a[2] || 0) || 0]; },
    rond: function (a, d) { var k = Math.pow(10, d === undefined ? 2 : d); return a.map(function (x) { var r = Math.round(x * k) / k; return r === 0 ? 0 : r; }); },
    /* perpendiculaire quelconque */
    perp: function (a) { var t = Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; return v.norm(v.cross(a, t)); }
  };

  /* ---------- Quaternions [x, y, z, w] ---------- */
  var q = {
    id: function () { return [0, 0, 0, 1]; },
    axe: function (ax, ang) { ax = v.norm(ax); var s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; },
    mul: function (a, b) {
      return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    },
    norm: function (a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; },
    rot: function (Q, p) {   // tourne le vecteur p
      var x = p[0], y = p[1], z = p[2], qx = Q[0], qy = Q[1], qz = Q[2], qw = Q[3];
      var ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
      return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
    },
    /* rotation la plus courte qui amène le vecteur unitaire a sur b */
    entre: function (a, b) {
      a = v.norm(a); b = v.norm(b); var d = v.dot(a, b);
      if (d < -0.999999) return q.axe(v.perp(a), Math.PI);
      var c = v.cross(a, b); return q.norm([c[0], c[1], c[2], 1 + d]);
    },
    rond: function (a) { return a.map(function (x) { var r = Math.round(x * 1e6) / 1e6; return r === 0 ? 0 : r; }); }
  };

  /* ---------- Diamètres nominaux ---------- */
  var DN_TXT = { '1/2': '1/2"', '3/4': '3/4"', '1': '1"', '1-1/4': '1-1/4"', '1-1/2': '1-1/2"', '2': '2"', '3': '3"', '4': '4"', '6': '6"' };
  /* normDn('3"') = '3' ; normDn(1.5) = '1-1/2' ; normDn('1 1/2') = '1-1/2' */
  function normDn(d) {
    if (d === undefined || d === null) return '';
    if (typeof d === 'number') {
      var T = { .5: '1/2', .75: '3/4', 1: '1', 1.25: '1-1/4', 1.5: '1-1/2', 2: '2', 3: '3', 4: '4', 6: '6' };
      return T[d] || String(d);
    }
    var s = String(d).replace(/["”″]|po|pouces?/g, '').trim().replace(/\s+/g, '-').replace(/^DN-?/i, '');
    if (s === '1.5') return '1-1/2'; if (s === '1.25') return '1-1/4'; if (s === '0.5' || s === '.5') return '1/2'; if (s === '0.75' || s === '.75') return '3/4';
    return s;
  }
  function dnNum(d) {
    d = normDn(d); var m = /^(\d+)-(\d+)\/(\d+)$/.exec(d); if (m) return +m[1] + m[2] / m[3];
    m = /^(\d+)\/(\d+)$/.exec(d); if (m) return m[1] / m[2];
    var n = parseFloat(d); return isNaN(n) ? 0 : n;
  }
  function dnTxt(d) { d = normDn(d); return DN_TXT[d] || (d + '"'); }

  /* Dimensions (po) : diamètre ext., diamètre int., profondeur d'emboîture.
     ABS / PVC DWV annexe 40 (spec §4.1) ; PVC d'égout BNQ 3624-130 ; cuivre type L (ASTM B88) ; PEX (ASTM F876, SDR 9). */
  var DIM = {
    ABS: { '1-1/4': [1.660, 1.385, .68], '1-1/2': [1.900, 1.615, .69], '2': [2.375, 2.072, .75], '3': [3.500, 3.075, 1.50], '4': [4.500, 4.033, 1.75] },
    'PVC-BNQ': { '3': [3.25, 3.03, 3], '4': [4.215, 3.975, 3.25], '6': [6.275, 5.915, 4] },
    cuivre: { '1/2': [.625, .545, .5], '3/4': [.875, .785, .75], '1': [1.125, 1.025, .91], '1-1/4': [1.375, 1.265, .97], '1-1/2': [1.625, 1.505, 1.09] },
    PEX: { '1/2': [.625, .475, .5], '3/4': [.875, .671, .6], '1': [1.125, .863, .7] }
  };
  /* dimensions en mm : {de, di, emb} */
  function dimMm(mat, dn) {
    dn = normDn(dn); var t = DIM[mat] || DIM.ABS, d = t[dn] || DIM.ABS[dn];
    if (!d) { var n = dnNum(dn) || 1.5; d = [n * 1.15, n * 1.02, Math.max(.5, n * .5)]; }
    return { de: d[0] * 25.4, di: d[1] * 25.4, emb: d[2] * 25.4 };
  }

  /* ---------- Unités ---------- */
  function mmU(x) { return x / U_MM; }
  function ptU(p) { return [p[0] / U_MM, p[1] / U_MM, p[2] / U_MM]; }
  /* 470 → « 1 pi 6-1/2 po » (au 1/8 po près) */
  function piPo(mm) {
    var neg = mm < 0; mm = Math.abs(mm);
    var p8 = Math.round(mm / 25.4 * 8), pi = Math.floor(p8 / 96), r = p8 - pi * 96, po = Math.floor(r / 8), f = r % 8;
    var frac = f ? ['', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8'][f] : '';
    var poT = po || frac ? (po ? po : '') + (po && frac ? '-' : '') + frac + ' po' : '';
    var t = (pi ? pi + ' pi' : '') + (pi && poT ? ' ' : '') + poT;
    return (neg ? '−' : '') + (t || '0 po');
  }
  function mmTxt(mm) { return Math.round(mm).toLocaleString('fr-CA') + ' mm'; }
  function longueurTxt(mm) { return piPo(mm) + ' (' + mmTxt(mm) + ')'; }
  /* pente (m/m) → « 1/50 » si proche d'une fraction usuelle, sinon « 1,6 % » */
  function penteTxt(p) {
    if (Math.abs(p) < 1e-4) return '0 (à plat)';
    var a = Math.abs(p), F = [25, 50, 100, 200];
    for (var i = 0; i < F.length; i++) if (Math.abs(a - 1 / F[i]) < .0006) return (p < 0 ? '−' : '') + '1/' + F[i];
    return (p * 100).toLocaleString('fr-CA', { maximumFractionDigits: 1 }) + ' %';
  }

  /* ---------- Raccords : compatibilité ----------
     Convention du catalogue (catalogue/SOURCES.md §1) : pos = centre de la face d'emboîture (embouchure), dir sortant ;
     le bout du tuyau s'arrête à pos − dir × emboiture. Pour un bout mâle (CM, souder-M, filet-M), pos = l'extrémité.
     En interne (modèle), chaque port est ramené à son POINT DE JONCTION : fond d'emboîture (femelle, sertir) ou
     extrémité (mâle, bout de tuyau). Deux ports raccordés ont le même point de jonction ; coupe = distance entre jonctions.
     Paires : CF↔CM, souder-F↔souder-M, filet-F↔filet-M, sertir↔sertir (raccord PEX ↔ tuyau PEX).
     Le bout d'un tuyau ('tuyau') vaut CM (ABS, PVC), souder-M (cuivre) ou sertir (PEX). */
  var FEMELLE = { CF: 1, 'souder-F': 1, 'filet-F': 1, sertir: 1 };
  var MALE = { CM: 1, 'souder-M': 1, 'filet-M': 1 };
  var PAIRES = { 'CF|CM': 1, 'souder-F|souder-M': 1, 'filet-F|filet-M': 1 };
  var RECOIT_TUYAU = { ABS: 'CF', 'PVC-BNQ': 'CF', cuivre: 'souder-F', PEX: 'sertir' };
  function famMat(m) { return m === 'PVC' ? 'PVC-BNQ' : m; }
  /* compat(a, b) — a, b = {materiau, dn, raccord} → {ok, mode:'direct'|'bout', raison} */
  function compat(a, b) {
    var ra = a.raccord || 'CF', rb = b.raccord || 'CF';
    var memeMat = famMat(a.materiau) === famMat(b.materiau);
    var memeDn = normDn(a.dn) === normDn(b.dn);
    if (!memeMat && !memeDn) return { ok: false, raison: 'matériau et diamètre différents (' + a.materiau + ' ' + dnTxt(a.dn) + ' ↔ ' + b.materiau + ' ' + dnTxt(b.dn) + ')' };
    if (!memeMat) return { ok: false, raison: 'matériaux différents (' + a.materiau + ' ↔ ' + b.materiau + ') : il faut un adaptateur' };
    if (!memeDn) return { ok: false, raison: 'diamètres différents (' + dnTxt(a.dn) + ' ↔ ' + dnTxt(b.dn) + ') : il faut une réduction' };
    if (ra === 'tuyau' && rb === 'tuyau') return { ok: false, raison: 'deux bouts de tuyau : il faut un manchon ou un raccord' };
    if (ra === 'tuyau' || rb === 'tuyau') {
      var autre = ra === 'tuyau' ? rb : ra, att = RECOIT_TUYAU[famMat(a.materiau)] || 'CF';
      return autre === att ? { ok: true, mode: 'direct' } : { ok: false, raison: MALE[autre] ? 'bout mâle (' + autre + ') : un tuyau ne s\'y emboîte pas, il faut un manchon' : 'raccord incompatible avec un tuyau (' + autre + ')' };
    }
    if (PAIRES[ra + '|' + rb] || PAIRES[rb + '|' + ra]) return { ok: true, mode: 'direct' };
    if (ra === rb && FEMELLE[ra]) return { ok: true, mode: 'bout', raison: 'deux emboîtures : un bout de tuyau est ajouté entre les deux' };
    return { ok: false, raison: 'raccords incompatibles (' + ra + ' ↔ ' + rb + ')' };
  }
  function estFemelle(r) { return !!FEMELLE[r || 'CF']; }
  function estMale(r) { return !!MALE[r]; }
  /* matériau réel d'un port (les ports d'alimentation d'un appareil « ABS » sont en cuivre) */
  function matPort(matEntree, raccord) { return /^souder/.test(raccord) ? 'cuivre' : raccord === 'sertir' ? 'PEX' : famMat(matEntree); }

  A.U_MM = U_MM;
  A.outils = Object.freeze({ v: v, q: q, normDn: normDn, dnNum: dnNum, dnTxt: dnTxt, dimMm: dimMm, DIM: DIM, mmU: mmU, ptU: ptU,
    piPo: piPo, mmTxt: mmTxt, longueurTxt: longueurTxt, penteTxt: penteTxt, compat: compat, estFemelle: estFemelle, estMale: estMale, matPort: matPort, famMat: famMat });
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(Atelier);
