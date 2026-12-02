/* © 2026 Jérémy Raymond. Métier+ — décor du thème Noël dans Mon accès (1er déc. 2026; Jeremy : « plus cool pour l'accès »).
   Seulement quand <html data-th="noel"> : vrais flocons qui tombent (3 profondeurs, balancement), neige accumulée sur la carte
   et la tuile Magasin, tuque sur le logo, guirlande en haut. Tout disparaît si l'élève change d'apparence. Décoratif (aria-hidden). */
(function(){
  var H = document.documentElement, raf = 0, cv = null, F = [], calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function capSVG(){ var p = "M0 12", w = 200; for (var x = 0; x <= w; x += 12.5) p += " Q" + (x + 6) + " " + (x % 25 ? 1 : 4) + " " + (x + 12.5) + " " + (x % 25 ? 6 : 3);
    return '<svg viewBox="0 0 200 16" preserveAspectRatio="none"><path d="' + p + ' L200 16 L0 16Z" fill="#fff"/><path d="' + p + '" fill="none" stroke="#dfeaf2" stroke-width="1"/></svg>'; }
  function flocon(r){ var c = document.createElement("canvas"), s = Math.ceil(r * 2 + 4); c.width = c.height = s; var g = c.getContext("2d"); g.translate(s / 2, s / 2);
    g.strokeStyle = "#fff"; g.lineWidth = Math.max(1, r / 6); g.lineCap = "round";
    for (var k = 0; k < 6; k++){ g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(0, -r * .55); g.lineTo(-r * .28, -r * .8); g.moveTo(0, -r * .55); g.lineTo(r * .28, -r * .8); g.stroke(); }
    return c; }
  /* 1er déc. (suite) : particules des autres fêtes. Halloween : chauves-souris qui volent + feuilles; Valentin : cœurs qui montent;
     Patrick : trèfles; Pâques : pétales pastel. Noël garde la neige, la neige accumulée, la tuque et les guirlandes sur la carte. */
  function toile(s, f){ var c = document.createElement("canvas"); c.width = c.height = s; var g = c.getContext("2d"); g.translate(s / 2, s / 2); f(g); return c; }
  function coeur(r, col){ return toile(Math.ceil(r * 2.4), function(g){ g.fillStyle = col; g.beginPath(); g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.6, -r * .1, -r * .7, -r * 1.3, 0, -r * .45); g.bezierCurveTo(r * .7, -r * 1.3, r * 1.6, -r * .1, 0, r * .9); g.fill(); }); }
  function trefle(r, col){ return toile(Math.ceil(r * 3), function(g){ g.fillStyle = col; for (var k = 0; k < 3; k++){ g.rotate(2.094); g.beginPath(); g.arc(0, -r * .62, r * .55, 0, 6.29); g.fill(); } g.strokeStyle = col; g.lineWidth = r * .18; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * .3, r * .9, r * .7, r * 1.2); g.stroke(); }); }
  function chauve(r, col){ return toile(Math.ceil(r * 3.2), function(g){ g.fillStyle = col; g.beginPath(); g.moveTo(0, -r * .25);
    g.quadraticCurveTo(-r * .5, -r * .8, -r * 1.5, -r * .5); g.quadraticCurveTo(-r * 1.1, -r * .2, -r * 1.2, r * .25); g.quadraticCurveTo(-r * .8, 0, -r * .6, r * .3); g.quadraticCurveTo(-r * .3, r * .1, 0, r * .45);
    g.quadraticCurveTo(r * .3, r * .1, r * .6, r * .3); g.quadraticCurveTo(r * .8, 0, r * 1.2, r * .25); g.quadraticCurveTo(r * 1.1, -r * .2, r * 1.5, -r * .5); g.quadraticCurveTo(r * .5, -r * .8, 0, -r * .25); g.fill();
    g.beginPath(); g.arc(0, -r * .2, r * .28, 0, 6.29); g.fill(); }); }
  function feuille(r, col){ return toile(Math.ceil(r * 2.6), function(g){ g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r * .55, r, .5, 0, 6.29); g.fill(); g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1; g.beginPath(); g.moveTo(-r * .4, r * .7); g.lineTo(r * .4, -r * .7); g.stroke(); }); }
  function oeuf(r, col, choco){ return toile(Math.ceil(r * 2.8), function(g){ g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r * .78, r, 0, 0, 6.29); g.fill();
    g.strokeStyle = choco ? "rgba(255,255,255,.28)" : "#fff"; g.lineWidth = Math.max(1, r * .16); g.beginPath();
    if (choco){ g.moveTo(-r * .35, -r * .5); g.quadraticCurveTo(-r * .1, -r * .75, r * .2, -r * .62); } else { g.moveTo(-r * .76, -r * .1); for (var x = -r * .76; x < r * .76; x += r * .38) g.quadraticCurveTo(x + r * .1, -r * .38, x + r * .19, -r * .1), g.quadraticCurveTo(x + r * .28, r * .18, x + r * .38, -r * .1); }
    g.stroke(); }); }
  function lapin(r){ return toile(Math.ceil(r * 3.2), function(g){ g.fillStyle = "#f4f1ec"; g.strokeStyle = "#cfc8be"; g.lineWidth = 1;
    [-1, 1].forEach(function(s){ g.beginPath(); g.ellipse(s * r * .38, -r * .95, r * .22, r * .62, s * .15, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = "#ffb8c9"; g.beginPath(); g.ellipse(s * r * .38, -r * .95, r * .1, r * .45, s * .15, 0, 6.29); g.fill(); g.fillStyle = "#f4f1ec"; });
    g.beginPath(); g.arc(0, 0, r * .62, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = "#3a2a20"; [-1, 1].forEach(function(s){ g.beginPath(); g.arc(s * r * .22, -r * .08, r * .07, 0, 6.29); g.fill(); });
    g.fillStyle = "#ff8fab"; g.beginPath(); g.arc(0, r * .14, r * .08, 0, 6.29); g.fill(); }); }
  function cupidon(r){ return toile(Math.ceil(r * 3.4), function(g){   /* Cupidon (petit ange ailé avec arc) */
    g.fillStyle = "rgba(255,255,255,.92)"; [[-.55, -.35, -.6], [-.75, -.05, -.3]].forEach(function(w){ g.beginPath(); g.ellipse(w[0] * r, w[1] * r, r * .55, r * .26, w[2], 0, 6.29); g.fill(); });
    g.fillStyle = "#f6c7a8"; g.beginPath(); g.ellipse(0, r * .25, r * .42, r * .5, 0, 0, 6.29); g.fill(); g.beginPath(); g.arc(r * .08, -r * .5, r * .34, 0, 6.29); g.fill();
    g.fillStyle = "#f1c24b"; g.beginPath(); g.arc(r * .02, -r * .7, r * .26, Math.PI, 0); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, r * .5, r * .44, r * .2, 0, 0, 6.29); g.fill();
    g.strokeStyle = "#b07a3a"; g.lineWidth = Math.max(1.2, r * .1); g.beginPath(); g.arc(r * .62, r * .05, r * .5, -1.2, 1.2); g.stroke();
    g.strokeStyle = "#E0245E"; g.lineWidth = 1; g.beginPath(); g.moveTo(r * .2, r * .05); g.lineTo(r * 1.35, r * .05); g.stroke();
    g.fillStyle = "#E0245E"; g.beginPath(); g.moveTo(r * 1.5, r * .05); g.lineTo(r * 1.3, -r * .08); g.lineTo(r * 1.3, r * .18); g.fill(); }); }
  function fantome(r){ return toile(Math.ceil(r * 2.6), function(g){ g.fillStyle = "rgba(240,236,255,.85)"; g.beginPath(); g.moveTo(-r * .8, r * .9); g.lineTo(-r * .8, -r * .1); g.arc(0, -r * .1, r * .8, Math.PI, 0); g.lineTo(r * .8, r * .9);
    for (var k = 0; k < 4; k++){ g.quadraticCurveTo(r * (.6 - k * .4), r * .6, r * (.4 - k * .4), r * .9); } g.fill(); g.fillStyle = "#1a1024"; g.beginPath(); g.ellipse(-r * .28, -r * .15, r * .13, r * .2, 0, 0, 6.29); g.ellipse(r * .28, -r * .15, r * .13, r * .2, 0, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(0, r * .2, r * .12, r * .16, 0, 0, 6.29); g.fill(); }); }
  function etincelle(r, col){ return toile(Math.ceil(r * 2.4), function(g){ g.fillStyle = col; g.shadowColor = col; g.shadowBlur = r * .6; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .12, -r * .12, r, 0); g.quadraticCurveTo(r * .12, r * .12, 0, r); g.quadraticCurveTo(-r * .12, r * .12, -r, 0); g.quadraticCurveTo(-r * .12, -r * .12, 0, -r); g.fill(); }); }
  function petale(r, col){ return toile(Math.ceil(r * 2.4), function(g){ g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r * .6, r, 0, 0, 6.29); g.fill(); }); }
  var SPR = {
    noel: { img:[flocon(4), flocon(7), flocon(11)], sens:1, n:46 },
    halloween: { img:[feuille(6, "#F07A1F"), chauve(9, "#6e4fa0"), feuille(8, "#c4561a"), chauve(13, "#8a68c0"), fantome(14)], sens:1, n:30, chauves:true, vol:[1, 3, 4] },
    valentin: { img:[coeur(5, "#ff8fb0"), cupidon(14), coeur(8, "#E0245E"), coeur(11, "#ff6f9b")], sens:-1, n:30, chauves:true, vol:[1] },
    patrick: { img:[trefle(5, "#4fd88c"), trefle(8, "#1E9E5A"), trefle(11, "#2fbf72")], sens:1, n:32 },
    or: { img:[etincelle(5, "#fff3cf"), etincelle(8, "#ffd76a"), etincelle(11, "#e8bb4a"), etincelle(4, "#ffffff")], sens:-1, n:36, scintille:true },
    paques: { img:[oeuf(6, "#a98be6"), oeuf(7, "#6b3a1e", true), lapin(10), oeuf(8, "#5fcf9f"), oeuf(7, "#f5c542"), oeuf(9, "#7a4423", true)], sens:1, n:30 } };
  var FETES = ["noel", "halloween", "valentin", "patrick", "paques", "or"], IMG = SPR.noel.img;
  /* petites guirlandes de lumières (même dessin que la page principale, js/fete.js) */
  function guirlande(W, n, h){ var C = ["#D0262B", "#E8B04A", "#2E9E5B", "#F2EFEA"], fil = "", b = "";
    for (var i = 0; i <= n; i++){ var x = i * W / n, y = 1 + (i % 2 ? 3 : 0); fil += (i ? " Q" + (x - W / n / 2) + " " + (y + 10) + " " : "M") + x + " " + y;
      if (i < n){ var bx = x + W / n / 2, by = 7.5; b += '<g class="lm" style="animation-delay:' + (i % 4) * .7 + 's"><rect x="' + (bx - 1.8) + '" y="' + by + '" width="3.6" height="3.4" rx=".8" fill="#2a2f35"/><ellipse cx="' + bx + '" cy="' + (by + 8) + '" rx="3.6" ry="5.2" fill="' + C[i % 4] + '" style="color:' + C[i % 4] + '"/></g>'; } }
    return '<svg viewBox="0 0 ' + W + ' ' + h + '" preserveAspectRatio="xMidYMin slice"><path d="' + fil + '" fill="none" stroke="#2a2f35" stroke-width="1.6"/>' + b + '</svg>'; }
  function neige(){ cv = document.createElement("canvas"); cv.id = "fxNeige"; cv.className = "fx-noel"; cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    var dpr = Math.min(2, devicePixelRatio || 1), W, Hh;
    function taille(){ W = innerWidth; Hh = innerHeight; cv.width = W * dpr; cv.height = Hh * dpr; }
    taille(); addEventListener("resize", taille);
    var th = H.getAttribute("data-th"), S = SPR[th] || SPR.noel; IMG = S.img;
    F = []; for (var i = 0; i < S.n; i++){ var z = i % IMG.length, p = Math.min(2, z), bat = S.chauves && (S.vol ? S.vol.indexOf(z) >= 0 && (th !== "valentin" || i < 8) : z % 2 === 1); F.push({ x: Math.random() * W, y: Math.random() * Hh, z: z, v: [.35, .7, 1.15][p] * S.sens * (bat ? .25 : 1), bat: bat, vx: bat ? (Math.random() < .5 ? -1 : 1) * (.6 + Math.random() * .6) : 0, a: Math.random() * 6.28, r: bat || S.sens < 0 ? 0 : Math.random() * 6.28, vr: bat || S.sens < 0 ? 0 : (Math.random() - .5) * .02, o: [.45, .7, .9][p] }); }
    var g = cv.getContext("2d");
    function pas(){ g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      for (var i = 0; i < F.length; i++){ var f = F[i], im = IMG[f.z];
        if (!calme){ f.y += f.v; f.a += f.bat ? .09 : .012; f.r += f.vr; f.x += f.bat ? f.vx : Math.sin(f.a) * .35 * (Math.min(2, f.z) + 1); if (f.bat) f.y += Math.sin(f.a * .5) * .6;
          if (f.y > Hh + 20){ f.y = -20; f.x = Math.random() * W; } else if (f.y < -20){ f.y = Hh + 20; f.x = Math.random() * W; }
          if (f.x < -40) f.x = W + 30; else if (f.x > W + 40) f.x = -30; }
        g.save(); g.globalAlpha = S.scintille ? f.o * (.35 + .65 * Math.abs(Math.sin(f.a * 3))) : f.o; g.translate(f.x, f.y); g.rotate(f.r); if (f.bat){ g.scale(f.vx < 0 ? -1 : 1, .55 + .45 * Math.abs(Math.sin(f.a))); } g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); }
      if (!calme) raf = requestAnimationFrame(pas); }
    pas(); }
  function decorer(){
    if (!document.getElementById("fxNeige")) neige();
    if (H.getAttribute("data-th") !== "noel"){ accessoires(H.getAttribute("data-th")); return; }   /* Noël : neige, guirlandes, tuque (plus bas) */
    document.querySelectorAll("#vue .carte, #bBoutons > .hero").forEach(function(el){ if (!el.querySelector(":scope > .fx-cap")){ var c = document.createElement("div"); c.className = "fx-cap fx-noel"; c.setAttribute("aria-hidden", "true"); c.innerHTML = capSVG(); el.appendChild(c); } });
    /* guirlande du haut : js/fete.js (toutes les pages, tous les thèmes) */
    document.querySelectorAll("#vue .carte, #bBoutons > .hero").forEach(function(el){ if (!el.querySelector(":scope > .fx-guirl")){ var g2 = document.createElement("div"); g2.className = "fx-guirl fx-sous fx-noel"; g2.setAttribute("aria-hidden", "true"); g2.innerHTML = guirlande(400, 9, 24); el.appendChild(g2); } });
    var t = document.querySelector(".tete"); if (t && !t.querySelector(".fx-tuque")){ var q = document.createElement("div"); q.className = "fx-tuque fx-noel"; q.setAttribute("aria-hidden", "true");
      q.innerHTML = '<svg viewBox="0 0 34 30"><path d="M4 22 C8 8 18 2 27 5 C24 9 22 14 22 21Z" fill="#D0262B"/><path d="M27 5 C30 8 31 11 30 14" stroke="#D0262B" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="30" cy="15" r="3.6" fill="#fff"/><rect x="1.5" y="19" width="23" height="7" rx="3.5" fill="#fff"/></svg>'; t.appendChild(q); var im = t.querySelector("img"); if (im){ q.style.left = (im.offsetLeft + im.offsetWidth * .2) + "px"; q.style.top = (im.offsetTop - 20) + "px"; } }
  }
  /* 1er déc. (Jeremy : « pas juste des guirlandes sur Mon accès », « Halloween manque de spooky », « Cupidon », « lapin, œuf, chocolat ») :
     chaque fête a son chapeau sur le logo, un décor sur la carte d'accès et sur la tuile Magasin. Halloween : toile, araignée qui descend, brume, fantômes. */
  var ACC = {
    halloween: {
      chapeau: '<svg viewBox="0 0 40 34"><path d="M2 28q18-5 36 0q-18 6-36 0z" fill="#2a1838" stroke="#9B6BE0" stroke-width="1"/><path d="M10 27Q16 14 18 4q8 4 6 9q4 5 8 13z" fill="#2a1838" stroke="#9B6BE0" stroke-width="1"/><path d="M11 24.5q10-2.6 20 0l-.6 2.4q-9.6-2-18.8 0z" fill="#F07A1F"/><path d="M18 4q8 4 6 9" stroke="#3a2650" stroke-width="1" fill="none"/></svg>',
      carte: '<svg class="fx-toile" viewBox="0 0 90 90"><g stroke="rgba(230,220,255,.45)" stroke-width=".8" fill="none"><path d="M90 0L10 0M90 0L22 40M90 0L52 58M90 0L90 80M90 0L60 18"/><path d="M76 0q2 8 6 10q4 2 8 0M62 0q2 14 10 19q8 4 18 1M46 0q3 22 16 30q14 6 28 2M30 0q4 30 24 42q20 9 36 4M16 0q5 38 32 54q28 12 42 6"/></g></svg>'
        + '<div class="fx-araignee"><i></i><svg viewBox="0 0 24 22"><g stroke="#120a18" stroke-width="1.4" fill="none"><path d="M8 10q-5-4-7-1M8 12q-6-1-7 3M9 14q-4 3-5 7M16 10q5-4 7-1M16 12q6-1 7 3M15 14q4 3 5 7"/></g><ellipse cx="12" cy="12" rx="5" ry="6" fill="#120a18"/><circle cx="12" cy="6" r="3.4" fill="#120a18"/><circle cx="10.8" cy="5.6" r=".8" fill="#F07A1F"/><circle cx="13.2" cy="5.6" r=".8" fill="#F07A1F"/></svg></div>',
      tuile: '<svg class="fx-citrouille" viewBox="0 0 60 52"><path d="M30 10q2-8 8-9" stroke="#3d6b2a" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="19" cy="31" rx="15" ry="18" fill="#d9611a"/><ellipse cx="41" cy="31" rx="15" ry="18" fill="#d9611a"/><ellipse cx="30" cy="31" rx="12" ry="20" fill="#F07A1F"/><path d="M18 26l5-7 5 7zM32 26l5-7 5 7z" fill="#ffd35c"/><path d="M17 36q13 9 26 0l-3 1.6-3-2.4-3 2.4-3-2.4-3 2.4-3-2.4-3 2.4z" fill="#ffd35c"/></svg>' },
    valentin: {
      chapeau: '<svg viewBox="0 0 40 34"><path d="M20 30c-12-8-15-13-15-18a7.5 7.5 0 0 1 15-2a7.5 7.5 0 0 1 15 2c0 5-3 10-15 18z" fill="#E0245E" stroke="#fff" stroke-width="1.6"/><path d="M13 12q2-3 5-2" stroke="rgba(255,255,255,.7)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
      carte: '<svg class="fx-sceau" viewBox="0 0 80 80"><path d="M6 64L72 14" stroke="#c9975a" stroke-width="2.4"/><path d="M72 14l-9 .8 4.6 6.4z" fill="#c9975a"/><path d="M6 64l-4-7M10 61l-4-7M14 58l-4-7" stroke="#ff8fb0" stroke-width="2"/><path d="M40 62c-14-9-18-15-18-20a8.6 8.6 0 0 1 18-2.4a8.6 8.6 0 0 1 18 2.4c0 5-4 11-18 20z" fill="#E0245E"/><path d="M31 42q2-4 6-3" stroke="rgba(255,255,255,.6)" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
      tuile: '<svg class="fx-lettre" viewBox="0 0 64 46"><rect x="3" y="6" width="58" height="36" rx="4" fill="#fff4f7"/><path d="M3 9l29 20 29-20" stroke="#f3b6c8" stroke-width="2" fill="none"/><path d="M32 33c-5-3.4-6.4-5.6-6.4-7.4a3.2 3.2 0 0 1 6.4-.9a3.2 3.2 0 0 1 6.4.9c0 1.8-1.4 4-6.4 7.4z" fill="#E0245E"/></svg>' },
    patrick: {
      chapeau: '<svg viewBox="0 0 40 34"><path d="M3 28h34l-3 3H6z" fill="#0e5a33"/><path d="M10 28l2-22h16l2 22z" fill="#1E9E5A"/><rect x="10.6" y="20" width="18.8" height="4.4" fill="#1a1a1a"/><rect x="17" y="19.2" width="6" height="6" rx="1" fill="none" stroke="#E8B04A" stroke-width="1.8"/></svg>',
      carte: '<svg class="fx-arcenciel" viewBox="0 0 120 70"><g fill="none" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M8 66a52 52 0 0 1 104 0" stroke="#e5484d"/><path d="M14 66a46 46 0 0 1 92 0" stroke="#f5a524"/><path d="M20 66a40 40 0 0 1 80 0" stroke="#f5d742"/><path d="M26 66a34 34 0 0 1 68 0" stroke="#3ecf6e"/><path d="M32 66a28 28 0 0 1 56 0" stroke="#3b82f6"/><path d="M38 66a22 22 0 0 1 44 0" stroke="#8b5cf6"/></g></svg>',
      tuile: '<svg class="fx-marmite" viewBox="0 0 64 52"><g fill="#E8B04A" stroke="#a87a1e" stroke-width="1"><circle cx="20" cy="14" r="6"/><circle cx="32" cy="10" r="6"/><circle cx="44" cy="14" r="6"/><circle cx="26" cy="18" r="6"/><circle cx="38" cy="18" r="6"/></g><path d="M8 22h48q0 26-24 26T8 22z" fill="#1a1a1a"/><rect x="5" y="19" width="54" height="6" rx="3" fill="#2a2a2a"/></svg>' },
    or: {
      chapeau: '<svg viewBox="0 0 40 34"><defs><linearGradient id="fxOrG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".45" stop-color="#e8bb4a"/><stop offset="1" stop-color="#9c7020"/></linearGradient></defs><path d="M5 28L3 9l9 8 8-14 8 14 9-8-2 19z" fill="url(#fxOrG)" stroke="#7a5a14" stroke-width=".8"/><rect x="5" y="26" width="30" height="5" rx="1.4" fill="url(#fxOrG)" stroke="#7a5a14" stroke-width=".8"/><circle cx="20" cy="17" r="2.4" fill="#e0245e"/><circle cx="11" cy="21" r="1.6" fill="#3b82f6"/><circle cx="29" cy="21" r="1.6" fill="#1E9E5A"/><circle cx="3" cy="9" r="1.6" fill="#fff3cf"/><circle cx="20" cy="3" r="1.8" fill="#fff3cf"/><circle cx="37" cy="9" r="1.6" fill="#fff3cf"/></svg>',
      carte: '<svg viewBox="0 0 128 34"><defs><linearGradient id="fxOrR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c7020"/><stop offset=".3" stop-color="#ffe9a8"/><stop offset=".6" stop-color="#e8bb4a"/><stop offset="1" stop-color="#b8862a"/></linearGradient></defs><path d="M6 4h116l-8 13 8 13H6z" fill="url(#fxOrR)"/><path d="M6 30l6 4V30z" fill="#5a400c"/><text x="62" y="21.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="800" letter-spacing="1.4" fill="#1a1306">ÉLÈVE DU MOIS</text></svg>',
      tuile: '<svg viewBox="0 0 50 46"><defs><linearGradient id="fxOrD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfe9ff"/><stop offset="1" stop-color="#8fc4f0"/></linearGradient></defs><path d="M10 4h30l9 11-24 29L1 15z" fill="url(#fxOrD)" stroke="#fff" stroke-width="1"/><path d="M1 15h48M10 4l7 11 8-11 8 11 7-11M17 15l8 29 8-29" stroke="rgba(80,130,180,.45)" stroke-width="1" fill="none"/></svg>' },
    paques: {
      chapeau: '<svg viewBox="0 0 40 34"><g stroke="#cfc8be" stroke-width="1"><ellipse cx="13" cy="15" rx="5" ry="14" transform="rotate(-12 13 15)" fill="#f4f1ec"/><ellipse cx="27" cy="15" rx="5" ry="14" transform="rotate(12 27 15)" fill="#f4f1ec"/></g><ellipse cx="13" cy="16" rx="2.4" ry="10" transform="rotate(-12 13 16)" fill="#ffb8c9"/><ellipse cx="27" cy="16" rx="2.4" ry="10" transform="rotate(12 27 16)" fill="#ffb8c9"/></svg>',
      carte: '<svg class="fx-nid" viewBox="0 0 110 54"><path d="M2 52q6-14 14-10q4-12 12-6q6-12 14-4q6-10 14-2q8-10 14 0q8-8 12 4q8-6 12 6q8-2 14 12z" fill="#7cc576"/><ellipse cx="30" cy="38" rx="9" ry="12" fill="#a98be6"/><path d="M21 37q4.5-3 9 0t9 0" stroke="#fff" stroke-width="2" fill="none"/><ellipse cx="54" cy="36" rx="10" ry="13" fill="#6b3a1e"/><path d="M49 28q3-3 7-1" stroke="#9a5a33" stroke-width="1.8" fill="none"/><ellipse cx="78" cy="39" rx="9" ry="11.5" fill="#f5c542"/><path d="M69 40h18" stroke="#ff8fab" stroke-width="2.4"/><path d="M2 52q30-8 54-6t52 6z" fill="#5fb05a"/></svg>',
      tuile: '<svg class="fx-lapin" viewBox="0 0 60 64"><g fill="#6b3a1e"><ellipse cx="22" cy="14" rx="5" ry="13" transform="rotate(-10 22 14)"/><ellipse cx="38" cy="14" rx="5" ry="13" transform="rotate(10 38 14)"/><circle cx="30" cy="30" r="12"/><ellipse cx="30" cy="52" rx="17" ry="13"/></g><path d="M24 28h.1M36 28h.1" stroke="#2a160a" stroke-width="3" stroke-linecap="round"/><path d="M14 46q16 6 32 0v6q-16 6-32 0z" fill="#ffb8c9"/><path d="M22 10q-1 6 0 10" stroke="#8a5030" stroke-width="2" fill="none"/></svg>' }
  };
  function poser(el, cls, html){ if (!el || el.querySelector(":scope > ." + cls)) return; var d = document.createElement("div"); d.className = cls + " fx-noel"; d.setAttribute("aria-hidden", "true"); d.innerHTML = html; el.appendChild(d); return d; }
  function accessoires(th){ var A = ACC[th]; if (!A) return;
    H.classList.add("fx-on");
    var t = document.querySelector(".tete"); var q = poser(t, "fx-tuque", A.chapeau);
    if (q){ q.classList.add("fx-ch-" + th); var im = t.querySelector("img"); if (im){ q.style.left = (im.offsetLeft + im.offsetWidth * .12) + "px"; q.style.top = (im.offsetTop - 22) + "px"; } }
    poser(document.querySelector("#vue .carte"), "fx-deco fx-deco-" + th, A.carte);
    poser(document.querySelector("#bBoutons > .hero"), "fx-tuile fx-tuile-" + th, A.tuile);
    if (th === "halloween" && !document.getElementById("fxBrume")){ var b = document.createElement("div"); b.id = "fxBrume"; b.className = "fx-noel"; b.setAttribute("aria-hidden", "true"); document.body.appendChild(b); }
  }
  function retirer(){ cancelAnimationFrame(raf); raf = 0; H.classList.remove("fx-on"); document.querySelectorAll(".fx-noel").forEach(function(e){ e.remove(); }); }
  var actif = null;
  function verifier(){ var th = H.getAttribute("data-th"); if (actif && actif !== th){ retirer(); } actif = FETES.indexOf(th) >= 0 ? th : null; if (actif) decorer(); else if (document.querySelector(".fx-noel")) retirer(); }
  function go(){ verifier(); new MutationObserver(verifier).observe(H, { attributes: true, attributeFilter: ["data-th"] });
    var bb = document.getElementById("bBoutons"); if (bb) new MutationObserver(verifier).observe(bb, { childList: true });
    var v = document.getElementById("vue"); if (v) new MutationObserver(verifier).observe(v, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("visibilitychange", function(){ if (document.hidden){ cancelAnimationFrame(raf); raf = 0; } else if (cv && !raf && !calme && actif){ actif = null; retirer(); verifier(); } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
