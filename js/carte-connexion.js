/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — carte-connexion.js (29 nov. 2026)
   Connexion de l'élève avec SA carte (MP-<code>-<clé>) + un NIP de 4 à 6 chiffres. Chargé à la demande par acces.js.
   Mécanisme (outils/carte-connexion.sql) :
   - id de la carte au serveur = SHA-256("metier+|carte-acces|code|clé") : le serveur ne voit ni le code, ni la clé, ni le prénom.
   - Kg = clé (32 octets) propre à chaque compte de groupe. Au serveur : « g » = AES-GCM(Kg, clé privée du compte de groupe).
   - 1re fois : la carte reçoit Kg chiffrée avec la clé de la carte seule (« attente », 30 jours); l'élève choisit son NIP;
     PBKDF2(carte + NIP, sel, 200 000) donne 64 octets : 32 = clé qui chiffre Kg (« env »), 32 = empreinte envoyée (bcrypt au serveur).
   - Ensuite : carte + NIP → empreinte → le serveur vérifie (pauses) et rend env + g → Kg → clé du groupe → session du compte de groupe.
   - Le prénom de « Mon accès » (cellulaire) et celui du dossier (administrateur) ne quittent jamais l'appareil. */
window.CARTE_CX = (function(){
  const sub = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => { u = new Uint8Array(u); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const hex = u => [...new Uint8Array(u)].map(b => b.toString(16).padStart(2, "0")).join("");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const RPC = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", RPCK = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", ITER = 200000;
  async function rpc(f, a){
    let r; try { r = await fetch(RPC + f, { method:"POST", signal:(self.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(20000) : undefined, headers:{ apikey:RPCK, "Content-Type":"application/json" }, body:JSON.stringify(a), cache:"no-store" }); }
    catch(e){ throw new Error("Internet ne répond pas. Réessaie dans un instant."); }
    if (r.status === 404) { const e = new Error("absent"); e.absent = true; throw e; }
    if (!r.ok) throw new Error("Internet ne répond pas. Réessaie dans un instant.");
    return r.json(); }
  const lire = v => { const m = String(v || "").toUpperCase().replace(/\s+/g, "").match(/MP-?(\d{5})-?([A-Z0-9]{6})/); return m ? { c:m[1], k:m[2] } : null; };
  const idDe = ca => sub.digest("SHA-256", enc.encode("metier+|carte-acces|" + ca.c + "|" + ca.k)).then(hex);
  const codeH = c => sub.digest("SHA-256", enc.encode("metier+|carte-code|" + c)).then(hex);
  const actV = (c, a) => sub.digest("SHA-256", enc.encode("metier+|carte-activ|" + c + "|" + a)).then(hex);
  const actCle = (c, a) => sub.digest("SHA-256", enc.encode("metier+|carte-activ-cle|" + c + "|" + a)).then(h => sub.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]));
  const cleCarte = ca => sub.digest("SHA-256", enc.encode("metier+|carte-acces-cle|" + ca.c + "|" + ca.k)).then(h => sub.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]));
  const aes = async (k, brut) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await sub.encrypt({ name:"AES-GCM", iv }, k, brut)), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); };
  const deaes = async (k, t) => { const u = unb64(t); return new Uint8Array(await sub.decrypt({ name:"AES-GCM", iv:u.subarray(0, 12) }, k, u.subarray(12))); };
  const kgCle = brut => sub.importKey("raw", brut, "AES-GCM", false, ["encrypt", "decrypt"]);
  /* la clé du NIP dépend du code à 5 chiffres et du NIP seulement : l'élève entre aussi sans sa carte (code + NIP) sur un nouvel appareil */
  async function nipCles(ca, nip, sel){
    const bits = new Uint8Array(await sub.deriveBits({ name:"PBKDF2", salt:sel, iterations:ITER, hash:"SHA-256" }, await sub.importKey("raw", enc.encode("metier+|carte-nip|" + ca.c + "|" + nip), "PBKDF2", false, ["deriveBits"]), 512));
    return { kw:await sub.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]), verif:hex(bits.slice(32)) }; }
  const appareil = () => { try { let a = localStorage.getItem("mpAppareil"); if (!a) { a = hex(crypto.getRandomValues(new Uint8Array(12))); localStorage.setItem("mpAppareil", a); } return a; } catch(e){ return ""; } };
  const BLOQUEE = "Ta carte est bloquée. Demande à ton enseignant de la débloquer.";
  const pauseTxt = s => "Trop d'essais sur cet appareil. Réessaie dans " + Math.max(1, Math.ceil((s || 900) / 60)) + " minute" + (Math.ceil((s || 900) / 60) > 1 ? "s" : "") + ".";
  const NON = "Cette carte n'ouvre pas Métier+. Demande à ton enseignant.";

  /* ================= Élève : écran de connexion ================= */
  /* 29 nov. (Jeremy : « comment faire pour qu'il ne se trompe pas ») : « Code d'élève » = 5 chiffres visibles (icône carte);
     « NIP » = 4 chiffres masqués (icône cadenas). Jamais l'un pour l'autre. Le code d'élève est retenu sur l'appareil. */
  let OV = null, FIN = null;
  const ICO_CARTE = '<svg class="cx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/></svg>';
  const ICO_CADENAS = '<svg class="cx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const DEJA_CODE = "Ça, c'est ton code d'élève. Ton NIP a 4 chiffres.";
  function css(){ if (document.getElementById("cxCss")) return; const l = document.createElement("link"); l.id = "cxCss"; l.rel = "stylesheet"; l.href = "css/carte-connexion.css?v=2"; document.head.appendChild(l); }
  function fermer(raison){ arreterCam(); if (OV) { OV.remove(); OV = null; } const f = FIN; FIN = null; if (f) f.ko(new Error(raison || "annulé")); }
  function cadre(html){
    css(); if (!OV || !OV.isConnected) { OV = document.createElement("div"); OV.id = "cxOv"; OV.setAttribute("role", "dialog"); OV.setAttribute("aria-modal", "true"); document.body.appendChild(OV); }
    OV.onkeydown = null; OV.innerHTML = '<div class="cx-box"><button type="button" class="cx-x" id="cxX" aria-label="Fermer">×</button>' + html + '</div>';
    OV.querySelector("#cxX").onclick = () => fermer(); }
  const erreur = t => { const e = OV && OV.querySelector(".cx-err"); if (e) { e.textContent = t || ""; e.hidden = !t; } };
  const attente = (on, t) => { const p = OV && OV.querySelector(".cx-prog"); if (p) { p.hidden = !on; if (t) p.querySelector("span").textContent = t; } OV && OV.querySelectorAll(".cx-pave button, .cx-prim").forEach(b => b.disabled = !!on); };
  const secoue = () => { const b = OV && OV.querySelector(".cx-box"); if (b) { b.classList.remove("tremble"); void b.offsetWidth; b.classList.add("tremble"); } };
  /* code d'élève retenu sur cet appareil : Mon accès (mpCarte) ou la dernière entrée (cxCode); « Pas toi ? » l'oublie pour cette visite */
  const memo = () => { try { if (sessionStorage.getItem("cxPasMoi")) return null; const K = JSON.parse(localStorage.getItem("mpCarte") || "null"), m = K && lire(K.c); if (m) return m;
    const c = localStorage.getItem("cxCode") || ""; return /^\d{5}$/.test(c) ? { c } : null; } catch(e){ return null; } };
  const prenomLocal = c => { try { const K = JSON.parse(localStorage.getItem("mpCarte") || "null"), m = K && lire(K.c); return m && m.c === c && K.p ? String(K.p).split(/\s+/)[0] : ""; } catch(e){ return ""; } };
  const nomGroupe = compte => { const c = compte && ACCES.data && ACCES.data.comptes[compte]; return c ? String(c.nom || compte).replace(/^Groupe\s+/i, "Groupe ") : compte ? "Groupe " + compte.toUpperCase() : ""; };

  /* écran « Entrer avec ma carte » : scanner (caméra si le navigateur sait lire les codes QR, sinon lecteur ou appareil photo de l'iPad), ou code d'élève */
  function ecranCarte(opt){
    cadre(ICO_CARTE + '<h2>Entrer avec ma carte</h2><p class="cx-sous">Scanne le code QR de ta carte étudiante, ou entre ton code d\'élève. Ensuite : ton NIP.</p>'
      + '<button type="button" class="cx-prim" id="cxScan">Scanner ma carte</button>'
      + '<div class="cx-cam" id="cxCam" hidden><video id="cxVid" playsinline muted></video><p>Place le code QR de ta carte devant la caméra.</p></div>'
      + '<p class="cx-note" id="cxNote" hidden>Avec l\'iPad : ouvre l\'appareil photo et vise le code QR de ta carte, puis touche le lien Métier+. Avec un lecteur de codes : scanne ta carte maintenant.</p>'
      + '<div id="cxCodeB" hidden><label for="cxCode">Code complet sous le code QR</label><input id="cxCode" class="cx-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="MP-12345-ABC123"></div>'
      + '<button type="button" class="cx-sec" id="cxCodeL">Entrer mon code d\'élève</button>'
      + '<p class="cx-err" hidden></p>');
    const code = OV.querySelector("#cxCode"), go = v => { const ca = lire(v); if (!ca) return erreur("Ça ressemble à MP-12345-ABC123 (sous le code QR de ta carte)."); arreterCam(); debut(ca, {}); };
    code.onkeydown = e => { if (e.key === "Enter") go(code.value); };
    code.oninput = () => { if (/MP-?\d{5}-?[A-Z0-9]{6}$/i.test(code.value.trim())) go(code.value); };
    OV.querySelector("#cxCodeL").onclick = () => { arreterCam(); ecranCode(); };
    OV.querySelector("#cxScan").onclick = () => scanner(go, code);
    if (opt && opt.scan) scanner(go, code);
  }
  let CAM = null;
  function arreterCam(){ if (CAM) { try { CAM.getTracks().forEach(t => t.stop()); } catch(e){} CAM = null; } }
  async function scanner(go, code){
    OV.querySelector("#cxCodeB").hidden = false; code.value = ""; code.focus();   /* un lecteur de codes (clavier) écrit ici */
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { OV.querySelector("#cxNote").hidden = false; return; }
    try { const det = new BarcodeDetector({ formats:["qr_code", "code_128"] }); CAM = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment" } });
      const v = OV.querySelector("#cxVid"); v.srcObject = CAM; await v.play(); OV.querySelector("#cxCam").hidden = false;
      const boucle = async () => { if (!CAM || !OV) return; try { const r = await det.detect(v); const t = r.map(x => x.rawValue).find(x => lire(x)); if (t) return go(t); } catch(e){} setTimeout(boucle, 250); };
      boucle(); }
    catch(e){ arreterCam(); OV.querySelector("#cxNote").hidden = false; } }

  /* clavier numérique commun. o = { ico, titre, sous, n (chiffres attendus), masque, max (touches permises), ok(v), trop(v) (message si v.length > n), lien:[texte, action] } */
  function ecranPave(o){
    cadre(o.ico + '<h2>' + esc(o.titre) + '</h2><p class="cx-sous">' + o.sous + '</p><div class="cx-cases' + (o.masque ? ' masque' : '') + '" aria-live="polite"></div>'
      + '<div class="cx-pave">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button type="button" data-n="' + n + '">' + n + '</button>').join("") + '<button type="button" data-n="x" aria-label="Effacer">Effacer</button><button type="button" data-n="0">0</button><button type="button" data-n="ok" class="ok">OK</button></div>'
      + '<div class="cx-prog" hidden><i></i><span>Vérification…</span></div><p class="cx-err" hidden></p>'
      + (o.lien ? '<button type="button" class="cx-lien" id="cxLien">' + esc(o.lien[0]) + '</button>' : ''));
    let v = ""; const cs = OV.querySelector(".cx-cases"), maj = () => { cs.innerHTML = Array.from({ length:Math.max(o.n, v.length) }, (_, i) => '<i class="' + (i < v.length ? "on" : "") + '">' + (i < v.length && !o.masque ? v[i] : "") + '</i>').join(""); };
    const envoyer = () => { if (v.length !== o.n) { const t = v.length > o.n && o.trop ? o.trop : o.manque; v = ""; maj(); erreur(t); secoue(); return; } const x = v; v = ""; maj(); erreur(""); o.ok(x); };
    const touche = n => { if (n === "x") v = v.slice(0, -1); else if (n === "ok") return envoyer(); else if (v.length < (o.max || o.n)) v += n;
      erreur(""); maj(); if (v.length > o.n) envoyer(); else if (o.auto && v.length === o.n) envoyer(); };
    OV.querySelectorAll("[data-n]").forEach(b => b.onclick = () => touche(b.dataset.n));
    if (o.lien) OV.querySelector("#cxLien").onclick = o.lien[1];
    OV.onkeydown = e => { if (/^\d$/.test(e.key)) touche(e.key); else if (e.key === "Backspace") touche("x"); else if (e.key === "Enter") touche("ok"); else if (e.key === "Escape") fermer(); };
    OV.tabIndex = -1; OV.focus(); maj(); }
  /* (a) « Ton code d'élève » : 5 cases visibles, envoi tout seul au 5e chiffre */
  function ecranCode(msg){
    ecranPave({ ico:ICO_CARTE, titre:"Ton code d'élève", sous:"Les 5 chiffres sous ton nom sur ta carte (aussi dans Mon accès).", n:5, auto:true, manque:"Ton code d'élève a 5 chiffres.",
      ok:c => debut({ c }, { confirmer:true }), lien:["J'ai ma carte : la scanner", () => ecranCarte({ scan:true })] });
    if (msg) { erreur(msg); secoue(); } }
  /* « c'est bien toi ? » : prénom seulement s'il est déjà sur cet appareil (Mon accès); sinon le groupe et les 2 derniers chiffres */
  function ecranConfirme(ca, r){
    const p = prenomLocal(ca.c), g = nomGroupe(r.compte);
    cadre(ICO_CARTE + '<h2>C\'est bien toi ?</h2><p class="cx-qui">' + (p ? esc(p) + (g ? ' · ' + esc(g) : '') : esc(g ? g + ' · ' : '') + 'code …' + esc(ca.c.slice(-2))) + '</p>'
      + '<button type="button" class="cx-prim" id="cxOui">Oui, c\'est moi</button><button type="button" class="cx-sec" id="cxNon">Non</button><p class="cx-err" hidden></p>');
    OV.querySelector("#cxOui").onclick = () => suite(ca, r);
    OV.querySelector("#cxNon").onclick = () => ecranCode(); }
  /* (b) « Ton NIP » : 4 points masqués */
  function ecranNip(ca, r, msg){
    ecranPave({ ico:ICO_CADENAS, titre:"Ton NIP", sous:"Les 4 chiffres que tu as choisis." + (prenomLocal(ca.c) ? " (" + esc(prenomLocal(ca.c)) + ")" : "") , n:4, max:5, masque:true, manque:"Ton NIP a 4 chiffres.", trop:DEJA_CODE,
      ok:nip => ouvrir(ca, nip, r.sel), lien:["Pas toi ?", () => { try { sessionStorage.setItem("cxPasMoi", "1"); localStorage.removeItem("cxCode"); } catch(e){} ecranCarte(); }] });
    if (msg) { erreur(msg); secoue(); } }

  async function debut(ca, o){
    o = o || {}; cadre('<h2>Un instant…</h2><div class="cx-prog"><i></i><span>Lecture de ton code d\'élève…</span></div><p class="cx-err" hidden></p>');
    let r; try { r = await rpc("carte_acces_debut", { p_code_h:await codeH(ca.c), p_id:ca.k ? await idDe(ca) : null, p_app:appareil() }); }
    catch(e){ if (e.absent && ca.k) return ancienne(ca); return retour(e.absent ? NON : e.message, o); }
    if (r.r === "pause") return retour(pauseTxt(r.s), o);
    if (r.r === "bloquee") return retour(BLOQUEE, o);
    if (r.r === "choisir") { let kg; try { kg = await deaes(await cleCarte(ca), r.a); } catch(e){ return retour(NON, o); } return choisir(ca, kg, await idDe(ca), ""); }
    if (r.r === "nip" || r.r === "activation") return o.confirmer ? ecranConfirme(ca, r) : suite(ca, r);
    if (!ca.k) return retour(o.confirmer ? "Code d'élève inconnu ou carte pas encore activée. Vérifie les 5 chiffres, ou demande à ton enseignant." : NON, o);
    /* transition : carte pas encore activée avec un NIP, mais ouverte avant le 29 nov. (carte seule) : elle marche encore tant que la transition dure */
    if (await ACCES._cx.mdpPermis()) { try { await ACCES._cx.ancienne(ca); return finir(); } catch(e){} }
    return retour(NON, o); }
  const suite = (ca, r) => r.r === "activation" ? activation(ca, "") : ecranNip(ca, r, "");
  function retour(msg, o){ (o && o.confirmer) ? ecranCode(msg) : (ecranCarte(), erreur(msg), secoue()); }
  async function ancienne(ca){   /* SQL pas encore installé : ancienne entrée par la carte seule (25 nov.) */
    try { await ACCES._cx.ancienne(ca); finir(); } catch(e){ retour(e.message); } }
  /* sans sa carte : code d'activation à usage unique (8 chiffres, 15 min) donné par l'enseignant */
  function activation(ca, msg){
    ecranPave({ ico:ICO_CARTE, titre:"Code d'activation", sous:"Première fois sans ta carte : demande à ton enseignant le code d'activation (8 chiffres).", n:8, manque:"Le code d'activation a 8 chiffres.", ok:async a => {
      attente(true, "Vérification du code d'activation…");
      try { const v = await actV(ca.c, a), r = await rpc("carte_acces_code_activation", { p_code_h:await codeH(ca.c), p_act:v, p_app:appareil() });
        if (r.r === "mauvais") return activation(ca, "Code d'activation incorrect.");
        if (r.r === "pause") return retour(pauseTxt(r.s)); if (r.r !== "choisir") return retour("Ce code d'activation n'est plus valide (15 minutes, une seule fois). Demande-en un autre.");
        choisir(ca, await deaes(await actCle(ca.c, a), r.a), v, ""); }
      catch(e){ attente(false); erreur(e.message); } } });
    if (msg) { erreur(msg); secoue(); } }
  /* NIP trop simple : 4 fois le même chiffre, suite (1234, 9876…), ou 4 premiers / derniers chiffres du code d'élève */
  const tropSimple = (n, c) => /^(\d)\1{3}$/.test(n) || "01234567890".includes(n) || "09876543210".includes(n) || n === c.slice(0, 4) || n === c.slice(-4);
  function choisir(ca, kg, preuve, msg){
    ecranPave({ ico:ICO_CADENAS, titre:"Choisis ton NIP", sous:"Ton code d'élève est reconnu. Choisis un NIP de <b>4 chiffres</b> (une seule fois). Garde-le pour toi.", n:4, max:5, masque:true, manque:"Ton NIP a 4 chiffres.", trop:DEJA_CODE, ok:n1 => {
      if (tropSimple(n1, ca.c)) return choisir(ca, kg, preuve, "Ce NIP est trop facile à deviner. Choisis-en un autre.");
      ecranPave({ ico:ICO_CADENAS, titre:"Confirme ton NIP", sous:"Entre le même NIP une deuxième fois.", n:4, max:5, masque:true, manque:"Ton NIP a 4 chiffres.", trop:DEJA_CODE, ok:async n2 => {
        if (n1 !== n2) return choisir(ca, kg, preuve, "Les deux NIP ne sont pas pareils. Recommence.");
        attente(true, "Enregistrement de ton NIP…");
        try { const sel = crypto.getRandomValues(new Uint8Array(16)), { kw, verif } = await nipCles(ca, n1, sel);
          const r = await rpc("carte_acces_activer", { p_code_h:await codeH(ca.c), p_preuve:preuve, p_sel:b64(sel), p_verif:verif, p_env:await aes(kw, kg), p_app:appareil() });
          if (r.r === "pause") return retour(pauseTxt(r.s)); if (r.r !== "ok") return retour(r.r === "mauvais" ? "Ce code d'activation n'est plus valide. Demande-en un autre." : NON);
          await entrerGroupe(kg, r.g, ca); }
        catch(e){ attente(false); erreur(e.message); } } }); } });
    if (msg) { erreur(msg); secoue(); } }
  async function ouvrir(ca, nip, sel){
    attente(true, "Vérification de ton NIP…");
    try { const { kw, verif } = await nipCles(ca, nip, unb64(sel));
      const r = await rpc("carte_acces_ouvrir", { p_code_h:await codeH(ca.c), p_verif:verif, p_app:appareil() });
      if (r.r === "mauvais") { attente(false); erreur("Code d'élève ou NIP incorrect."); secoue(); return; }
      if (r.r === "bloquee") return retour(BLOQUEE);
      if (r.r === "pause") { attente(false); erreur(pauseTxt(r.s)); secoue(); return; }
      if (r.r !== "ok") return retour(NON);
      await entrerGroupe(await deaes(kw, r.env), r.g, ca); }
    catch(e){ attente(false); erreur(e.message); } }
  async function entrerGroupe(kg, g, ca){
    if (!g) throw new Error("Le compte de ton groupe n'est pas prêt. Demande à ton enseignant.");
    let o; try { o = JSON.parse(dec.decode(await deaes(await kgCle(kg), g))); } catch(e){ throw new Error(NON); }
    await ACCES._cx.ouvrirGroupe(o, ca); try { localStorage.setItem("cxCode", ca.c); sessionStorage.removeItem("cxPasMoi"); } catch(e){} finir(); }
  function finir(){ arreterCam(); if (OV) { OV.remove(); OV = null; } const f = FIN; FIN = null; if (f) f.ok(); }
  /* entrée : promesse résolue quand la session du compte de groupe est ouverte.
     ca (carte scannée) → directement; sinon code d'élève retenu → écran du NIP; sinon écran de la carte (opt.scan) ou du code d'élève (opt.code) */
  function entrer(ca, opt){ if (FIN) fermer("remplacé"); opt = opt || {};
    return new Promise((ok, ko) => { FIN = { ok, ko }; const m = memo();
      if (ca) debut(ca, {}); else if (opt.scan) ecranCarte(opt); else if (m && !opt.code) debut(m, {}); else ecranCode(); }); }

  /* ================= Administration → Groupes et élèves → Cartes ================= */
  const jeton = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || '""') || ""; } catch(e){} return { p_ens:id, p_jeton:j }; };
  const noter = (action, cible) => rpc("carte_noter", Object.assign(jeton(), { p_action:action, p_cible:cible })).catch(() => false);
  const quand = t => t ? new Date(t).toLocaleDateString("fr-CA", { day:"numeric", month:"short" }) : "jamais";
  async function preparerCartes(compte, kg, cartes, forcer){
    const L = []; for (const ca of cartes) L.push({ id:await idDe(ca), code_h:await codeH(ca.c), a:await aes(await cleCarte(ca), kg) });
    return rpc("carte_acces_preparer", Object.assign(jeton(), { p_compte:compte, p_cartes:L, p_forcer:!!forcer })); }
  /* Kg du groupe : enveloppe de l'administrateur (serveur), ou nouvelle avec le mot de passe du groupe (1re fois) */
  async function kgDe(G){ if (!G || !G.env) return null; return new Uint8Array(await ACCES._cx.ouvrirEnv(G.env)); }
  /* Même règle que hp_cle (outils/horaire-avis.sql) : 2608PLCA1, 2608plc1 → 2608PLC; sinon le code tel quel */
  const hpCle = g => { const a = String(g || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
  const idGroupe = g => String(g || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
  /* o = { g:code du groupe de l'atelier, eleves:[{c,k,p}], compte?:identifiant imposé (ancien compte de groupe), toast } */
  async function admin(dlg, o){
    const W = dlg.ownerDocument.defaultView, $ = s => dlg.querySelector(s);
    const el = (o.eleves || []).filter(e => e && /^\d{5}$/.test(String(e.c)) && e.k).map(e => ({ c:String(e.c), k:String(e.k).toUpperCase(), p:e.p || "" }));
    const ids = {}; for (const e of el) ids[await idDe(e)] = e;
    let S; try { S = await rpc("carte_groupe_lire", jeton()); } catch(e){ if (e.absent) return false; S = { err:e.message }; }   /* SQL pas encore installé : l'ancienne fenêtre (25 nov.) reste */
    const fin = t => { dlg.innerHTML = '<h3>Cartes du groupe ' + esc(o.g) + '</h3><p>' + esc(t) + '</p><div class="pd-a"><button data-x>Fermer</button></div>'; dlg.querySelector("[data-x]").onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); return true; };
    if (S === null || (S && S.err)) return fin(S ? S.err : "Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), puis reviens.");
    if (!ACCES._cx.brouillon()) return fin("Ouvre les cartes depuis Administration → Comptes → Groupes et élèves.");
    let HOR = {}; try { HOR = ((await (await fetch("horaires/eleves.json", { cache:"no-cache" })).json()) || {}).groupes || {}; } catch(e){}
    const G = S.groupes || [], deCompte = id => G.find(x => x.compte === id), essai = /^ESSAI$/i.test(o.g);
    const compte = o.compte || idGroupe(o.g), progsTous = ACCES._cx.progs();
    const devine = progsTous.filter(p => /PLC/i.test(o.g) ? /plomberie/i.test(p) : /EGI/i.test(o.g) ? /entretien/i.test(p) : false);
    const horDefaut = essai ? (HOR["2608PLC1"] ? "2608PLC1" : Object.keys(HOR)[0]) : Object.keys(HOR).find(g => hpCle(g) === hpCle(o.g));   /* carte d'essai : DEP 1 par défaut (Jeremy) */
    let horChoix = null;
    const relire = async m => { S = await rpc("carte_groupe_lire", jeton()); G.length = 0; (S.groupes || []).forEach(x => G.push(x)); await dessin(m); };
    const dessin = async (msg, err) => {
      const g = deCompte(compte), C = g ? g.cartes.filter(c => ids[c.id]) : [], cpt = ACCES._cx.brouillon().comptes[compte];
      const pret = !!(g && cpt), nb = e => C.filter(c => c.etat === e).length, sans = el.filter(e => !C.some(c => ids[c.id] === e)).length;
      const avecHor = {}; for (const [hg, e] of Object.entries(HOR)) avecHor[hg] = cpt ? await ACCES._cx.horaireDe(compte, e.f) : false;
      const horActuel = Object.keys(avecHor).find(k => avecHor[k]); if (!horChoix) horChoix = horActuel || horDefaut || "";
      const etat = c => c.bloquee ? "bloquée (10 erreurs de NIP)" : c.etat === "active" ? "active" + (c.echecs ? " · " + c.echecs + " erreur" + (c.echecs > 1 ? "s" : "") : "") : c.etat === "attente" ? (c.expiree ? "expirée" : "NIP pas encore choisi") : "désactivée";
      const lig = c => { const e = ids[c.id]; return '<div class="agR" style="gap:8px;flex-wrap:wrap"><b>' + esc((e.p || "").split(/\s+/)[0] || "Élève") + ' <small style="font-weight:400;opacity:.7">' + esc(e.c) + '</small></b><span>' + etat(c) + ' · dernière entrée : ' + quand(c.derniere) + '</span>'
        + (c.etat === "desactivee" ? '<button data-re="' + c.id + '">Réactiver</button>' : (c.etat === "attente" ? '<button data-act="' + c.id + '" title="Pour l\'élève qui n\'a pas sa carte : 8 chiffres, 15 minutes, une seule fois">Code d\'activation</button>' : (c.bloquee ? '<button data-deb="' + c.id + '" class="on">Débloquer</button>' : '') + '<button data-zero="' + c.id + '">Remettre le NIP à zéro</button>') + '<button data-off="' + c.id + '">Désactiver</button>') + '</div>'; };
      const progsCpt = cpt ? (cpt.prog || []) : devine;
      dlg.style.maxWidth = "680px";
      dlg.innerHTML = '<h3>Cartes du groupe ' + esc(o.g) + '</h3><p>Chaque élève entre dans Métier+ avec sa carte (ou son code d\'élève) et un NIP de 4 chiffres qu\'il choisit. Il voit les livres des programmes cochés et l\'horaire de son groupe. Aucun prénom n\'est envoyé au serveur.</p>'
        + (cpt && cpt.priv && !g ? '<label>Mot de passe de l\'ancien compte de groupe « ' + esc(compte) + ' » (une seule fois)</label><input id="cxM" type="password" style="width:100%;min-height:44px;margin:6px 0 10px" autocomplete="off">' : '')
        + '<div class="agR" style="flex-wrap:wrap"><b>Livres</b><span>' + progsTous.map(p => '<label style="display:inline-flex;gap:6px;align-items:center;min-height:44px;margin-right:12px"><input type="checkbox" class="cxP" value="' + esc(p) + '"' + (progsCpt.includes(p) ? " checked" : "") + ' style="width:20px;height:20px">' + esc(p) + '</label>').join("") + '</span>' + (pret ? '<button data-progs>Appliquer</button>' : '') + '</div>'
        + (Object.keys(HOR).length ? '<div class="agR" style="flex-wrap:wrap"><b>' + (essai ? 'Horaire montré à la carte d\'essai' : 'Horaire du groupe') + '</b><span><select id="cxH" style="min-height:44px">' + Object.entries(HOR).map(([hg, e]) => '<option value="' + esc(hg) + '"' + (hg === horChoix ? " selected" : "") + '>' + esc(hg + (e.nom ? " (" + e.nom + ")" : "")) + '</option>').join("") + '</select> '
          + (horActuel ? 'donné : ' + esc(horActuel) : 'pas encore donné') + '</span><button data-hor' + (pret ? '' : ' disabled title="Active d\'abord les cartes"') + '>Donner l\'horaire à ce groupe</button></div>' : '')
        + '<p style="margin:4px 0 10px"><b>' + nb("active") + '</b> active' + (nb("active") > 1 ? 's' : '') + ' · <b>' + nb("attente") + '</b> en attente du NIP · <b>' + nb("desactivee") + '</b> désactivée' + (nb("desactivee") > 1 ? 's' : '') + (sans ? ' · <b>' + sans + '</b> élève' + (sans > 1 ? 's' : '') + ' sans carte activée' : '') + '</p>'
        + C.map(lig).join("")
        + '<p class="pd-er"' + (err ? '' : ' hidden') + '>' + esc(err || "") + '</p>' + (msg ? '<p style="color:#15803d;font-weight:600">' + esc(msg) + '</p>' : '')
        + '<div class="pd-a" style="flex-wrap:wrap;gap:8px"><button data-x>Fermer</button>' + (C.some(c => c.etat !== "desactivee") ? '<button data-tout>Désactiver toutes les cartes du groupe</button>' : '') + '<button data-ok class="on">' + (sans ? 'Activer ' + sans + ' carte' + (sans > 1 ? 's' : '') : 'Activer les cartes') + '</button></div>'
        + '<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Transition, carte d\'essai et effacement</summary>'
        + '<label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="cxT"' + (S.mdp_groupe ? " checked" : "") + ' style="width:22px;height:22px"> Connexion par mot de passe de groupe encore permise (anciens comptes de groupe)</label>'
        + (cpt && cpt.priv ? '<div class="agR"><b>Mot de passe du groupe</b><span>Ce compte a encore un mot de passe. Le retirer : un mot de passe qui a circulé ne sert plus à rien (les livres ne changent pas).</span><button data-retmdp' + (g ? '' : ' disabled') + '>Retirer le mot de passe de groupe</button></div>'
          : g && cpt && o.compte ? '<div class="agR"><b>Mot de passe du groupe</b><span>Retiré : on entre seulement avec la carte.</span><button data-remdp>Remettre un mot de passe</button></div>' : '')
        + (essai ? '' : '<div class="agR" style="flex-wrap:wrap"><b>Carte d\'essai</b><span>Ta carte du groupe ESSAI (avis aux administrateurs seulement)</span><input id="cxX" placeholder="MP-12345-ABC123" autocomplete="off" autocapitalize="characters" spellcheck="false" style="min-height:44px"><button data-essai>Ouvrir</button></div>')
        + '<div class="agR"><b>Effacement</b><span>Efface pour de bon les cartes désactivées depuis plus de 30 jours (Loi 25).</span><button data-purge>Effacer</button></div></details>';
      dlg.querySelector("[data-x]").onclick = () => dlg.close();
      const occupe = async (b, f) => { const t = b.textContent; b.disabled = true; b.textContent = "Un instant…"; try { await f(); } catch(e){ await dessin("", e.message); } finally { b.disabled = false; b.textContent = t; } };
      const progsCoches = () => [...dlg.querySelectorAll(".cxP:checked")].map(x => x.value);
      if ($("#cxH")) $("#cxH").onchange = e => { horChoix = e.target.value; };
      dlg.querySelector("[data-ok]").onclick = ev => occupe(ev.target, async () => {
        let gg = deCompte(compte), kg = await kgDe(gg), cp = ACCES._cx.brouillon().comptes[compte];
        if (!kg){   /* 1re fois : la clé du groupe (Kg) et, s'il le faut, le compte de groupe */
          let d; if (cp && cp.priv){ const m = $("#cxM") && $("#cxM").value; if (!m) throw new Error("Entre le mot de passe de l'ancien compte de groupe (une seule fois)."); d = await ACCES._cx.grpD(compte, m); }
          else if (cp) throw new Error("Le compte « " + compte + " » existe sans clé connue : retire-le dans Comptes et accès, puis recommence.");
          else d = await ACCES._cx.creerGroupe(compte, "Groupe " + o.g, progsCoches());
          kg = crypto.getRandomValues(new Uint8Array(32));
          if (await rpc("carte_groupe_ecrire", Object.assign(jeton(), { p_compte:compte, p_env:await ACCES._cx.envPourMoi(kg), p_g:await aes(await kgCle(kg), enc.encode(JSON.stringify(d))), p_emp:d.x.slice(0, 20) })) !== true) throw new Error("Le serveur a refusé (clé d'approbation de cet appareil ?)."); }
        else if (!cp){ const d = JSON.parse(dec.decode(await deaes(await kgCle(kg), gg.g))); await ACCES._cx.creerGroupe(compte, "Groupe " + o.g, progsCoches(), d); }   /* compte pas publié la dernière fois : refait avec la même clé */
        const n = await preparerCartes(compte, kg, el, false); if (n < 0) throw new Error("Le serveur a refusé.");
        await relire(n + " carte" + (n > 1 ? "s" : "") + " prête" + (n > 1 ? "s" : "") + ". Chaque élève choisit son NIP à sa première entrée (30 jours)." + (ACCES._cx.brouillon().comptes[compte] && !(ACCES.data.comptes || {})[compte] ? " Touche « Publier » pour que les cartes ouvrent les livres." : "")); });
      const bp = dlg.querySelector("[data-progs]"); if (bp) bp.onclick = () => occupe(bp, async () => { await ACCES._cx.programmes(compte, progsCoches()); await dessin("Livres changés dans le brouillon. Touche « Publier »."); });
      const bh = dlg.querySelector("[data-hor]"); if (bh) bh.onclick = () => occupe(bh, async () => { const hg = $("#cxH").value; await ACCES._cx.donnerHoraire(compte, hg, HOR);
        await noter("horaire_donne", compte + ">" + hg); await dessin("Horaire " + hg + " donné à ce groupe (seulement celui-là). Touche « Publier »."); });
      const tout = dlg.querySelector("[data-tout]"); if (tout) tout.onclick = ev => { if (!W.confirm("Désactiver toutes les cartes du groupe " + o.g + " (fin de formation) ? Leurs NIP et leurs clés sont effacés tout de suite.")) return;
        occupe(ev.target, async () => { const n = await rpc("carte_acces_desactiver", Object.assign(jeton(), { p_ids:null, p_compte:compte })); await relire(n + " carte(s) désactivée(s)."); }); };
      dlg.querySelectorAll("[data-act]").forEach(b => b.onclick = () => occupe(b, async () => { const kg = await kgDe(deCompte(compte)), e = ids[b.dataset.act]; if (!kg) throw new Error("Clé du groupe introuvable.");
        const a = String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, "0");
        if (await rpc("carte_acces_activation", Object.assign(jeton(), { p_id:b.dataset.act, p_act:await actV(e.c, a), p_blob:await aes(await actCle(e.c, a), kg) })) !== true) throw new Error("Le serveur a refusé.");
        await relire("Code d'activation de " + ((e.p || "").split(/\s+/)[0] || e.c) + " : " + a.slice(0, 4) + " " + a.slice(4) + " (code " + e.c + "; 15 minutes, une seule fois)."); }));
      dlg.querySelectorAll("[data-deb]").forEach(b => b.onclick = () => occupe(b, async () => { if (await rpc("carte_acces_debloquer", Object.assign(jeton(), { p_id:b.dataset.deb })) !== true) throw new Error("Le serveur a refusé."); await relire("Carte débloquée : l'élève entre avec son NIP habituel."); }));
      dlg.querySelectorAll("[data-off]").forEach(b => b.onclick = () => occupe(b, async () => { await rpc("carte_acces_desactiver", Object.assign(jeton(), { p_ids:[b.dataset.off], p_compte:null })); await relire("Carte désactivée."); }));
      dlg.querySelectorAll("[data-zero],[data-re]").forEach(b => b.onclick = () => occupe(b, async () => { const kg = await kgDe(deCompte(compte)); if (!kg) throw new Error("Clé du groupe introuvable : touche d'abord « Activer les cartes ».");
        await preparerCartes(compte, kg, [ids[b.dataset.zero || b.dataset.re]], true); await relire(b.dataset.zero ? "NIP remis à zéro : l'élève en choisit un nouveau à sa prochaine entrée." : "Carte réactivée : l'élève choisit un NIP à sa prochaine entrée."); }));
      $("#cxT").onchange = e => occupe(e.target, async () => { if (await rpc("carte_mdp_groupe_regler", Object.assign(jeton(), { p_on:e.target.checked })) !== true) throw new Error("Le serveur a refusé."); try { localStorage.setItem("cxMdpGroupe", e.target.checked ? "1" : "0"); } catch(x){} S.mdp_groupe = e.target.checked;
        await dessin(e.target.checked ? "Les élèves peuvent encore entrer avec le mot de passe du groupe." : "Le mot de passe de groupe ne fonctionne plus pour les élèves : seulement la carte et le NIP."); });
      const rm = dlg.querySelector("[data-retmdp]"); if (rm) rm.onclick = () => { if (!W.confirm("Retirer le mot de passe du compte « " + compte + " » ?\n\nAperçu : la clé du groupe protégée par ce mot de passe sera retirée de la liste des comptes à la publication. Les cartes actives continuent de fonctionner; les livres ne changent pas. Tu pourras remettre un nouveau mot de passe.\n\nConfirmer, puis toucher « Publier »."))
        return; occupe(rm, async () => { ACCES._cx.retirerMdp(compte); await noter("mdp_groupe_retire", compte); await dessin("Mot de passe retiré du brouillon. Touche « Publier » pour l'appliquer."); }); };
      const rp = dlg.querySelector("[data-remdp]"); if (rp) rp.onclick = () => { const m = W.prompt("Nouveau mot de passe du compte « " + compte + " » (au moins 10 caractères) :"); if (!m) return; if (m.length < 10) return dessin("", "Au moins 10 caractères.");
        occupe(rp, async () => { const g = deCompte(compte), kg = await kgDe(g); if (!kg || !g.g) throw new Error("Clé du groupe introuvable.");
          await ACCES._cx.remettreMdp(compte, JSON.parse(dec.decode(await deaes(await kgCle(kg), g.g))), m); await noter("mdp_groupe_remis", compte); await dessin("Nouveau mot de passe dans le brouillon. Touche « Publier »."); }); };
      const be = dlg.querySelector("[data-essai]"); if (be) be.onclick = () => { const ca = lire($("#cxX").value); if (!ca) return dessin("", "Carte d'essai : ça ressemble à MP-12345-ABC123.");
        admin(dlg, { g:"ESSAI", eleves:[{ c:ca.c, k:ca.k, p:"Essai" }] }); };
      dlg.querySelector("[data-purge]").onclick = ev => occupe(ev.target, async () => { const n = await rpc("carte_acces_purger", Object.assign(jeton(), { p_jours:30 })); await relire(n + " carte(s) effacée(s) pour de bon."); });
    };
    await dessin(); if (!dlg.open) dlg.showModal(); return true;
  }
  return { entrer, admin, lire, hpCle, idGroupe, _t:{ idDe, nipCles } };
})();
