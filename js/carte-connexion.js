/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — carte-connexion.js (29 nov. 2026)
   Connexion de l'élève avec SA carte (MP-<code>-<clé>) + un NIP de 5 lettres et chiffres (au moins 2 lettres; 30 nov.). Chargé à la demande par acces.js.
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
  /* 29 nov. (Jeremy : « comment faire pour qu'il ne se trompe pas ») : « Numéro d'élève » = 5 chiffres visibles (icône carte);
     « NIP » = 5 lettres et chiffres masqués (icône cadenas; 30 nov. : plus 4 chiffres). Jamais l'un pour l'autre. Le numéro d'élève est retenu sur l'appareil. */
  let OV = null, FIN = null;
  const ICO_CARTE = '<svg class="cx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/></svg>';
  const ICO_CADENAS = '<svg class="cx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const DEJA_CODE = "Ça, c'est ton numéro d'élève.";
  /* 29 nov. (Jeremy) : NIP = 5 caractères, lettres ET chiffres, au moins 2 lettres; en majuscules avant l'empreinte (insensible à la casse) */
  const REGLE_NIP = "Ton NIP : 5 lettres et chiffres, au moins 2 lettres.";
  const nipNorm = v => String(v || "").toUpperCase();
  function css(){ if (document.getElementById("cxCss")) return; const l = document.createElement("link"); l.id = "cxCss"; l.rel = "stylesheet"; l.href = "css/carte-connexion.css?v=5"; document.head.appendChild(l); }
  function fermer(raison){ arreterCam(); if (OV) { OV.remove(); OV = null; } const f = FIN; FIN = null; if (f) f.ko(new Error(raison || "annulé")); }
  function cadre(html){
    css(); if (!OV || !OV.isConnected) { OV = document.createElement("div"); OV.id = "cxOv"; OV.setAttribute("role", "dialog"); OV.setAttribute("aria-modal", "true"); document.body.appendChild(OV); }
    OV.onkeydown = null; OV.innerHTML = '<div class="cx-box"><button type="button" class="cx-x" id="cxX" aria-label="Fermer">×</button>' + html + '</div>';
    OV.querySelector("#cxX").onclick = () => fermer(); }
  const erreur = t => { const e = OV && OV.querySelector(".cx-err"); if (e) { e.textContent = t || ""; e.hidden = !t; } };
  const attente = (on, t) => { const p = OV && OV.querySelector(".cx-prog"); if (p) { p.hidden = !on; if (t) p.querySelector("span").textContent = t; } OV && OV.querySelectorAll(".cx-pave button, .cx-prim").forEach(b => b.disabled = !!on); };
  const secoue = () => { const b = OV && OV.querySelector(".cx-box"); if (b) { b.classList.remove("tremble"); void b.offsetWidth; b.classList.add("tremble"); } };
  /* numéro d'élève retenu sur cet appareil : Mon accès (mpCarte) ou la dernière entrée (cxCode); « Pas toi ? » l'oublie pour cette visite */
  /* 29 nov. (Jeremy : carte obligatoire) : numéro d'élève déjà utilisé sur cet appareil (seul cas où le code tapé + NIP suffit) */
  const connu = c => { try { const x = localStorage.getItem("cxCode") || "", K = JSON.parse(localStorage.getItem("mpCarte") || "null"), m = K && lire(K.c); return c ? x === c || !!(m && m.c === c) : !!(x || m); } catch(e){ return false; } };
  const NOUVEL = "Sur un nouvel appareil, scanne ta carte. Sans ta carte : ton enseignant te montre ton code QR (Portail) ou te donne un code d'activation.";
  const memo = () => { try { if (sessionStorage.getItem("cxPasMoi")) return null; const K = JSON.parse(localStorage.getItem("mpCarte") || "null"), m = K && lire(K.c); if (m) return m;
    const c = localStorage.getItem("cxCode") || ""; return /^\d{5}$/.test(c) ? { c } : null; } catch(e){ return null; } };
  const prenomLocal = c => { try { const K = JSON.parse(localStorage.getItem("mpCarte") || "null"), m = K && lire(K.c); return m && m.c === c && K.p ? String(K.p).split(/\s+/)[0] : ""; } catch(e){ return ""; } };
  const nomGroupe = compte => { const c = compte && ACCES.data && ACCES.data.comptes[compte]; return c ? String(c.nom || compte).replace(/^Groupe\s+/i, "Groupe ") : compte ? "Groupe " + compte.toUpperCase() : ""; };

  /* écran « Entrer avec ma carte » : scanner (caméra si le navigateur sait lire les codes QR, sinon lecteur ou appareil photo de l'iPad), ou numéro d'élève */
  function ecranCarte(opt){
    cadre(ICO_CARTE + '<h2>Entrer avec ma carte</h2><p class="cx-sous">Scanne ta carte (code QR ou code-barres). Ensuite : ton NIP.</p>'
      + '<button type="button" class="cx-prim" id="cxScan">Scanner ma carte</button>'
      + '<div class="cx-cam" id="cxCam" hidden><video id="cxVid" playsinline muted></video><p>Place le code QR de ta carte devant la caméra.</p></div>'
      + '<p class="cx-note" id="cxNote" hidden>Avec l\'iPad : ouvre l\'appareil photo et vise le code QR de ta carte, puis touche le lien Métier+. Avec un lecteur de codes : scanne ta carte maintenant.</p>'
      + '<div id="cxCodeB" hidden><label for="cxCode">Code complet sous le code QR</label><input id="cxCode" class="cx-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="MP-12345-ABC123"></div>'
      + '<button type="button" class="cx-sec" id="cxCodeL">Je n\'ai pas ma carte</button>'
      + '<p class="cx-err" hidden></p>');
    const code = OV.querySelector("#cxCode"), go = v => { const ca = lire(v); if (!ca) return erreur("Ça ressemble à MP-12345-ABC123 (sous le code QR de ta carte)."); arreterCam(); debut(ca, {}); };
    code.onkeydown = e => { if (e.key === "Enter") go(code.value); };
    code.oninput = () => { if (/MP-?\d{5}-?[A-Z0-9]{6}$/i.test(code.value.trim())) go(code.value); };
    OV.querySelector("#cxCodeL").onclick = () => { arreterCam(); ecranCode(); };   /* sans la carte : code d'activation seulement (ou le code QR montré par l'enseignant) */
    OV.querySelector("#cxScan").onclick = () => scanner(go, code);
    if (opt && opt.scan) scanner(go, code);
  }
  let CAM = null, BRUT = "";   /* BRUT : texte complet du dernier code scanné (carte.html y reprend le prénom et le groupe, #…&g=…&p=…) */
  function chargerJsqr(){ return window.jsQR ? Promise.resolve() : new Promise((ok, non) => { const sc = document.createElement("script"); sc.src = "js/jsqr.js?v=1"; sc.onload = ok; sc.onerror = non; document.head.appendChild(sc); }); }
  function arreterCam(){ if (CAM) { try { CAM.getTracks().forEach(t => t.stop()); } catch(e){} CAM = null; } }
  async function scanner(go, code){
    OV.querySelector("#cxCodeB").hidden = false; code.value = ""; code.focus();   /* un lecteur de codes (clavier) écrit ici */
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { OV.querySelector("#cxNote").hidden = false; return; }
    /* 30 nov. (Jeremy : « ça dit scanne ta carte, pas moyen d'ouvrir l'appareil photo ») : l'iPad (Safari) n'a pas BarcodeDetector :
       on lit alors le code QR nous-mêmes avec jsQR (js/jsqr.js, chargé seulement ici). */
    try { let lit;
      if ("BarcodeDetector" in window) { const det = new BarcodeDetector({ formats:["qr_code", "code_128"] }); lit = async v => (await det.detect(v)).map(x => x.rawValue); }
      else { await chargerJsqr(); const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently:true });
        lit = async v => { const w = v.videoWidth, h = v.videoHeight; if (!w) return []; const k = Math.min(1, 640 / Math.max(w, h)); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          cx.drawImage(v, 0, 0, cv.width, cv.height); const r = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts:"dontInvert" }); return r ? [r.data] : []; }; }
      CAM = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:"environment" } });
      const v = OV.querySelector("#cxVid"); v.srcObject = CAM; v.setAttribute("playsinline", ""); await v.play(); OV.querySelector("#cxCam").hidden = false;
      const boucle = async () => { if (!CAM || !OV) return; try { const t = (await lit(v)).find(x => lire(x)); if (t) { arreterCam(); BRUT = t; return go(t); } } catch(e){} setTimeout(boucle, 250); };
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
  /* NIP : clavier normal (lettres et chiffres), 5 cases visibles qui se remplissent, masqué avec un œil pour le montrer */
  function ecranNipTxt(o){
    cadre(ICO_CADENAS + '<h2>' + esc(o.titre) + '</h2><p class="cx-sous">' + o.sous + '</p>'
      + '<label class="cx-nipz"><span class="cx-cases masque cx-nipc" aria-hidden="true"></span><input id="cxNip" class="cx-nipi" type="password" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="8" aria-label="NIP"></label>'
      + '<div class="cx-nipb"><button type="button" class="cx-sec" id="cxOeil" aria-pressed="false">Montrer</button><button type="button" class="cx-prim" id="cxNipOk">OK</button></div>'
      + '<div class="cx-prog" hidden><i></i><span>Vérification…</span></div><p class="cx-err" hidden></p>'
      + (o.bio ? '<button type="button" class="cx-sec cx-bio" id="cxBio">Face ID</button>' : '')
      + (o.lien ? '<button type="button" class="cx-lien" id="cxLien">' + esc(o.lien[0]) + '</button>' : ''));
    if (o.bio) { const bb = OV.querySelector("#cxBio"), lire = async () => { bb.disabled = true; erreur("");
        try { const n = await BIO.nipLire(o.bio); o.ok(n, true); } catch(e){ if (e.message !== "annulé") erreur(e.message); } bb.disabled = false; };
      bb.onclick = lire; if (!o.sansAuto) setTimeout(lire, 250); }
    const i = OV.querySelector("#cxNip"), cs = OV.querySelector(".cx-nipc"), oe = OV.querySelector("#cxOeil"); let vu = false;
    let avant = 0; const maj = () => { const v = nipNorm(i.value); cs.classList.toggle("masque", !vu); cs.classList.remove("pret"); cs.innerHTML = Array.from({ length:Math.max(5, v.length) }, (_, k) => '<i class="' + (k < v.length ? "on" : "") + (k === v.length - 1 && v.length > avant ? " nv" : "") + '">' + (vu && k < v.length ? esc(v[k]) : "") + '</i>').join(""); avant = v.length; };
    const envoyer = () => { const v = nipNorm(i.value.trim()); i.value = ""; maj();
      if (/^\d{5}$/.test(v) && o.code && v === o.code) { erreur(DEJA_CODE); secoue(); return; }
      if (/[^A-Z0-9]/.test(v)) { erreur("Seulement des lettres (sans accent) et des chiffres."); secoue(); return; }
      if (!o.valide(v)) { erreur(REGLE_NIP); secoue(); return; }
      erreur(""); o.ok(v); };
    /* 30 nov. (Jeremy : « quand on écrit un mot de passe, ça devrait s'envoyer tout seul ») : au 5e caractère, si le NIP respecte la règle, il part sans OK */
    i.oninput = () => { erreur(""); maj(); const v = nipNorm(i.value.trim()); if (v.length === 5 && /^[A-Z0-9]{5}$/.test(v) && o.valide(v)) { i.disabled = true; cs.classList.add("pret"); setTimeout(() => { i.disabled = false; envoyer(); }, matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 450); } };
    i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (i.value.trim() && !cs.classList.contains("pret")) envoyer(); } else if (e.key === "Escape") fermer(); };
    oe.onclick = () => { vu = !vu; i.type = vu ? "text" : "password"; oe.textContent = vu ? "Cacher" : "Montrer"; oe.setAttribute("aria-pressed", vu); maj(); i.focus(); };
    OV.querySelector("#cxNipOk").onclick = envoyer;
    if (o.lien) OV.querySelector("#cxLien").onclick = o.lien[1];
    maj(); setTimeout(() => { try { i.focus({ preventScroll:true }); } catch(e){} }, 50); }
  /* (a) « Ton numéro d'élève » : 5 cases visibles, envoi tout seul au 5e chiffre */
  function ecranCode(msg){
    ecranPave({ ico:ICO_CARTE, titre:"Ton numéro d'élève", sous:connu() ? "Les 5 chiffres sous ton nom sur ta carte." : "Sans ta carte : ton numéro d'élève, puis le code d'activation de ton enseignant.", n:5, auto:true, manque:"Ton numéro d'élève a 5 chiffres.",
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
    /* NIP déjà choisis avant la nouvelle règle (4 chiffres) : encore acceptés jusqu'au prochain « NIP à zéro » */
    ecranNipTxt({ titre:"Ton NIP", sous:"Les 5 lettres et chiffres que tu as choisis." + (prenomLocal(ca.c) ? " (" + esc(prenomLocal(ca.c)) + ")" : ""), code:ca.c,
      valide:v => /^[A-Z0-9]{5}$/.test(v) || /^\d{4}$/.test(v),
      bio:window.BIO && BIO.nipDispo("carte|" + ca.c) ? "carte|" + ca.c : null, sansAuto:!!msg,
      ok:(nip, parBio) => ouvrir(ca, nip, r.sel, parBio), lien:["Pas toi ?", () => { try { sessionStorage.setItem("cxPasMoi", "1"); localStorage.removeItem("cxCode"); } catch(e){} ecranCarte(); }] });
    if (msg) { erreur(msg); secoue(); } }

  const chargerBio = () => window.BIO ? Promise.resolve() : !window.PublicKeyCredential ? Promise.reject(new Error("non")) : new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "js/bio.js?v=2"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
  async function debut(ca, o){
    o = o || {}; try { if (localStorage.getItem("mpBioN|carte|" + ca.c)) await chargerBio(); } catch(e){} cadre('<h2>Un instant…</h2><div class="cx-prog"><i></i><span>Lecture de ton numéro d\'élève…</span></div><p class="cx-err" hidden></p>');
    let r; try { r = await rpc("carte_acces_debut", { p_code_h:await codeH(ca.c), p_id:ca.k ? await idDe(ca) : null, p_app:appareil() }); }
    catch(e){ return retour(e.absent ? NON : e.message, o); }
    if (r.r === "pause") return retour(pauseTxt(r.s), o);
    if (r.r === "bloquee") return retour(BLOQUEE, o);
    if (r.r === "choisir") { let kg; try { kg = await deaes(await cleCarte(ca), r.a); } catch(e){ return retour(NON, o); } return choisir(ca, kg, await idDe(ca), ""); }
    if (r.r === "nip" && !ca.k && !connu(ca.c)) return retour(NOUVEL, o);   /* code tapé sans la carte, appareil inconnu : refusé */
    if (r.r === "nip" || r.r === "activation") return o.confirmer ? ecranConfirme(ca, r) : suite(ca, r);
    if (!ca.k) return retour(o.confirmer ? "Numéro d'élève inconnu ou carte pas encore activée. Vérifie les 5 chiffres, ou demande à ton enseignant." : NON, o);
    return retour(NON, o); }
  const suite = (ca, r) => r.r === "activation" ? activation(ca, "") : ecranNip(ca, r, "");
  function retour(msg, o){ (o && o.confirmer) ? ecranCode(msg) : (ecranCarte(), erreur(msg), secoue()); }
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
  /* NIP trop simple : 4 fois le même chiffre, suite (1234, 9876…), ou 4 premiers / derniers chiffres du numéro d'élève */
  const SUITES = ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "0123456789"].flatMap(x => [x, [...x].reverse().join("")]);
  const nipValide = v => /^[A-Z0-9]{5}$/.test(v) && (v.match(/[A-Z]/g) || []).length >= 2 && /\d/.test(v);
  /* trop simple : même caractère répété, suite de 4 (ABCD, 1234…), « NIP », le début du prénom connu sur cet appareil, 3 chiffres de suite du numéro d'élève */
  const tropSimple = (n, c) => { const P = prenomLocal(c).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
    if (/^(.)\1+$/.test(n) || /(.)\1\1/.test(n) || n.includes("NIP")) return true;
    for (let k = 0; k + 4 <= n.length; k++) if (SUITES.some(x => x.includes(n.slice(k, k + 4)))) return true;
    if (P.length >= 3 && n.includes(P.slice(0, 3))) return true;
    for (let k = 0; k + 3 <= c.length; k++) if (n.includes(c.slice(k, k + 3))) return true;
    return false; };
  function choisir(ca, kg, preuve, msg){
    ecranNipTxt({ titre:"Choisis ton NIP", sous:"Choisis un NIP de <b>5 lettres et chiffres</b>, au moins 2 lettres (une seule fois). Garde-le pour toi.", code:ca.c, valide:nipValide, ok:n1 => {
      if (tropSimple(n1, ca.c)) return choisir(ca, kg, preuve, "Ce NIP est trop facile à deviner. Choisis-en un autre.");
      ecranNipTxt({ titre:"Confirme ton NIP", sous:"Entre le même NIP une deuxième fois.", code:ca.c, valide:nipValide, ok:async n2 => {
        if (n1 !== n2) return choisir(ca, kg, preuve, "Les deux NIP ne sont pas pareils. Recommence.");
        attente(true, "Enregistrement de ton NIP…");
        try { const sel = crypto.getRandomValues(new Uint8Array(16)), { kw, verif } = await nipCles(ca, n1, sel);
          const r = await rpc("carte_acces_activer", { p_code_h:await codeH(ca.c), p_preuve:preuve, p_sel:b64(sel), p_verif:verif, p_env:await aes(kw, kg), p_app:appareil() });
          if (r.r === "pause") return retour(pauseTxt(r.s)); if (r.r !== "ok") return retour(r.r === "mauvais" ? "Ce code d'activation n'est plus valide. Demande-en un autre." : NON);
          await entrerGroupe(kg, r.g, ca); }
        catch(e){ attente(false); erreur(e.message); } } }); } });
    if (msg) { erreur(msg); secoue(); } }
  async function ouvrir(ca, nip, sel, parBio){
    attente(true, "Vérification de ton NIP…");
    try { const { kw, verif } = await nipCles(ca, nip, unb64(sel));
      const r = await rpc("carte_acces_ouvrir", { p_code_h:await codeH(ca.c), p_verif:verif, p_app:appareil() });
      if (r.r === "mauvais") { attente(false); if (parBio && window.BIO) { BIO.nipOublier("carte|" + ca.c); return ecranNip(ca, { sel }, "Ton NIP a changé : entre ton nouveau NIP."); } erreur("Numéro d'élève ou NIP incorrect."); secoue(); return; }
      if (r.r === "bloquee") return retour(BLOQUEE);
      if (r.r === "pause") { attente(false); erreur(pauseTxt(r.s)); secoue(); return; }
      if (r.r !== "ok") return retour(NON);
      await entrerGroupe(await deaes(kw, r.env), r.g, ca);
      /* 3 déc. (Jeremy : « Face ID sur Mon accès ») : NIP bien entré → Face ID proposé pour la prochaine fois (cet appareil seulement) */
      if (!parBio) chargerBio().then(() => BIO.nipProposer("carte|" + ca.c, prenomLocal(ca.c) || "Élève " + ca.c, nip)).catch(() => {}); }
    catch(e){ attente(false); erreur(e.message); } }
  async function entrerGroupe(kg, g, ca){
    if (!g) throw new Error("Le compte de ton groupe n'est pas prêt. Demande à ton enseignant.");
    let o; try { o = JSON.parse(dec.decode(await deaes(await kgCle(kg), g))); } catch(e){ throw new Error(NON); }
    await ACCES._cx.ouvrirGroupe(o, ca); try { localStorage.setItem("cxCode", ca.c); sessionStorage.removeItem("cxPasMoi"); } catch(e){} finir(); }
  function finir(){ arreterCam(); if (OV) { OV.remove(); OV = null; } const f = FIN; FIN = null; if (f) f.ok(); }
  /* entrée : promesse résolue quand la session du compte de groupe est ouverte.
     ca (carte scannée) → directement; sinon numéro d'élève retenu → écran du NIP; sinon écran de la carte (opt.scan) ou du numéro d'élève (opt.code) */
  function entrer(ca, opt){ if (FIN) fermer("remplacé"); opt = opt || {};
    return new Promise((ok, ko) => { FIN = { ok, ko }; const m = memo();
      if (ca) debut(ca, {}); else if (opt.scan) ecranCarte(opt); else if (m && !opt.code) debut(m, {}); else if (opt.code) ecranCode(); else ecranCarte(opt); }); }

  /* ================= Administration → Gestion de classe → Cartes ================= */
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
  /* 29 nov. : styles de la fenêtre (elle vit dans le document du cadre de la Gestion de classe) */
  function stylerAdmin(d){ if (d.getElementById("cxaCss")) return; const st = d.createElement("style"); st.id = "cxaCss"; st.textContent = `
    dialog .cxa-int{margin:0 0 14px}
    dialog .cxa-prim{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;min-height:64px;padding:12px 18px;border:0;border-radius:14px;background:#EB6A22;color:#fff;font:inherit;text-align:left;cursor:pointer}
    dialog .cxa-prim b{font-size:17px}dialog .cxa-prim small{font-size:13.5px;opacity:.92}dialog .cxa-prim:disabled{opacity:.6}
    dialog .cxa-fait{font-weight:600;color:#15803d}dialog .cxa-ok{color:#15803d;font-weight:600}
    dialog details{margin:12px 0 0}dialog summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600}
    dialog .cxa-pl{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center}dialog .cxa-pl label{display:inline-flex;gap:8px;align-items:center;min-height:44px}dialog .cxa-pl input{width:20px;height:20px}
    dialog .cxa-nb{margin:14px 0 6px}
    dialog .cxa-r{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 0;border-top:1px solid var(--ligne,#e2ddd3)}dialog .cxa-r.bloq b{color:#dc2626}
    dialog .cxa-n{flex:1 1 220px;min-width:0}dialog .cxa-n b{display:block}dialog .cxa-n small{font-weight:400;opacity:.7}dialog .cxa-n span{font-size:13.5px;color:var(--gris,#6b665e)}
    dialog .cxa-b{display:flex;flex-wrap:wrap;gap:6px}
    dialog .cxa-r button,dialog .agR button,dialog .cxa-essai button,dialog .cxa-pl button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--ligne,#d9d2c5);background:var(--carte,#fff);color:inherit;font:inherit;font-weight:600;cursor:pointer}
    dialog .cxa-r button.on{background:#EB6A22;border-color:#EB6A22;color:#fff}
    dialog .cxa-essai{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid var(--ligne,#e2ddd3)}dialog .cxa-essai span{font-weight:600;flex:1 0 100%}
    dialog .cxa-essai input{flex:1 1 180px;min-width:0;min-height:44px}
    dialog .agR{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 0;border-top:1px solid var(--ligne,#e2ddd3)}dialog .agR b{min-width:120px}dialog .agR span{flex:1 1 200px}
    dialog label.agR{min-height:44px}dialog label.agR input{width:22px;height:22px}dialog #cxH{min-height:44px;max-width:100%}
    dialog .pd-a{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}dialog .pd-a button{min-height:44px}
    dialog details.cxa-m{margin:0;position:relative}dialog .cxa-m summary{list-style:none;justify-content:center;min-width:44px;padding:0 12px;border:1px solid var(--ligne,#d9d2c5);border-radius:10px;font-size:20px;line-height:1}
    dialog .cxa-m summary::-webkit-details-marker{display:none}dialog .cxa-m[open] summary{background:var(--ligne,#e2ddd3)}dialog .cxa-m button{margin-top:6px}
    dialog .cxa-fin{border-top:1px solid var(--ligne,#e2ddd3);margin-top:14px;padding-top:4px}dialog .cxa-fin .cxa-b{flex-direction:column;align-items:stretch}dialog .cxa-fin p{font-size:13.5px;color:var(--gris,#6b665e);margin:8px 0 0}
    dialog .cxa-r button.dang,dialog .cxa-fin button.dang{border-color:#dc2626;color:#dc2626}`; (d.head || d.documentElement).append(st); }
  /* 29 nov. : état des cartes d'un groupe pour la vue d'ensemble de la Gestion de classe (une lecture, gardée 60 s) */
  let ETAT = null;
  async function etatGroupe(g, eleves){
    if (!ETAT || Date.now() - ETAT.t > 60000) ETAT = { t:Date.now(), p:rpc("carte_groupe_lire", jeton()) };
    let S; try { S = await ETAT.p; } catch(e){ ETAT = null; return null; } if (!S || !S.groupes) return null;
    const G = S.groupes.find(x => x.compte === idGroupe(g)); if (!G) return { active:0, attente:0, bloquee:0, sans:(eleves || []).length, actif:false };
    const ids = new Set(); for (const e of eleves || []) ids.add(await idDe(e)); const C = (G.cartes || []).filter(c => ids.has(c.id));
    return { active:C.filter(c => c.etat === "active" && !c.bloquee).length, attente:C.filter(c => c.etat === "attente").length, bloquee:C.filter(c => c.bloquee).length, sans:Math.max(0, ids.size - C.length), actif:true }; }
  const oublierEtat = () => { ETAT = null; };
  /* ---------- 29 nov. (Jeremy : « je veux ça simple, mon Dieu ») : plus d'étape « Activer les cartes » ----------
     activer() : le compte du groupe (programme déduit du code), les cartes des élèves et l'horaire du groupe (règle hp_cle), sans fenêtre.
     activerTous() : plusieurs groupes, puis UNE publication (même publication que « Publier » de l'Administration).
     Appelés par la Gestion de classe (groupe créé, élèves ajoutés, 1re ouverture) et par « Activer ma carte d'essai ». */
  let HOR_C = null;
  const horaires = async () => { if (!HOR_C) try { HOR_C = ((await (await fetch("horaires/eleves.json", { cache:"no-cache" })).json()) || {}).groupes || {}; } catch(e){ HOR_C = {}; } return HOR_C; };
  const progsDe = g => ACCES._cx.progs().filter(p => /PLC/i.test(g) ? /plomberie/i.test(p) : /EGI/i.test(g) ? /entretien/i.test(p) : false);
  const horDe = (g, HOR) => /^ESSAI$/i.test(g) ? (HOR["2608PLC1"] ? "2608PLC1" : Object.keys(HOR)[0]) : Object.keys(HOR).find(k => hpCle(k) === hpCle(g));   /* carte d'essai : DEP 1 (Jeremy) */
  const normEl = L => (L || []).filter(e => e && /^\d{5}$/.test(String(e.c)) && e.k).map(e => ({ c:String(e.c), k:String(e.k).toUpperCase(), p:e.p || "" }));
  async function lireGroupes(){ let S; try { S = await rpc("carte_groupe_lire", jeton()); } catch(e){ throw new Error(e.absent ? "Le serveur des cartes n'est pas installé." : e.message); }
    if (!S) throw new Error("Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), puis reviens."); return S; }
  async function activer(g, eleves, S){
    if (!ACCES._cx.brouillon()) throw new Error("Ouvre la Gestion de classe depuis l'Administration.");
    S = S || await lireGroupes(); const el = normEl(eleves), compte = idGroupe(g), HOR = await horaires(), br = ACCES._cx.brouillon();
    let gg = (S.groupes || []).find(x => x.compte === compte), kg = await kgDe(gg), cp = br.comptes[compte], neuf = false;
    if (!kg){   /* 1re fois : compte neuf (sans mot de passe); un ancien compte (mot de passe de groupe) est remplacé */
      if (cp){ const avaitMdp = !!cp.priv; ACCES._cx.remplacerGroupe(compte); if (avaitMdp) await noter("mdp_groupe_retire", compte); }
      const d = await ACCES._cx.creerGroupe(compte, "Groupe " + g, progsDe(g)); kg = crypto.getRandomValues(new Uint8Array(32)); neuf = true;
      if (await rpc("carte_groupe_ecrire", Object.assign(jeton(), { p_compte:compte, p_env:await ACCES._cx.envPourMoi(kg), p_g:await aes(await kgCle(kg), enc.encode(JSON.stringify(d))), p_emp:d.x.slice(0, 20) })) !== true) throw new Error("Le serveur a refusé (clé d'approbation de cet appareil ?)."); }
    else if (!cp){ const d = JSON.parse(dec.decode(await deaes(await kgCle(kg), gg.g))); await ACCES._cx.creerGroupe(compte, "Groupe " + g, progsDe(g), d); neuf = true; }
    else if (cp.priv){ ACCES._cx.retirerMdp(compte); await noter("mdp_groupe_retire", compte); }   /* ancien mot de passe de groupe : retiré */
    const n = el.length ? await preparerCartes(compte, kg, el, false) : 0; if (n < 0) throw new Error("Le serveur a refusé.");
    const hg = horDe(g, HOR); let hor = "";
    if (hg && HOR[hg] && (neuf || !(await ACCES._cx.horaireDe(compte, HOR[hg].f)))){ await ACCES._cx.donnerHoraire(compte, hg, HOR); await noter("horaire_donne", compte + ">" + hg); hor = HOR[hg].nom || hg; }
    ETAT = null; return { g, compte, n, hor }; }
  /* groupes = [{ g, eleves }] : ceux dont un élève n'a pas encore de carte; une seule publication à la fin */
  async function activerTous(groupes, o){
    o = o || {}; const S = await lireGroupes(), faits = [];
    for (const x of groupes){ o.etape && o.etape("Cartes du groupe " + x.g + "…"); faits.push(await activer(x.g, x.eleves, S)); }
    if (!faits.length) return { faits, pub:"rien" };
    o.etape && o.etape("Publication…"); let pub, err = null; try { pub = await ACCES._cx.publier(); } catch(e){ err = e.message; }
    return { faits, pub, err }; }
  /* groupes qui ont des élèves sans carte (une lecture) */
  async function aActiver(groupes){ const S = await lireGroupes(), R = [];
    for (const x of groupes){ const el = normEl(x.eleves); if (!el.length) continue; const G = (S.groupes || []).find(y => y.compte === idGroupe(x.g)), br = ACCES._cx.brouillon();
      if (!G || !br || !br.comptes[idGroupe(x.g)]){ R.push(x); continue; }
      const ids = new Set((G.cartes || []).map(c => c.id)); for (const e of el) if (!ids.has(await idDe(e))){ R.push(x); break; } }
    return R; }

  /* 30 nov. (Jeremy : groupe « 2609… » créé par erreur = 2608) : code du groupe corrigé (CLASSE.renommerGroupe) → les cartes suivent.
     1) compte du nouveau groupe prêt (activer : programme, cartes absentes, horaire du nouveau code, ex. 2608 → 2608PLC1);
     2) cartes de l'ancien compte déplacées vers le nouveau (carte_acces_preparer p_forcer : même rangée, compte changé). Le NIP NE PEUT PAS
        être gardé : il protège la clé (Kg) de l'ancien compte; l'élève en choisit un nouveau à sa prochaine entrée (carte ou code d'activation);
     3) ancien compte : cartes restantes désactivées, horaire retiré, compte retiré de comptes.json (livres compris); UNE publication.
     Carte déjà désactivée exprès : laissée telle quelle. etat(ancien, eleves) = aperçu : combien ont déjà choisi un NIP. */
  async function etatDeplacer(g0, eleves){ const S = await lireGroupes(), G = (S.groupes || []).find(x => x.compte === idGroupe(g0)); if (!G) return { cartes:0, nip:0, compte:false };
    const ids = new Set(); for (const e of normEl(eleves)) ids.add(await idDe(e)); const C = (G.cartes || []).filter(c => ids.has(c.id) && c.etat !== "desactivee");
    return { cartes:C.length, nip:C.filter(c => c.etat === "active").length, compte:true }; }
  async function deplacerGroupe(g0, g1, eleves, o){
    o = o || {}; const c0 = idGroupe(g0), c1 = idGroupe(g1); if (!c0 || !c1 || c0 === c1) return { deplacees:0, nip:0, pub:"rien" };
    if (!ACCES._cx.brouillon()) throw new Error("Ouvre la Gestion de classe depuis l'Administration.");
    const el = normEl(eleves); let S = await lireGroupes();
    o.etape && o.etape("Cartes du groupe " + g1 + "…"); const f = await activer(g1, el, S);
    S = await lireGroupes(); const G0 = (S.groupes || []).find(x => x.compte === c0), G1 = (S.groupes || []).find(x => x.compte === c1);
    const kg1 = await kgDe(G1); if (!kg1) throw new Error("Cartes du groupe " + g1 + " pas prêtes.");
    const L = [], C0 = G0 ? (G0.cartes || []) : []; let nip = 0;
    for (const e of el){ const id = await idDe(e), y = C0.find(z => z.id === id); if (y && y.etat !== "desactivee"){ L.push(e); if (y.etat === "active") nip++; } }
    let n = 0; if (L.length){ o.etape && o.etape("Cartes déplacées vers " + g1 + "…"); n = await preparerCartes(c1, kg1, L, true); if (n < 0) throw new Error("Le serveur a refusé de déplacer les cartes."); }
    let des = 0; if (G0 && C0.length){   /* restes de l'ancien compte (cartes déplacées : déjà au nouveau) */
      des = await rpc("carte_acces_desactiver", Object.assign(jeton(), { p_ids:null, p_compte:c0 })); if (des < 0) des = 0; }
    const br = ACCES._cx.brouillon(); let retire = false;
    if (br.comptes[c0] && br.comptes[c0].eleve){ try { await ACCES._cx.donnerHoraire(c0, "", await horaires()); } catch(e){} ACCES._cx.remplacerGroupe(c0); retire = true; }
    await noter("groupe_renomme", c0 + ">" + c1); ETAT = null;
    o.etape && o.etape("Publication…"); let pub, err = null; try { pub = await ACCES._cx.publier(); } catch(e){ err = e.message; }
    return { deplacees:n, nip, desactivees:des, ancienRetire:retire, hor:f.hor, pub, err }; }

  /* ---------- fenêtre « Cartes » : la liste des élèves et, par élève, Débloquer · Code d'activation · NIP à zéro; ma carte d'essai en bas ---------- */
  async function admin(dlg, o){
    const $ = s => dlg.querySelector(s), el = normEl(o.eleves), ids = {}; for (const e of el) ids[await idDe(e)] = e;
    const compte = idGroupe(o.g), ADM = !!(ACCES.session && ACCES.session.admin); stylerAdmin(dlg.ownerDocument); dlg.style.maxWidth = "600px";
    const fin = t => { dlg.innerHTML = '<h3>Cartes · ' + esc(o.g) + '</h3><p>' + esc(t) + '</p><div class="pd-a"><button data-x>Fermer</button></div>'; dlg.querySelector("[data-x]").onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); return true; };
    let S; try { S = await lireGroupes(); } catch(e){ return fin(e.message); }
    if (!ACCES._cx.brouillon()) return fin("Ouvre la Gestion de classe depuis l'Administration.");
    const relire = async m => { ETAT = null; S = await rpc("carte_groupe_lire", jeton()); await dessin(m); };
    const etat = c => c.bloquee ? "Bloquée" : c.etat === "active" ? "NIP choisi" : c.etat === "attente" ? (c.expiree ? "Expirée" : "NIP pas encore choisi") : "Désactivée";
    const dessin = async (msg, err) => {
      const G = (S.groupes || []).find(x => x.compte === compte), C = G ? (G.cartes || []).filter(c => ids[c.id]) : [], sans = el.filter(e => !C.some(c => ids[c.id] === e));
      const lig = c => { const e = ids[c.id]; return '<div class="cxa-r' + (c.bloquee ? ' bloq' : '') + '"><div class="cxa-n"><b>' + esc((e.p || "").split(/\s+/)[0] || "Élève") + ' <small>' + esc(e.c) + '</small></b><span>' + etat(c) + '</span></div><div class="cxa-b">'
        + (c.bloquee ? '<button data-deb="' + c.id + '" class="on">Débloquer</button>' : '')
        + (c.etat === "attente" ? '<button data-act="' + c.id + '">Code d\'activation</button>' : '')
        + (c.etat === "active" ? '<button data-zero="' + c.id + '">NIP à zéro</button>' : '')
        + (ADM && c.etat !== "desactivee" ? '<details class="cxa-m"><summary aria-label="Autres actions">…</summary><button data-des="' + c.id + '">Désactiver la carte</button></details>' : '') + '</div></div>'; };
      dlg.innerHTML = '<h3>Cartes · ' + esc(o.g) + '</h3>'
        + '<div class="cxa-l">' + C.map(lig).join("") + sans.map(e => '<div class="cxa-r"><div class="cxa-n"><b>' + esc((e.p || "").split(/\s+/)[0] || "Élève") + ' <small>' + esc(e.c) + '</small></b><span>Carte en préparation</span></div></div>').join("")
        + (!C.length && !sans.length ? '<p class="cxa-int">Aucun élève avec un code dans ce groupe.</p>' : '') + '</div>'
        + '<p class="pd-er"' + (err ? '' : ' hidden') + '>' + esc(err || "") + '</p>' + (msg ? '<p class="cxa-ok">' + esc(msg) + '</p>' : '')
        + (ADM && C.length ? '<details class="cxa-fin"><summary>Fin de formation</summary><div class="cxa-b"><button data-destous>Désactiver toutes les cartes du groupe (fin de formation)</button>'
          + '<button data-purger>Effacer les cartes désactivées depuis 30 jours</button></div><p>Une carte désactivée n\'ouvre plus rien. Après 30 jours, « Effacer » la retire du serveur pour de bon (Loi 25).</p></details>' : '')
        + '<div class="cxa-essai"><input id="cxX" placeholder="Ma carte d\'essai : MP-12345-ABC123" aria-label="Ma carte d\'essai" autocomplete="off" autocapitalize="characters" spellcheck="false"><button data-essai>Activer ma carte d\'essai</button></div>'
        + '<div class="pd-a"><button data-x>Fermer</button></div>';
      $("[data-x]").onclick = () => dlg.close();
      const occupe = async (b, f) => { b.disabled = true; b.textContent = "Un instant…"; try { await f(); } catch(e){ await dessin("", e.message); } };
      const kgG = async () => { const kg = await kgDe((S.groupes || []).find(x => x.compte === compte)); if (!kg) throw new Error("Cartes pas encore prêtes : rouvre la Gestion de classe."); return kg; };
      dlg.querySelectorAll("[data-act]").forEach(b => b.onclick = () => occupe(b, async () => { const kg = await kgG(), e = ids[b.dataset.act];
        const a = String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, "0");
        if (await rpc("carte_acces_activation", Object.assign(jeton(), { p_id:b.dataset.act, p_act:await actV(e.c, a), p_blob:await aes(await actCle(e.c, a), kg) })) !== true) throw new Error("Le serveur a refusé.");
        await relire("Code d'activation de " + ((e.p || "").split(/\s+/)[0] || e.c) + " : " + a.slice(0, 4) + " " + a.slice(4) + " (15 minutes, une seule fois)."); }));
      dlg.querySelectorAll("[data-deb]").forEach(b => b.onclick = () => occupe(b, async () => { if (await rpc("carte_acces_debloquer", Object.assign(jeton(), { p_id:b.dataset.deb })) !== true) throw new Error("Le serveur a refusé."); await relire("Carte débloquée."); }));
      dlg.querySelectorAll("[data-zero]").forEach(b => b.onclick = () => occupe(b, async () => { await preparerCartes(compte, await kgG(), [ids[b.dataset.zero]], true); await relire("NIP remis à zéro : l'élève en choisit un nouveau."); }));
      /* 30 nov. : élève qui quitte le groupe, fin de formation, effacement (Loi 25); administrateur seulement, confirmation au 2e toucher */
      const confirmer = (b, t, f) => { if (!b.dataset.sur) { b.dataset.sur = "1"; b.classList.add("dang"); b.textContent = t; return; } occupe(b, f); };
      dlg.querySelectorAll("[data-des]").forEach(b => b.onclick = () => { const e = ids[b.dataset.des], p = (e.p || "").split(/\s+/)[0] || e.c;
        confirmer(b, "Confirmer : " + p + " ne pourra plus entrer", async () => { if (await desactiver([b.dataset.des]) !== 1) throw new Error("Le serveur a refusé."); await noter("carte_desactivee", compte); await relire("Carte de " + p + " désactivée."); }); });
      { const b = $("[data-destous]"); if (b) b.onclick = () => confirmer(b, "Confirmer : plus aucun élève du groupe ne pourra entrer", async () => {
        const n = await rpc("carte_acces_desactiver", Object.assign(jeton(), { p_ids:null, p_compte:compte })); if (n < 0) throw new Error("Le serveur a refusé."); await relire(n + " carte" + (n > 1 ? "s" : "") + " désactivée" + (n > 1 ? "s" : "") + "."); }); }
      { const b = $("[data-purger]"); if (b) b.onclick = () => confirmer(b, "Confirmer : effacer pour de bon", async () => {
        const n = await rpc("carte_acces_purger", Object.assign(jeton(), { p_jours:30 })); if (n < 0) throw new Error("Le serveur a refusé."); await relire(n ? n + " carte" + (n > 1 ? "s" : "") + " effacée" + (n > 1 ? "s" : "") + " du serveur." : "Aucune carte désactivée depuis plus de 30 jours."); }); }
      $("[data-essai]").onclick = () => { const ca = lire($("#cxX").value); if (!ca) return dessin("", "Carte d'essai : MP-12345-ABC123 (sous le code-barres).");
        occupe($("[data-essai]"), async () => { const r = await activerTous([{ g:"ESSAI", eleves:[{ c:ca.c, k:ca.k, p:"Essai" }] }]), h = r.faits[0].hor;
          await dessin("Carte d'essai prête" + (h ? " · horaire " + h : "") + (r.err ? ". Touche « Publier » dans l'Administration (" + r.err + ")." : r.pub === "publie" ? ". Publié." : ".")); }); };
    };
    await dessin(); if (!dlg.open) dlg.showModal(); return true;
  }
  /* élève retiré du groupe (ou fin de formation) : sa carte n'ouvre plus rien */
  const desactiver = ids => rpc("carte_acces_desactiver", Object.assign(jeton(), { p_ids:ids, p_compte:null }));
  /* 30 nov. : carte perdue ou volée (fiche de l'élève, js/eleve-cartes.js) : la nouvelle carte est préparée au serveur pour le groupe de l'ancienne,
     et l'ancienne est retirée (carte_acces_preparer avec p_forcer efface les autres cartes du même numéro). L'élève choisit un nouveau NIP.
     Retour : "faite", "deja" (nouvelle déjà prête) ou "aucune" (l'ancienne n'était dans aucun groupe : préparée à la prochaine ouverture de la Gestion de classe). */
  async function nouvelleCarte(c, k0, k1){
    const S = await lireGroupes(), a = await idDe({ c, k:String(k0).toUpperCase() }), b = await idDe({ c, k:String(k1).toUpperCase() });
    const G = (S.groupes || []).find(x => (x.cartes || []).some(y => y.id === a || y.id === b)); if (!G) return "aucune";
    if ((G.cartes || []).some(y => y.id === b) && !(G.cartes || []).some(y => y.id === a && y.etat !== "desactivee")) return "deja";
    const kg = await kgDe(G); if (!kg) throw new Error("Cartes pas encore prêtes : rouvre la Gestion de classe.");
    if (await preparerCartes(G.compte, kg, [{ c, k:String(k1).toUpperCase() }], true) !== 1) throw new Error("Le serveur a refusé la nouvelle carte.");
    if ((G.cartes || []).some(y => y.id === a && y.etat !== "desactivee")) await desactiver([a]).catch(() => 0);   /* au cas où l'ancienne serait encore là */
    ETAT = null; await noter("carte_remplacee", G.compte); return "faite"; }
  /* 4 déc. (Jeremy : Paramètres de Mon accès → « Changer mon NIP ») : NIP actuel vérifié par le serveur, clé du groupe (Kg) rouverte ici,
     puis rechiffrée avec le nouveau NIP (outils/carte-nip.sql, carte_acces_nip_changer). Retourne "" si c'est fait, sinon le message à afficher. */
  async function changerNip(c, ancien, nouveau){
    ancien = String(ancien || "").toUpperCase(); nouveau = String(nouveau || "").toUpperCase(); const ca = { c:String(c) };
    if (!nipValide(nouveau)) return "Le nouveau NIP : 5 lettres et chiffres, au moins 2 lettres et un chiffre.";
    if (tropSimple(nouveau, ca.c)) return "Ce NIP est trop facile à deviner. Choisis-en un autre.";
    if (nouveau === ancien) return "Le nouveau NIP doit être différent de l'ancien.";
    try { const h = await codeH(ca.c), d = await rpc("carte_acces_debut", { p_code_h:h, p_id:null, p_app:appareil() });
      if (d.r === "pause") return pauseTxt(d.s); if (d.r === "bloquee") return BLOQUEE; if (d.r !== "nip") return NON;
      const { kw, verif } = await nipCles(ca, ancien, unb64(d.sel)), o = await rpc("carte_acces_ouvrir", { p_code_h:h, p_verif:verif, p_app:appareil() });
      if (o.r === "mauvais") return "NIP actuel incorrect."; if (o.r === "bloquee") return BLOQUEE; if (o.r === "pause") return pauseTxt(o.s); if (o.r !== "ok") return NON;
      const kg = await deaes(kw, o.env), sel = crypto.getRandomValues(new Uint8Array(16)), n = await nipCles(ca, nouveau, sel);
      const r = await rpc("carte_acces_nip_changer", { p_code_h:h, p_verif:verif, p_sel:b64(sel), p_verif_nv:n.verif, p_env:await aes(n.kw, kg), p_app:appareil() });
      if (r.r !== "ok") return r.r === "bloquee" ? BLOQUEE : r.r === "pause" ? pauseTxt(r.s) : "Ton NIP n'a pas pu être changé. Réessaie.";
      try { if (window.BIO && BIO.nipOublier) BIO.nipOublier("carte|" + ca.c); } catch(e){}   /* Face ID gardait l'ancien NIP */
      return ""; }
    catch(e){ return e && e.absent ? "Cette fonction n'est pas encore installée sur le serveur." : (e && e.message) || "Internet ne répond pas. Réessaie dans un instant."; } }
  /* 18 déc. (Jeremy : « il ne pourra plus ouvrir Mon accès ? ») : Mon accès déjà ouvert sur un appareil vérifie que la carte est encore active.
     "non" = carte désactivée ou retirée du serveur; "ok" = encore valide (ou en attente de NIP); "?" = pas de réponse (on ne fait rien). */
  async function verifier(ca){ try { if (!ca || !ca.c || !ca.k) return "?"; const r = await rpc("carte_acces_debut", { p_code_h:await codeH(ca.c), p_id:await idDe(ca), p_app:appareil() });
    return r && r.r === "non" ? "non" : r && r.r ? "ok" : "?"; } catch(e){ return "?"; } }
  return { dernierScan:() => BRUT, verifier, entrer, changerNip, admin, activer, activerTous, aActiver, deplacerGroupe, etatDeplacer, desactiver, nouvelleCarte, lire, hpCle, idGroupe, etatGroupe, oublierEtat, _t:{ idDe, nipCles } };
})();
