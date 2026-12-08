/* s07 — Pente insuffisante et contre-pente (livre C7).
   Contexte : salle de bain (plancher de céramique, sous-plancher en coupe) ; toilette (W.-C.) au plancher ;
   branchement de toilette en ABS 3" sous le plancher, raccordé à la colonne par un té sanitaire
   (horizontal → vertical, permis). Non conforme : le support du milieu manque, le tuyau fait un ventre
   puis remonte vers la colonne (contre-pente) : l'eau stagne au creux et les solides s'y déposent.
   Conforme : tuyau droit, pente 1/50 (2.4.8.1 1)), soutenu par deux supports : le ruban d'eau s'écoule.
   Physique : Plomb3D.physics.ecoulementPente (Manning) ; volume du creux calculé sur la géométrie réelle.
   Rien n'est raccourci ni exagéré : 1 u = 50,8 mm. */
(function () {
  'use strict';
  var PH = Plomb3D.physics, CODE = Plomb3D.code, ABS = Plomb3D.ABS;
  var U_MM = 50.8, SL = CODE.PENTE_MIN_DN3;
  var R3 = ABS['3'].de / 4, RI3 = ABS['3'].di / 4;          // rayons ext. / int. du tuyau 3" (u)
  var RAD_GR = 4.0625 / 2;                                    // coude 90° grand rayon 3" (ASTM D3311, u)
  var X_COL = 20, Y_COUDE = -4.4, X_MOUTH = X_COL - (R3 + .15);   // embouchure du té sanitaire
  var SAG = .9;                                               // flèche du ventre (u) quand le support manque
  var Q_WC = 1.5, V_WC = 6;                                   // chasse de toilette : ≈ 1,5 L/s, 6 L (valeurs typiques)
  var fmt = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };

  /* Plancher de salle de bain du noyau (decorSalleBain), percé là où passent les tuyaux (outil local : le décor n'a pas de trous) */
  function decorTrous(ctx, o, par) {
    var F = ctx.F, R = ctx.R, THREE = ctx.THREE;
    var d = F.decorSalleBain({ x0: o.x0, x1: o.x1, y: o.y, profondeur: o.profondeur, hauteur: o.hauteur, nom: o.nom, par: par }), g = d.g;
    var seg = [[o.x0, o.x1]];
    (o.trous || []).forEach(function (h) { var out = []; seg.forEach(function (q) { if (h.x - h.r > q[0]) out.push([q[0], Math.min(q[1], h.x - h.r)]); if (h.x + h.r < q[1]) out.push([Math.max(q[0], h.x + h.r), q[1]]); }); seg = out; });
    var pl = g.children[0], zp = 2 * (o.profondeur || 9);
    g.children.filter(function (c) { return c.type === 'Group'; }).slice(0, 2).forEach(function (sc) { R.liberer(sc); });
    seg.forEach(function (q) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(q[1] - q[0], .35, zp), pl.material); m.position.set((q[0] + q[1]) / 2, o.y - .175, 0); m.receiveShadow = true; g.add(m);
      R.secMesh(R.shapeGeo([[q[0], o.y - .35], [q[1], o.y - .35], [q[1], o.y], [q[0], o.y]]), R.sec.G, null, g);
      R.secMesh(R.shapeGeo([[q[0], o.y - 1.35], [q[1], o.y - 1.35], [q[1], o.y - .35], [q[0], o.y - .35]]), R.sec.Bo, null, g);
    });
    g.remove(pl); pl.geometry.dispose();
    return d;
  }

  /* ---------- Géométrie (pure, sans Three.js) ---------- */
  function geom(montage) {
    var k = 1 / Math.sqrt(1 + SL * SL), p2 = [RAD_GR * k, Y_COUDE - SL * RAD_GR * k], x0 = p2[0], y0 = p2[1], L = X_MOUTH - x0;
    var nc = montage === 'nonConforme';
    var yC = function (x) { var t = (x - x0) / L; return y0 - SL * (x - x0) - (nc ? SAG * Math.pow(Math.sin(Math.PI * t), 2) : 0); };
    var main = []; for (var i = 0; i <= 48; i++) { var x = x0 + L * i / 48; main.push([x, yC(x)]); }
    var g = { p2: p2, x0: x0, y0: y0, L: L, yC: yC, main: main, yMouth: yC(X_MOUTH), nc: nc };
    if (nc) {   // creux : niveau du déversoir = fond du tuyau à l'embouchure du té
      var lvl = g.yMouth - RI3, xLow = x0, xa = null;
      main.forEach(function (p) { if (p[1] < yC(xLow)) xLow = p[0]; });
      for (i = 0; i <= 400; i++) { x = x0 + L * i / 400; if (xa === null && yC(x) - RI3 < lvl) xa = x; }
      g.lvl = lvl; g.xLow = xLow; g.xPool = xa; g.profMm = (lvl - (yC(xLow) - RI3)) * U_MM;
      g.volume = volumeA(g, lvl);
      g.monteeMm = (g.yMouth - yC(xLow)) * U_MM; g.monteeM = (X_MOUTH - xLow) * U_MM / 1000;
    }
    return g;
  }
  /* aire d'un segment de cercle (rayon r, hauteur d'eau h) */
  function segA(r, h) { h = Math.max(0, Math.min(2 * r, h)); return r * r * Math.acos((r - h) / r) - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h)); }
  /* volume d'eau (L) dans le creux pour un niveau y (u) */
  function volumeA(g, y) {
    var v = 0, n = 200, dx = g.L / n;
    for (var i = 0; i < n; i++) { var x = g.x0 + (i + .5) * dx; v += segA(RI3, y - (g.yC(x) - RI3)) * dx; }
    return v * Math.pow(U_MM / 1000, 3) * 1000;
  }

  /* ---------- Montage en DONNÉES (JSON pur) ---------- */
  function donnees(g) {
    var p = [
      { type: 'sol', y: -11 },
      { id: 'wc', type: 'toilette', x: 0, y: 0, alimentation: false, nom: 'Toilette (W.-C.), sortie 3" au plancher' },
      { id: 'cF', type: 'coude', centre: [0, Y_COUDE], de: [0, -1], vers: [1, -SL], dn: '3', rayon: 'grand' },
      { type: 'tuyau', de: [0, 0], a: 'cF.p1', dn: '3', nom: 'Tuyau ABS 3" — descente de la toilette' },
      { id: 'san', type: 'teSanitaire', centre: [X_COL, Math.round(g.yMouth * 1e4) / 1e4], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3', sweep: .9,
        nom: 'Té sanitaire ABS 3" x 3" x 3" CF (horizontal → vertical : permis)' },
      { type: 'tuyau', de: 'san.haut', a: [X_COL, 7], dn: '3', nom: 'Tuyau ABS 3" — colonne (vers la ventilation)', bout: true },
      { type: 'tuyau', de: 'san.bas', a: [X_COL, -10], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (vers le pied de colonne)', bout: true }
    ];
    if (!g.nc) p.push({ type: 'tuyau', de: 'cF.p2', a: 'san.branche', dn: '3', nom: 'Tuyau ABS 3" — branchement de toilette (pente 1/50)' });
    var sup = g.nc ? [4.2] : [6.5, 14];
    sup.forEach(function (x) { p.push({ type: 'crochet', en: [x, Math.round(g.yC(x) * 1e4) / 1e4], dn: '3', yAppui: -1.35 }); });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* ---------- Débit de la chasse (L/s) en fonction du temps (s) ---------- */
  function debit(t) {
    var T = V_WC / Q_WC;
    if (t < 0) return 0; if (t < .4) return Q_WC * t / .4; if (t < T) return Q_WC; if (t < T + .8) return Q_WC * (1 - (t - T) / .8); return 0;
  }

  Plomb3D.register({
    id: 's07', livre: 'C7',
    titre: 'Pente insuffisante et contre-pente',
    article: {
      no: '2.4.8.1 1)',
      court: "Pente d'au moins 1/50 (2 %) pour les tuyaux de 3 po ou moins",
      texte: "Les tuyaux d'évacuation de 3 po ou moins doivent descendre d'au moins 1/50 (2 %). Cela donne environ 1/4 po par pied."
    },
    montages: { conforme: 'Pente 1/50', nonConforme: 'Contre-pente' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, g = geom(ctx.montage);
      st.g = g;
      st.ok = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: Q_WC });                 // pente 1/50
      if (g.nc) st.cp = PH.ecoulementPente({ dn: '3', pente: -g.monteeMm / 1000 / g.monteeM, debitLs: Q_WC });   // partie qui remonte
      st.ec = { t: -1, a: 0, b: 0, V: 0, plein: false, sed: 0, fini: false, vu: 0 };
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water;
      decorTrous(ctx, { x0: -9, x1: X_COL - 1.3, y: 0, profondeur: 9, hauteur: 17, trous: [{ x: 0, r: 1.15 }], nom: 'Salle de bain : plancher de céramique, sous-plancher et mur' });
      var r = F.reseau(donnees(g)).parId;
      st.r = r;
      if (g.nc) F.tuyauCourbe(g.main, '3', { nom: 'Tuyau ABS 3" — branchement de toilette : ventre puis contre-pente' });
      /* parcours de l'eau : descente, coude, branchement, té sanitaire, colonne */
      var pts = [[0, -.2], [r.cF.p1.x, r.cF.p1.y]].concat(r.cF.pts.slice(1), g.main.slice(1), r.san.cl.slice(1), [[X_COL, -9.8]]);
      var cum = [0]; for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i]; cum.push(cum[i - 1] + Math.hypot((b.x !== undefined ? b.x : b[0]) - (a.x !== undefined ? a.x : a[0]), (b.y !== undefined ? b.y : b[1]) - (a.y !== undefined ? a.y : a[1]))); }
      var iM0 = 2 + r.cF.pts.length - 2, iM1 = iM0 + g.main.length - 1;
      st.d = { L: cum[cum.length - 1], m0: cum[iM0], m1: cum[iM1] };
      st.xDe = function (d) { return g.x0 + (d - st.d.m0) / (st.d.m1 - st.d.m0) * g.L; };   // tuyau presque droit : abscisse ≈ proportionnelle
      if (g.nc) st.d.pool = st.d.m0 + (g.xPool - g.x0) / g.L * (st.d.m1 - st.d.m0);
      st.n = W.nappe(pts, RI3, { pas: .18, vitesse: 1 });
      /* dépôts (solides) : nappe brune immobile dans le creux (options couleur / calme du noyau) */
      if (g.nc) st.sedN = W.nappe(g.main, RI3 - .01, { pas: .18, couleur: 0x6b4423, opacite: 1, calme: true });

      /* ---------- Langage visuel ---------- */
      R.articleScene('2.4.8.1 1)', [9, 4.4]);
      R.etiquette('Toilette', [-5.2, 9.5]);
      R.etiquette('Colonne de chute', [X_COL + 2.4, -7.5]);
      R.diametre('3"', [X_COL + 1.3, 3.5]); R.diametre('3"', [-1.4, -2.4]);
      if (!g.nc) {
        R.surligner(g.main, 'ok', { texte: 'Pente 1/50 (environ 1/4 po/pi) ou plus', posTexte: [6.5, g.yC(6.5) + 2.2] });
        var yb = function (x) { return g.yC(x) - R3; };
        R.cote([g.x0, yb(g.x0)], [X_MOUTH, yb(X_MOUTH)], fmt(g.L * U_MM / 1000, 2) + ' m, descend de ' + fmt(g.L * SL * U_MM) + ' mm', { decalage: -.7, classe: 'val', tag: 'cotes' });
        R.etiquette('Té sanitaire : passe de l\'horizontal au vertical, permis', [X_COL - 4.6, g.yMouth + 2.6], { classe: 'val ok', tag: 'te' });
        st.labV = R.etiquette('', [9, g.yC(9) - 2.6], { classe: 'val', tag: 'eau', visible: function () { return st.ec.t >= 0 && st.ec.Q > .05; } });
      } else {
        var xr = (g.xLow + X_MOUTH) / 2;
        R.surligner(g.main.filter(function (p) { return p[0] >= g.xLow - .01; }), 'mal', { texte: 'Contre-pente : le tuyau remonte de ' + fmt(g.monteeMm) + ' mm', posTexte: [xr + 1.2, g.yC(xr) - 2.8] });
        R.croix([10.2, -2.6], 1.3);
        R.etiquette('Support manquant : le tuyau plie', [10.2, -1.2], { classe: 'val mal', tag: 'croix' });
        st.labPool = R.etiquette('', [g.xLow - 1.5, g.yC(g.xLow) - 2.6], { classe: 'val', tag: 'eau', visible: function () { return st.ec.V > .02; } });
        st.labSed = R.etiquette('Dépôts : papier et matières', [g.xLow - 3, g.yC(g.xLow) - 3.9], { classe: 'val mal', tag: 'depots', visible: function () { return st.ec.sed > .15; } });
      }
      R.vues({
        piece: { label: 'Toilette et branchement', boite: [-8, -7.5, X_COL + 2, 15] },
        branchement: { label: 'Branchement sous le plancher', boite: [-1.5, -8, X_COL + 1.5, -.5], marge: .08 },
        creux: { label: 'Le creux (gros plan, de face)', boite: [g.nc ? g.xLow - 5 : 6, -7.4, X_COL + 1, -2.4], face: true, profondeur: 0, marge: .1 },
        colonne: { label: 'Té sanitaire et colonne', boite: [X_COL - 7, -9.5, X_COL + 2.5, 1] }
      });
      R.ombres(8, 0, 26);
      /* f(s) de la nappe d'eau : ruban qui avance + eau du creux (immobile) */
      st.f = function (s) {
        var d = s * st.d.L, e = st.ec, rib = (d >= e.a && d <= e.b && e.b > 0) ? 1 : 0, v = 0;
        if (d >= st.d.m0 && d <= st.d.m1) {
          if (rib) v = Math.max(.07, e.fr);
          if (g.nc && e.V > 1e-4 && d >= st.d.pool - .5) { var fond = g.yC(st.xDe(d)) - RI3, vp = Math.min(1, (e.lvl - fond) / (2 * RI3)); if (vp > v) v = vp; }
          return v;
        }
        return rib ? .35 : 0;
      };
      st.calme = function (s) { var d = s * st.d.L; return g.nc && st.ec.V > 1e-4 && d >= st.d.pool - .5 && d <= st.d.m1 && !(d >= st.ec.a && d <= st.ec.b && st.ec.b > 0 && st.ec.Q > .05); };
      st.fs = function (s) { var x = g.x0 + s * g.L, fond = g.yC(x) - RI3, h = st.ec.sedY - fond; return h > 0 ? Math.min(.6, h / (2 * RI3)) : 0; };
      if (g.nc) {   // niveau ↔ volume du creux (table)
        st.tab = []; for (i = 0; i <= 40; i++) { var y = (g.yC(g.xLow) - RI3) + (g.lvl - (g.yC(g.xLow) - RI3)) * i / 40; st.tab.push([volumeA(g, y), y]); }
      }
    },

    step: function (dt, ctx) {
      var st = ctx.state, e = st.ec, g = st.g;
      if (e.t >= 0) {
        e.t += dt; var Q = debit(e.t);
        e.Q = Q;
        var ref = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: Math.max(.25, Q) });
        e.fr = ref.remplissage; e.vu = ref.vitesseMs * 1000 / U_MM;          // vitesse réelle (u/s) ; le ralenti l'adoucit
        var L = st.d ? st.d.L : 60, pool = st.d && g.nc ? st.d.pool : null, lip = st.d ? st.d.m1 : 0;
        if (Q > 1e-3) {
          e.b = Math.min(L, e.b + e.vu * dt);
          if (g.nc) {
            if (e.b >= (pool === null ? 0 : pool) && !e.plein) { e.V += Q * dt; if (pool !== null) e.b = Math.min(e.b, pool); if (e.V >= g.volume) { e.V = g.volume; e.plein = true; } }
            if (e.plein && pool !== null && e.b < lip) e.b = lip;
          }
        } else if (e.b > 0) {
          e.a = Math.min(e.b, e.a + e.vu * dt);
          if (g.nc && pool !== null && e.a >= pool && e.a < lip) e.a = lip;
          if (e.a >= e.b - 1e-6 || (!st.d && e.t > 8)) { e.a = e.b = 0; e.fini = true; e.t = -1; }
        }
      }
      if (g.nc) {
        e.lvl = g.lvl + (e.plein && e.Q > 0 ? .12 * e.Q / Q_WC : 0);
        if (!e.plein && st.tab) { var tb = st.tab, k = 0; while (k < tb.length - 2 && tb[k + 1][0] < e.V) k++; var f = (e.V - tb[k][0]) / ((tb[k + 1][0] - tb[k][0]) || 1); e.lvl = tb[k][1] + (tb[k + 1][1] - tb[k][1]) * Math.max(0, Math.min(1, f)); }
        e.sedY = (g.yC(g.xLow) - RI3) + e.sed * (g.lvl - (g.yC(g.xLow) - RI3)) * .7;
      }
      if (!st.n) return;
      var dtv = e.t >= 0 ? dt : 0;
      st.n.maj(st.f, dtv, { calme: st.calme });
      if (st.sedN) st.sedN.maj(st.fs, dt);
      if (st.labPool) st.labPool.setTexte('Eau immobile : ' + fmt(e.V, 1) + ' L, ' + fmt(Math.min(g.profMm, (e.lvl - (g.yC(g.xLow) - RI3)) * U_MM)) + ' mm de profond');
      if (st.labV && e.Q !== undefined) st.labV.setTexte('Vitesse : environ ' + fmt(PH.ecoulementPente({ dn: '3', pente: SL, debitLs: Math.max(.05, e.Q) }).vitesseMs, 2) + ' m/s (estimation)');
    },

    etapes: function (ctx) {
      var st = ctx.state, g = st.g, e = st.ec, ok = st.ok;
      var chasse = function () { e.t = 0; e.a = e.b = 0; e.fini = false; };
      var finie = function () { return e.fini; };
      if (g.nc) return [
        { camera: 'piece', etiquettes: ['article', 'croix'], duree: 9,
          legende: "Branchement de toilette en ABS 3 po : le code exige une pente d'au moins 1/50 (2.4.8.1 1)). Ici, il manque un support : le tuyau plie." },
        { camera: 'branchement', etiquettes: ['surlignage'], duree: 8,
          legende: 'Après le creux, le tuyau remonte de ' + fmt(g.monteeMm) + " mm jusqu'au té de la colonne : c'est une contre-pente." },
        { camera: 'creux', etiquettes: ['eau'], duree: 12, ralenti: .4, debut: chasse, proteger: [g.xLow - 4, g.yC(g.xLow) - 1.3, X_MOUTH, g.yC(g.xLow) + 1.3],
          legende: "On tire la chasse (6 L à environ 1,5 L/s, estimation). L'eau descend et remplit d'abord le creux.",
          step: function (dt, c) { if (e.plein) c.ui.legende('Le creux est plein (' + fmt(g.volume, 1) + " L). Seulement alors, l'eau passe par-dessus la bosse."); } },
        { camera: 'creux', etiquettes: ['eau'], duree: 8, attendre: finie, legende: "La chasse est finie. Le haut du tuyau se vide… mais pas le creux." },
        { camera: 'creux', etiquettes: ['eau'], duree: 9,
          legende: function () { return 'Il reste ' + fmt(g.volume, 1) + " L d'eau qui ne bouge pas : un 2e siphon, fait sans le vouloir. L'eau stagne et sent mauvais."; } },
        { camera: 'creux', etiquettes: ['depots'], duree: 11, debut: function () { e.sedOn = true; },
          step: function (dt) { if (e.sedOn) e.sed = Math.min(1, e.sed + dt / 9); },
          legende: "Chasse après chasse (vue accélérée), le papier et les matières se déposent dans l'eau qui ne bouge pas. Le passage rétrécit." },
        { camera: 'piece', etiquettes: ['surlignage', 'croix'], duree: 9,
          legende: "Résultat : eau qui stagne, dépôts, odeurs, puis bouchon. NON conforme (2.4.8.1 1)). Voir « Pente 1/50 »." }
      ];
      return [
        { camera: 'piece', etiquettes: ['article'], duree: 9,
          legende: "Branchement de toilette en ABS 3 po, droit, pente 1/50 (2.4.8.1 1)). Deux supports le tiennent : aucun creux." },
        { camera: 'branchement', etiquettes: ['surlignage', 'cotes'], duree: 8,
          legende: 'Sur ' + fmt(g.L * U_MM / 1000, 2) + ' m, le tuyau descend de ' + fmt(g.L * SL * U_MM) + " mm : c'est 1/50, environ 1/4 po par pied." },
        { camera: 'branchement', etiquettes: ['eau'], duree: 10, ralenti: .4, debut: chasse,
          legende: "On tire la chasse (6 L à environ 1,5 L/s, estimation). L'eau forme un ruban au fond du tuyau et file vers la colonne." },
        { camera: 'colonne', etiquettes: ['te'], duree: 9, ralenti: .4,
          legende: "Le té sanitaire fait passer l'eau de l'horizontal au vertical : permis ici (2.2.4.2 1))." },
        { camera: 'creux', etiquettes: [], duree: 7, attendre: finie, legende: "La chasse est finie : le tuyau se vide au complet. Aucune eau ne reste dans le branchement." },
        { camera: 'piece', etiquettes: ['surlignage'], duree: 9,
          legende: "Résultat : l'eau file à environ " + fmt(ok.vitesseMs, 2) + " m/s (estimation, formule de Manning) et emporte les solides. Conforme." }
      ];
    }
  });
})();
