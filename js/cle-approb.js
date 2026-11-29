/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — clé d'approbation du magasin (« magJeton|<id> »), 28 nov.
   Jeremy : « c'est compliqué tout ça, rends ça simple ». La clé suit le compte : zéro manipulation sur un nouvel appareil.
   window.mpCleApprob(ens) → { cle, etat }  etat : "ok" | "connexion" (pas connecté à Métier+ ici) | "ailleurs" (clé ailleurs, pas encore au coffre) | "hors" (réseau)
   1. clé sur l'appareil → on la garde (réenregistrée au serveur si une remise à zéro l'a retirée) et on la recopie au coffre si elle n'y est pas;
   2. sinon, clé du coffre « biblio » du compte (même paquet que index.html : { t, v:{ "magJeton|<id>": "\"…\"" } });
   3. sinon, clé créée (panier_prof_regler) et écrite au coffre pour les autres appareils. */
(function(){
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const K = ens => "magJeton|" + ens;
  const lireL = ens => { try { return JSON.parse(localStorage.getItem(K(ens)) || '""') || ""; } catch(e){ return ""; } };
  const ecrireL = (ens, j) => { try { localStorage.setItem(K(ens), JSON.stringify(j)); } catch(e){} };
  async function rpc(f, a){ const r = await fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" });
    if (!r.ok) throw new Error("Supabase ne répond pas"); return r.json(); }
  const regler = (ens, j) => rpc("panier_prof_regler", { p_ens:ens, p_jeton:j, p_sujet:null }).then(r => r === true);
  const neuve = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, c => ({ "+":"-", "/":"_", "=":"" }[c]));
  const coffre = () => window.COFFRE ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "coffre.js?v=277"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  /* session du compte sur cet appareil (IndexedDB « acces », écrite à la connexion dans Métier+) */
  async function session(ens){ try { await coffre(); const s = await COFFRE.session(); if (s && !s.eleve && s.id === ens) return s; COFFRE.oublier(); } catch(e){} return null; }   /* oublier : on revérifie au prochain essai */
  async function duCoffre(ens){ const o = await COFFRE.recevoir("biblio"), x = o && o.v && o.v[K(ens)]; try { return x ? JSON.parse(x) || "" : ""; } catch(e){ return ""; } }
  /* ajoute la clé au paquet « biblio » sans toucher au reste; l'heure du paquet ne change pas (les autres appareils gardent leurs réglages
     plus récents, et une clé absente chez eux est ajoutée à la fusion de coffre.js) */
  async function versCoffre(ens, j){ const o = await COFFRE.recevoir("biblio"), v = Object.assign({}, o && o.v);
    if (v[K(ens)] === JSON.stringify(j)) return; v[K(ens)] = JSON.stringify(j); await COFFRE.envoyer("biblio", { t:(o && o.t) || 1, v }); }
  const EN_COURS = {};
  window.mpCleApprob = ens => EN_COURS[ens] || (EN_COURS[ens] = obtenir(ens).finally(() => { delete EN_COURS[ens]; }));
  async function obtenir(ens){
    if (!ens) return { cle:"", etat:"connexion" };
    const loc = lireL(ens);
    if (loc) { let ok = null; try { ok = await regler(ens, loc); } catch(e){}
      if (ok !== false) { if (ok) session(ens).then(s => s && versCoffre(ens, loc)).catch(() => {}); return { cle:loc, etat:"ok" }; } }   /* hors ligne : on garde la clé */
    const s = await session(ens);
    if (!s) return loc ? { cle:loc, etat:"ok" } : { cle:"", etat:"connexion" };   /* clé refusée mais pas de compte ici : on garde l'ancienne façon */
    let c; try { c = await duCoffre(ens); } catch(e){ return loc ? { cle:loc, etat:"ok" } : { cle:"", etat:"hors" }; }
    if (c && c !== loc) { let ok = null; try { ok = await regler(ens, c); } catch(e){ return { cle:"", etat:"hors" }; }
      if (ok) { ecrireL(ens, c); return { cle:c, etat:"ok" }; } }
    const n = neuve(); let ok; try { ok = await regler(ens, n); } catch(e){ return loc ? { cle:loc, etat:"ok" } : { cle:"", etat:"hors" }; }
    if (ok) { ecrireL(ens, n); try { await versCoffre(ens, n); } catch(e){} return { cle:n, etat:"ok" }; }
    return loc ? { cle:loc, etat:"ok" } : { cle:"", etat:"ailleurs" };
  }
})();
