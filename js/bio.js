/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — bio.js (3 déc.)
   Jeremy : « on travaille sur les connexions bio (Face ID, etc.) » → les deux :
   1. Connexion par clé d'accès (passkey) : Face ID, empreinte ou NIP de l'appareil. La clé d'accès suit l'enseignant (iCloud, Google);
      au TNI, son cellulaire peut servir (code QR du navigateur). L'extension PRF de la clé d'accès donne un secret que le serveur ne voit
      jamais : il chiffre la clé privée du compte (enveloppe gardée sur l'appareil et au serveur, outils/passkeys.sql).
   2. Verrou de l'appareil (réglage par appareil) : Métier+ redemande Face ID après 6 heures sans l'utiliser.
   3. NIP (élèves : Mon accès; comptoir du magasin) : Face ID remplace le NIP sur CET appareil (NIP chiffré par la clé d'accès, gardé sur l'appareil seulement).
   La biométrie ne quitte jamais l'appareil; Métier+ ne la voit pas. Aucune donnée d'élève.
   window.BIO = { dispo, activer, connecter, proposer, reglages, surveiller } */
(function(){
  "use strict";
  if (window.BIO) return;
  const SB = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const S = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = t => Uint8Array.from(atob(String(t).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const alea = n => crypto.getRandomValues(new Uint8Array(n));
  const LS = { get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }, del(k){ try { localStorage.removeItem(k); } catch(e){} } };
  const A = () => (window.BIO && BIO._acces) || (window.ACCES && ACCES._bio);
  let SEL = null; const sel = async () => SEL || (SEL = new Uint8Array(await S.digest("SHA-256", enc.encode("metier+|bio|v1"))));
  async function rpc(f, b){ const r = await fetch(SB + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(b) }); if (!r.ok) throw new Error(r.status === 404 ? "sql" : "serveur"); return r.json(); }
  /* secret PRF (32 octets) → clé AES de l'enveloppe + preuve pour le serveur */
  async function deriver(out){
    const m = await S.importKey("raw", out, "HKDF", false, ["deriveKey", "deriveBits"]), h = (i, info) => ({ name:"HKDF", hash:"SHA-256", salt:new Uint8Array(0), info:enc.encode(info) });
    const k = await S.deriveKey(h(0, "metier+|bio|cle"), m, { name:"AES-GCM", length:256 }, false, ["encrypt", "decrypt"]);
    const p = b64u(await S.deriveBits(h(0, "metier+|bio|preuve"), m, 256));
    return { k, p }; }
  const LOC = () => LS.get("mpBio", {});   /* { compte: { cred, t } } : comptes avec Face ID sur cet appareil */
  const ENV = cred => LS.get("mpBioE|" + cred, null);   /* enveloppe locale (chiffrée) */

  const mobile = () => matchMedia("(pointer:coarse)").matches;   /* 3 déc. (Jeremy : « sur l'ordi, pas nécessaire ») : cellulaire et tablette seulement */
  async function dispo(){
    if (!window.PublicKeyCredential || !navigator.credentials) return { ok:false };
    let plat = false; try { plat = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch(e){}
    return { ok:true, plat }; }
  function erreurWebauthn(e){
    const n = e && e.name;
    if (n === "NotAllowedError" || n === "AbortError") return new Error("annulé");
    if (n === "InvalidStateError") return new Error("Face ID est déjà activé pour ce compte sur cet appareil.");
    if (n === "SecurityError") return new Error("Face ID fonctionne seulement sur metierplus.app.");
    return new Error(e && e.message && !/^(annulé|sql|serveur)$/.test(e.message) ? e.message : "Face ID n'a pas fonctionné. Réessaie, ou entre ton mot de passe."); }
  const PAS_PRF = "Cet appareil ou ce navigateur ne permet pas encore d'ouvrir Métier+ avec Face ID (il faut iOS 18, Android à jour ou un navigateur récent). Utilise ton mot de passe.";

  let AC = null;   /* une seule demande à la fois : une nouvelle demande annule celle qui attend encore */
  async function obtenir(allow){
    try { if (AC) AC.abort(); } catch(e){} const ac = AC = window.AbortController ? new AbortController() : null;
    const a = await navigator.credentials.get({ signal:ac ? ac.signal : undefined, publicKey:{ challenge:alea(32), rpId:location.hostname, userVerification:"required", timeout:120000,
      allowCredentials:allow ? allow.map(c => ({ type:"public-key", id:unb64u(c) })) : [], extensions:{ prf:{ eval:{ first:await sel() } } } } });
    const x = a.getClientExtensionResults ? a.getClientExtensionResults() : {}, out = x.prf && x.prf.results && x.prf.results.first;
    return { a, cred:b64u(a.rawId), out:out ? new Uint8Array(out) : null, user:a.response && a.response.userHandle ? dec.decode(a.response.userHandle) : "" }; }

  /* 1. activer Face ID pour ce compte sur cet appareil (pk8 = clé privée brute, donnée juste après le mot de passe) */
  async function activer(id, pk8){
    const C = (A() && A().comptes()[id]) || null; if (!C) throw new Error("Compte inconnu.");
    let cr; try { cr = await navigator.credentials.create({ publicKey:{ rp:{ id:location.hostname, name:"Métier+" }, user:{ id:enc.encode(id), name:id, displayName:C.nom || id },
      challenge:alea(32), pubKeyCredParams:[{ type:"public-key", alg:-7 }, { type:"public-key", alg:-257 }], timeout:120000, attestation:"none",
      authenticatorSelection:{ residentKey:"required", requireResidentKey:true, userVerification:"required" }, extensions:{ prf:{ eval:{ first:await sel() } } } } }); }
    catch(e){ throw erreurWebauthn(e); }
    const x = cr.getClientExtensionResults ? cr.getClientExtensionResults() : {}, cred = b64u(cr.rawId);
    if (!x.prf || x.prf.enabled === false) throw new Error(PAS_PRF);
    let out = x.prf.results && x.prf.results.first ? new Uint8Array(x.prf.results.first) : null;
    if (!out) { try { out = (await obtenir([cred])).out; } catch(e){ throw erreurWebauthn(e); } }   /* iPhone : le secret vient à la première utilisation */
    if (!out) throw new Error(PAS_PRF);
    const { k, p } = await deriver(out), iv = alea(12), ct = new Uint8Array(await S.encrypt({ name:"AES-GCM", iv }, k, pk8));
    const blob = b64u(iv) + "." + b64u(ct);
    LS.set("mpBioE|" + cred, { c:id, b:blob });
    const L = LOC(); L[id] = { cred, t:Date.now() }; LS.set("mpBio", L);
    let serveur = true; try { serveur = (await rpc("passkey_ajouter", { p_cred:cred, p_compte:id, p_blob:blob, p_preuve:p })) === true; } catch(e){ serveur = false; }
    return { cred, serveur }; }

  async function ouvrirEnv(blob, k){ const [i, c] = String(blob).split("."); return new Uint8Array(await S.decrypt({ name:"AES-GCM", iv:unb64u(i) }, k, unb64u(c))); }
  /* 2. connexion : n'importe quelle clé d'accès Métier+ (de cet appareil, synchronisée, ou d'un cellulaire à côté) */
  async function connecter(allow){
    let r; try { r = await obtenir(allow); } catch(e){ throw erreurWebauthn(e); }
    if (!r.out) throw new Error(PAS_PRF);
    const { k, p } = await deriver(r.out);
    let e = ENV(r.cred), id = e && e.c, blob = e && e.b;
    if (!blob) { let s = null; try { s = await rpc("passkey_lire", { p_cred:r.cred, p_preuve:p }); } catch(x){ throw new Error(x.message === "sql" ? "Face ID n'est pas encore installé sur le serveur de Métier+ (Jeremy : outils/passkeys.sql). Utilise ton mot de passe." : "Pas de connexion au serveur. Réessaie."); }
      if (!s || !s.blob) throw new Error("Cette clé d'accès n'est plus valide. Connecte-toi avec ton mot de passe, puis réactive Face ID.");
      id = s.compte; blob = s.blob; LS.set("mpBioE|" + r.cred, { c:id, b:blob }); }
    if (r.user && id && r.user !== id) throw new Error("Clé d'accès inattendue.");
    if (A() && !A().comptes()[id]) throw new Error("Ce compte n'existe plus dans Métier+.");
    let pk8; try { pk8 = await ouvrirEnv(blob, k); } catch(x){ throw new Error("Cette clé d'accès ne correspond plus à ton compte (mot de passe changé ?). Connecte-toi avec ton mot de passe, puis réactive Face ID."); }
    const L = LOC(); if (!L[id]) { L[id] = { cred:r.cred, t:Date.now() }; LS.set("mpBio", L); }
    LS.set("mpBioDernier", Date.now());
    return { id, pk8 }; }

  /* proposé une fois après une connexion par mot de passe : petite carte en bas, jamais par-dessus une fenêtre */
  async function proposer(id, pk8){
    if (window.top !== window || !mobile()) return; const d = await dispo(); if (!d.ok || !d.plat || LOC()[id]) return;
    if (Date.now() - LS.get("mpBioNon|" + id, 0) < 30 * 864e5) return;
    carteProp("La prochaine fois, Face ID ?", "Ouvre Métier+ avec ton visage ou ton empreinte au lieu du mot de passe.", () => LS.set("mpBioNon|" + id, Date.now()),
      async () => { const r = await activer(id, pk8); pk8 = null; return r.serveur ? "La prochaine fois, touche « Face ID ou empreinte »." : "Activé sur cet appareil."; }); }

  /* 3. NIP gardé par Face ID sur cet appareil (cle = "carte|<code>" ou "comptoir") : rien au serveur */
  const NK = cle => "mpBioN|" + cle;
  const nipDispo = cle => !!(window.PublicKeyCredential && LS.get(NK(cle), null));
  async function nipActiver(cle, nom, nip){
    let cr; try { cr = await navigator.credentials.create({ publicKey:{ rp:{ id:location.hostname, name:"Métier+" }, user:{ id:enc.encode("nip|" + cle), name:nom, displayName:nom },
      challenge:alea(32), pubKeyCredParams:[{ type:"public-key", alg:-7 }, { type:"public-key", alg:-257 }], timeout:120000, attestation:"none",
      authenticatorSelection:{ authenticatorAttachment:"platform", residentKey:"preferred", userVerification:"required" }, extensions:{ prf:{ eval:{ first:await sel() } } } } }); }
    catch(e){ throw erreurWebauthn(e); }
    const x = cr.getClientExtensionResults ? cr.getClientExtensionResults() : {}, cred = b64u(cr.rawId);
    if (!x.prf || x.prf.enabled === false) throw new Error(PAS_PRF);
    let out = x.prf.results && x.prf.results.first ? new Uint8Array(x.prf.results.first) : null;
    if (!out) { try { out = (await obtenir([cred])).out; } catch(e){ throw erreurWebauthn(e); } }
    if (!out) throw new Error(PAS_PRF);
    const { k } = await deriver(out), iv = alea(12), ct = new Uint8Array(await S.encrypt({ name:"AES-GCM", iv }, k, enc.encode(nip)));
    LS.set(NK(cle), { cred, b:b64u(iv) + "." + b64u(ct) }); }
  async function nipLire(cle){
    const o = LS.get(NK(cle), null); if (!o) throw new Error("annulé");
    let r; try { r = await obtenir([o.cred]); } catch(e){ throw erreurWebauthn(e); }
    if (!r.out) throw new Error(PAS_PRF);
    try { return dec.decode(await ouvrirEnv(o.b, (await deriver(r.out)).k)); } catch(e){ LS.del(NK(cle)); throw new Error("Face ID ne correspond plus. Entre ton NIP."); } }
  const nipOublier = cle => LS.del(NK(cle));
  /* proposé après un NIP bien entré (cellulaire ou tablette avec Face ID / empreinte), une fois par 30 jours si « Plus tard » */
  async function nipProposer(cle, nom, nip){
    if (!mobile() || nipDispo(cle)) return; const d = await dispo(); if (!d.ok || !d.plat) return;
    if (Date.now() - LS.get("mpBioNonN|" + cle, 0) < 30 * 864e5) return;
    carteProp("La prochaine fois, Face ID ?", "Entre avec ton visage ou ton empreinte au lieu de ton NIP, sur cet appareil.", () => LS.set("mpBioNonN|" + cle, Date.now()),
      async () => { await nipActiver(cle, nom, nip); return "Face ID remplace maintenant ton NIP sur cet appareil."; }); }
  function carteProp(titre, texte, plusTard, activer){
    setTimeout(() => { if (document.getElementById("bioProp")) return;
      const z = document.createElement("div"); z.id = "bioProp"; z.className = "bio-prop"; z.setAttribute("role", "dialog"); z.setAttribute("aria-label", "Face ID");
      z.innerHTML = '<div><b>' + esc(titre) + '</b><span>' + esc(texte) + '</span></div><div class="bio-pb"><button type="button" data-n>Plus tard</button><button type="button" class="prim" data-o>Activer</button></div><p class="bio-pe" hidden></p>';
      document.body.appendChild(z); requestAnimationFrame(() => z.classList.add("vu"));
      const fin = () => { z.classList.remove("vu"); setTimeout(() => z.remove(), 300); };
      z.querySelector("[data-n]").onclick = () => { plusTard(); fin(); };
      z.querySelector("[data-o]").onclick = async ev => { const b = ev.currentTarget, pe = z.querySelector(".bio-pe"); b.disabled = true; pe.hidden = true;
        try { const t = await activer(); z.innerHTML = '<div><b>Face ID activé</b><span>' + esc(t) + '</span></div>'; setTimeout(fin, 3500); }
        catch(e){ b.disabled = false; if (e.message !== "annulé") { pe.textContent = e.message; pe.hidden = false; } } }; }, 1200); }

  /* menu du compte → « Face ID et empreinte » */
  async function reglages(){
    const s = window.ACCES && ACCES.session; if (!s || !A()) return; const id = s.id, d = await dispo(), L = LOC(), on = !!L[id], ver = LS.get("mpBioVerrou", "") === id;
    const B = A().dlg("Face ID et empreinte", "Ouvre Métier+ avec ton visage, ton empreinte ou le NIP de ton appareil. Ta biométrie reste sur ton appareil : Métier+ ne la voit jamais.",
      (!d.ok ? '<p class="acces-err">Ce navigateur ne permet pas les clés d\'accès.</p>'
        : on ? '<div class="bio-etat on"><b>Activé sur cet appareil</b><span>Au TNI ou sur un autre ordinateur : touche « Face ID ou empreinte », puis scanne le code avec ton cellulaire.</span></div>'
          + '<label class="bio-ch"><input type="checkbox" id="bioV"' + (ver ? " checked" : "") + '><span><b>Verrouiller Métier+ sur cet appareil</b><small>Face ID est redemandé après 6 heures sans utiliser Métier+. Utile sur un appareil que des élèves peuvent toucher.</small></span></label>'
          + '<div class="acces-err" id="bioErr" hidden></div><div class="acces-btns"><button id="bioRet">Retirer de cet appareil</button><button class="prim" id="bioOk">Fermer</button></div>'
        : (!d.plat ? '<p class="sous">Cet appareil n\'a pas de Face ID ni d\'empreinte. Tu peux quand même te connecter ici avec ton cellulaire : à la connexion, touche « Face ID ou empreinte ».</p><div class="acces-btns"><button class="prim" id="bioOk">Fermer</button></div>'
          : '<label for="bioM">Ton mot de passe, une dernière fois</label><div class="co-mdp"><input type="password" id="bioM" autocomplete="current-password"></div>'
            + '<div class="acces-err" id="bioErr" hidden></div><div class="acces-btns"><button id="bioNon">Annuler</button><button class="prim" id="bioAct">Activer Face ID</button></div>')));
    const $ = q => B.querySelector(q), err = t => { const e = $("#bioErr"); if (e) { e.textContent = t; e.hidden = !t; } };
    /* 3 déc. : au cellulaire, « Changer mon mot de passe » est ici (menu du compte plus court) */
    if (window.ACCES && ACCES.dlgMdp) { const l = document.createElement("button"); l.type = "button"; l.className = "acces-lien"; l.textContent = "Changer mon mot de passe"; l.style.cssText = "display:block;margin:14px auto 0"; l.onclick = () => ACCES.dlgMdp(); B.appendChild(l); }
    if ($("#bioOk")) $("#bioOk").onclick = () => A().fermer(); if ($("#bioNon")) $("#bioNon").onclick = () => A().fermer();
    if ($("#bioV")) $("#bioV").onchange = async ev => { const c = ev.currentTarget; err("");
      if (c.checked) { try { await connecter([L[id].cred]); LS.set("mpBioVerrou", id); } catch(e){ c.checked = false; if (e.message !== "annulé") err(e.message); } }
      else LS.del("mpBioVerrou"); };
    if ($("#bioRet")) $("#bioRet").onclick = async () => { err(""); const cr = L[id].cred;
      try { const r = await obtenir([cr]); if (r.out) { const { p } = await deriver(r.out); try { await rpc("passkey_retirer", { p_cred:cr, p_preuve:p }); } catch(x){} } } catch(e){ if (erreurWebauthn(e).message === "annulé") return; }
      LS.del("mpBioE|" + cr); delete L[id]; LS.set("mpBio", L); if (LS.get("mpBioVerrou", "") === id) LS.del("mpBioVerrou");
      A().dlg("Face ID retiré", "Face ID n'ouvre plus ton compte sur cet appareil. Tu peux aussi effacer la clé d'accès « Métier+ » dans les réglages de mots de passe de ton appareil.", '<div class="acces-btns"><button class="prim" id="bioOk2">Fermer</button></div>').querySelector("#bioOk2").onclick = () => A().fermer(); };
    if ($("#bioAct")) { const go = async () => { const b = $("#bioAct"); err(""); b.disabled = true; b.textContent = "Vérification…";
        try { const { pk8 } = await A().pk8Mdp(id, $("#bioM").value); b.textContent = "Face ID…"; const r = await activer(id, pk8);
          A().dlg("Face ID activé", r.serveur ? "La prochaine fois, touche « Face ID ou empreinte » à la connexion, ici ou sur tes autres appareils." : "Activé sur cet appareil. (Le serveur n'a pas encore la mise à jour pour tes autres appareils.)", '<div class="acces-btns"><button class="prim" id="bioOk2">Fermer</button></div>').querySelector("#bioOk2").onclick = () => A().fermer(); }
        catch(e){ b.disabled = false; b.textContent = "Activer Face ID"; if (e.message !== "annulé") err(e.message); } };
      $("#bioAct").onclick = go; $("#bioM").onkeydown = e => { if (e.key === "Enter") go(); }; setTimeout(() => $("#bioM") && $("#bioM").focus(), 50); } }

  /* verrou : Métier+ ouvert ou revenu au premier plan après 5 min → écran verrouillé; session de la bibliothèque (IndexedDB « acces ») */
  const DELAI = 6 * 3600000;   /* 3 déc. (Jeremy : « 5 min, c'est intense » → « mets 6 heures ») */
  const sessionId = () => new Promise(ok => { try { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s");
    r.onsuccess = () => { try { const q = r.result.transaction("s").objectStore("s").get("session"); q.onsuccess = () => ok(q.result && q.result.id || ""); q.onerror = () => ok(""); } catch(e){ ok(""); } }; r.onerror = () => ok(""); } catch(e){ ok(""); } });
  let VERR = false;
  async function verifierVerrou(){
    const id = LS.get("mpBioVerrou", ""), L = LOC(); if (!id || !L[id] || VERR) return;
    if (Date.now() - LS.get("mpBioDernier", 0) < DELAI) return;
    if ((await sessionId()) !== id) return;
    VERR = true;
    const z = document.createElement("div"); z.id = "bioVerrou"; z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", "Métier+ verrouillé");
    z.innerHTML = '<div class="bio-vb"><img src="img/metier-plus-blanc.svg" alt="Métier+"><h2>Métier+ est verrouillé</h2><p>Compte de ' + esc(((A() && A().comptes()[id]) || {}).nom || id) + '</p>'
      + '<button type="button" class="bio-vo" data-o><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4l-1 1M9 16c1.5 1.3 4.5 1.3 6 0"/></svg>Déverrouiller</button>'
      + '<p class="bio-ve" hidden></p><button type="button" class="bio-vq" data-q>Ce n\'est pas moi : fermer la session</button></div>';
    document.body.appendChild(z); document.documentElement.classList.add("bio-verr");
    const ouvrir = async () => { const e = z.querySelector(".bio-ve"); e.hidden = true;
      try { await connecter([L[id].cred]); LS.set("mpBioDernier", Date.now()); z.remove(); document.documentElement.classList.remove("bio-verr"); VERR = false; }
      catch(x){ if (x.message !== "annulé") { e.textContent = x.message; e.hidden = false; } } };
    z.querySelector("[data-o]").onclick = ouvrir;
    z.querySelector("[data-q]").onclick = async () => { try { if (window.ACCES && ACCES.deconnexion) await ACCES.deconnexion(); else await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").delete("session"); t.oncomplete = ok; }; r.onerror = ok; }); } catch(e){}
      VERR = false; z.remove(); document.documentElement.classList.remove("bio-verr"); location.reload(); };
    setTimeout(ouvrir, 300); }
  let SURV = false;
  function surveiller(){ if (SURV) return; SURV = true;
    verifierVerrou();
    document.addEventListener("visibilitychange", () => { if (document.hidden) { if (!VERR) LS.set("mpBioDernier", Date.now()); } else verifierVerrou(); });
    addEventListener("pagehide", () => { if (!VERR) LS.set("mpBioDernier", Date.now()); });
    let t = 0; const actif = () => { const n = Date.now(); if (n - t > 30000 && !VERR) { t = n; LS.set("mpBioDernier", n); } };
    ["pointerdown", "keydown"].forEach(ev => addEventListener(ev, actif, { passive:true, capture:true }));
    setInterval(() => { if (!document.hidden && !VERR && Date.now() - LS.get("mpBioDernier", 0) > DELAI) verifierVerrou(); }, 30000); }

  /* styles (une seule fois) : mêmes couleurs que la bibliothèque, clair */
  const st = document.createElement("style"); st.textContent = `
.bio-prop{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translate(-50%,30px);opacity:0;transition:transform .3s cubic-bezier(.16,1,.3,1),opacity .2s;z-index:2000;width:min(520px,calc(100% - 24px));display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:14px 16px;border-radius:20px;background:#fff;color:#141b2b;box-shadow:0 12px 40px rgba(10,16,30,.25);font-family:inherit}
.bio-prop.vu{transform:translate(-50%,0);opacity:1}.bio-prop>div:first-child{flex:1;min-width:200px;display:flex;flex-direction:column;gap:2px}.bio-prop span{font-size:.9rem;color:#46526a}
.bio-pb{display:flex;gap:8px}.bio-pb button{min-height:44px;padding:0 16px;border-radius:22px;border:1px solid rgba(30,42,68,.16);background:#fff;font:inherit;font-weight:700;cursor:pointer}.bio-pb .prim{background:#EB6A22;border-color:#EB6A22;color:#fff}
.bio-pe{flex-basis:100%;margin:0;color:#b3261e;font-size:.88rem}
.bio-etat{padding:12px 14px;border-radius:14px;background:rgba(31,157,88,.1);display:flex;flex-direction:column;gap:2px;margin:6px 0 12px}.bio-etat b{color:#1d7a45}.bio-etat span{font-size:.9rem;opacity:.85}
#accesBox .bio-ch{display:flex;gap:12px;align-items:flex-start;padding:12px 0;margin:0;cursor:pointer;font-weight:400}#accesBox .bio-ch input{width:22px;min-width:22px;height:22px;margin:2px 0 0;padding:0;flex:none;accent-color:#EB6A22}#accesBox .bio-ch span{display:flex;flex-direction:column;gap:2px;text-align:left}#accesBox .bio-ch small{opacity:.7;font-size:.86rem}
#bioVerrou{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:linear-gradient(160deg,#1E2A44,#0f1626);color:#fff;font-family:inherit}
html.bio-verr,html.bio-verr body{overflow:hidden}
#bioVerrou .bio-vb{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:24px}#bioVerrou img{height:44px;margin-bottom:8px}
#bioVerrou h2{margin:0;font-size:1.6rem}#bioVerrou p{margin:0;opacity:.8}
#bioVerrou .bio-vo{display:flex;align-items:center;gap:10px;margin-top:18px;min-height:56px;padding:0 28px;border-radius:28px;border:0;background:#EB6A22;color:#fff;font:inherit;font-size:1.1rem;font-weight:800;cursor:pointer}
#bioVerrou .bio-vq{margin-top:14px;background:none;border:0;color:#fff;opacity:.7;text-decoration:underline;font:inherit;cursor:pointer}#bioVerrou .bio-ve{color:#ffb4a8;max-width:340px}
#bioVerrou svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}`;
  document.head.appendChild(st);
  window.BIO = { dispo, mobile, activer, connecter, proposer, reglages, surveiller, nipDispo, nipActiver, nipLire, nipOublier, nipProposer };
})();
