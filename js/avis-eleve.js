/* © 2026 Jérémy Raymond. Métier+ — avis de l'école aux élèves (1er déc. 2026; Jeremy : « la tempête devrait déclencher une notif aux élèves;
   ils ont déjà accepté les notifs »). Si l'élève a déjà accepté les notifications (cloche du magasin) sur cet appareil, l'appareil est inscrit
   pour les avis de l'école (tempête, messages), avec son groupe et l'empreinte de son numéro (2 déc., message à un seul élève) (outils/tempete-avis.sql, eleve_abonner). Ne demande jamais la permission.
   La cloche « Désactiver » du magasin désinscrit aussi (window.mpAvisEleve(false)). */
(function(){
  var SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  function carte(){ try { var K = JSON.parse(localStorage.getItem("mpCarte") || "null"), p = K && String(K.c || "").split("-"); return p && p[1] && p[2] && K.g ? { code:p[1], cle:p[2], g:String(K.g) } : null; } catch(e){ return null; } }
  async function inscrire(oui){
    var K = carte(); if (!K || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return false;
    if (oui && Notification.permission !== "granted") return false;
    var reg = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; var sub = await reg.pushManager.getSubscription();
    if (!sub){ if (!oui) return false; var r = await (await fetch(SUPA + "/functions/v1/panier-avis", { headers:{ apikey:CLE } })).json();
      sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:Uint8Array.from(atob(r.cle.replace(/-/g, "+").replace(/_/g, "/")), function(c){ return c.charCodeAt(0); }) }); }
    var x = await fetch(SUPA + "/rest/v1/rpc/eleve_abonner", { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" },
      body:JSON.stringify({ p_code:K.code, p_cle:K.cle, p_groupe:K.g, p_abonnement:sub.toJSON(), p_oui:!!oui }) });
    if (x.ok) try { localStorage.setItem("mpAvisEleve", (oui ? "2|" : "0|") + K.code + "|" + new Date().toISOString().slice(0, 10)); } catch(e){}
    return x.ok; }
  window.mpAvisEleve = function(oui){ return inscrire(oui).catch(function(){ return false; }); };
  /* au chargement : déjà accepté (et pas désactivé) → inscrit, au plus une fois par jour */
  addEventListener("load", function(){ setTimeout(function(){
    var on = false; try { on = JSON.parse(localStorage.getItem("magNotifE") || "false") === true; } catch(e){}
    var K = carte(), deja = localStorage.getItem("mpAvisEleve") || "";
    if (!on || !K || !("Notification" in window) || Notification.permission !== "granted") return;
    if (deja === "2|" + K.code + "|" + new Date().toISOString().slice(0, 10)) return;
    window.mpAvisEleve(true); }, 2500); });
})();
