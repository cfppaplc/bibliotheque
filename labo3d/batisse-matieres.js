/* Métier+ — matières PBR de la bâtisse d'accueil (three.js r128, script classique).
   Toutes les textures sont PROCÉDURALES : dessinées une seule fois dans des <canvas>
   (aucune image, aucun fichier externe), avec un générateur à graine fixe pour un rendu
   identique à chaque chargement.
   Usage : var m = window.BatMatieres(THREE, renderer);  →  m.beton, m.pave, …
   Chaque matière porte userData.tile = taille en mètres d'une répétition de la texture
   (le fichier principal met les UV à l'échelle; ici, seulement RepeatWrapping, pas de repeat).
   Temps de génération (ms) du dernier appel : window.BatMatieres.ms */
(function () {
  'use strict';

  window.BatMatieres = function (THREE, renderer) {
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var PI2 = Math.PI * 2;
    var aniso = 1;
    try { aniso = renderer.capabilities.getMaxAnisotropy() || 1; } catch (e) { aniso = 1; }

    /* --- hasard à graine fixe (mulberry32) --- */
    function graine(s) {
      return function () {
        s = (s + 0x6D2B79F5) | 0;
        var t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /* --- outils de dessin --- */
    function toile(S) {
      var c = document.createElement('canvas'); c.width = c.height = S;
      var x = c.getContext('2d'); x.S = S; return x;
    }
    function rgb(r, g, b, a) { return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
    function fond(x, r, g, b) { x.fillStyle = rgb(r, g, b); x.fillRect(0, 0, x.S, x.S); }
    // Pose un motif répétable (grain ou nuage) par-dessus la toile; « overlay » éclaircit et fonce autour du gris moyen.
    function voile(x, src, echelle, alpha, mode) {
      x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = mode || 'overlay';
      x.fillStyle = x.createPattern(src.canvas, 'repeat'); x.scale(echelle, echelle);
      x.fillRect(0, 0, x.S / echelle, x.S / echelle); x.restore();
    }
    // Appelle f(dx, dy) pour chaque décalage nécessaire afin qu'un objet de rayon r en (px, py) boucle sur les bords.
    function boucle(x, px, py, r, f) {
      var S = x.S, i, j, dxs = [0], dys = [0];
      if (px < r) dxs.push(S); else if (px > S - r) dxs.push(-S);
      if (py < r) dys.push(S); else if (py > S - r) dys.push(-S);
      for (i = 0; i < dxs.length; i++) for (j = 0; j < dys.length; j++) f(dxs[i], dys[j]);
    }
    function texture(x, couleur) {
      var t = new THREE.CanvasTexture(x.canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
      if (couleur) t.encoding = THREE.sRGBEncoding;
      return t;
    }
    function matiere(o, tile, hex) {
      var m = new THREE.MeshStandardMaterial(o);
      if (hex !== undefined) { m.color.setHex(hex); m.color.convertSRGBToLinear(); }
      m.userData.tile = tile; return m;
    }

    /* --- deux motifs de base, 256 px, répétables (seules boucles par pixel du fichier) --- */
    var grain = (function () {   // bruit blanc gris
      var x = toile(256), d = x.createImageData(256, 256), p = d.data, r = graine(11), i, v;
      for (i = 0; i < p.length; i += 4) { v = 128 + (r() + r() - 1) * 110; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
      x.putImageData(d, 0, 0); return x;
    })();
    var nuage = (function () {   // bruit de valeur à 4 octaves, treillis périodique
      var N = 256, x = toile(N), d = x.createImageData(N, N), p = d.data, r = graine(23);
      var acc = new Float32Array(N * N), per = [4, 8, 16, 32], amp = [.5, .27, .15, .08], o, g, n, i, j, k;
      for (o = 0; o < 4; o++) {
        n = per[o]; g = new Float32Array(n * n);
        for (k = 0; k < n * n; k++) g[k] = r();
        var pas = N / n;
        for (j = 0; j < N; j++) {
          var fy = j / pas, y0 = fy | 0, ty = fy - y0, y1 = (y0 + 1) % n; ty = ty * ty * (3 - 2 * ty);
          for (i = 0; i < N; i++) {
            var fx = i / pas, x0 = fx | 0, tx = fx - x0, x1 = (x0 + 1) % n; tx = tx * tx * (3 - 2 * tx);
            var a = g[y0 * n + x0] + (g[y0 * n + x1] - g[y0 * n + x0]) * tx, b = g[y1 * n + x0] + (g[y1 * n + x1] - g[y1 * n + x0]) * tx;
            acc[j * N + i] += (a + (b - a) * ty) * amp[o];
          }
        }
      }
      for (k = 0; k < N * N; k++) { var v = 128 + (acc[k] - .5) * 420; p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = v; p[k * 4 + 3] = 255; }
      x.putImageData(d, 0, 0); return x;
    })();

    /* --- béton architectural : panneaux de coffrage 1,5 × 3 m, trous de banche, coulures --- */
    var cBeton = toile(512), cBetonR = toile(512);
    (function () {
      var x = cBeton, b = cBetonR, r = graine(101), i, S = 512, jx = [128, 384], jy = 40, tx = [64, 192, 320, 448], ty = [168, 424];
      fond(x, 204, 205, 203);
      x.fillStyle = rgb(255, 255, 255, .035); x.fillRect(128, 0, 256, S);          // un panneau sur deux, à peine plus clair
      voile(x, nuage, 2, .2); voile(x, nuage, 1, .08); voile(x, grain, 1, .07);
      for (i = 0; i < 16; i++) {                                                    // coulures sous le joint horizontal
        var cx = r() * S, w = 3 + r() * 9, L = 70 + r() * 300, a = .03 + r() * .05, clair = r() < .3;
        var gr = x.createLinearGradient(0, jy, 0, jy + L);
        gr.addColorStop(0, clair ? rgb(255, 255, 255, a) : rgb(70, 68, 62, a)); gr.addColorStop(1, clair ? rgb(255, 255, 255, 0) : rgb(70, 68, 62, 0));
        x.fillStyle = gr; boucle(x, cx, 256, 12, function (dx) { x.fillRect(cx + dx - w / 2, jy, w, L); });
      }
      x.fillStyle = rgb(60, 62, 64, .2);                                            // joints de coffrage discrets
      for (i = 0; i < 2; i++) x.fillRect(jx[i] - 1, 0, 2, S);
      x.fillRect(0, jy - 1, S, 2);
      x.fillStyle = rgb(255, 255, 255, .1);
      for (i = 0; i < 2; i++) x.fillRect(jx[i] + 1, 0, 1, S);
      x.fillRect(0, jy + 1, S, 1);
      fond(b, 150, 150, 150); voile(b, grain, 1, .14, 'source-over'); voile(b, nuage, 2, .2, 'source-over');
      b.fillStyle = rgb(70, 70, 70); for (i = 0; i < 2; i++) b.fillRect(jx[i] - 1, 0, 2, S); b.fillRect(0, jy - 1, S, 2);
      for (i = 0; i < 8; i++) {                                                     // trous de banche
        var hx = tx[i % 4], hy = ty[i >> 2], g2 = x.createRadialGradient(hx, hy + .6, 0, hx, hy, 4.5);
        g2.addColorStop(0, rgb(40, 42, 44, .5)); g2.addColorStop(.6, rgb(60, 62, 64, .3)); g2.addColorStop(1, rgb(60, 62, 64, 0));
        x.fillStyle = g2; x.fillRect(hx - 5, hy - 5, 10, 10);
        b.fillStyle = rgb(30, 30, 30); b.beginPath(); b.arc(hx, hy, 3.2, 0, PI2); b.fill();
      }
    })();

    /* --- neutre clair (dalles, acrotères) et neutre contrasté (terrain) --- */
    var cNeutre = toile(256), cSol = toile(256);
    fond(cNeutre, 236, 236, 236); voile(cNeutre, nuage, 1, .16); voile(cNeutre, grain, 1, .05);
    fond(cSol, 150, 150, 150); voile(cSol, nuage, 1, .75); voile(cSol, grain, 1, .22);

    /* --- panneaux métalliques anthracite : cassettes verticales de 0,8 m, léger brossé --- */
    var cAnthr = toile(512);
    (function () {
      var x = cAnthr, r = graine(202), S = 512, i, w = S / 3;
      fond(x, 40, 44, 51);
      for (i = 0; i < 3; i++) { var v = (r() - .5) * .05; x.fillStyle = v > 0 ? rgb(255, 255, 255, v) : rgb(0, 0, 0, -v); x.fillRect(i * w, 0, w, S); }
      for (i = 0; i < 420; i++) { x.fillStyle = r() < .5 ? rgb(255, 255, 255, .012 + r() * .03) : rgb(0, 0, 0, .02 + r() * .05); x.fillRect(r() * S, 0, 1, S); }
      voile(x, nuage, 2, .1);
      for (i = 0; i < 3; i++) {                                                     // joints creux entre panneaux
        x.fillStyle = rgb(8, 9, 11, .8); x.fillRect(i * w + 20, 0, 2.5, S);
        x.fillStyle = rgb(255, 255, 255, .07); x.fillRect(i * w + 22.5, 0, 1, S);
      }
      x.fillStyle = rgb(8, 9, 11, .8); x.fillRect(0, 30, S, 2.5); x.fillStyle = rgb(255, 255, 255, .06); x.fillRect(0, 32.5, S, 1);
    })();

    /* --- bardage de cèdre : 16 lames verticales de 15 cm, veinage qui boucle en hauteur --- */
    var cBois = toile(512);
    (function () {
      var x = cBois, r = graine(303), S = 512, L = 32, i, k, y;
      for (i = 0; i < 16; i++) {
        var v = (r() - .5) * 34, x0 = i * L;
        x.save(); x.beginPath(); x.rect(x0, 0, L, S); x.clip();
        x.fillStyle = rgb(158 + v, 105 + v * .72, 66 + v * .5); x.fillRect(x0, 0, L, S);
        var n = 6 + (r() * 5 | 0);
        for (k = 0; k < n; k++) {
          var vx = x0 + r() * L, A = .6 + r() * 2.6, f = 1 + (r() * 3 | 0), ph = r() * PI2, A2 = r() * 1.2, ph2 = r() * PI2;
          x.strokeStyle = r() < .78 ? rgb(84, 44, 20, .07 + r() * .16) : rgb(236, 190, 140, .06 + r() * .1);
          x.lineWidth = .6 + r() * 1.5; x.beginPath();
          for (y = 0; y <= S; y += 8) { var px = vx + A * Math.sin(y / S * PI2 * f + ph) + A2 * Math.sin(y / S * PI2 * (f + 3) + ph2); if (y) x.lineTo(px, y); else x.moveTo(px, y); }
          x.stroke();
        }
        if (r() < .22) {                                                            // un noeud de temps en temps
          var nx = x0 + 9 + r() * 14, ny = 20 + r() * (S - 40), g = x.createRadialGradient(nx, ny, 0, nx, ny, 5);
          g.addColorStop(0, rgb(58, 30, 14, .7)); g.addColorStop(.5, rgb(84, 46, 22, .35)); g.addColorStop(1, rgb(84, 46, 22, 0));
          x.fillStyle = g; x.save(); x.translate(nx, ny); x.scale(1, 1.8); x.translate(-nx, -ny); x.fillRect(nx - 6, ny - 6, 12, 12); x.restore();
        }
        x.restore();
      }
      voile(x, nuage, 2, .07); voile(x, grain, 1, .05);
      for (i = 0; i < 16; i++) {                                                    // rainure entre les lames
        x.fillStyle = rgb(34, 18, 8, .6); x.fillRect(i * L, 0, 1.6, S);
        x.fillStyle = rgb(34, 18, 8, .2); x.fillRect(i * L + 1.6, 0, 1, S);
        x.fillStyle = rgb(255, 226, 190, .1); x.fillRect(i * L + L - 1, 0, 1, S);
      }
    })();

    /* --- plancher de bois clair : lattes de 12,5 cm, longueurs variées --- */
    var cPlancher = toile(512);
    (function () {
      var x = cPlancher, r = graine(404), S = 512, H = 32, row, k, i;
      function latte(xa, y, len, col, veines) {
        x.save(); x.beginPath(); x.rect(xa, y, len, H); x.clip();
        x.fillStyle = col; x.fillRect(xa, y, len, H);
        for (i = 0; i < veines.length; i++) {
          var q = veines[i]; x.strokeStyle = q[3]; x.lineWidth = q[4]; x.beginPath();
          for (var t = 0; t <= len; t += 10) { var py = y + q[0] + q[1] * Math.sin(t * .02 + q[2]); if (t) x.lineTo(xa + t, py); else x.moveTo(xa + t, py); }
          x.stroke();
        }
        x.fillStyle = rgb(60, 40, 22, .45); x.fillRect(xa, y, 1.2, H);              // about de latte
        x.restore();
      }
      for (row = 0; row < 16; row++) {
        var y = row * H, cx = r() * 200, debut = cx;
        while (cx < debut + S - 60) {
          var len = Math.min(130 + r() * 190, debut + S - cx); if (debut + S - cx - len < 60) len = debut + S - cx;
          var v = (r() - .5) * 26, col = rgb(188 + v, 162 + v * .9, 126 + v * .75), veines = [], n = 4 + (r() * 4 | 0);
          for (k = 0; k < n; k++) veines.push([r() * H, .5 + r() * 2, r() * PI2, rgb(120, 86, 52, .06 + r() * .11), .6 + r() * 1.2]);
          latte(cx, y, len, col, veines); if (cx + len > S) latte(cx - S, y, len, col, veines);
          cx += len;
        }
        x.fillStyle = rgb(60, 40, 22, .4); x.fillRect(0, y, S, 1.2);                // joint entre rangées
        x.fillStyle = rgb(255, 240, 215, .08); x.fillRect(0, y + 1.2, S, 1);
      }
      voile(x, nuage, 2, .1); voile(x, grain, 1, .04);
    })();

    /* --- acier galvanisé : brossé horizontal, fleurage discret, agrafes aux mètres --- */
    var cInox = toile(512);
    (function () {
      var x = cInox, r = graine(505), S = 512, i;
      fond(x, 196, 201, 206);
      voile(x, nuage, 1, .07); voile(x, nuage, .5, .05);
      for (i = 0; i < 520; i++) { x.fillStyle = r() < .5 ? rgb(255, 255, 255, .02 + r() * .04) : rgb(40, 50, 60, .015 + r() * .035); x.fillRect(0, r() * S, S, 1); }
      for (i = 0; i < 2; i++) {
        x.fillStyle = rgb(50, 56, 62, .45); x.fillRect(100 + i * 256, 0, 2, S);
        x.fillStyle = rgb(255, 255, 255, .25); x.fillRect(102 + i * 256, 0, 1.5, S);
        x.fillStyle = rgb(50, 56, 62, .12); x.fillRect(94 + i * 256, 0, 6, S);
      }
    })();

    /* --- pelouse : taches de bruit et brins --- */
    var cGazon = toile(512);
    (function () {
      var x = cGazon, r = graine(606), S = 512, i, pal = [[52, 106, 58], [32, 78, 44], [64, 116, 62], [27, 66, 39], [78, 120, 64], [42, 92, 52]];
      fond(x, 38, 86, 50); voile(x, nuage, 2, .1); voile(x, nuage, .5, .08);
      x.lineWidth = 1.1; x.lineCap = 'round';
      for (i = 0; i < 5200; i++) {
        var px = r() * S, py = r() * S, a = -Math.PI / 2 + (r() - .5) * 1.3, L = 3 + r() * 6, c = pal[r() * pal.length | 0];
        x.strokeStyle = rgb(c[0], c[1], c[2], .5); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
      }
      voile(x, grain, 1, .08);
    })();

    /* --- panneau solaire : cellules de 12,5 cm bleu nuit, barres collectrices argent --- */
    var cSolaire = toile(512);
    (function () {
      var x = cSolaire, r = graine(707), S = 512, C = 64, i, j, k;
      fond(x, 12, 18, 36);
      for (j = 0; j < 8; j++) for (i = 0; i < 8; i++) {
        var x0 = i * C + 1.5, y0 = j * C + 1.5, w = C - 3, ch = 6, v = (r() - .5) * 8;
        var g = x.createLinearGradient(x0, y0, x0 + w, y0 + w); g.addColorStop(0, rgb(22 + v, 38 + v, 82 + v * 2)); g.addColorStop(1, rgb(14 + v, 26 + v, 60 + v * 2));
        x.fillStyle = g; x.beginPath();                                             // cellule aux coins coupés
        x.moveTo(x0 + ch, y0); x.lineTo(x0 + w - ch, y0); x.lineTo(x0 + w, y0 + ch); x.lineTo(x0 + w, y0 + w - ch);
        x.lineTo(x0 + w - ch, y0 + w); x.lineTo(x0 + ch, y0 + w); x.lineTo(x0, y0 + w - ch); x.lineTo(x0, y0 + ch); x.closePath(); x.fill();
        x.fillStyle = rgb(150, 170, 205, .06); for (k = 4; k < w; k += 4) x.fillRect(x0 + k, y0 + 1, .6, w - 2);   // doigts
        x.fillStyle = rgb(196, 206, 220, .34); for (k = 1; k <= 3; k++) x.fillRect(x0, y0 + w * k / 4 - .5, w, 1.1); // barres
      }
    })();

    /* --- pavés de béton 40 × 80 cm en panneresse (appareil décalé d'un demi-pavé) --- */
    var cPave = toile(1024), cPaveR = toile(512);
    (function () {
      var r = graine(808), R = 10, Cn = 5, row, c, liste = [];
      for (row = 0; row < R; row++) for (c = 0; c < Cn; c++) {
        var g = 54 + (r() - .5) * 12, chaud = r() < .15 ? 1 : 0, h = .45 + r() * .5;
        liste.push([row, c, g + chaud * 2, g + 2, g + 8 - chaud * 4, h]);
      }
      function dessine(x, relief) {
        var S = x.S, ph = S / R, pw = S / Cn, j = S / 1024 * 1.2, i;
        if (relief) fond(x, 50, 50, 50); else fond(x, 30, 32, 37);
        for (i = 0; i < liste.length; i++) {
          var p = liste[i], x0 = p[1] * pw + (p[0] % 2) * pw / 2, y0 = p[0] * ph, t = relief ? 150 + p[5] * 70 : 0;
          x.fillStyle = relief ? rgb(t, t, t) : rgb(p[2], p[3], p[4]);
          x.fillRect(x0 + j, y0 + j, pw - 2 * j, ph - 2 * j); if (x0 + pw > S) x.fillRect(x0 - S + j, y0 + j, pw - 2 * j, ph - 2 * j);
          if (!relief) {                                                            // arête éclairée en haut, ombrée en bas
            x.fillStyle = rgb(255, 255, 255, .05); x.fillRect(x0 + j, y0 + j, pw - 2 * j, 1.5); if (x0 + pw > S) x.fillRect(x0 - S + j, y0 + j, pw - 2 * j, 1.5);
            x.fillStyle = rgb(0, 0, 0, .12); x.fillRect(x0 + j, y0 + ph - j - 1.5, pw - 2 * j, 1.5); if (x0 + pw > S) x.fillRect(x0 - S + j, y0 + ph - j - 1.5, pw - 2 * j, 1.5);
          }
        }
      }
      dessine(cPave, false); voile(cPave, nuage, 4, .1); voile(cPave, nuage, 1, .07); voile(cPave, grain, 1, .16); voile(cPave, grain, 2, .08);
      dessine(cPaveR, true); voile(cPaveR, grain, 1, .1, 'source-over');
    })();

    /* --- asphalte : granulat fin, fissures et un rapiéçage discret --- */
    var cRoute = toile(512);
    (function () {
      var x = cRoute, r = graine(909), S = 512, i, k;
      fond(x, 30, 32, 36); voile(x, nuage, 2, .3);
      x.fillStyle = rgb(0, 0, 0, .13); x.fillRect(296, 318, 150, 112);              // rapiéçage
      x.strokeStyle = rgb(0, 0, 0, .28); x.lineWidth = 1.5; x.strokeRect(296, 318, 150, 112);
      voile(x, grain, 1, .55); voile(x, grain, 2, .25);
      for (i = 0; i < 1500; i++) { var s = r() < .12 ? 1.6 : 1, t = 95 + r() * 70; x.fillStyle = rgb(t, t, t - 4, .16 + r() * .3); x.fillRect(r() * S, r() * S, s, s); }
      for (i = 0; i < 700; i++) { x.fillStyle = rgb(6, 6, 8, .3 + r() * .3); x.fillRect(r() * S, r() * S, 1.4, 1.4); }
      x.lineJoin = 'round';
      for (k = 0; k < 3; k++) {                                                     // fissures (restent dans la tuile)
        var px = 40 + r() * 150, py = 70 + r() * 370, a = (r() - .5) * 1.2, n = 22 + (r() * 16 | 0);
        x.strokeStyle = rgb(4, 4, 6, .55); x.lineWidth = .9 + r() * .7; x.beginPath(); x.moveTo(px, py);
        for (i = 0; i < n; i++) { a += (r() - .5) * .9; a *= .93; px += Math.cos(a) * 7; py += Math.sin(a) * 7; py = Math.max(12, Math.min(S - 12, py)); x.lineTo(px, py); }
        x.stroke();
      }
    })();

    /* --- façade de tour lointaine la nuit : 16 × 8 fenêtres par 24 m, environ le quart allumées --- */
    var cVille = toile(512);
    (function () {
      var x = cVille, r = graine(1010), S = 512, cw = 32, chh = 64, i, j;
      fond(x, 11, 14, 24);
      for (j = 0; j < 8; j++) {
        x.fillStyle = rgb(7, 9, 16); x.fillRect(0, j * chh, S, 2);                  // nez de dalle
        for (i = 0; i < 16; i++) {
          var x0 = i * cw + 6, y0 = j * chh + 16, w = 20, h = 34, q = r();
          if (q < .25) {
            var e = .42 + r() * .45, froid = r() < .16, tr = r();
            x.fillStyle = froid ? rgb(165 * e, 198 * e, 255 * e) : rgb(255 * e, (190 + tr * 34) * e, (104 + tr * 60) * e);
            x.fillRect(x0, y0, w, h);
            if (r() < .4) { x.fillStyle = rgb(0, 0, 0, .35); x.fillRect(x0, y0, w, 6 + r() * 14); }      // store à moitié baissé
            x.fillStyle = rgb(11, 14, 24, .8); x.fillRect(x0 + w / 2 - .5, y0, 1, h);                    // meneau
          } else { var s = r() * 7; x.fillStyle = rgb(16 + s, 20 + s, 33 + s * 1.4); x.fillRect(x0, y0, w, h); }
        }
      }
    })();

    /* --- feuillage : touches de verts superposées --- */
    var cFeuil = toile(512);
    (function () {
      var x = cFeuil, r = graine(1111), S = 512, i, pal = [[24, 62, 38], [36, 92, 56], [30, 76, 46], [50, 118, 70], [20, 52, 34], [44, 104, 62], [34, 84, 50]];
      fond(x, 26, 66, 40); voile(x, nuage, 2, .22);
      for (i = 0; i < 2600; i++) {
        (function () {
          var px = r() * S, py = r() * S, rx = 4 + r() * 6, ry = 2 + r() * 3, a = r() * Math.PI, c = pal[r() * pal.length | 0], al = .3 + r() * .3;
          x.fillStyle = rgb(c[0], c[1], c[2], al);
          boucle(x, px, py, 9, function (dx, dy) { x.beginPath(); x.ellipse(px + dx, py + dy, rx, ry, a, 0, PI2); x.fill(); });
        })();
      }
      voile(x, grain, 1, .06);
    })();

    /* --- écorce : sillons verticaux --- */
    var cTronc = toile(256);
    (function () {
      var x = cTronc, r = graine(1212), S = 256, i, y;
      fond(x, 84, 66, 50); voile(x, nuage, 1, .15);
      for (i = 0; i < 70; i++) {
        (function () {
          var vx = r() * S, A = .5 + r() * 2, f = 1 + (r() * 3 | 0), ph = r() * PI2, sombre = r() < .65;
          x.strokeStyle = sombre ? rgb(34, 24, 17, .3 + r() * .3) : rgb(132, 108, 84, .14 + r() * .18); x.lineWidth = 1 + r() * 3;
          boucle(x, vx, S / 2, 10, function (dx) {
            x.beginPath();
            for (y = 0; y <= S; y += 8) { var px = vx + dx + A * Math.sin(y / S * PI2 * f + ph); if (y) x.lineTo(px, y); else x.moveTo(px, y); }
            x.stroke();
          });
        })();
      }
      voile(x, grain, 1, .1);
    })();

    /* --- textures --- */
    var tBeton = texture(cBeton, true), tBetonR = texture(cBetonR), tNeutre = texture(cNeutre, true), tSol = texture(cSol, true),
      tAnthr = texture(cAnthr, true), tBois = texture(cBois, true), tPlancher = texture(cPlancher, true), tInox = texture(cInox, true),
      tGazon = texture(cGazon, true), tSolaire = texture(cSolaire, true), tPave = texture(cPave, true), tPaveR = texture(cPaveR),
      tRoute = texture(cRoute, true), tVille = texture(cVille, true), tFeuil = texture(cFeuil, true), tTronc = texture(cTronc, true);

    /* --- matières (color blanc quand la map porte la couleur; sinon hex converti en linéaire) --- */
    var res = {
      beton: matiere({ map: tBeton, bumpMap: tBetonR, bumpScale: .012, roughness: .86 }, 3),
      dalle: matiere({ map: tNeutre, roughness: .68 }, 2, 0xf4f5f6),
      anthr: matiere({ map: tAnthr, bumpMap: tAnthr, bumpScale: .006, roughness: .5, metalness: .4 }, 2.4),
      bois: matiere({ map: tBois, bumpMap: tBois, bumpScale: .008, roughness: .66 }, 2.4),
      plancher: matiere({ map: tPlancher, bumpMap: tPlancher, bumpScale: .004, roughness: .58 }, 2),
      blanc: matiere({ roughness: .35 }, 1, 0xf7f8f9),
      inox: matiere({ map: tInox, bumpMap: tInox, bumpScale: .003, roughness: .36, metalness: .85 }, 2),
      noir: matiere({ roughness: .4 }, 1, 0x111418),
      bleuApp: matiere({ roughness: .45, metalness: .3 }, 1, 0x3b6199),
      gazon: matiere({ map: tGazon, bumpMap: tGazon, bumpScale: .02, roughness: 1 }, 3),
      solaire: matiere({ map: tSolaire, roughness: .24, metalness: .55 }, 1),
      sol: matiere({ map: tSol, roughness: 1 }, 10, 0x161c2a),
      pave: matiere({ map: tPave, bumpMap: tPaveR, bumpScale: .015, roughnessMap: tPaveR, roughness: .95 }, 4),
      route: matiere({ map: tRoute, bumpMap: tRoute, bumpScale: .02, roughness: .92 }, 8),
      ville: matiere({ map: tVille, emissiveMap: tVille, emissive: 0xffffff, emissiveIntensity: 1, roughness: 1 }, 24),
      vertF: matiere({ map: tFeuil, bumpMap: tFeuil, bumpScale: .03, roughness: .9 }, 2),
      tronc: matiere({ map: tTronc, bumpMap: tTronc, bumpScale: .03, roughness: .95 }, 1)
    };
    window.BatMatieres.ms = Math.round((((window.performance && performance.now) ? performance.now() : Date.now()) - t0) * 10) / 10;
    return res;
  };
})();
