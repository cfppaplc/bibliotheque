/* s08 — Évent raccordé sous le niveau de débordement (livre C8).
   Contexte : salle de lavage. Boîte murale de laveuse + COLONNE DE VIDANGE 2" (« standpipe ») + siphon 2", bras 2" vers
   la colonne de chute 3" ; évent 1-1/2" pris sur le bras juste après le siphon. Pour cet appareil, le niveau de
   débordement est le HAUT de la colonne de vidange (là où l'eau sortirait). La laveuse est choisie (s04 a déjà le bac
   à laver) : l'explication reste juste et le danger est concret (la pompe de la laveuse pousse l'eau sans arrêt).
   Le drain se bouche en aval du té de l'évent ; la laveuse se vide.
   Non conforme : l'évent tourne à l'horizontale SOUS le haut de la colonne de vidange : l'eau monte dans l'évent,
   déborde dans sa partie horizontale et descend dans la colonne. L'évent sert de drain (2.5.6.4 2)), personne ne voit
   le bouchon, et l'évent finit par se boucher.
   Conforme : l'évent monte plus haut que le haut de la colonne de vidange : l'eau déborde par la colonne de vidange,
   sur le plancher. On voit le problème ; l'évent reste sec.
   Physique (estimation) : vases communicants ; pompe de vidange de laveuse ≈ 0,5 L/s (débit typique : estimation) ;
   volumes calculés sur la géométrie réelle (1 u = 50,8 mm, DI ABS 2" = 52,5 mm, 1-1/2" = 40,9 mm). */
(function () {
  'use strict';
  var ABS = Plomb3D.ABS;
  var U_MM = 50.8, SL = .0208, COL = 14, VX = 5.2, X_BOUCHON = 10, Q_POMPE = .5;
  var VENT_Y = { conforme: 24.2, nonConforme: 15.6 };       // axe de la partie horizontale de l'évent (u)
  var R2 = ABS['2'].de / 4, RI2 = ABS['2'].di / 4, R15 = ABS['1-1/2'].de / 4, RI15 = ABS['1-1/2'].di / 4;
  var fmt = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var L_U3 = Math.pow(U_MM / 1000, 3) * 1000;                 // 1 u³ en litres
  function segA(r, h) { h = Math.max(0, Math.min(2 * r, h)); return r * r * Math.acos((r - h) / r) - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h)); }

  /* ---------- Géométrie (pure) : siphon 2" à l'entrée (0, 7) de la colonne de vidange (F.colonneLaveuse, y = 0) ---------- */
  function geom(montage) {
    var k = R2 / .475, Ru = .875 * k, rb = .55 * k, yo = 7 - 2.1 * R2, ARM0 = 2 * Ru + rb + .45 * k;
    var g = { nc: montage === 'nonConforme', vy: VENT_Y[montage], TOP: 21 - .4, ENTREE: 7, yo: yo, ARM0: ARM0, weir: yo - RI2 };
    g.armY = function (x) { return yo - SL * (x - ARM0); };
    g.yRis0 = g.armY(VX) + R2 + .15; g.yElb = g.vy - .78; g.ySpill = g.vy - RI15;
    g.ecartMm = Math.round(Math.abs(g.vy + R15 - g.TOP) * U_MM / 10) * 10;
    return g;
  }
  /* volume (L) d'eau dans la tuyauterie bouchée sous le niveau y : bras (siphon → bouchon), montée d'évent, colonne de vidange */
  function vTuyaux(g, y) {
    var v = 0, n = 80, dx = (X_BOUCHON - g.ARM0) / n;
    for (var i = 0; i < n; i++) { var x = g.ARM0 + (i + .5) * dx; v += segA(RI2, y - (g.armY(x) - RI2)) * dx; }
    v += Math.PI * RI15 * RI15 * Math.max(0, Math.min(g.yElb, y) - g.yRis0);
    v += Math.PI * RI2 * RI2 * Math.max(0, Math.min(g.TOP, y) - g.weir);
    return v * L_U3;
  }
  function modele(g) {
    var y0 = g.armY(X_BOUCHON) - RI2, yMax = g.nc ? g.ySpill : g.TOP, tab = [];
    for (var i = 0; i <= 120; i++) { var y = y0 + (yMax - y0) * i / 120; tab.push([vTuyaux(g, y), y]); }
    var vMax = tab[tab.length - 1][0];
    var m = { vp: 0, y: y0, q: 0, qTrop: 0, vEvent: 0, vPlancher: 0, pompe: false, dep: 0 };
    m.niveau = function (v) { var k = 0; while (k < tab.length - 2 && tab[k + 1][0] < v) k++; var f = (v - tab[k][0]) / ((tab[k + 1][0] - tab[k][0]) || 1); return tab[k][1] + (tab[k + 1][1] - tab[k][1]) * Math.max(0, Math.min(1, f)); };
    /* arrive (9 déc.) : faux tant que l'eau de la laveuse n'a pas atteint le bouchon (elle descend la colonne de vidange, passe le
       siphon, suit le bras) : le niveau ne monte pas avant. Sans 3D : vrai. */
    m.step = function (dt, arrive) {
      m.q = m.pompe ? Q_POMPE : 0; m.qTrop = 0; if (!m.pompe || arrive === false) return;
      m.vp += m.q * dt;
      if (m.vp > vMax) { var ex = m.vp - vMax; m.vp = vMax; m.qTrop = ex / dt; if (g.nc) m.vEvent += ex; else m.vPlancher += ex; }
      m.y = m.niveau(m.vp);
    };
    m.deborde = function () { return m.qTrop > .01; };
    return m;
  }

  /* ---------- Montage en DONNÉES (JSON pur) ---------- */
  function donnees(g) {
    var NB = 'Tuyau ABS 2" — bras de siphon (pente 2 %)', NE = 'Tuyau ABS 1-1/2" — évent', NC = 'Tuyau ABS 3" — colonne de chute';
    var yt = r4(g.armY(COL - 1.3));
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'sol', y: -9 },
      { id: 'lav', type: 'colonneLaveuse', x: 0, y: 0, nom: 'Boîte murale de laveuse (robinets eau chaude / eau froide + vidange 2")' },
      { id: 'teV', type: 'teVentilation', centre: [VX, r4(g.armY(VX))], axe: [1, -SL], cote: [SL, 1], dn: '2', dnb: '1-1/2' },
      { id: 'san', type: 'teSanitaire', centre: [COL, yt], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '2', sweep: .9 },
      { type: 'tuyau', de: 'lav.sortie', a: 'teV.bas', dn: '2', nom: NB },
      { type: 'tuyau', de: 'teV.haut', a: 'san.branche', dn: '2', nom: NB },
      { id: 'elV', type: 'coude', centre: { depuis: 'teV.branche', dir: [SL, 1], jusquaY: g.vy }, de: [SL, 1], vers: [1, 0], dn: '1-1/2', rayon: 'court' },
      { type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/2', nom: NE + ' (montée)' },
      { id: 'tc', type: 'te', centre: [COL, g.vy], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', nom: 'Té ABS 3" x 3" x 1-1/2" CF (raccord de l\'évent)' },
      { type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/2', nom: NE + ' (partie horizontale)' },
      { type: 'tuyau', de: 'san.haut', a: 'tc.bas', dn: '3', nom: NC },
      { type: 'tuyau', de: 'tc.haut', a: [COL, 29], dn: '3', nom: NC + ' (vers la ventilation au toit)', bout: true },
      { type: 'tuyau', de: 'san.bas', a: [COL, -8], dn: '3', nom: NC + ' (vers le pied de colonne)', bout: true },
      { type: 'brideColonne', x: COL, y: 0, dn: '3' },
      { type: 'courroie', en: [8.2, r4(g.armY(8.2))], dn: '2', yAppui: r4(g.armY(8.2) + 2.2) },
      { type: 'crochet', en: [10.4, g.vy], dn: '1-1/2', yAppui: g.vy + 2.6 }
    ] };
  }

  /* Plancher du noyau (decorSalleBain), percé là où passe la colonne (outil local : le décor n'a pas de trous) */
  function decorTrous(ctx, o) {
    var F = ctx.F, R = ctx.R, THREE = ctx.THREE;
    var d = F.decorSalleBain({ x0: o.x0, x1: o.x1, y: o.y, profondeur: o.profondeur, hauteur: o.hauteur, nom: o.nom }), g = d.g;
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

  /* Laveuse à chargement frontal, simplifiée (style CAD), entièrement derrière le plan de coupe (z < 0) */
  function laveuse(ctx) {
    var R = ctx.R, THREE = ctx.THREE, g = R.part('Laveuse à chargement frontal (vue simplifiée)');
    var blanc = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xf3f4f5), roughness: .45 })), gris = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x9aa3ab), roughness: .4 }));
    var vitre = R.cm(new THREE.MeshPhysicalMaterial({ color: R.C(0xb9d4e6), roughness: .05, transparent: true, opacity: .55, clearcoat: 1 }));
    var bx = function (x0, x1, y0, y1, z0, z1, mat) { var m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; g.add(m);
      var l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), R.mats.edge); l.position.copy(m.position); g.add(l); return m; };
    bx(-20.5, -7.4, .2, 18.6, -14, -.5, blanc); bx(-20.3, -7.6, 16.4, 18.4, -.55, -.4, gris);
    var hub = new THREE.Mesh(new THREE.TorusGeometry(4, .38, 12, 48), gris); hub.position.set(-14, 8.6, -.4); g.add(hub);
    var v = new THREE.Mesh(new THREE.CircleGeometry(3.7, 48), vitre); v.position.set(-14, 8.6, -.42); g.add(v);
    var bt = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .2, 24), blanc); bt.rotation.x = Math.PI / 2; bt.position.set(-10, 17.4, -.35); g.add(bt);
  }

  Plomb3D.register({
    id: 's08', livre: 'C8',
    titre: 'Évent branché sous le niveau de débordement',
    article: {
      no: '2.5.6.4 1) et 2)',
      court: 'Évent au-dessus du niveau de débordement avant de se raccorder',
      texte: "Le niveau de débordement, c'est la hauteur où l'eau passerait par-dessus le bord de l'appareil. Chaque évent doit monter plus haut que ce niveau, pour chaque appareil qu'il dessert, avant de rejoindre un autre évent (sauf en ventilation humide). Ainsi, si le drain se bouche, l'eau ne peut pas passer par l'évent : un évent ne doit jamais servir de drain."
    },
    montages: { conforme: 'Évent au-dessus', nonConforme: 'Évent trop bas' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, g = geom(ctx.montage);
      st.g = g; st.m = modele(g); st.ev = { a: 0, b: 0 };
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water, THREE = ctx.THREE;
      laveuse(ctx);
      decorTrous(ctx, { x0: -22, x1: COL + 5, y: 0, profondeur: 9, hauteur: 27, trous: [{ x: COL, r: F.spec('3').rh + .08 }], nom: 'Salle de lavage : plancher de céramique et mur' });
      var r = F.reseau(donnees(g)).parId;
      st.r = r;
      var P2 = F.spec('2'), P15 = F.spec('1-1/2'), P3 = F.spec('3');
      W.obstruction([X_BOUCHON, g.armY(X_BOUCHON)], [1, -SL], '2', { nom: 'Bouchon dans le drain (charpie, savon)' });
      /* eau (calme quand elle ne coule pas) */
      W.eauSiphon(r.lav.siphon).maj(50, 50);
      /* siphon NOYÉ (contournement local, demande au noyau) : quand le niveau dépasse le déversoir, le U, la couronne et le
         coude de sortie se remplissent au complet, en continuité avec la colonne de vidange et le bras (même niveau). */
      var sp = r.lav.siphon, sPts = [[0, g.ENTREE + .02]].concat(sp.pts.map(function (q) { return [q.x, q.y]; }), [[g.ARM0 + .1, g.yo]]), sCum = [0];
      for (var j = 1; j < sPts.length; j++) sCum.push(sCum[j - 1] + Math.hypot(sPts[j][0] - sPts[j - 1][0], sPts[j][1] - sPts[j - 1][1]));
      st.yS = function (s2) { var d = s2 * sCum[sCum.length - 1], k = 1; while (k < sCum.length - 1 && sCum[k] < d) k++; var f = (d - sCum[k - 1]) / ((sCum[k] - sCum[k - 1]) || 1); return sPts[k - 1][1] + (sPts[k][1] - sPts[k - 1][1]) * f; };
      st.nSip = W.nappe(sPts, P2.ri, { pas: .08, calme: true });
      st.nStand = W.nappe([[0, g.TOP - .1], [0, g.ENTREE]], P2.ri, { vitesse: 20 });   // 9 déc. : ≈ 1 m/s (avant 5 u/s = 0,25 m/s)
      st.frBras = 0;                                                                     // front du filet dans le bras (0..1)
      st.nBras = W.nappe([[g.ARM0, g.yo], [X_BOUCHON - .55, g.armY(X_BOUCHON - .55)]], P2.ri, { pas: .15 });
      st.nRis = W.nappe([[VX, g.armY(VX)], r.teV.mouth, r.elV.p1], P15.ri, { pas: .12 });
      var ptsV = r.elV.pts.concat([r.tc.mouth], r.tc.cl.slice(1), [[COL, g.vy - 1], [COL, -7.8]]);
      var rad = r.elV.pts.map(function () { return P15.ri; }).concat([P15.ri], r.tc.cl.slice(1).map(function () { return P15.ri; }), [P3.ri, P3.ri]);
      st.nVent = W.nappe(ptsV, rad, { pas: .2 });
      var cum = 0, s0 = 0, s1 = 0; for (var i = 1; i < ptsV.length; i++) { var a = ptsV[i - 1], b = ptsV[i]; cum += Math.hypot((b.x !== undefined ? b.x : b[0]) - (a.x !== undefined ? a.x : a[0]), (b.y !== undefined ? b.y : b[1]) - (a.y !== undefined ? a.y : a[1])); if (i === r.elV.pts.length - 1) s0 = cum; if (i === r.elV.pts.length) s1 = cum; }
      st.sH = [s0 / cum, s1 / cum];
      if (g.nc) st.sedN = W.nappe([r.elV.p2, r.tc.mouth], P15.ri - .01, { pas: .15, couleur: 0x6b4423, opacite: 1, calme: true });
      else {   // flaque qui s'étend sur le plancher au pied de la colonne de vidange
        var fl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .06, 40), R.mats.waterT); fl.position.set(-.4, .05, -1.2); fl.scale.set(.01, 1, .01); fl.visible = false; R.root.add(fl); st.flaque = fl;
        st.nTrop = W.nappe([[0, g.TOP + .25, -.2], [-R2 - .1, g.TOP + .05, -.35], [-R2 - .22, g.TOP - 1.2, -.45], [-R2 - .22, .1, -.45]], .2, { vitesse: 6 });   // filet qui coule sur la colonne de vidange
      }
      /* langage visuel */
      R.surligner([[-4.5, g.TOP], [COL + 3, g.TOP]], 'acc', { epaisseur: .05, tag: 'debord' });
      R.etiquette('Niveau de débordement : haut de la colonne de vidange', [4.2, g.TOP + 1.3], { classe: 'val', tag: 'debord' });
      R.articleScene('2.5.6.4 1) et 2)', [-3, 25.5]);
      var evH = [[r.elV.p2.x, g.vy], [r.tc.mouth.x, g.vy]];
      if (g.nc) R.surligner(evH, 'mal', { texte: 'Évent horizontal : ' + fmt(g.ecartMm) + ' mm sous le débordement', posTexte: [9.6, g.vy - 2.1] });
      else R.surligner(evH, 'ok', { texte: 'Évent horizontal ' + fmt(g.ecartMm) + ' mm au-dessus', posTexte: [9.6, g.vy + 1.8] });
      R.etiquette('Drain bouché', [X_BOUCHON + .3, g.armY(X_BOUCHON) - 1.9], { classe: g.nc ? 'val mal' : 'val', tag: 'bouchon' });
      st.labV = R.etiquette('', g.nc ? [9.6, g.vy + 1.9] : [-5.6, 3.2], { classe: g.nc ? 'val mal' : 'val', tag: 'eau', visible: function () { return st.m.pompe || st.m.vEvent > 0 || st.m.vPlancher > 0; } });
      st.labSed = R.etiquette("Dépôts dans l'évent : il se bouche", [9.6, g.vy + 1.9], { classe: 'val mal', tag: 'depots', visible: function () { return st.m.dep > .15; } });
      R.etiquette('Colonne de vidange 2"', [-3.2, 15]); R.etiquette('Colonne de chute', [COL + 2.6, 4]); R.etiquette('Évent', [VX + 1.4, 12.6]);
      R.diametre('2"', [7.4, g.armY(7.4) + 1.1]); R.diametre('1-1/2"', [VX + 1.2, 9.6]); R.diametre('3"', [COL + 1.3, 9]);
      R.vues({
        piece: { label: 'Laveuse, évent et colonne', boite: [-21, -.5, COL + 2.5, 26.5], marge: .06 },
        bras: { label: 'Siphon, bras et bouchon', boite: [-2, 2.5, COL + 1.5, 9.5] },
        monte: { label: "L'eau monte (en coupe, de face)", boite: [-3.5, g.nc ? 3.4 : -.4, COL + 1, g.nc ? 19 : 26], face: true, profondeur: 0, marge: .08 },
        evH: { label: "Partie horizontale de l'évent", boite: [VX - 1, g.vy - 3.4, COL + 2, g.vy + 3.4], face: true, profondeur: 0 }
      });
      R.ombres(6, 10, 30);
      /* fonctions de remplissage */
      var m = st.m;
      // 9 déc. : le filet de la pompe suit sa fenêtre (front, puis queue quand la pompe s'arrête) ; avant, il disparaissait d'un coup
      st.fStand = function (s) { var y = g.TOP - .1 - s * (g.TOP - .1 - g.ENTREE); return y <= m.y ? 1 : (st.nStand.dans(s) ? .3 : 0); };
      st.cStand = function (s) { var y = g.TOP - .1 - s * (g.TOP - .1 - g.ENTREE); return y <= m.y; };
      st.fBras = function (s) {
        var x = g.ARM0 + s * (X_BOUCHON - .55 - g.ARM0), fond = g.armY(x) - RI2, v = Math.max(0, Math.min(1, (m.y - fond) / (2 * RI2)));
        return m.pompe && s <= st.frBras && v < .15 ? Math.max(v, .15) : v;   // 9 déc. : le filet avance dans le bras (avant : tout le bras mouillé d'un coup)
      };
      st.fRis = function (s) { var y = g.armY(VX) + s * (r.elV.p1.y - g.armY(VX)); return y <= m.y ? 1 : 0; };
      st.fVent = function (s) { var ev = st.ev; if (!ev || ev.b <= 0 || s < ev.a || s > ev.b) return 0; return s < st.sH[0] ? .55 : s <= st.sH[1] ? .45 : .3; };
      st.fSed = function () { return m.dep > 0 ? m.dep * .45 : 0; };
    },

    step: function (dt, ctx) {
      var st = ctx.state, m = st.m, g = st.g;
      if (st.nStand) {   // l'eau descend la colonne de vidange, puis le filet suit le bras jusqu'au bouchon (9 déc.)
        if (m.pompe && st.nStand.livre()) st.frBras = Math.min(1, st.frBras + 10 * dt / st.nBras.longueur);
        m.step(dt, st.frBras >= 1);
      } else m.step(dt);
      if (!st.nStand) return;
      var ev = st.ev, vv = 5 * dt / st.nVent.longueur;   // eau qui passe par l'évent (front et queue)
      if (m.qTrop > .005 && g.nc) ev.b = Math.min(1, ev.b + vv);
      else if (ev.b > 0) { ev.a = Math.min(ev.b, ev.a + vv); if (ev.a >= ev.b) ev.a = ev.b = 0; }
      st.nStand.couler(m.pompe, dt); st.nStand.maj(st.fStand, dt, { calme: st.cStand });
      st.nBras.maj(st.fBras, dt, { calme: !m.pompe || m.y > g.yo });
      st.nRis.maj(st.fRis, dt, { calme: true });
      st.nSip.maj(function (s2) { return m.y > g.weir + .02 && st.yS(s2) - RI2 * .2 <= m.y ? 1 : 0; }, dt, { calme: true });
      st.nVent.maj(st.fVent, dt);
      if (st.sedN) st.sedN.maj(st.fSed, 0);
      if (st.flaque) {
        var k = Math.min(5.5, Math.sqrt(m.vPlancher) * 2.4); st.flaque.visible = k > .05; st.flaque.scale.set(Math.max(.01, k), 1, Math.max(.01, k * .7));
        st.nTrop.couler(m.qTrop > .005, dt); st.nTrop.maj(function (s) { return st.nTrop.dans(s) ? .9 : 0; }, dt);
      }
      st.labV.setTexte(g.nc ? "Passé par l'évent : " + fmt(m.vEvent, 1) + ' L' : (m.vPlancher > .01 ? 'Sur le plancher : ' + fmt(m.vPlancher, 1) + ' L' : "L'eau monte"));
    },

    etapes: function (ctx) {
      var st = ctx.state, g = st.g, m = st.m;
      var pompe = function (v) { return function () { m.pompe = v; }; };
      var regle = { camera: 'piece', duree: 10, etiquettes: ['article', 'debord'],
        legende: "Laveuse : le niveau de débordement, c'est le haut de la colonne de vidange (le tuyau où entre le boyau de la laveuse). L'évent doit monter plus haut avant de tourner (2.5.6.4 1))." };
      if (g.nc) return [
        regle,
        { camera: 'piece', duree: 9, etiquettes: ['surlignage'], legende: "L'évent tourne à l'horizontale " + fmt(g.ecartMm) + ' mm sous le niveau de débordement, puis rejoint la colonne de chute. NON conforme.' },
        { camera: 'bras', duree: 8, etiquettes: ['bouchon'], legende: "Un jour, le drain se bouche après le té de l'évent (charpie, savon). La laveuse se vide : environ 0,5 L/s (estimation)." },
        { camera: 'monte', duree: 10, ralenti: .5, etiquettes: ['eau'], debut: pompe(true), attendre: function () { return m.deborde(); },
          legende: "L'eau ne passe plus. Elle monte dans la colonne de vidange et dans l'évent, à la même hauteur (vases communicants)." },
        { camera: 'monte', duree: 11, ralenti: .5, etiquettes: ['eau'],
          legende: "L'eau atteint la partie horizontale de l'évent et coule vers la colonne : l'évent sert de drain. C'est interdit (2.5.6.4 2))." },
        { camera: 'piece', duree: 9, etiquettes: ['eau'],
          legende: "La laveuse finit de se vider sans déborder : personne ne voit que le drain est bouché." },
        { camera: 'evH', duree: 11, etiquettes: ['depots'], debut: function () { m.pompe = false; m.dep = 0; m.depOn = true; },
          step: function (dt) { if (m.depOn) m.dep = Math.min(1, m.dep + dt / 9); },
          legende: "Lavage après lavage (vue accélérée), la charpie et le savon se déposent dans l'évent. Il se bouche et l'air ne passe plus." },
        { camera: 'piece', duree: 9, etiquettes: ['surlignage', 'debord'],
          legende: "Solution : monter l'évent plus haut que le haut de la colonne de vidange avant de tourner. Voir « Évent au-dessus »." }
      ];
      return [
        regle,
        { camera: 'piece', duree: 8, etiquettes: ['surlignage'], legende: "Ici, l'évent monte et ne tourne qu'à " + fmt(g.ecartMm) + ' mm au-dessus du haut de la colonne de vidange. Conforme.' },
        { camera: 'bras', duree: 8, etiquettes: ['bouchon'], legende: "Même essai : le drain est bouché après le té de l'évent. La laveuse se vide (environ 0,5 L/s, estimation)." },
        { camera: 'monte', duree: 10, ralenti: .5, etiquettes: ['eau'], debut: pompe(true), attendre: function () { return m.deborde(); },
          legende: "L'eau monte dans la colonne de vidange et dans l'évent, à la même hauteur (vases communicants)." },
        { camera: 'monte', duree: 10, ralenti: .5, etiquettes: ['eau', 'debord'],
          legende: "Le haut de la colonne de vidange est plus bas que l'évent : c'est là que l'eau déborde, sur le plancher." },
        { camera: 'piece', duree: 9, etiquettes: ['eau'], step: function () { if (m.vPlancher > 6) m.pompe = false; },
          legende: "Tu vois le problème et tu fais déboucher le drain. L'évent est resté sec : il ne sert jamais de drain (2.5.6.4 2))." }
      ];
    }
  });
})();
