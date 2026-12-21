/* © 2026 Jérémy Raymond. Métier+ — thème des pages élèves (1er déc. 2026; Jeremy : « l'élève pourrait avoir le choix en blanc, foncé et un mode Milwaukee »).
   Chargé tôt dans <head> (pas de flash). localStorage.mpTheme = "clair" | "fonce" | "milwaukee" → <html data-th="…">. Styles : css/theme-eleve.css.
   Logo Milwaukee : fourni par Jeremy, utilisation approuvée par Milwaukee (img/marques/). */
(function(){
  /* 1er déc. (Jeremy : « un thème qui respecte la fête, 30 jours avant ») : Noël offert du 25 novembre au 6 janvier */
  /* 1er déc. (suite) : Halloween, Saint-Valentin, Saint-Patrick et Pâques (date de Pâques calculée). Une seule fête à la fois.
     Essai : localStorage.mpFeteEssai = "halloween" (etc.) force la fête sur cet appareil. Même calcul dans js/fete.js. */
  window.mpFeteDe = function(d){
    var md = (d.getMonth() + 1) * 100 + d.getDate(), y = d.getFullYear();
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, e = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30,
        l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - e - (c % 4)) % 7, m = Math.floor((a + 11 * e + 22 * l) / 451),
        P = new Date(y, Math.floor((e + l - 7 * m + 114) / 31) - 1, ((e + l - 7 * m + 114) % 31) + 1), j = Math.round((new Date(y, d.getMonth(), d.getDate()) - P) / 864e5);
    if (md >= 1130 || md <= 106) return "noel";   /* 2 déc. (Jeremy) : Noël 25 j, Halloween 15, Pâques 14, Valentin 10, Patrick 7 */
    if (md >= 1016 && md <= 1101) return "halloween";
    if (md >= 204 && md <= 214) return "valentin";
    if (md >= 310 && md <= 317) return "patrick";
    if (j >= -14 && j <= 1 && md > 317) return "paques";
    return null; };
  var d = new Date(), essai = null; try { essai = localStorage.getItem("mpFeteEssai"); } catch(e){}
  window.mpFete = essai || window.mpFeteDe(d); window.mpFeteNoel = window.mpFete === "noel";
  var FETES = ["noel", "halloween", "valentin", "patrick", "paques"];
  /* 1er déc. (Jeremy : « édition Or pour l'élève du mois », débloquée par un code) : localStorage.mpOr = "AAAA-MM" (mois du code). Valide ce mois-là seulement. */
  var mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); window.mpOrOk = false; try { window.mpOrOk = localStorage.getItem("mpOr") === mois; } catch(e){}
  var T = ["clair", "fonce", "milwaukee", "dewalt", "rose", "or"].concat(FETES), t = "clair";
  function horsFete(n){ return (FETES.indexOf(n) >= 0 && n !== window.mpFete) || (n === "or" && !window.mpOrOk); }
  if (/[?&]mode=(prof|magasin|codes)\b/.test(location.search)) { window.mpTheme = function(){ return "clair"; }; window.mpThemeActuel = function(){ return "clair"; }; return; }   /* pages des enseignants et du comptoir : toujours clair */
  try { t = localStorage.getItem("mpTheme") || "clair"; } catch(e){}
  if (T.indexOf(t) < 0 || horsFete(t)) t = "clair";
  try { var ok = JSON.parse(localStorage.getItem("mpThemesOk") || "null"); if (ok && t !== "or" && ok.indexOf(t) < 0) t = "clair"; } catch(e){}   /* thèmes permis par l'enseignant pour le groupe */
  document.documentElement.setAttribute("data-th", t);
  var m = document.querySelector('meta[name="theme-color"]'); var CM = { clair:"#f2f4f8", fonce:"#0f1522", milwaukee:"#121212", dewalt:"#111111", rose:"#fff5f9", noel:"#0d2419", halloween:"#120c1a", valentin:"#1a0a12", patrick:"#071d16", paques:"#fbf8ff", or:"#0d0b07" }; if (m && t !== "clair") m.setAttribute("content", CM[t]);
  window.mpTheme = function(n){ if (T.indexOf(n) < 0 || horsFete(n)) return t; t = n; try { localStorage.setItem("mpTheme", n); } catch(e){}
    document.documentElement.setAttribute("data-th", n); var mm = document.querySelector('meta[name="theme-color"]'); if (mm) mm.setAttribute("content", CM[n]); return n; };
  window.mpThemeActuel = function(){ return t; };
})();
