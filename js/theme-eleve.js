/* © 2026 Jérémy Raymond. Métier+ — thème des pages élèves (1er déc. 2026; Jeremy : « l'élève pourrait avoir le choix en blanc, foncé et un mode Milwaukee »).
   Chargé tôt dans <head> (pas de flash). localStorage.mpTheme = "clair" | "fonce" | "milwaukee" → <html data-th="…">. Styles : css/theme-eleve.css.
   Logo Milwaukee : fourni par Jeremy, utilisation approuvée par Milwaukee (img/marques/). */
(function(){
  /* 1er déc. (Jeremy : « un thème qui respecte la fête, 30 jours avant ») : Noël offert du 25 novembre au 6 janvier */
  var d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate(); window.mpFeteNoel = md >= 1125 || md <= 106;
  var T = ["clair", "fonce", "milwaukee", "rose", "noel"], t = "clair";
  if (/[?&]mode=(prof|magasin|codes)\b/.test(location.search)) { window.mpTheme = function(){ return "clair"; }; window.mpThemeActuel = function(){ return "clair"; }; return; }   /* pages des enseignants et du comptoir : toujours clair */
  try { t = localStorage.getItem("mpTheme") || "clair"; } catch(e){}
  if (T.indexOf(t) < 0 || (t === "noel" && !window.mpFeteNoel)) t = "clair";
  try { var ok = JSON.parse(localStorage.getItem("mpThemesOk") || "null"); if (ok && ok.indexOf(t) < 0) t = "clair"; } catch(e){}   /* thèmes permis par l'enseignant pour le groupe */
  document.documentElement.setAttribute("data-th", t);
  var m = document.querySelector('meta[name="theme-color"]'); var CM = { clair:"#f2f4f8", fonce:"#0f1522", milwaukee:"#121212", rose:"#fff5f9", noel:"#0d2419" }; if (m && t !== "clair") m.setAttribute("content", CM[t]);
  window.mpTheme = function(n){ if (T.indexOf(n) < 0 || (n === "noel" && !window.mpFeteNoel)) return t; t = n; try { localStorage.setItem("mpTheme", n); } catch(e){}
    document.documentElement.setAttribute("data-th", n); var mm = document.querySelector('meta[name="theme-color"]'); if (mm) mm.setAttribute("content", CM[n]); return n; };
  window.mpThemeActuel = function(){ return t; };
})();
