/* =====================================================================
   Ventilation3D.scene (Raccords à compression et à évasement 3D).
   Tube de cuivre mou 3/8 po (diamètre extérieur). Deux méthodes :
   COMPRESSION (écrou, bague de laiton, corps) et ÉVASEMENT (outil à évaser
   à 45°, écrou à évaser, raccord mâle). Tout en mm réels dans G (échelle 0,1).
   Joint couché : axe du tube = axe x, hauteur YA ; bout du tube à x = 0 ;
   les pièces de laiton sont décrites dans leur position finale (repère du tube).
   Seule marque : Milwaukee sur le coupe-tube (repris de la soudure).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    var YA = 48;
    var RO = 4.76, RI = 3.95;                    // cuivre mou 3/8 po D.E., paroi 0,81 mm
    var PC = 25.4 / 20, PF = 25.4 / 18;          // pas : écrou à compression, écrou à évaser (5/8-18)
    var LFM = 2.4, LT = 230, LCH = 50;           // hauteur d'évasement (bon joint) ; tube ; chute
    /* bague (olive) à compression : position finale (centre) et longueur */
    var UO = -9.4, LO = 6.4;
    function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
    function cl(x) { return Math.max(0, Math.min(1, x)); }
    function mp(type, props) {
      var m = E.matPropre(type), k;
      for (k in (props || {})) { if (k === 'color' || k === 'emissive') m[k] = col(props[k]); else m[k] = props[k]; }
      return m;
    }
    function M(geo, mat, par, o) { o = o || {}; if (typeof mat === 'string') return E.mesh(geo, mat, par, o); o.mat = mat; return E.mesh(geo, 'x', par, o); }
    var PL = [E.PLANS.z], AUCUN = [];
    function rev(pts, seg, o) {
      o = o || {}; seg = seg || 40;
      var n = pts.length, K = o.ferme ? n : n - 1, th0 = o.th0 || 0, thL = o.thL || 2 * PI, lim = Math.cos((o.lisse === undefined ? 35 : o.lisse) * PI / 180);
      var nr = [], j, a, b;
      for (j = 0; j < K; j++) { a = pts[j]; b = pts[(j + 1) % n]; var dr = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dr * dr + dy * dy) || 1; nr.push([dy / L, -dr / L]); }
      function nv(j, k) {
        var v = k ? j + 1 : j - 1; if (o.ferme) v = (v + K) % K; if (v < 0 || v >= K) return nr[j];
        if (nr[j][0] * nr[v][0] + nr[j][1] * nr[v][1] < lim) return nr[j];
        var x = nr[j][0] + nr[v][0], y = nr[j][1] + nr[v][1], L = Math.sqrt(x * x + y * y) || 1; return [x / L, y / L];
      }
      var pos = [], nor = [], idx = [], base = 0;
      for (j = 0; j < K; j++) {
        a = pts[j]; b = pts[(j + 1) % n]; if (a[0] === 0 && b[0] === 0) continue;
        var na = nv(j, 0), nb = nv(j, 1);
        for (var i = 0; i <= seg; i++) {
          var th = th0 + thL * i / seg, c = Math.cos(th), s = Math.sin(th);
          pos.push(a[0] * c, a[1], a[0] * s, b[0] * c, b[1], b[0] * s); nor.push(na[0] * c, na[1], na[0] * s, nb[0] * c, nb[1], nb[0] * s);
          if (i < seg) { var q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        }
        base += (seg + 1) * 2;
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
    }
    function tube(ri, ro, y0, y1, seg) { return rev([[ri, y0], [ro, y0], [ro, y1], [ri, y1]], seg || 40, { ferme: true }); }
    function cyl(r, h, seg, r2) { return new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 24); }
    function box(x, y, z) { return new T.BoxGeometry(x, y, z); }
    function rrect(x0, y0, x1, y1, r) {
      var s = new T.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -PI / 2, 0, false); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, PI / 2, false);
      s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, PI / 2, PI, false); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, PI, 1.5 * PI, false); return s;
    }
    function extr(shape, d, bv) { var g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: !!bv, bevelSize: bv || 0, bevelThickness: bv || 0, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -d / 2); return g; }
    function aPlat(g) { g.rotateX(PI / 2); return g; }   // forme dessinée en (x, z), épaisseur selon y
    function rbox(x, y, z, r, bv) { bv = bv === undefined ? 1.5 : bv; return extr(rrect(-x / 2 + bv, -y / 2 + bv, x / 2 - bv, y / 2 - bv, Math.max(.2, r - bv)), z - 2 * bv, bv); }
    /* Cannelures sur une forme tournée (axe y) : n creux de profondeur relative prof, entre ya et yb. */
    function canneler(g, n, prof, ya, yb) {
      var p = g.attributes.position, i;
      for (i = 0; i < p.count; i++) { var y = p.getY(i); if (y < ya || y > yb) continue; var x = p.getX(i), z = p.getZ(i), u = (y - ya) / (yb - ya), w = Math.min(1, 5 * u, 5 * (1 - u));
        var k = 1 - prof * w * Math.pow(Math.max(0, Math.cos(n * Math.atan2(z, x))), 2); p.setX(i, x * k); p.setZ(i, z * k); }
      g.computeVertexNormals(); return g;
    }
    function toile(w, h, dessin) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
    }
    var POLICE = '"DM Sans", Arial, sans-serif';
    function decal(tex, w, h, par, pos, rot) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.raycast = function () {}; par.add(m); return m;
    }
    var texLogo = new T.TextureLoader().load('img/milwaukee-blanc.png'); texLogo.encoding = T.sRGBEncoding; texLogo.anisotropy = 8;

    /* ---------- Poses animées (une pièce va d'une pose à l'autre ; l'éclatement s'ajoute) ---------- */
    var animes = [];
    function poser(o, defs, chemin) {
      o.userData.poses = defs; o.userData.chemin = chemin || null;
      o.userData.pz = { nom: null, u: 1, dur: 1, lift: 0, p0: V(0, 0, 0), q0: new T.Quaternion(), p1: V(0, 0, 0), q1: new T.Quaternion(), p: V(0, 0, 0), ecl: V(0, 0, 0) };
      animes.push(o); aller(o, 'repos', true); return o;
    }
    var eul = new T.Euler();
    function aller(o, nom, instant, dur, lift) {
      var z = o.userData.pz, d = o.userData.poses[nom], r = d.r || [0, 0, 0];
      if (z.nom === nom) { if (instant) z.u = 1; return; }
      z.nom = nom; z.p0.copy(z.p); z.q0.copy(o.quaternion); z.p1.set(d.p[0], d.p[1], d.p[2]); z.q1.setFromEuler(eul.set(r[0], r[1], r[2]));
      z.u = instant ? 1 : 0; z.dur = dur || 1.1; z.lift = lift === undefined ? 26 : lift;
      if (instant) { z.p.copy(z.p1); o.quaternion.copy(z.q1); }
    }
    function arrive(o, nom) { var z = o.userData.pz; return z.nom === nom && z.u >= 1; }
    function majPoses(dt) {
      for (var i = 0; i < animes.length; i++) {
        var o = animes[i], z = o.userData.pz;
        if (z.u < 1) { z.u = Math.min(1, z.u + dt / z.dur); var e = ease(z.u); z.p.lerpVectors(z.p0, z.p1, e); z.p.y += z.lift * Math.sin(PI * e); o.quaternion.copy(z.q0).slerp(z.q1, e); }
        else { z.p.copy(z.p1); o.quaternion.copy(z.q1); }
        o.position.copy(z.p).add(z.ecl);
      }
    }
    function revX(pts, seg, o) { var g = rev(pts, seg, o); g.rotateZ(-PI / 2); return g; }   // profil [rayon, x] autour de l'axe x
    function allerA(o, nom, p, instant, dur, lift) {   // pose dont la position dépend de l'état (bon ou mauvais joint)
      var d = o.userData.poses[nom], z = o.userData.pz;
      if (d.p[0] !== p[0] || d.p[1] !== p[1] || d.p[2] !== p[2]) { d.p = p; if (z.nom === nom) z.nom = '?'; }
      aller(o, nom, instant, dur, lift);
    }
    function refaire(mesh, geo) { mesh.geometry.dispose(); mesh.geometry = geo; if (mesh.userData.cap) mesh.userData.cap.geometry = geo; }
    function poly(shape, pts) { pts.forEach(function (p, i) { if (i) shape.lineTo(p[0], p[1]); else shape.moveTo(p[0], p[1]); }); return shape; }
    function extrB(shape, d, bv, seg) { var g = new T.ExtrudeGeometry(shape, { depth: d - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: seg || 2, curveSegments: 10 }); g.translate(0, 0, -(d - 2 * bv) / 2); return g; }

    /* ---------- Solide de révolution dont le rayon dépend aussi de l'angle (filets hélicoïdaux) ----------
       xsO / rO(x, a) : surface extérieure ; xsI / rI(x, a) : surface intérieure ; y = r cos a, z = r sin a. */
    function solide(xsO, rO, xsI, rI, seg) {
      var pos = [], idx = [], n = 0;
      function grille(xs, rf, dehors) {
        var b = n, i, j;
        for (i = 0; i < xs.length; i++) for (j = 0; j <= seg; j++) { var a = 2 * PI * j / seg, r = rf(xs[i], a); pos.push(xs[i], r * Math.cos(a), r * Math.sin(a)); n++; }
        for (i = 0; i < xs.length - 1; i++) for (j = 0; j < seg; j++) {
          var q = b + i * (seg + 1) + j, q1 = q + seg + 1;
          if (dehors) idx.push(q, q + 1, q1, q + 1, q1 + 1, q1); else idx.push(q, q1, q + 1, q + 1, q1, q1 + 1);
        }
      }
      function bout(x, debut) {
        var b = n;
        for (var j = 0; j <= seg; j++) { var a = 2 * PI * j / seg, ro = rO(x, a), ri = rI(x, a); pos.push(x, ro * Math.cos(a), ro * Math.sin(a), x, ri * Math.cos(a), ri * Math.sin(a)); n += 2; }
        for (j = 0; j < seg; j++) { var o = b + 2 * j, i0 = o + 1, o1 = o + 2, i1 = o + 3; if (debut) idx.push(o, i0, o1, o1, i0, i1); else idx.push(o, o1, i0, o1, i1, i0); }
      }
      grille(xsO, rO, true); grille(xsI, rI, false); bout(xsO[0], true); bout(xsO[xsO.length - 1], false);
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function pas(x0, x1, d) { var o = []; for (var x = x0; x < x1 - 1e-6; x += d) o.push(x); o.push(x1); return o; }
    function tri(t) { t -= Math.floor(t); return 1 - 4 * Math.abs(t - .5); }
    function hexa(A, a) { var s = PI / 3, m = ((a % s) + s) % s - s / 2; return A / Math.cos(m); }   // rayon d'un hexagone (apothème A)
    function filet(r, x, p, h) { return r + h * tri(x / p); }                                         // filet dessiné en anneaux

    /* ---------- Matières ---------- */
    var BR = E.bruit(1);
    function clipM(m) { m.clipShadows = true; m.clippingPlanes = AUCUN; return m; }
    var mCu = clipM(mp('cuivre', { roughness: .32, color: 0xc4794f })), mLai = clipM(mp('laiton', { roughness: .26 })), mLai2 = clipM(mp('laiton', { roughness: .3, color: 0xd7ae58 }));
    function capM(c) { return new T.MeshBasicMaterial({ color: new T.Color(c), side: T.BackSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); }
    var cCu = capM('#f0a576'), cCorps = capM('#e9cf86'), cEcrou = capM('#cfae5e'), cOlive = capM('#f6dc8e');
    var mAcierN = mp('fonte', { color: 0x2c2f34, roughness: .42, metalness: .7 }), mChrome = mp('chrome', { roughness: .18 });
    var mBois = (function () {

      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();


    /* ================= Établi et selles ================= */
    var pEtabli = E.piece('etabli', G);
    E.fond(M(rbox(620, 40, 440, 7, 3), mBois, pEtabli, { pos: [0, -20, -10], aretes: false }));
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-20, 0], [20, 0], [20, 8], [12, 14], [RO * 2.2, YA + 2], [RO * .72, YA - RO * .69 + .15], [0, YA - RO * 1.3], [-RO * .72, YA - RO * .69 + .15], [-RO * 2.2, YA + 2], [-12, 14], [-20, 8]]);
    [-200, -90].forEach(function (x) { var g = extrB(sSelle, 14, 1.2); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });

    var coupables = [];
    function coupable(mesh, cap) { if (mesh.userData.cap) { if (cap) mesh.userData.cap.material = cap; else { mesh.remove(mesh.userData.cap); mesh.userData.cap = null; } } coupables.push({ m: mesh }); return mesh; }
    function piece(geo, mat, par, cap) { return coupable(M(geo, mat, par, { plan: 'z', capType: 'noir', aretes: false }), cap); }
    function tubeX(r0, r1, x0, x1, seg) { return revX([[r0, x0], [r1, x0], [r1, x1], [r0, x1]], seg || 36, { ferme: true }); }

    /* ================= Tube de cuivre : fixe + bout (serti par la bague, ou évasé) + chute ================= */
    var pT = E.piece('tuyau', G); pT.position.y = YA;
    piece(tubeX(RI, RO, -LT, -19.5), mCu, pT, cCu);
    var DDB = []; (function () { for (var x = 0; x <= 20.01; x += .4) DDB.push(x); })();
    function geoBout(m, k, lf) {   // m : 'c' (compression, k = serrage de la bague) ou 'f' (évasement, lf = hauteur évasée)
      var ext = [], int = [];
      DDB.forEach(function (dd) {
        var x = -dd, c = 0, e = 0;
        if (m === 'c') { var u = (x - UO) / (LO / 2); c = .28 * k * Math.max(0, 1 - u * u * .7) * (u > -1.15 && u < 1.15 ? 1 : 0); }
        else if (lf > .01 && x > -lf - 1.2) { e = x > -lf ? x + lf : 0; var b = x > -lf ? 0 : -(x + lf); e += 0 * b; }
        ext.push([RO - c + e, x]); int.push([RI - c + e, x]);
      });
      return revX(ext.reverse().concat(int), 36, { ferme: true, lisse: 50 });
    }
    var bout = piece(geoBout('c', 1, 0), mCu, pT, cCu);
    var gChute = new T.Group(); pT.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, leve: { p: [5, 0, 18] }, etabli: { p: [40, -YA + RO, 150], r: [0, .4, 0] } });
    M(tubeX(RI, RO, .3, LCH), mCu, gChute, { aretes: false });
    var bavure = piece(revX([[RI - .6, -.4], [RI, -1.6], [RI, -.05]], 24, { ferme: true }), mCu, pT, cCu);

    /* ================= COMPRESSION : corps, bague (olive), écrou ================= */
    var gCc = new T.Group(); gCc.position.y = YA; G.add(gCc);   // corps (glisse sur l'axe)
    var pCorpsC = E.piece('corps', gCc);
    function rCorpsCext(x) { if (x < 0) return filet(6.35 - .35, x, PC, .35); return x < 8 ? 0 : filet(6.9 - .4, x, 1.81, .4); }
    var XCC = pas(-9, 22, .32);
    piece(solide(XCC, function (x, a) { return x >= 0 && x <= 8 ? hexa(8, a) * (x < .6 ? .95 : x > 7.4 ? .95 : 1) : rCorpsCext(x); }, XCC, function (x) {
      if (x < -6) return RO + .15 + (-6 - x) / 3 * 1.3;   // siège conique de la bague
      if (x < 0) return RO + .15; return 3.3; }, 36), mLai, pCorpsC, cCorps);
    var gOl = new T.Group(); gOl.position.y = YA; G.add(gOl);
    var pOl = E.piece('bague', gOl);
    function geoOlive(k) {   // la bague avance de 1,2 mm dans le siège et se referme sur le tube en serrant
      var h = LO / 2, u = UO - 1.2 * (1 - k), ri = RO + .05 - .28 * k, ro = RO + 1.25 - .28 * k;
      return revX([[ri, u - h], [RO + .55, u - h], [ro, u - .7], [ro, u + .7], [RO + .55 - .45 * k, u + h], [ri, u + h]], 36, { ferme: true, lisse: 20 });
    }
    var olive = piece(geoOlive(1), mLai2, pOl, cOlive);
    var gNc = new T.Group(); gNc.position.y = YA; G.add(gNc);
    var pNc = E.piece('ecrou', gNc);
    var XNC = pas(-16.4, -5, .32);
    piece(solide(XNC, function (x, a) { var d = Math.min(x + 16.4, -5 - x); return hexa(7.15, a) * (d < .6 ? .94 + .1 * d : 1); }, XNC, function (x) {
      if (x < -13.2) return RO + .3;                                   // trou de passage du tube
      if (x < -11.6) return RO + .3 + (x + 13.2) / 1.6 * 1.1;           // cône arrière qui pousse la bague
      return filet(6.35 + .1, x, PC, .35); }, 36), mLai, pNc, cEcrou);

    /* ================= ÉVASEMENT : corps mâle à évaser, écrou à évaser ================= */
    var gCf = new T.Group(); gCf.position.y = YA; G.add(gCf);
    var pCorpsF = E.piece('corpsf', gCf);
    var XCF = pas(-LFM - .9, 26, .3);
    piece(solide(XCF, function (x, a) {
      if (x < 0) return Math.max(RI - .5, RI - .1 + (x + LFM));          // nez conique à 45° (sous l'évasement)
      if (x < 8) return filet(7.94 - .4, x, PF, .4);
      if (x < 16) return hexa(9.5, a) * (x < 8.6 || x > 15.4 ? .95 : 1);
      return filet(6.9 - .4, x, 1.81, .4); }, XCF, function () { return RI - 1.1; }, 36), mLai, pCorpsF, cCorps);
    var gNf = new T.Group(); gNf.position.y = YA; G.add(gNf);
    var pNf = E.piece('ecrouf', gNf);
    var XNF = pas(-LFM - 5, 7, .3);
    piece(solide(XNF, function (x, a) { var d = Math.min(x + LFM + 5, 7 - x); return hexa(9.5, a) * (d < .6 ? .94 + .1 * d : 1); }, XNF, function (x) {
      if (x < -LFM - .4) return RO + .3;
      if (x < 0) return Math.max(RO + .3, RO + .12 + (x + LFM));         // cône intérieur à 45° qui pince l'évasement
      return filet(7.94 + .2, x, PF, .4) + .1; }, 36), mLai, pNf, cEcrou);

    /* eau et fuite */
    var mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    var eauM = new T.Mesh(revX([[0, -LT + 2], [2.2, -LT + 2], [2.2, 20], [0, 20]], 24), mEau); eauM.raycast = function () {}; eauM.renderOrder = -1; eauM.visible = false; pT.add(eauM);
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(1.2, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(0, .6, 5); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Outil à évaser : barre (deux moitiés, trous coniques) + étrier, vis et cône ================= */
    var pBar = E.piece('barre', G);
    poser(pBar, { repos: { p: [-40, 7, 160], r: [0, PI / 2, 0] }, travail: { p: [-LFM, YA, 0] } });
    var mBarre = mp('acier', { color: 0xb9bfc5, roughness: .3 });
    [-1, 1].forEach(function (sg) {   // deux moitiés de barre, de chaque côté du tube (en y)
      M(extrB(rrect(-75, 0, 75, 11, 2), 12, 1), mBarre, pBar, { pos: [-6, sg > 0 ? RO + .3 : -RO - 11.3, 0], aretes: false }).rotation.y = PI / 2;
    });
    [-60, 60].forEach(function (z) { var e = M(canneler(rev([[0, 0], [6, 0], [7, 2], [7, 10], [6, 12], [0, 12]], 16), 6, .15, 1, 11), mChrome, pBar, { pos: [-6, RO + 11.3, z], aretes: false });
      M(box(3, 9, 22), mChrome, pBar, { pos: [-6, RO + 18, z], aretes: false }); M(cyl(2.4, 2 * RO + 26, 10), 'tige', pBar, { pos: [-6, 0, z], aretes: false }); });
    var pEtr = E.piece('etrier', G);
    poser(pEtr, { repos: { p: [90, 22, 160], r: [0, PI / 2, 0] }, travail: { p: [-LFM, YA, 0] } });
    var sEt = poly(new T.Shape(), [[-16, 24], [46, 24], [46, -24], [-16, -24], [-16, -18], [38, -18], [38, 18], [-16, 18]]);
    M(extrB(sEt, 12, 1.5), mAcierN, pEtr, { aretes: false });   // étrier en U : il enjambe la barre, la vis traverse le fond
    var gVis = new T.Group(); pEtr.add(gVis);
    M(cyl(3.2, 60, 14), 'tige', gVis, { pos: [30, 0, 0], aretes: false }).rotation.z = PI / 2;
    var poi = M(cyl(2.6, 60, 10), 'tige', gVis, { pos: [60, 0, 0], aretes: false }); poi.rotation.x = PI / 2;
    M(revX([[0, -RI + .6], [.5, -RI + .6], [RI + 3.3, 3.6], [RI + 3.3, 6], [0, 6]], 28, { lisse: 30 }), mp('acier', { color: 0xd9dde1, roughness: .2 }), gVis, { aretes: false });   // cône à 45°

    /* ================= Clés plates (repère : tube selon z, ouverture vers +y, manche vers -y) ================= */
    function clePlate(id, A) {
      var p = E.piece(id, G), R = A * 1.9, a0 = Math.asin(A / R), s = new T.Shape();
      s.moveTo(-A, R * Math.cos(a0)); s.lineTo(-A, 0); s.absarc(0, 0, A, PI, 2 * PI, false); s.lineTo(A, R * Math.cos(a0)); s.absarc(0, 0, R, PI / 2 - a0, PI / 2 + a0 - 2 * PI, true);
      M(extrB(s, 5, .7), mChrome, p, { aretes: false });
      M(extrB(rrect(-6, -R - 118, 6, -R * .55, 4), 4.4, .8), mChrome, p, { aretes: false });
      return p;
    }
    var CLES = { c: [clePlate('cle', 7.45), clePlate('cle', 8.3)], f: [clePlate('cle', 9.8), clePlate('cle', 9.8)] };
    ['c', 'f'].forEach(function (m, i) {
      CLES[m][1].userData.sansNom = true;
      poser(CLES[m][0], { repos: { p: [-60 - 40 * i, 3, -150], r: [-PI / 2, 0, -1.3] } });
      poser(CLES[m][1], { repos: { p: [-60 - 40 * i, 8.5, -115], r: [-PI / 2, 0, -1.3] }, tient: { p: [m === 'c' ? 4 : 12, YA, 0], r: [-PI / 2, PI / 2, 0] } });
    });
    /* ================= Coupe-tube à molette (d'après la photo du vrai outil : corps rouge en crochet, galets chromés,
       molette noire sur coulisseau, panneau au logo blanc, grosse poignée noire cannelée) + coupe-tube compact =================
       Repère : le tuyau passe à l'origine (axe y) ; la poignée est vers +x ; le crochet enveloppe le tuyau du côté -x. */
    var pCt = E.piece('coupetube', G);
    poser(pCt, { repos: { p: [150, 10.6, -120], r: [0, .45, 0] }, travail: { p: [0, YA, 0], r: [-2.0, 0, -PI / 2] }, recul: { p: [60, YA + 40, 90], r: [-2.4, 0, -PI / 2] } });
    var gCt = new T.Group(); pCt.add(gCt);
    var sC = new T.Shape(), RJ = 14.5, d2r = PI / 180;
    sC.moveTo(-8, -21);
    sC.splineThru([[-15, -24.5], [-34, -17], [-40, -4], [-40, 10], [-33, 26], [-18, 40], [0, 46], [14, 42], [26, 28], [38, 19.5]].map(function (p) { return new T.Vector2(p[0], p[1]); }));
    sC.lineTo(78, 16); sC.lineTo(78, -15); sC.lineTo(42, -15); sC.lineTo(33, -10); sC.lineTo(27, -5); sC.lineTo(27, 10); sC.lineTo(20, 17);
    sC.lineTo(RJ * Math.cos(60 * d2r), RJ * Math.sin(60 * d2r)); sC.absarc(0, 0, RJ, 60 * d2r, 245 * d2r, false); sC.lineTo(-8, -21);
    var gCorps = new T.ExtrudeGeometry(sC, { depth: 15, bevelEnabled: true, bevelSize: 2.4, bevelThickness: 2.5, bevelSegments: 3, curveSegments: 10 }); gCorps.translate(0, 0, -7.5); aPlat(gCorps);
    var mRougeC = mp('rouge', { color: 0x8e0a10, envMapIntensity: .3, roughness: .6, clearcoat: 0, bumpMap: BR, bumpScale: .012 });
    M(gCorps, mRougeC, gCt, { aretes: false });
    [125, 160, 200, 235].forEach(function (a) {   // galets chromés et leurs axes noirs
      var x = (RO + 5.5) * Math.cos(a * d2r), z = (RO + 5.5) * Math.sin(a * d2r);
      M(rev([[0, -4.6], [4.9, -4.6], [5.5, -3.6], [5.5, 3.6], [4.9, 4.6], [0, 4.6]], 20, { lisse: 30 }), 'chrome', gCt, { pos: [x, 0, z], aretes: false });
      M(cyl(2.5, 20.5, 12), 'noirMat', gCt, { pos: [x, 0, z], aretes: false });
    });
    M(rev([[0, -.9], [7.4, -.9], [8.3, 0], [7.4, .9], [0, .9]], 32, { lisse: 20 }), mp('noir', { color: 0x1d1f22, roughness: .3 }), gCt, { pos: [RO + 8.3, 0, 0], aretes: false });   // molette de coupe
    M(rbox(15, 9, 12, 2.5, 1.2), 'noir', gCt, { pos: [RO + 14, 0, 0], aretes: false });                              // coulisseau
    M(cyl(1.9, 9.6, 10), 'acier', gCt, { pos: [RO + 8.3, 0, 0], aretes: false });
    var gBtn = canneler(rev([[0, 0], [16.5, 0], [19.4, 4.5], [20.8, 14], [20.8, 31], [18.6, 41.5], [14.5, 46], [0, 46]], 48, { lisse: 60 }), 8, .085, 5, 42); gBtn.rotateZ(-PI / 2);
    M(gBtn, mp('noir', { color: 0x1c1d20, roughness: .55, clearcoat: .15 }), gCt, { pos: [78, 0, .5], aretes: false });   // poignée de vissage en tonneau, cannelée
    var texPan = toile(512, 384, function () {}), imgL = new Image();
    imgL.onload = function () {
      var c = texPan.image, g = c.getContext('2d'); g.clearRect(0, 0, 512, 384);
      g.fillStyle = 'rgba(40,0,2,.3)'; g.beginPath(); g.moveTo(96, 60); g.lineTo(500, 60); g.lineTo(500, 250); g.lineTo(404, 330); g.lineTo(12, 330); g.lineTo(12, 142); g.closePath(); g.fill();
      g.save(); g.translate(256, 196); g.rotate(-.1); g.drawImage(imgL, -170, -76, 340, 152); g.restore(); texPan.needsUpdate = true;
    };
    imgL.src = 'img/milwaukee-blanc.png';
    var dPan = decal(texPan, 42, 31.5, gCt, [55, 10.08, .5], [-PI / 2, 0, 0]); dPan.material = new T.MeshBasicMaterial({ map: texPan, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });    /* ================= Alésoir conique (intérieur-extérieur) ================= */
    var pAl = E.piece('alesoir', G);
    poser(pAl, { repos: { p: [-150, 19, 150], r: [PI, 0, 0] }, travail: { p: [0, YA, 0], r: [0, 0, -PI / 2] } });
    pAl.scale.setScalar(.45);
    var gAl = new T.Group(); pAl.add(gAl);
    M(cyl(3, 30, 12, 19), mp('acier', { flatShading: true, roughness: .28 }), gAl, { pos: [0, 1.93, 0], angle: 10 });
    M(canneler(rev([[0, 16.5], [18.5, 16.5], [21.5, 19.5], [21.5, 37.5], [19, 41], [0, 41]], 42, { lisse: 50 }), 14, .07, 19, 38), 'noir', gAl, { aretes: false });
    M(rev([[0, 41], [14, 41], [4, 33]], 20), mp('acier', { roughness: .3, side: T.DoubleSide }), gAl, { aretes: false });   // cône creux pour ébavurer l'extérieur

    /* =====================================================================
       Simulation
       ===================================================================== */
    var methode = 'c', qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kBav = 0, kS = 1, Lf = LFM, eau = false, kEau = 0, kFuite = 0, msg = '', cleB = '';
    var oB = 0, oO = 0, oN = 0, rN = 0, oBF = 0, oNF = 0, rNF = 0, xv = LFM, swing = PI / 2, cleOn = null;
    function mauv() { return qual === 'mauvais'; }
    function kMax() { return mauv() ? .55 : 1; }
    function lMax() { return mauv() ? .42 * LFM : LFM; }
    var OUTILS = [pCt, pAl, pBar, pEtr, CLES.c[0], CLES.c[1], CLES.f[0], CLES.f[1]];
    function depart(i, instant) {
      tau = 0; an = {}; msg = ''; cleOn = null;
      var fini = i < 0, c = methode === 'c';
      coupeFait = fini || i > 1; aller(gChute, coupeFait ? 'etabli' : 'repos', true); kBav = 0;
      if (c) {
        oB = (fini || i > 4) ? 0 : 70; oO = (fini || i > 5) ? 0 : i > 3 ? -10 : 36; oN = (fini || i > 6) ? 0 : i === 6 ? PC * .75 : i > 3 ? -22 : 50;
        rN = (fini || i > 6) ? 0 : -2 * PI * .75; kS = (fini || i > 6) ? kMax() : 0;
      } else {
        Lf = (fini || i > 5) ? lMax() : 0; oBF = (fini || i > 7) ? 0 : 70; oNF = (fini || i > 7) ? 0 : i > 3 ? -30 : 50; rNF = 0;
      }
      xv = LFM + 16;
      eau = !fini && i === NB[methode] - 1;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
    }
    var NB = { c: 9, f: 10 };
    function vers(v, cible, vit, dt) { return v + Math.max(-vit * dt, Math.min(vit * dt, cible - v)); }
    function gestes(dt) {
      var i = etape, c = methode === 'c';
      if (i === 1) {
        if (!an.coupe) { aller(pCt, 'travail', false, 1.2, 30); if (arrive(pCt, 'travail')) { an.rot = (an.rot || 0) + dt * 3.6; if (an.rot >= 4 * PI) { an.coupe = 1; an.t2 = 0; coupeFait = true; kBav = 1; } } }
        else { an.t2 += dt; aller(pCt, 'recul', false, 1, 0); aller(gChute, an.t2 < 1 ? 'leve' : 'etabli', false, an.t2 < 1 ? .8 : 1.2, an.t2 < 1 ? 0 : 30); }
      }
      gCt.rotation.y = (i === 1 && !an.coupe) ? (an.rot || 0) : 0;
      if (i === 2) { kBav = an.al === undefined ? 1 : kBav; aller(pAl, 'travail', false, 1.2, 40); if (arrive(pAl, 'travail')) { an.al = Math.min(3 * PI, (an.al || 0) + dt * 4); kBav = 1 - cl(an.al / (2.4 * PI)); } }
      gAl.rotation.y = i === 2 ? (an.al || 0) : 0;
      if (c) {
        if (i === 3) { oN = vers(oN, -22, 50, dt); if (oN < 0) oO = vers(oO, -10, 40, dt); }
        if (i === 4) oB = vers(oB, 0, 45, dt);
        if (i === 5) { oO = vers(oO, 0, 8, dt); if (oO > -.01) { if (!an.n) { oN = vers(oN, PC * 3, 20, dt); if (oN >= PC * 3 - .01) an.n = 1; } else { an.tn = Math.min(1, (an.tn || 0) + dt / 2.2); var nn = 3 - 2.25 * ease(an.tn); oN = PC * nn; rN = -2 * PI * nn; } } }
        if (i === 6) serrer(dt, CLES.c, .75, PC, -10.7);
      } else {
        if (i === 3) oNF = vers(oNF, -30, 50, dt);
        if (i === 4) aller(pBar, 'travail', false, 1.3, 40);
        if (i === 5) {
          aller(pBar, 'travail', true);
          if (!an.e) { aller(pEtr, 'travail', false, 1.3, 40); if (arrive(pEtr, 'travail')) { xv = vers(xv, LFM - lMax(), 4, dt); Lf = Math.max(Lf, Math.min(lMax(), LFM - xv)); if (xv <= LFM - lMax() + .01) { an.e = 1; an.t2 = 0; } } }
          else { an.t2 += dt; xv = vers(xv, LFM + 16, 20, dt); if (an.t2 > .9) { aller(pEtr, 'repos', false, 1.3, 40); if (an.t2 > 1.8) aller(pBar, 'repos', false, 1.3, 40); } }
        }
        if (i === 7) {
          if (!an.b) { oBF = vers(oBF, 0, 45, dt); if (oBF < .01) an.b = 1; }
          else if (!an.n) { oNF = vers(oNF, PF * 3, 30, dt); if (Math.abs(oNF - PF * 3) < .01) an.n = 1; }
          else if (!an.m) { an.tn = Math.min(1, (an.tn || 0) + dt / 2.2); var n2 = 3 - 2.75 * ease(an.tn); oNF = PF * n2; rNF = -2 * PI * n2; if (an.tn >= 1) an.m = 1; }
          else serrer(dt, CLES.f, .25, PF, 1.2);
        }
      }
      gVis.position.x = xv; gVis.rotation.x = -xv * 2;
    }
    function serrer(dt, cles, tours, p, xn) {   // une clé tient le corps, l'autre tourne l'écrou par quarts de tour
      aller(cles[1], 'tient', false, 1.2, 30); cleOn = cles[0];
      if (!arrive(cles[1], 'tient')) return;
      an.s = (an.s || 0) + dt;
      var cyc = 1.15, nb = Math.round(tours * 4), k = Math.floor(an.s / cyc), u = (an.s - k * cyc) / cyc, n;
      if (k < nb) { if (u < .7) { var e = ease(u / .7); n = tours - (k + e) / 4; swing = PI / 2 + PI / 2 * e; } else { n = tours - (k + 1) / 4; swing = PI / 2 + PI / 2 * (1 - ease((u - .7) / .3)); } }
      else { n = 0; swing = PI / 2; if (an.s > nb * cyc + .4) { cleOn = null; aller(cles[0], 'repos', false, 1.2, 40); aller(cles[1], 'repos', false, 1.2, 40); } }
      if (methode === 'c') { oN = p * n; rN = -2 * PI * n; kS = kMax() * (1 - n / tours); } else { oNF = p * n; rNF = -2 * PI * n; }
      cleXn = xn;
    }
    var cleXn = 0;
    function rendu(dt) {
      var c = methode === 'c', e = 70 * ease(tEcl);
      var k = (c ? 'c' + kS.toFixed(3) : 'f' + Lf.toFixed(2)); if (k !== cleB) { cleB = k; refaire(bout, geoBout(methode, kS, Lf)); if (c) refaire(olive, geoOlive(kS)); }
      bavure.visible = kBav > .02;
      [gCc, gOl, gNc].forEach(function (g) { g.visible = c; }); [gCf, gNf].forEach(function (g) { g.visible = !c; });
      pBar.visible = pEtr.visible = !c; CLES.c.forEach(function (o) { o.visible = c; }); CLES.f.forEach(function (o) { o.visible = !c; });
      gCc.position.x = oB + e; gOl.position.x = oO - .4 * e; gOl.rotation.z = (mauv() && c) ? .1 : 0; gNc.position.x = oN - e; gNc.rotation.x = rN;
      gCf.position.x = oBF + e; gNf.position.x = oNF - e; gNf.rotation.x = rNF;
      if (cleOn) { cleOn.position.set(cleXn + (c ? oN : oNF), YA, 0); cleOn.rotation.set(swing, PI / 2, 0); }
      /* eau et fuite */
      var place = (c ? oB < .01 && Math.abs(oN) < PC * .8 : oBF < .01 && Math.abs(oNF) < PF * .5) && tEcl < .01;
      kEau += ((eau && place ? 1 : 0) - kEau) * Math.min(1, dt * 3); eauM.visible = kEau > .02; mEau.opacity = .5 * kEau;
      var fuit = kEau > .5 && mauv();
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = c ? -10.7 : -2;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .75) % 1; g.position.set(xf + 1.2 * Math.sin(g.userData.ph * 30), YA - 9 - (YA - 11) * ph * ph, 2 + 1.5 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(2 + 14 * kFuite); flaque.position.x = xf;
    }
    function majCoupe() {
      coupables.forEach(function (q) {
        var on = coupe, pls = on ? PL : AUCUN, mt = q.m.material;
        if (mt.clippingPlanes !== pls) { mt.clippingPlanes = pls; mt.needsUpdate = true; }
        var cp = q.m.userData.cap; if (cp) { cp.visible = on && q.m.visible; if (cp.material.clippingPlanes !== pls) { cp.material.clippingPlanes = pls; cp.material.needsUpdate = true; } }
      });
    }
    function eclOffset(o, tt) {
      var ch = o.userData.chemin, z = o.userData.pz.ecl.set(0, 0, 0); if (!ch) return;
      for (var i = 0; i < ch.length; i++) { var q = ch[i], u = ease((tt - q[0]) / (q[1] - q[0])); z.x += q[2] * u; z.y += q[3] * u; z.z += q[4] * u; }
    }
    function frame(dt) {
      temps += dt; tau += dt;
      if (demo) gestes(dt); else { gCt.rotation.y = gAl.rotation.y = 0; xv = LFM + 16; gVis.position.x = xv; }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); rendu(dt); majCoupe();
    }
    function resultat() { if (kEau > .5) return mauv() ? 'fuite' : 'etanche'; return msg; }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { demo = on; if (on) { etape = i; depart(i, instant); } else depart(-1, instant); },
      setEtape: function (i, instant) { etape = i; depart(i, instant); },
      setMethode: function (m) { methode = m; cleB = ''; etape = 0; depart(demo ? 0 : -1, true); },
      setQualite: function (q) { qual = q; cleB = ''; depart(demo ? etape : -1, !demo); },
      setEau: function (v) { eau = v; },
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (sec) { for (var k = 0; k < sec * 20; k++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, methode: methode, qual: qual, eau: eau, kEau: kEau, coupe: coupe, msg: resultat(), kS: kS, Lf: Lf }; }
    };

    depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pCt.userData.porteur = gCt;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var cc = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(cc)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-260, 0, -200, 250, 110, 200]),
      couper: cad([-60, YA - 50, -30, 90, YA + 60, 110]),
      ebavurer: cad([-35, YA - 22, -22, 35, YA + 22, 22]),
      pieces: cad([-45, YA - 16, -16, 45, YA + 16, 16]),
      cle: cad([-40, YA - 30, -20, 40, YA + 30, 70]),
      barre: cad([-40, YA - 30, -75, 70, YA + 30, 75]),
      verifier: cad([-14, YA - 10, -10, 6, YA + 10, 10]),
      jointC: cad([-18.5, YA + RI - .8, -1, 4, YA + 10.5, 1]),
      jointF: cad([-11, YA + RI - 1.5, -1, 10, YA + 15.5, 1]),
      eau: cad([-24, YA - 9, -1, 14, YA + 10.5, 1]),
      coupeRepos: cad([-18, YA + RI - 1, -1, 9, YA + 10.5, 1]),
      eclate: cad([-120, 0, -60, 120, YA + 60, 60])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    function C(s) { return s.methode === 'c'; }
    var reperes = [
      { texte: function (s) { return s.qual === 'mauvais' ? 'Bague de travers : fuite' : 'Bague écrasée qui mord le tube'; }, pos: function () { return anc(UO - 1, RO + .6); }, vis: C, prio: 4 },
      { texte: 'Siège conique du corps', pos: function () { return anc(-6.6, RO + .7); }, vis: C },
      { texte: 'Écrou', pos: function () { return anc(-14.5, 6.6); }, vis: C },
      { texte: 'Corps', pos: function () { return anc(2.5, 6.4); }, vis: C },
      { texte: function (s) { return s.qual === 'mauvais' ? 'Évasement trop court : fuite' : 'Évasement pincé à 45°'; }, pos: function () { return anc(-Lf / 2, RO + Lf / 2 + .3); }, vis: function (s) { return !C(s); }, prio: 4 },
      { texte: 'Nez du raccord', pos: function () { return anc(-.4, RI + LFM - .9); }, vis: function (s) { return !C(s); } },
      { texte: 'Écrou à évaser', pos: function () { return anc(-5.5, 8.6); }, vis: function (s) { return !C(s); } }
    ];
    var ancres = { fuite: function () { return anc(methode === 'c' ? -10.7 : -2, -9); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, reperes: reperes, S: S, eclairage: { sol: -4.05, soleil: [20, 120, 66], cible: 4, ombre: 40 } };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
