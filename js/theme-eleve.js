/* © 2026 Jérémy Raymond. Métier+ — thème des pages élèves (1er déc. 2026; Jeremy : « l'élève pourrait avoir le choix en blanc, foncé et un mode Milwaukee »).
   Chargé tôt dans <head> (pas de flash). localStorage.mpTheme = "clair" | "fonce" | "milwaukee" → <html data-th="…">. Styles : css/theme-eleve.css.
   Logo Milwaukee : fourni par Jeremy, utilisation approuvée par Milwaukee (img/marques/). */
(function(){
  var T = ["clair", "fonce", "milwaukee"], t = "clair";
  if (/[?&]mode=(prof|magasin|codes)\b/.test(location.search)) { window.mpTheme = function(){ return "clair"; }; window.mpThemeActuel = function(){ return "clair"; }; return; }   /* pages des enseignants et du comptoir : toujours clair */
  try { t = localStorage.getItem("mpTheme") || "clair"; } catch(e){}
  if (T.indexOf(t) < 0) t = "clair";
  document.documentElement.setAttribute("data-th", t);
  var m = document.querySelector('meta[name="theme-color"]'); if (m && t !== "clair") m.setAttribute("content", t === "milwaukee" ? "#121212" : "#0f1522");
  window.mpTheme = function(n){ if (T.indexOf(n) < 0) return t; t = n; try { localStorage.setItem("mpTheme", n); } catch(e){}
    document.documentElement.setAttribute("data-th", n); var mm = document.querySelector('meta[name="theme-color"]'); if (mm) mm.setAttribute("content", n === "milwaukee" ? "#121212" : n === "fonce" ? "#0f1522" : "#f2f4f8"); return n; };
  window.mpThemeActuel = function(){ return t; };
})();
