/* © 2026 Jérémy Raymond. Tous droits réservés.
   Navigateur trop ancien (ex. télé Samsung Tizen 3, Chrome 47) : au lieu d'une page cassée, un message clair.
   Écrit en JavaScript de 2009 (ES5) exprès : il doit fonctionner dans les vieux navigateurs. Chargé en premier dans le <head>. */
(function(){
  var vieux = false;
  try { new Function("var a={};async function f(){await 1};return a?.b ?? 1"); } catch (e) { vieux = true; }
  if (!vieux) return;
  var h = document.documentElement;
  h.className += " vieux-nav";
  var st = document.createElement("style");
  /* 28 nov. (refonte) : mêmes couleurs que la nouvelle coquille, écrites en dur (pas de variables CSS : vieux navigateurs) */
  var POL = '"DM Sans","Segoe UI",Roboto,Arial,sans-serif';
  st.textContent = "html.vieux-nav body>*:not(#vieuxMsg){display:none!important}"
    + "html.vieux-nav,html.vieux-nav body{visibility:visible!important;background:#111827!important;margin:0;height:100%}"
    + "#vieuxMsg{font-family:" + POL + ";color:#f1f4fa;max-width:900px;margin:5vh auto;padding:40px 52px;line-height:1.45;background:#1a2438;border:1px solid #26324a;border-radius:28px;-webkit-box-sizing:border-box;box-sizing:border-box}"
    + "#vieuxMsg img{height:46px;display:block;margin-bottom:34px}"
    + "#vieuxMsg h1{font-size:42px;margin:0 0 18px;color:#f1f4fa;letter-spacing:-.5px}"
    + "#vieuxMsg p{font-size:24px;margin:0 0 16px;color:#b0bccf}"
    + "#vieuxMsg ul{font-size:24px;margin:10px 0 26px;padding-left:30px;color:#b0bccf}#vieuxMsg li{margin-bottom:10px}"
    + "#vieuxMsg b{color:#f1f4fa}#vieuxMsg small{display:block;font-size:16px;color:#8492aa;margin-top:30px}"
    + "#vieuxMsg .vn-btn{display:inline-block;margin:8px 0 0;padding:0 34px;height:60px;line-height:60px;border:0;border-radius:30px;background:#EB6A22;color:#1d0f06;font-family:" + POL + ";font-size:22px;font-weight:bold;cursor:pointer}"
    + "@media (max-width:700px){#vieuxMsg{margin:0;border-radius:0;border:0;padding:32px 24px}#vieuxMsg h1{font-size:30px}#vieuxMsg p,#vieuxMsg ul{font-size:19px}}";
  (document.head || h).appendChild(st);
  function montrer(){
    if (document.getElementById("vieuxMsg") || !document.body) return;
    var m = navigator.userAgent.match(/Chrome\/(\d+)/);
    var d = document.createElement("div");
    d.id = "vieuxMsg";
    d.innerHTML = '<img src="img/metier-plus-blanc.svg" alt="Métier+">'
      + '<h1>Ce navigateur est trop ancien pour Métier+</h1>'
      + '<p>Métier+ a besoin d\'un navigateur récent pour afficher les livres, les plans et les outils de classe.</p>'
      + '<p>Pour l\'utiliser :</p>'
      + '<ul><li>Branche un <b>ordinateur</b> sur cet écran (câble HDMI), ou</li>'
      + '<li>ouvre Métier+ dans <b>Chrome</b>, <b>Edge</b>, <b>Firefox</b> ou <b>Safari</b> à jour, ou</li>'
      + '<li>utilise une clé TV récente (par exemple Chromecast avec Google TV).</li></ul>'
      + '<p>Adresse : <b>metierplus.app</b></p>'
      + '<button type="button" class="vn-btn" onclick="location.reload()">Réessayer</button>'
      + '<small>Navigateur détecté : ' + (m ? "Chrome " + m[1] : "inconnu") + '. Les téléviseurs et tableaux interactifs de plus de 5 ans ont souvent un navigateur intégré qui ne se met plus à jour.</small>';
    document.body.appendChild(d);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montrer); else montrer();
  setTimeout(montrer, 1500);
})();
