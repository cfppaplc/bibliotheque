/* © 2026 Jérémy Raymond. Métier+ — touche de fête en haut de chaque page du site (1er déc. 2026; Jeremy : « une petite touche de fête »,
   « les mêmes guirlandes partout sur le site », « prépare les autres fêtes »).
   Noël (25 nov.–6 janv.) : lumières. Halloween (octobre) : citrouilles et chauves-souris. Saint-Valentin (15 janv.–14 févr.) : cœurs et flèches de Cupidon.
   Saint-Patrick (1er–17 mars) : trèfles. Pâques (3 semaines avant, date calculée) : lapins, œufs décorés et œufs en chocolat. Même calcul que js/theme-eleve.js.
   Décoratif (aria-hidden, aucun clic). Au TNI et en mouvement réduit : immobile. Caché dans le lecteur de livres et à l'impression.
   Essai sur un appareil : localStorage.mpFeteEssai = "halloween" (etc.). localStorage.mpFete = "0" : aucune décoration. */
(function(){
  function feteDe(d){
    var md = (d.getMonth() + 1) * 100 + d.getDate(), y = d.getFullYear();
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, e = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30,
        l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - e - (c % 4)) % 7, m = Math.floor((a + 11 * e + 22 * l) / 451),
        P = new Date(y, Math.floor((e + l - 7 * m + 114) / 31) - 1, ((e + l - 7 * m + 114) % 31) + 1), j = Math.round((new Date(y, d.getMonth(), d.getDate()) - P) / 864e5);
    if (md >= 1130 || md <= 106) return "noel";   /* 2 déc. (Jeremy) : Noël 25 j, Halloween 15, Pâques 14, Valentin 10, Patrick 7 */
    if (md >= 1016 && md <= 1101) return "halloween";
    if (md >= 204 && md <= 214) return "valentin";
    if (md >= 310 && md <= 317) return "patrick";
    if (j >= -14 && j <= 1 && md > 317) return "paques";
    return null; }
  var f = null; try { if (localStorage.getItem("mpFete") === "0") return; if (window.top !== window) return;   /* 3 déc. (Jeremy : « finish ») : pas de guirlande dans une page intégrée (Portail dans Administration) */ f = localStorage.getItem("mpFeteEssai"); } catch(e){}
  f = f || (window.mpFeteDe ? window.mpFeteDe(new Date()) : feteDe(new Date()));
  if (!f) return;
  var COUL = { noel:["#D0262B", "#E8B04A", "#2E9E5B", "#F2EFEA"], halloween:["#F07A1F", "#9B6BE0", "#7ED957", "#F07A1F"], valentin:["#E0245E", "#ff8fb0", "#ff4d7d", "#c2185b"],
               patrick:["#1E9E5A", "#E8B04A", "#4fd88c", "#0f7a43"], paques:["#c9b4f2", "#a8e6cf", "#ffe08a", "#ffb8c9"] }[f];
  function motif(k, bx, by, c){
    if (f === "valentin" && k % 4 === 2) return '<path d="M' + (bx - 9) + ' ' + (by + 10) + 'L' + (bx + 9) + ' ' + (by + 2) + '" stroke="#b07a3a" stroke-width="1.2"/><path d="M' + (bx + 9) + ' ' + (by + 2) + 'l-3 .2 1.6 2.2z" fill="#b07a3a"/><path d="M' + (bx - 9) + ' ' + (by + 10) + 'l-1.6-2.4M' + (bx - 8) + ' ' + (by + 9.6) + 'l-1.6-2.4" stroke="#ff8fb0" stroke-width="1.2"/><path d="M' + bx + ' ' + (by + 13) + 'c-6-4.2-7.6-6.6-7.6-9a3.8 3.8 0 0 1 7.6-1a3.8 3.8 0 0 1 7.6 1c0 2.4-1.6 4.8-7.6 9z" fill="#E0245E"/>';   /* cœur percé de la flèche de Cupidon */
    if (f === "valentin") return '<path d="M' + bx + ' ' + (by + 13) + 'c-6-4.2-7.6-6.6-7.6-9a3.8 3.8 0 0 1 7.6-1a3.8 3.8 0 0 1 7.6 1c0 2.4-1.6 4.8-7.6 9z" fill="' + c + '"/>';
    if (f === "patrick"){ var t = ""; for (var q = 0; q < 3; q++){ var an = q * 2.094 - 1.571, x = bx + Math.cos(an) * 3.4, y = by + 7 + Math.sin(an) * 3.4; t += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.3" fill="' + c + '"/>'; }
      return t + '<path d="M' + bx + ' ' + (by + 8) + 'q1 4 3 6" stroke="' + c + '" stroke-width="1.3" fill="none"/>'; }
    if (f === "halloween"){ if (k % 2) return '<path d="M' + bx + ' ' + (by + 3) + 'q-3-1-7-0q2 2 1 5q3-1 6 2q3-3 6-2q-1-3 1-5q-4-1-7 0z" fill="#7a55b5"/>';   /* chauve-souris */
      return '<path d="M' + bx + ' ' + by + 'q1-3 3-3" stroke="#3d6b2a" stroke-width="1.6" fill="none"/><ellipse cx="' + (bx - 2.6) + '" cy="' + (by + 7.5) + '" rx="4" ry="5" fill="#E8661A"/><ellipse cx="' + (bx + 2.6) + '" cy="' + (by + 7.5) + '" rx="4" ry="5" fill="#E8661A"/><ellipse cx="' + bx + '" cy="' + (by + 7.5) + '" rx="3.4" ry="5.4" fill="#F7882E"/>'
        + '<path d="M' + (bx - 3.6) + ' ' + (by + 6.6) + 'l1.4-2l1.4 2zM' + (bx + .8) + ' ' + (by + 6.6) + 'l1.4-2l1.4 2zM' + (bx - 3) + ' ' + (by + 9.4) + 'q3 2 6 0l-1 .4-1-.6-1 .6-1-.6-1 .6z" fill="#2b1500"/>'; }   /* citrouille */
    if (f === "paques"){ var m = k % 3;   /* 1er déc. (Jeremy : « Pâques : lapin, œuf, chocolat ») */
      if (m === 1) return '<path d="M' + (bx - 3) + ' ' + (by + 1) + 'q-2-7 0-9q2 2 1.6 9zM' + (bx + 3) + ' ' + (by + 1) + 'q2-7 0-9q-2 2-1.6 9z" fill="#f4f1ec" stroke="#cfc8be" stroke-width=".6"/><path d="M' + (bx - 2.6) + ' ' + by + 'q-1-5 0-6.4M' + (bx + 2.6) + ' ' + by + 'q1-5 0-6.4" stroke="#ffb8c9" stroke-width="1.2" fill="none"/><circle cx="' + bx + '" cy="' + (by + 5) + '" r="5" fill="#f4f1ec" stroke="#cfc8be" stroke-width=".6"/><circle cx="' + (bx - 1.8) + '" cy="' + (by + 4.4) + '" r=".8" fill="#3a2a20"/><circle cx="' + (bx + 1.8) + '" cy="' + (by + 4.4) + '" r=".8" fill="#3a2a20"/><circle cx="' + bx + '" cy="' + (by + 6.2) + '" r=".9" fill="#ff8fab"/>';   /* lapin */
      if (m === 2) return '<ellipse cx="' + bx + '" cy="' + (by + 7) + '" rx="4.4" ry="5.8" fill="#6b3a1e"/><path d="M' + (bx - 2) + ' ' + (by + 3.6) + 'q1.4-1.6 3-.4" stroke="#9a5a33" stroke-width="1.1" fill="none"/>';   /* œuf en chocolat */
      return '<ellipse cx="' + bx + '" cy="' + (by + 7) + '" rx="4.4" ry="5.8" fill="' + c + '"/><path d="M' + (bx - 4.2) + ' ' + (by + 6) + 'q2.1-1.6 4.2 0t4.2 0" stroke="#fff" stroke-width="1.2" fill="none"/><path d="M' + (bx - 4) + ' ' + (by + 9) + 'h8" stroke="#8A63D2" stroke-width="1" opacity=".6"/>'; }   /* œuf décoré */
    return '<rect x="' + (bx - 1.8) + '" y="' + by + '" width="3.6" height="3.4" rx=".8" fill="#3a3f47"/><ellipse cx="' + bx + '" cy="' + (by + 8) + '" rx="3.6" ry="5.2" fill="' + c + '" style="color:' + c + '"/>'; }
  function poser(){
    if (document.getElementById("mpGuirlande")) return;
    var W = 1600, n = 34, fil = "", b = "", sag = 10;
    for (var i = 0; i <= n; i++){ var x = i * W / n, y = 1 + (i % 2 ? 3 : 0); fil += (i ? " Q" + (x - W / n / 2) + " " + (y + sag) + " " : "M") + x + " " + y;
      if (i < n){ var bx = x + W / n / 2; b += '<g class="lm" style="animation-delay:' + (i % 4) * .7 + 's">' + motif(i, bx, 7.5, COUL[i % 4]) + '</g>'; } }
    var e = document.createElement("div"); e.id = "mpGuirlande"; e.className = "fg-" + f; e.setAttribute("aria-hidden", "true");
    e.innerHTML = '<svg viewBox="0 0 ' + W + ' 24" preserveAspectRatio="xMidYMin slice"><path d="' + fil + '" fill="none" stroke="#3a3f47" stroke-width="1.6"/>' + b + '</svg>';
    document.body.appendChild(e);
    var s = document.createElement("style");
    s.textContent = "#mpGuirlande{position:fixed;left:0;right:0;top:0;height:24px;pointer-events:none;z-index:60;overflow:hidden}#mpGuirlande svg{width:100%;height:24px;display:block}"
      + "#mpGuirlande.fg-noel ellipse{filter:drop-shadow(0 0 3px currentColor)}#mpGuirlande .lm{animation:mpLum 2.8s ease-in-out infinite}"
      + "#mpGuirlande.fg-paques .lm,#mpGuirlande.fg-patrick .lm,#mpGuirlande.fg-halloween .lm{animation:none}"
      + "@keyframes mpLum{50%{opacity:.45}}@media (prefers-reduced-motion:reduce),(any-pointer:coarse) and (min-width:601px){#mpGuirlande .lm{animation:none}}"
      + "@media print{#mpGuirlande{display:none}}body:has(.reader.open) #mpGuirlande{display:none}";
    document.head.appendChild(s);
  }
  if (document.body) poser(); else document.addEventListener("DOMContentLoaded", poser);
})();
