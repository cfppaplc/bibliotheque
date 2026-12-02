/* © 2026 Jérémy Raymond. Métier+ — petite touche de fête sur la page principale (1er déc. 2026; Jeremy : « une petite touche de fête sur la page principale »).
   Noël : du 25 novembre au 6 janvier, une guirlande de lumières en haut de chaque page du site (1er déc. : « partout sur le site »; cachée dans le lecteur de livres). Décorative seulement (aria-hidden, aucun clic).
   Au TNI (écran tactile large) et en mouvement réduit : lumières immobiles (pas d'animation continue). */
(function(){
  var d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate();
  if (!(md >= 1125 || md <= 106)) return;
  try { if (localStorage.getItem("mpFete") === "0") return; } catch(e){}
  function poser(){
    if (document.getElementById("mpGuirlande")) return;
    var C = ["#D0262B", "#E8B04A", "#2E9E5B", "#F2EFEA"], W = 1600, n = 34, fil = "", b = "";
    for (var i = 0; i <= n; i++){ var x = i * W / n, y = 1 + (i % 2 ? 3 : 0); fil += (i ? " Q" + (x - W / n / 2) + " " + (y + 10) + " " : "M") + x + " " + y;
      if (i < n){ var bx = x + W / n / 2, by = 7.5; b += '<g class="lm" style="animation-delay:' + (i % 4) * .7 + 's"><rect x="' + (bx - 1.8) + '" y="' + by + '" width="3.6" height="3.4" rx=".8" fill="#3a3f47"/><ellipse cx="' + bx + '" cy="' + (by + 8) + '" rx="3.6" ry="5.2" fill="' + C[i % 4] + '"/></g>'; } }
    var e = document.createElement("div"); e.id = "mpGuirlande"; e.setAttribute("aria-hidden", "true");
    e.innerHTML = '<svg viewBox="0 0 ' + W + ' 24" preserveAspectRatio="xMidYMin slice"><path d="' + fil + '" fill="none" stroke="#3a3f47" stroke-width="1.6"/>' + b + '</svg>';
    document.body.appendChild(e);
    var s = document.createElement("style");
    s.textContent = "#mpGuirlande{position:fixed;left:0;right:0;top:0;height:24px;pointer-events:none;z-index:60;overflow:hidden}#mpGuirlande svg{width:100%;height:24px;display:block}"
      + "#mpGuirlande .lm ellipse{filter:drop-shadow(0 0 3px currentColor)}#mpGuirlande .lm{animation:mpLum 2.8s ease-in-out infinite}"
      + "@keyframes mpLum{50%{opacity:.45}}@media (prefers-reduced-motion:reduce),(any-pointer:coarse) and (min-width:601px){#mpGuirlande .lm{animation:none}}"
      + "@media print{#mpGuirlande{display:none}}body:has(.reader.open) #mpGuirlande{display:none}";
    document.head.appendChild(s);
  }
  if (document.body) poser(); else document.addEventListener("DOMContentLoaded", poser);
})();
