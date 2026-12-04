/* © 2026 Jérémy Raymond. Tous droits réservés.
   Signaler un problème (8 nov.) : fenêtre « Signaler un problème » (window.mpSignaler) + erreurs captées automatiquement.
   Tout part dans la « boîte » SUJET (Supabase au Canada, outils/boite.sql; avant : ntfy.sh); les avis importants vont sur le cellulaire des administrateurs.
   Rien de personnel n'est envoyé à part le nom du compte (déjà connu de l'admin); jamais de mot de passe ni de contenu de livre. */
(function(){
  "use strict";
  var SUJET = "metierplus-signal-f3ce60fd2f6c0f46";
  /* 27 nov. (Loi 25) : boîte de messages au Canada (remplace ntfy.sh). poster() envoie; lire() rend une réponse au format ntfy
     (une ligne JSON par message) pour que les pages qui lisent (Administration) n'aient presque rien à changer. */
  var SBU = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", SBK = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  var PRIO = { min:1, low:2, "default":3, high:4, urgent:5 };
  function rpcB(f, o, keep){ return fetch(SBU + f, { method:"POST", keepalive:!!keep, headers:{ apikey:SBK, "Content-Type":"application/json" }, body:JSON.stringify(o) }); }
  window.mpBoite = {
    poster: function(sujet, corps, titre, tags, prio, keep){ return rpcB("boite_poster", { p_sujet:String(sujet).replace(/^https:\/\/ntfy\.sh\//, ""), p_corps:String(corps), p_titre:titre || null, p_prio:PRIO[prio] || +prio || 3, p_tags:tags || null }, keep)
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); }).then(function(ok){ if (ok !== true) throw new Error("refusé"); return { ok:true }; }); },
    /* 28 nov. (sécurité) : lire exige un administrateur (son compte + sa clé d'approbation « magJeton|<id> » sur cet appareil).
       Avant l'installation du SQL (outils/securite-28nov.sql), la nouvelle signature répond 404 : on lit à l'ancienne. */
    lire: function(sujet, heures){ var s = String(sujet).replace(/^https:\/\/ntfy\.sh\//, ""), a = cleAdmin(), vide = { ok:false, text:function(){ return Promise.resolve(""); } };
      var lu = function(r){ return r.json().then(function(L){ var t = (L || []).map(function(m){ return JSON.stringify(m); }).join("\n"); return { ok:true, text:function(){ return Promise.resolve(t); } }; }); };
      return rpcB("boite_lire", { p_sujet:s, p_heures:heures || 12, p_ens:a.ens, p_jeton:a.jeton }).then(function(r){
        if (r.status === 404) return rpcB("boite_lire", { p_sujet:s, p_heures:heures || 12 }).then(function(r2){ return r2.ok ? lu(r2) : vide; });
        return r.ok ? lu(r) : vide; }); },
    /* vrai si cet appareil n'a pas la clé d'approbation du compte connecté (les demandes et signalements ne peuvent pas être lus) */
    sansCle: function(){ return !cleAdmin().jeton; }
  };
  function cleAdmin(){ var ens = "", j = ""; try { ens = localStorage.getItem("dernierId") || ""; j = JSON.parse(localStorage.getItem("magJeton|" + ens) || '""') || ""; } catch(e){} return { ens:ens, jeton:j }; }

  function contexte(){
    var c = [];
    try { var n = localStorage.getItem("etaitConnecte") || localStorage.getItem("dernierNom"); c.push("Compte : " + (n || "visiteur")); } catch(e){}
    c.push("Page : " + ((location.pathname.replace(/^\//, "") + location.search) || "accueil"));
    try {
      var RD = window.RD;
      var t = document.getElementById("readerTitle");
      if (RD && document.querySelector("#reader.open")) {
        var p = ""; try { p = RD.drv && RD.drv.state ? RD.drv.state().label : ""; } catch(e){}
        c.push((RD.wb ? "Tableau blanc" : "Livre : " + ((t && t.textContent) || RD.book)) + (p && !RD.wb ? " · page " + p : ""));
        try { var o = RD.eraser ? "gomme" : RD.text ? "texte" : (RD.formeK || RD.objK) ? "objet " + (RD.formeK || RD.objK) : RD.crayonOff ? "aucun outil" : "crayon";
          var nb = 0; try { nb = (typeof INKS !== "undefined" && typeof inkKey === "function") ? (INKS[inkKey()] || []).length : 0; } catch(x){}
          c.push("Outil : " + o + " · zoom " + (+RD.z || 1).toFixed(2) + " · " + nb + " traits" + (RD.wb && typeof inkKey === "function" ? " · " + inkKey().split("|").pop() : "")); } catch(x){}
      }
    } catch(e){}
    var ua = navigator.userAgent, nav = (ua.match(/(Edg|Chrome|Firefox|Version)\/(\d+)/) || [])[0] || "";
    var os = /iPad|Macintosh.*Mobile/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "?";
    c.push("Appareil : " + os + " · " + nav.replace("Version", "Safari").replace("Edg", "Edge") + " · écran " + screen.width + "×" + screen.height + (matchMedia("(pointer:coarse)").matches ? " tactile" : ""));
    return c.join("\n");
  }

  function envoyer(titre, texte, prio, tags){
    return window.mpBoite.poster(SUJET, texte, titre, tags, prio || "default");
  }
  // ntfy n'accepte que l'ASCII dans les en-têtes : on retire les accents du titre
  function ascii(s){ return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7e]/g, "").slice(0, 120); }

  /* ---- Erreurs automatiques ---- */
  var vues = {}, nb = 0;
  var BRUIT = /ResizeObserver loop|Script error\.?$|AbortError|NotAllowedError|play\(\) request|fullscreen|Load failed|Failed to fetch|NetworkError|cancelled|annulé|chrome-extension|moz-extension|safari-extension|Transition was aborted|invalid state|View ?transition|ethereum|web3|solana/i;
  function erreur(msg, ou){
    msg = String(msg || "").slice(0, 300);
    if (!msg || BRUIT.test(msg) || BRUIT.test(ou || "")) return;
    if (/localhost|127\.0\.0\.1/.test(location.hostname)) return;   // pas pendant les essais
    var cle = msg + "|" + (ou || "");
    if (vues[cle] || nb >= 3) return;   // au plus 3 erreurs différentes par visite
    vues[cle] = 1; nb++;
    envoyer("Erreur : " + ascii(msg).slice(0, 80), msg + (ou ? "\nÀ : " + ou : "") + "\n\n" + contexte(), "low", "warning").catch(function(){});
  }
  window.addEventListener("error", function(e){
    if (e.target && e.target !== window) return;   // image ou fichier manquant : pas une erreur de code
    erreur(e.message, (e.filename || "").replace(location.origin + "/", "") + (e.lineno ? ":" + e.lineno : ""));
  });
  window.addEventListener("unhandledrejection", function(e){
    var r = e.reason; erreur(r && (r.message || r.name) || String(r), r && r.stack ? String(r.stack).split("\n")[1] : "");
  });
  window.mpErreurLivre = erreur;   // pour les erreurs venant d'un livre (cadre)

  /* ---- Fenêtre « Signaler un problème » ---- */
  /* 28 nov. (refonte, lot A) : même style que les fenêtres de la bibliothèque (css/fenetres-mc.css) : couleurs chaudes, coins de 28 px, boutons-pilules.
     Autonome (toutes les pages, avec ou sans la coquille); pas de flou en version allégée (html.leger / body.leger). */
  var CSS = ".sg-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(12,9,7,.62);display:flex;align-items:center;justify-content:center;padding:16px;animation:sgF .2s}"
    + "html:not(.leger) body:not(.leger) .sg-ov{-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}"
    + "@keyframes sgF{from{opacity:0}}@keyframes sgB{from{opacity:0;transform:translateY(10px) scale(.98)}}"
    + ".sg-b{--a:#EB6A22;--at:#1d0f06;--ad:rgba(235,106,34,.16);--f:#1a2438;--c:rgba(220,232,255,.055);--cf:rgba(220,232,255,.10);--b:rgba(210,225,255,.10);--ch:rgba(0,0,0,.22);--t:#f1f4fa;--d:#b0bccf;--fa:#8492aa;"
    + "width:min(500px,100%);box-sizing:border-box;background:radial-gradient(500px 300px at 90% -15%,rgba(235,106,34,.13),transparent 62%),var(--f);color:var(--t);border:1px solid var(--b);border-radius:28px;box-shadow:0 30px 80px rgba(0,0,0,.5);"
    + "font:15px/1.5 'DM Sans','Segoe UI',Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden;animation:sgB .3s cubic-bezier(.16,1,.3,1)}"
    + ".sg-b *{box-sizing:border-box}"
    + ".sg-h{display:flex;align-items:center;gap:10px;padding:22px 20px 6px 26px}.sg-h b{font-size:22px;font-weight:700;letter-spacing:-.02em;flex:1}"
    + ".sg-x{background:var(--c);border:0;box-shadow:inset 0 0 0 1px var(--b);color:var(--d);font-size:22px;line-height:1;cursor:pointer;width:46px;height:46px;border-radius:50%;flex:none}.sg-x:hover{background:var(--cf);color:var(--t)}"
    + ".sg-c{padding:8px 26px 18px}.sg-c p{margin:0 0 14px;color:var(--d);font-size:14.5px}"
    + ".sg-t{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}.sg-t button{border:0;box-shadow:inset 0 0 0 1px var(--b);background:var(--c);color:var(--t);border-radius:22px;padding:0 16px;font:inherit;font-size:14.5px;font-weight:600;cursor:pointer;min-height:44px;transition:scale .45s cubic-bezier(.34,1.56,.64,1),background .2s}"
    + ".sg-t button:hover{background:var(--cf)}.sg-t button:active,.sg-p button:active{scale:.95;transition:scale .1s}.sg-t button.on{background:var(--a);color:var(--at);box-shadow:0 6px 16px var(--ad)}"
    + ".sg-c textarea{width:100%;min-height:120px;border-radius:18px;border:1px solid var(--b);background:var(--ch);color:var(--t);padding:12px 16px;font:inherit;font-size:16px;resize:vertical}"
    + ".sg-c textarea::placeholder{color:var(--fa)}.sg-c textarea:focus{outline:none;border-color:var(--a);box-shadow:0 0 0 4px var(--ad)}"
    + ".sg-i{font-size:13px;color:var(--fa)!important;margin:10px 0 0!important}"
    + ".sg-p{display:flex;justify-content:flex-end;gap:10px;padding:0 26px 24px}"
    + ".sg-p button{border:0;border-radius:25px;padding:0 24px;font:inherit;font-size:16px;font-weight:700;cursor:pointer;min-height:50px;transition:scale .45s cubic-bezier(.34,1.56,.64,1),background .2s,opacity .2s}"
    + ".sg-a{background:var(--c);box-shadow:inset 0 0 0 1px var(--b);color:var(--t)}.sg-a:hover{background:var(--cf)}"
    + ".sg-e{background:var(--a);color:var(--at);box-shadow:0 8px 22px var(--ad)}.sg-e:disabled{opacity:.45;cursor:default;box-shadow:none}"
    + ".sg-ok{text-align:center;padding:36px 24px}.sg-ok i{display:inline-flex;width:60px;height:60px;border-radius:50%;background:#1f9d58;align-items:center;justify-content:center;margin-bottom:12px}.sg-ok p{color:var(--d)!important}"
    + ":is(body.clair,html.clair) .sg-b{--f:#f8f9fc;--c:#fff;--cf:#f3eee8;--b:rgba(30,42,68,.12);--ch:#fff;--t:#141b2b;--d:#46526a;--fa:#6c7790;--ad:rgba(235,106,34,.12);"
    + "background:radial-gradient(500px 300px at 90% -15%,rgba(235,106,34,.09),transparent 62%),var(--f);box-shadow:0 30px 70px rgba(30,42,68,.22)}"
    + ":is(body.clair,html.clair) .sg-ov{background:rgba(60,42,26,.36)}"
    + ":is(html.leger,body.leger) .sg-b{animation:none;box-shadow:0 6px 18px rgba(0,0,0,.3)}:is(html.leger,body.leger) .sg-e{box-shadow:none}";

  window.mpSignaler = function(){
    if (document.querySelector(".sg-ov")) return;
    if (!document.getElementById("sgCss")) { var st = document.createElement("style"); st.id = "sgCss"; st.textContent = CSS; document.head.appendChild(st); }
    var ctx = contexte();   // pris tout de suite : le livre et la page où le prof était
    var ov = document.createElement("div"); ov.className = "sg-ov";
    ov.innerHTML = '<div class="sg-b" role="dialog" aria-label="Signaler un problème"><div class="sg-h"><b>Signaler un problème</b><button class="sg-x" aria-label="Fermer">×</button></div>'
      + '<div class="sg-c"><p>Décris ce qui ne marche pas. L\'administrateur reçoit ton message tout de suite.</p>'
      + '<div class="sg-t"><button data-t="Bogue">Quelque chose brise</button><button data-t="Lent">C\'est lent</button><button data-t="Livre">Erreur dans un livre</button><button data-t="Idee">Une idée</button></div>'
      + '<textarea placeholder="Ex. : Page 42, la réponse ne s\'affiche pas quand je clique."></textarea>'
      + '<p class="sg-i">Le livre, la page et le type d\'appareil sont ajoutés automatiquement.</p></div>'
      + '<div class="sg-p"><button class="sg-a">Annuler</button><button class="sg-e" disabled>Envoyer</button></div></div>';
    document.body.appendChild(ov);
    var ta = ov.querySelector("textarea"), go = ov.querySelector(".sg-e"), type = "";
    function fermer(){ ov.remove(); document.removeEventListener("keydown", esc, true); }
    function esc(e){ if (e.key === "Escape") { e.stopPropagation(); fermer(); } }
    document.addEventListener("keydown", esc, true);
    ov.addEventListener("click", function(e){ if (e.target === ov) fermer(); });
    ov.querySelector(".sg-x").onclick = fermer; ov.querySelector(".sg-a").onclick = fermer;
    ov.querySelector(".sg-t").onclick = function(e){
      var b = e.target.closest("button"); if (!b) return;
      ov.querySelectorAll(".sg-t button").forEach(function(x){ x.classList.toggle("on", x === b); }); type = b.dataset.t;
    };
    ta.oninput = function(){ go.disabled = ta.value.trim().length < 3; };
    if (!matchMedia("(pointer:coarse)").matches) setTimeout(function(){ ta.focus(); }, 50);
    go.onclick = function(){
      go.disabled = true; go.textContent = "Envoi…";
      var nom = ""; try { nom = localStorage.getItem("etaitConnecte") || localStorage.getItem("dernierNom") || ""; } catch(e){}
      var tag = { Bogue: "bug", Lent: "turtle", Livre: "books", Idee: "bulb" }[type] || "speech_balloon";
      envoyer(ascii((type === "Idee" ? "Idee" : "Probleme") + (nom ? " de " + nom : "")), ta.value.trim() + "\n\n" + ctx, type === "Idee" ? "default" : "high", tag)
        .then(function(){
          ov.querySelector(".sg-b").innerHTML = '<div class="sg-ok"><i><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></i><div style="font-weight:700;font-size:17px">Merci, c\'est envoyé !</div><p style="margin:6px 0 0">On s\'en occupe.</p></div>';
          setTimeout(fermer, 1800);
        })
        .catch(function(){ go.disabled = false; go.textContent = "Réessayer"; ov.querySelector(".sg-i").textContent = "L'envoi n'a pas marché. Vérifie ta connexion Internet et réessaie."; });
    };
  };
})();
/* 3 déc. (Jeremy : « connexions bio ») : verrou Face ID réglé sur cet appareil (menu du compte → Face ID et empreinte) : js/bio.js surveille */
(function(){ try { if (!localStorage.getItem("mpBioVerrou") || !window.PublicKeyCredential) return;
  const go = () => { const s = document.createElement("script"); s.src = (document.querySelector('script[src*="signaler.js"]') || {}).src ? new URL("js/bio.js?v=2", document.querySelector('script[src*="signaler.js"]').src).href : "js/bio.js?v=2"; s.onload = () => window.BIO && BIO.surveiller(); document.head.appendChild(s); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); } catch(e){} })();
