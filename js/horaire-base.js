/* 21 déc. (Jeremy : « je veux une façon de modifier l'horaire sans publier ») : les fichiers d'horaire (déjà chiffrés, mêmes que sur le site)
   sont aussi gardés dans Supabase (outils/horaire-base.sql, table horaire_fichier). Administration → Horaire → « Enregistrer » les y écrit
   (administrateur seulement), sans publier. Ici : toute lecture de horaires/… prend la version de la base si elle existe, sinon le fichier du site
   (sans Internet ou base absente : le fichier, comme avant). Aucune donnée nouvelle : contenu chiffré pour les mêmes comptes que le fichier public. */
(function(){
  if (window.mpHoraireBase) return;
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const RX = /(^|\/)(horaires\/(?:groupes\.chiffre\.json|groupe-[A-Za-z0-9]+\.chiffre\.json|eleves\.json|fermetures\.json))(\?|$)/;
  const f0 = window.fetch.bind(window); let LOT = null, T = 0;
  function lot(){ if (LOT && Date.now() - T < 20000) return LOT; T = Date.now();
    LOT = Promise.race([f0(SUPA + "/rest/v1/rpc/horaire_fichiers_lire", { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:"{}", cache:"no-store" })
      .then(r => r.ok ? r.json() : null), new Promise(ok => setTimeout(() => ok(null), 2500))]).catch(() => null).then(L => L || {});   /* sans réponse : les fichiers du site pendant 20 s */
    return LOT; }
  window.fetch = function(u, o){ const s = typeof u === "string" ? u : (u && u.url) || "", m = RX.exec(s);
    if (!m || (o && o.method && o.method !== "GET")) return f0(u, o);
    try { const a = new URL(s, location.href); if (a.origin !== location.origin) return f0(u, o); } catch(e){}
    return lot().then(L => { const c = L[m[2]]; return typeof c === "string" ? new Response(c, { status:200, headers:{ "Content-Type":"application/json" } }) : f0(u, o); }); };
  window.mpHoraireBase = { oublier(){ LOT = null; T = 0; }, lire: lot };
})();
