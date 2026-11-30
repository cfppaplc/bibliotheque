/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — carte perdue (25 nov., Jeremy : « je dois être capable de gérer les comptes s'il y a des pertes »)
   L'administrateur donne une nouvelle clé de carte à l'élève : ses réponses chiffrées avec l'ancienne clé sont lues, chiffrées avec la nouvelle,
   puis l'ancienne copie est effacée; au serveur des cartes, l'ancienne carte est retirée et la nouvelle préparée (l'ancienne ne donne plus accès à rien). Même format que js/eleve-reponses.js. */
window.ELEVE_CARTES = (function(){
  const API = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", te = new TextEncoder(), td = new TextDecoder();
  const hex = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
  const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const rpc = async (f, a) => { const r = await fetch(API + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a), cache:"no-store" }); if (!r.ok) throw new Error("Supabase " + r.status); return r.json(); };
  const cle = (c, k) => crypto.subtle.digest("SHA-256", te.encode("metier+|rep|" + c + "|" + k)).then(h => crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]));
  const jeton = (c, k) => hex("metier+|rep-jeton|" + c + "|" + k);
  async function lire(id, K){ const r = await rpc("coffre_lire", { p_id:id }), row = r && r[0]; if (!row || !row.data) return null;
    const b = Uint8Array.from(atob(JSON.parse(row.data).d), c => c.charCodeAt(0)); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name:"AES-GCM", iv:b.slice(0, 12) }, K, b.slice(12)))); }
  async function ecrire(id, K, j, o){ const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv }, K, te.encode(JSON.stringify(o)))), u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
    if (await rpc("coffre_ecrire", { p_id:id, p_jeton:j, p_env:"public", p_data:JSON.stringify({ v:1, d:b64(u) }) }) !== true) throw new Error("écriture refusée"); }
  /* transfère les réponses de l'ancienne clé vers la nouvelle; retourne le nombre de livres transférés */
  /* 30 nov. : l'ancienne copie « carte seule » (carte-livres) n'est plus transférée (connexion par carte + NIP, js/carte-connexion.js).
     Au serveur des cartes : la nouvelle carte est préparée dans le groupe de l'ancienne et l'ancienne est retirée, AVANT les réponses
     (si le serveur refuse, rien n'a changé). Administrateur seulement (comme le bouton de la fiche). */
  async function remplacerCarte(c, k0, k1){
    let T = window; try { if (window.top.ACCES) T = window.top; } catch(e){}
    if (!T.ACCES || !T.ACCES._cx || !T.ACCES.session || !T.ACCES.session.admin) return "aucune";
    await T.ACCES._cx.charger(); return T.CARTE_CX.nouvelleCarte(c, k0, k1); }
  async function transferer(c, k0, k1){
    await remplacerCarte(c, k0, k1);
    const K0 = await cle(c, k0), K1 = await cle(c, k1), j0 = await jeton(c, k0), j1 = await jeton(c, k1);
    const i0 = await hex("metier+|reponses-index|" + c + "|" + k0), idx = (await lire(i0, K0).catch(() => null)) || []; let n = 0;
    for (const livre of idx){ const a = await hex("metier+|reponses|" + c + "|" + k0 + "|" + livre), D = await lire(a, K0).catch(() => null); if (!D) continue;
      const inks = {}; for (const k in D.inks || {}) inks[k] = D.inks[k];   /* les clés internes (e<code>|livre|page) ne dépendent pas de la clé de carte */
      await ecrire(await hex("metier+|reponses|" + c + "|" + k1 + "|" + livre), K1, j1, { t:Date.now(), inks }); n++;
      try { await rpc("coffre_effacer", { p_id:a, p_jeton:j0 }); } catch(e){} }
    if (idx.length) { await ecrire(await hex("metier+|reponses-index|" + c + "|" + k1), K1, j1, idx); try { await rpc("coffre_effacer", { p_id:i0, p_jeton:j0 }); } catch(e){} }
    return n; }
  /* livres où l'élève a répondu (pour « Voir ses réponses ») */
  async function livres(c, k){ try { return (await lire(await hex("metier+|reponses-index|" + c + "|" + k), await cle(c, k))) || []; } catch(e){ return []; } }
  /* carte retrouvée avec le code à 5 chiffres (carte.html). kAncien : clé de la carte remplacée (carte perdue). */
  const prenomN = p => String(p || "").trim().split(/\s+/)[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  /* 27 nov. (Loi 25, Jeremy : « go ») : la carte ne s'ouvre plus avec le code tapé à la main (seulement le code QR de la fiche).
     Le serveur ne garde que l'empreinte de la carte (code + clé secrète), qui sert à reconnaître la carte au magasin et aux absences. */
  /* 28 nov. (sécurité) : publier une carte est réservé aux enseignants (compte + clé d'approbation « magJeton|<id> », comme le magasin).
     Pas encore de clé sur cet appareil : elle est créée ici (même façon que js/avis-magasin.js). Avant le SQL (404) : ancienne façon. */
  async function jetonEns(){ const ens = localStorage.getItem("dernierId") || ""; if (!ens) return { ens, j:"" };
    if (window.mpCleApprob) { try { return { ens, j:(await mpCleApprob(ens)).cle || "" }; } catch(x){} }   /* 28 nov. : même clé que le magasin (js/cle-approb.js), si la page la charge */
    let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + ens) || '""') || ""; } catch(x){} if (j) return { ens, j };
    try { const n = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, c => ({ "+":"-", "/":"_", "=":"" }[c]));
      if (await rpc("panier_prof_regler", { p_ens:ens, p_jeton:n, p_sujet:null }) === true) { localStorage.setItem("magJeton|" + ens, JSON.stringify(n)); j = n; } } catch(x){}
    return { ens, j }; }
  async function publierCode(e, kAncien){ if (!/^\d{5}$/.test(e.c) || !e.k) return false;
    const j = c2 => hex("metier+|carte-code-jeton|" + e.c + "|" + c2), A = { p_code:e.c, p_jeton:await j(kAncien || e.k), p_nouveau:kAncien ? await j(e.k) : null, p_data:null, p_ph:null };
    const P = await jetonEns();
    try { return (await rpc("carte_code_ecrire", Object.assign({ p_ens:P.ens, p_ens_jeton:P.j }, A))) === true; }
    catch(x){ if (!/ 404$/.test(x.message)) throw x; return (await rpc("carte_code_ecrire", A)) === true; } }
  return { transferer, livres, publierCode, prenomN };
})();
