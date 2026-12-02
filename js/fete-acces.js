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
  var IMG = [flocon(4), flocon(7), flocon(11)];
  /* petites guirlandes de lumières (même dessin que la page principale, js/fete.js) */
  function guirlande(W, n, h){ var C = ["#D0262B", "#E8B04A", "#2E9E5B", "#F2EFEA"], fil = "", b = "";
    for (var i = 0; i <= n; i++){ var x = i * W / n, y = 1 + (i % 2 ? 3 : 0); fil += (i ? " Q" + (x - W / n / 2) + " " + (y + 10) + " " : "M") + x + " " + y;
      if (i < n){ var bx = x + W / n / 2, by = 7.5; b += '<g class="lm" style="animation-delay:' + (i % 4) * .7 + 's"><rect x="' + (bx - 1.8) + '" y="' + by + '" width="3.6" height="3.4" rx=".8" fill="#2a2f35"/><ellipse cx="' + bx + '" cy="' + (by + 8) + '" rx="3.6" ry="5.2" fill="' + C[i % 4] + '" style="color:' + C[i % 4] + '"/></g>'; } }
    return '<svg viewBox="0 0 ' + W + ' ' + h + '" preserveAspectRatio="xMidYMin slice"><path d="' + fil + '" fill="none" stroke="#2a2f35" stroke-width="1.6"/>' + b + '</svg>'; }
  function neige(){ cv = document.createElement("canvas"); cv.id = "fxNeige"; cv.className = "fx-noel"; cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    var dpr = Math.min(2, devicePixelRatio || 1), W, Hh;
    function taille(){ W = innerWidth; Hh = innerHeight; cv.width = W * dpr; cv.height = Hh * dpr; }
    taille(); addEventListener("resize", taille);
    F = []; for (var i = 0; i < 46; i++){ var z = i % 3; F.push({ x: Math.random() * W, y: Math.random() * Hh, z: z, v: [.35, .7, 1.15][z], a: Math.random() * 6.28, r: Math.random() * 6.28, vr: (Math.random() - .5) * .02, o: [.45, .7, .9][z] }); }
    var g = cv.getContext("2d");
    function pas(){ g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
      for (var i = 0; i < F.length; i++){ var f = F[i], im = IMG[f.z];
        if (!calme){ f.y += f.v; f.a += .012; f.r += f.vr; f.x += Math.sin(f.a) * .35 * (f.z + 1); if (f.y > Hh + 12){ f.y = -12; f.x = Math.random() * W; } }
        g.save(); g.globalAlpha = f.o; g.translate(f.x, f.y); g.rotate(f.r); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore(); }
      if (!calme) raf = requestAnimationFrame(pas); }
    pas(); }
  function decorer(){
    if (!document.getElementById("fxNeige")) neige();
    document.querySelectorAll("#vue .carte, #bBoutons > .hero").forEach(function(el){ if (!el.querySelector(":scope > .fx-cap")){ var c = document.createElement("div"); c.className = "fx-cap fx-noel"; c.setAttribute("aria-hidden", "true"); c.innerHTML = capSVG(); el.appendChild(c); } });
    /* guirlande du haut : js/fete.js (toutes les pages, tous les thèmes) */
    document.querySelectorAll("#vue .carte, #bBoutons > .hero").forEach(function(el){ if (!el.querySelector(":scope > .fx-guirl")){ var g2 = document.createElement("div"); g2.className = "fx-guirl fx-sous fx-noel"; g2.setAttribute("aria-hidden", "true"); g2.innerHTML = guirlande(400, 9, 24); el.appendChild(g2); } });
    var t = document.querySelector(".tete"); if (t && !t.querySelector(".fx-tuque")){ var q = document.createElement("div"); q.className = "fx-tuque fx-noel"; q.setAttribute("aria-hidden", "true");
      q.innerHTML = '<svg viewBox="0 0 34 30"><path d="M4 22 C8 8 18 2 27 5 C24 9 22 14 22 21Z" fill="#D0262B"/><path d="M27 5 C30 8 31 11 30 14" stroke="#D0262B" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="30" cy="15" r="3.6" fill="#fff"/><rect x="1.5" y="19" width="23" height="7" rx="3.5" fill="#fff"/></svg>'; t.appendChild(q); var im = t.querySelector("img"); if (im){ q.style.left = (im.offsetLeft + im.offsetWidth * .2) + "px"; q.style.top = (im.offsetTop - 20) + "px"; } }
  }
  function retirer(){ cancelAnimationFrame(raf); raf = 0; document.querySelectorAll(".fx-noel").forEach(function(e){ e.remove(); }); }
  function verifier(){ if (H.getAttribute("data-th") === "noel") decorer(); else if (document.querySelector(".fx-noel")) retirer(); }
  function go(){ verifier(); new MutationObserver(verifier).observe(H, { attributes: true, attributeFilter: ["data-th"] });
    var bb = document.getElementById("bBoutons"); if (bb) new MutationObserver(verifier).observe(bb, { childList: true });
    var v = document.getElementById("vue"); if (v) new MutationObserver(verifier).observe(v, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("visibilitychange", function(){ if (document.hidden){ cancelAnimationFrame(raf); raf = 0; } else if (cv && !raf && !calme && H.getAttribute("data-th") === "noel"){ retirer(); verifier(); } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
