/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — centre-controle.js (29 nov.)
   « Portail » des enseignants = raccourci « Contrôle » (magasin.html?mode=prof : même adresse, les raccourcis déjà installés continuent de fonctionner).
   Jeremy : « Ils reçoivent les commandes, ont accès à leur horaire et pourraient signaler des élèves qui ne respectent pas les mesures
   de santé-sécurité; ça serait ajouté à leur dossier », puis « l'élève reçoit un rappel ET c'est ajouté au dossier — pas deux options ».
   Barre d'onglets en bas (style de la coquille au cellulaire, pastille qui glisse) :
     1) Commandes : #app, dessiné par magasin.html (dessinerProf), inchangé;
     2) Horaire : js/horaire-groupe.js intégré dans la page (mpHoraire.ouvrir({ dans })), seulement si le compte connecté sur cet appareil
        a une enveloppe dans horaires/groupes.chiffre.json (même règle que le menu du compte). La clé du compte vient de la session
        Métier+ de cet appareil (IndexedDB « acces », même origine; rien n'est envoyé);
     3) Signaler : élève cherché par son prénom (dossier de l'enseignant, déchiffré sur l'appareil) + manquement → sst_signaler
        (outils/sst.sql) : ajouté au dossier (3 déc. : chiffré, plus de rappel à l'élève). Aucun prénom envoyé au serveur.
   Utilise les variables globales de magasin.html : ENS, JETON, rpc, esc, norm, toast, bravo, lireCarte, prenomsDossier, CLES_DOSSIER, COMPTES. */
(function(){
  "use strict";
  if (window.CC) return;
  /* même liste que outils/sst.sql, js/dossier-eleve.js et la fonction panier-avis */
  const SST_L = [null, "Lunettes de sécurité", "Bottes de sécurité", "Protection auditive", "Gants", "Cheveux attachés / bijoux", "Ménage du poste", "Usage dangereux d'un outil", "Soudage / brasage : protection inadéquate", "Autre", "Utilisation du cellulaire"];   /* 24 déc. (Jeremy) : 10 = cellulaire, affiché avant « Autre » */
  const SST_ORDRE = [1, 2, 3, 4, 5, 6, 7, 8, 10, 9], jourIci = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const I = {
    cmd:'<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    dos:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 14h6"/>',
    hor:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/>',
    sig:'<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z"/><path d="M12 8v5M12 16h.01"/>',
    abs:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4"/>',
    mag:'<path d="M3 10h18v10H3Z"/><path d="M5 10 6.5 5h11L19 10M9 15h6"/>',
    auj:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' };
  const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const $ = s => document.querySelector(s);
  let ONG = "cmd", BAR = null, SESS = null, HOR = false, HOR_FAIT = false, prem = true;
  const SCROLL = { cmd:0, hor:0, sig:0 };

  /* ---------- session Métier+ de cet appareil (pour l'horaire chiffré) ---------- */
  const sub = crypto.subtle;
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  function lireSession(){ return new Promise(ok => { try { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s");
    r.onsuccess = () => { try { const t = r.result.transaction("s").objectStore("s").get("session"); t.onsuccess = () => ok(t.result || null); t.onerror = () => ok(null); } catch(e){ ok(null); } }; r.onerror = () => ok(null); } catch(e){ ok(null); } }); }
  /* même ouverture d'enveloppe que js/acces.js (EC : ECDH + AES-GCM; sinon RSA-OAEP) */
  async function ouvrirEnv(env){
    if (env[0] === "E"){ const u = unb64(env.slice(1)), pub = await sub.importKey("raw", u.subarray(0, 65), { name:"ECDH", namedCurve:"P-256" }, false, []);
      const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name:"ECDH", public:pub }, SESS.priv, 256)), "AES-GCM", false, ["decrypt"]);
      return sub.decrypt({ name:"AES-GCM", iv:u.subarray(65, 77) }, k, u.subarray(77)); }
    return sub.decrypt({ name:"RSA-OAEP" }, SESS.priv, unb64(env)); }
  let FICHIER = null;
  const fichier = () => FICHIER || (FICHIER = fetch("horaires/groupes.chiffre.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null));
  const LECTEUR = {
    get session(){ return SESS; }, get eleve(){ return !!(SESS && COMPTES[SESS.id] && COMPTES[SESS.id].eleve); },
    async lireProtege(url){
      const o = await fichier(), env = o && o.cles && SESS && o.cles[SESS.id]; if (!env) throw new Error("pas permis pour ce compte");
      const k = await sub.importKey("raw", await ouvrirEnv(env), "AES-GCM", false, ["decrypt"]), u = unb64(o.d);
      const clair = await sub.decrypt({ name:"AES-GCM", iv:u.subarray(0, 12) }, k, u.subarray(12));
      return JSON.parse(new TextDecoder().decode(new Uint8Array(await new Response(new Blob([clair]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()))); } };
  async function horairePermis(){
    const s = await lireSession(); if (!s || !s.priv || !s.id || (COMPTES[s.id] && COMPTES[s.id].eleve)) return false;
    SESS = s; const o = await fichier(); return !!(o && o.cles && o.cles[s.id]); }

  /* ---------- paramètres (4 déc., Jeremy : « le Portail aussi devrait avoir sa roue de paramètres ») ----------
     Roue dentée dans la barre du haut → panneau : notifications de cet appareil (abonner() de magasin.html, la carte « Notifications »
     de la page Commandes est retirée), son à l'arrivée d'un panier (magSonOff, bip()), Se former, Se déconnecter. */
  const GEAR = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  /* 20 déc. (refonte « comme une vraie app iPhone ») : la roue devient la pastille du compte (initiales), à droite du grand titre */
  function pastilleCompte(){ const lt = $("#ccLT"), b = $("#ccRegB"); if (!lt || !b) return;
    const nm = (($("#tQui") && $("#tQui").textContent) || (typeof ENS !== "undefined" ? ENS.replace(/[._]/g, " ") : "")).trim();
    b.innerHTML = `<span class="cc-ini">${esc((nm.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase())}</span>`; b.setAttribute("aria-label", "Compte et paramètres"); lt.append(b); }
  function reglages(){
    if ($("#ccRegB")) return; const top = $(".top"), so = $("#tSortir"); if (!top) return;
    const b = document.createElement("button"); b.id = "ccRegB"; b.type = "button"; b.setAttribute("aria-label", "Paramètres");
    /* 20 déc. (refonte « comme une vraie app iPhone ») : la roue devient la pastille du compte (initiales), à droite du grand titre */
    b.innerHTML = GEAR; top.insertBefore(b, so || null); pastilleCompte();
    const R = document.createElement("div"); R.id = "ccReg"; R.hidden = true; R.setAttribute("role", "dialog"); R.setAttribute("aria-modal", "true"); R.setAttribute("aria-label", "Paramètres");
    document.body.append(R);
    const ouvert = () => typeof Notification !== "undefined" && Notification.permission === "granted" && LS.get("magAbonne|" + ENS, false);
    const dessin = () => { const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && "ontouchend" in document && !navigator.standalone, ok = "PushManager" in window && "Notification" in window;
      R.innerHTML = `<div class="ccr-f"><div class="ccr-h"><h2>Paramètres</h2><button type="button" class="ccr-x" aria-label="Fermer">×</button></div>
        <div class="ccr-g"><p>Notifications</p><label class="ccr-o"><span><b>Notifications sur cet appareil</b><small>${!ok ? "Ce navigateur ne reçoit pas d'avis : garde la page ouverte, un son t'avertit." : ios ? "Sur iPhone et iPad : ouvre d'abord le Portail depuis l'écran d'accueil." : "Nouveaux paniers et absences de tes élèves"}</small></span><input type="checkbox" id="ccrNotif"${ouvert() ? " checked" : ""}${!ok || ios ? " disabled" : ""}></label>
          ${ouvert() ? `<button type="button" class="ccr-l" id="avTest">Envoyer un avis d'essai<span>›</span></button>` : ""}<p class="err" id="avErr"></p></div>
        <div class="ccr-g"><p>Son</p><label class="ccr-o"><span><b>Son à l'arrivée d'un panier</b><small>Quand le Portail est ouvert à l'écran</small></span><input type="checkbox" id="ccrSon"${LS.get("magSonOff", false) ? "" : " checked"}></label></div>
        <div class="ccr-g"><p>Aide</p><a class="ccr-l" href="formation.html">Se former<span>›</span></a></div>
        <button type="button" class="ccr-sortir" id="ccrSortir">Se déconnecter</button></div>`;
      R.querySelector(".ccr-x").onclick = () => { R.hidden = true; };
      R.querySelector("#ccrNotif").onchange = async e => { e.target.disabled = true; await abonner(e.target.checked); const m = $("#avErr") && $("#avErr").textContent; dessin(); if (m) $("#avErr").textContent = m; };
      R.querySelector("#ccrSon").onchange = e => { LS.set("magSonOff", !e.target.checked); if (e.target.checked) bip(); };
      const t = R.querySelector("#avTest"); if (t) t.onclick = async () => { const er = $("#avErr"); er.textContent = "";
        try { const reg = await navigator.serviceWorker.ready; await reg.showNotification("Métier+ · Essai", { body:"Si tu vois ceci, les avis s'affichent sur cet appareil.", tag:"essai", icon:"img/magasin-prof-192.png" }); er.textContent = "Avis d'essai envoyé."; }
        catch(x){ er.textContent = "Essai impossible : " + x.message; } };
      R.querySelector("#ccrSortir").onclick = () => { R.hidden = true; const s = $("#tSortir"); if (s) s.click(); }; };
    b.onclick = () => { dessin(); R.hidden = false; };
    R.addEventListener("click", e => { if (e.target === R) R.hidden = true; });
    addEventListener("keydown", e => { if (e.key === "Escape" && !R.hidden) R.hidden = true; }); }

  /* ---------- barre d'onglets ---------- */
  function init(){
    if (BAR) return;
    document.documentElement.classList.add("cc-on");
    $("#tTitre").textContent = "Portail"; document.title = "Portail";
    const app = $("#app");
    app.insertAdjacentHTML("beforebegin", `<main id="ccAuj" class="cc-p" hidden aria-label="Aujourd'hui"></main>`);
    app.insertAdjacentHTML("afterend", `<main id="ccAbs" class="cc-p" hidden aria-label="Absences"><h1>Absences</h1><div id="absZ"></div></main><main id="ccHor" class="cc-p" hidden aria-label="Horaire"></main><main id="ccSig" class="cc-p" hidden aria-label="Signaler"></main><main id="ccDos" class="cc-p" hidden aria-label="Dossiers"></main><main id="ccMag" class="cc-p" hidden aria-label="Comptoir"></main><main id="ccRech" class="cc-p" hidden aria-label="Chercher un article"></main>`);
    /* 20 déc. (Jeremy : « changement majeur d'interface », « comme une vraie app iPhone »; « l'en-tête prend trop de place », « difficile de trouver les choses ») :
       plus de barre du haut; un grand titre par onglet (Commandes, Horaire, Dossiers) avec la pastille du compte à droite (paramètres, se déconnecter). */
    app.insertAdjacentHTML("beforebegin", `<header id="ccLT"><div class="cc-ltg"><p id="ccLTd">${esc(new Date().toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }))}</p><h1 id="ccLTt">Commandes</h1></div></header>`);
    reglages();   /* 4 déc. : roue dentée des paramètres */ pastilleCompte();
    /* 20 déc. (« améliore le visuel, les transitions ») : barre compacte translucide avec le petit titre quand le grand titre sort de l'écran (comme iOS) */
    document.body.insertAdjacentHTML("beforeend", `<div id="ccNav" aria-hidden="true"><b id="ccNavT">Commandes</b></div>`);
    { let att = false; const maj = () => { att = false; document.documentElement.classList.toggle("cc-replie", window.scrollY > 44); };
      addEventListener("scroll", () => { if (!att) { att = true; requestAnimationFrame(maj); } }, { passive:true }); }
    BAR = document.createElement("nav"); BAR.id = "ccBar"; BAR.setAttribute("aria-label", "Portail");
    BAR.innerHTML = `<i class="cc-pill" aria-hidden="true"></i>`
      + `<button data-cc="auj">${ico("auj")}<span>Aujourd'hui</span></button>`
      + `<button data-cc="cmd" aria-current="page">${ico("cmd")}<span>Commandes</span></button>`
      /* 3 déc. (Jeremy : « dans Portail, les absences devraient apparaître dans leur propre onglet ») : pastille = absences pas encore jugées */
      + `<button data-cc="abs">${ico("abs")}<span>Absences</span><b class="cc-n" hidden></b></button>`
      + `<button data-cc="hor" hidden>${ico("hor")}<span>Horaire</span></button>`
      + `<button data-cc="sig">${ico("sig")}<span>Signaler</span></button>`
      /* 30 nov. (Jeremy : « juste pour moi l'admin : accès aux dossiers des élèves à partir du Portail, un nouvel onglet »;
         « je n'aime pas les pages dans des pages ») : onglet natif : liste des élèves (même recherche que Signaler) → dossier
         (js/dossier-eleve.js, le même tableau de bord que la Gestion de classe) dans une fenêtre par-dessus le Portail. Consultation seulement. */
      /* 18 déc. (Jeremy : « fusionner Absences à Dossiers pour tous les profs et l'ouvrir à eux ») : un seul onglet « Dossiers » pour tous les enseignants,
         avec « Absences / Dossiers / Signaler » en haut. Chacun ne voit que les élèves de ses groupes (liste de son appareil et de son coffre; le serveur
         ne rend que ce qui le concerne). Effacer une entrée reste réservé à l'administrateur (dossier_effacer). */
      + `<button data-cc="dos">${ico("dos")}<span>Dossiers</span><b class="cc-n" hidden></b></button>`;
    BAR.querySelector('[data-cc="abs"]').hidden = true; BAR.querySelector('[data-cc="sig"]').hidden = true;
    /* 18 déc. (Jeremy : « il manque l'onglet Horaire; vérifie si ça rentre, sinon pense à une façon ») : 7 onglets ne rentrent pas au cellulaire.
       Le Comptoir est donc dans l'onglet Commandes : deux boutons en haut, « Mes commandes » et « Comptoir » (administrateur seulement). */
    /* 18 déc. (Jeremy : « dans la section Commandes, un nouvel onglet pour rechercher un article dans le magasin ») : « Chercher » pour tous les enseignants */
    { const adm = typeof COMPTES !== "undefined" && typeof ENS !== "undefined" && COMPTES[ENS] && COMPTES[ENS].admin;
      app.insertAdjacentHTML("beforebegin", `<div id="ccSeg" class="cc-seg" role="group" aria-label="Commandes"><button data-cs="cmd" aria-pressed="true">Mes commandes</button><button data-cs="rech" aria-pressed="false">Chercher</button>`
        + (adm ? `<button data-cs="mag" aria-pressed="false">Comptoir<b class="cc-n" hidden></b></button>` : "") + `</div>`);
      $("#ccSeg").onclick = e => { const b2 = e.target.closest("[data-cs]"); if (b2) aller(b2.dataset.cs); }; }
    $("#ccSeg").after($("#ccAuj"));   /* 20 déc. : Aujourd'hui sous le grand titre */
    $("#ccAuj").onclick = e => { const b2 = e.target.closest("[data-aj]"); if (b2) aller(b2.dataset.aj); };
    $("#ccAbs").insertAdjacentHTML("beforebegin", `<div id="ccSeg2" class="cc-seg" role="group" aria-label="Élèves" hidden><button data-cs="abs" aria-pressed="false">Absences<b class="cc-n" hidden></b></button><button data-cs="dos" aria-pressed="false">Dossiers</button><button data-cs="sig" aria-pressed="false" hidden>Signaler</button></div>`);   /* 23 déc. (Jeremy, point 6) : Signaler se fait à partir du dossier de l'élève; l'onglet est caché */
    $("#ccSeg2").onclick = e => { const b2 = e.target.closest("[data-cs]"); if (b2) aller(b2.dataset.cs); };
    document.documentElement.classList.toggle("cc-dn", ["auj", "abs", "dos", "sig", "cmd", "rech", "mag"].includes(ONG));
    document.body.appendChild(BAR); segPos();
    BAR.onclick = e => { const b = e.target.closest("[data-cc]"); if (b) aller(GRP(ONG) === b.dataset.cc ? ONG : b.dataset.cc === "dos" ? SOUS_DOS : b.dataset.cc); };
    addEventListener("resize", placer);
    requestAnimationFrame(placer);
    /* 20 déc. (« on voit l'ancienne interface à l'ouverture ») : l'onglet de départ est choisi tout de suite (plus de passage par Commandes);
       seul l'Horaire attend de savoir si ce compte a un horaire */
    /* 21 déc. (Jeremy : « ça devrait toujours ouvrir à Aujourd'hui ») : on ne reprend plus le dernier onglet de la session */
    const v0 = (() => { try { return localStorage.getItem("mpPortailDefaut") || "auj"; } catch(e){ return "auj"; } })();
    if (v0 !== "cmd" && v0 !== "hor") aller(v0, true);
    /* 20 déc. (« à l'ouverture de l'app, ça continue ») : le logo reste jusqu'à ce que l'écran de départ soit prêt, puis tout paraît d'un coup (une seule entrée) */
    if (v0 !== "auj") setTimeout(devoiler, 60);
    horairePermis().then(ok => { HOR = ok; HOR_SU = true; BAR.querySelector('[data-cc="hor"]').hidden = !ok; placer(true);
      if (v0 === "hor" && ok) aller("hor", true);
      if (ONG === "auj") { aujourdhui(); if (ok && !HOR_FAIT) horaire().then(() => window.ccAujMaj && ccAujMaj()); } });
  }
  window.ccAbsN = n => { ABSN = n || 0; if (window.ccAujMaj) ccAujMaj(); for (const b of document.querySelectorAll('#ccBar [data-cc="dos"] .cc-n, #ccSeg2 [data-cs="abs"] .cc-n')) { b.hidden = !n; b.textContent = n > 9 ? "9+" : String(n || ""); } };
  /* 20 déc. : contrôle segmenté : la pastille blanche glisse vers le choix (variables --i / --n lues par le CSS) */
  function segPos(){ for (const sg of document.querySelectorAll(".cc-seg")) { const bs = [...sg.querySelectorAll("[data-cs]:not([hidden])")], i = bs.findIndex(b => b.getAttribute("aria-pressed") === "true");
    sg.style.setProperty("--n", bs.length); sg.style.setProperty("--i", Math.max(0, i)); sg.classList.toggle("cc-segok", i >= 0); } }
  function placer(saut){
    if (!BAR) return; const b = BAR.querySelector(`[data-cc="${GRP(ONG)}"]`), p = BAR.querySelector(".cc-pill"); if (!b || !b.offsetWidth) return;
    if (saut === true || prem) { p.classList.add("saut"); }
    p.style.width = b.offsetWidth + "px"; p.style.transform = `translateX(${b.offsetLeft}px)`;
    if (saut === true || prem) { void p.offsetWidth; p.classList.remove("saut"); } prem = false; }
  const GRP = k => k === "mag" || k === "rech" ? "cmd" : k === "sig" || k === "abs" ? "dos" : k;   /* onglet de la barre qui contient k */
  let SOUS_DOS = (() => { try { return sessionStorage.getItem("ccSousDos") || "abs"; } catch(e){ return "abs"; } })();
  let PREC = "cmd";
  function aller(k, sansAnim){
    if (k === "hor" && !HOR) k = "cmd";
    if (k === ONG) { if (!sansAnim) window.scrollTo({ top:0, behavior:"smooth" }); return; }
    SCROLL[ONG] = window.scrollY; ONG = k; try { sessionStorage.setItem("ccOnglet", k); } catch(e){}
    document.documentElement.classList.toggle("cc-dn", ["auj", "abs", "dos", "sig", "cmd", "rech", "mag"].includes(k));   /* 23 déc. : en-tête marine des pages Élèves au cellulaire */
    { const t = $("#ccLTt"), tt = { auj:"Aujourd'hui", cmd:"Commandes", hor:"Horaire", dos:"Dossiers" }[GRP(k)] || "Portail"; if (t && t.textContent !== tt) { t.textContent = tt; t.classList.remove("cc-tin"); void t.offsetWidth; t.classList.add("cc-tin"); } const n = $("#ccNavT"); if (n) n.textContent = tt; }
    BAR.querySelectorAll("[data-cc]").forEach(b => { if (b.dataset.cc === GRP(k)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (GRP(k) === "dos") { SOUS_DOS = k; try { sessionStorage.setItem("ccSousDos", k); } catch(e){} }
    for (const [id, ks] of [["ccSeg", ["cmd", "rech", "mag"]], ["ccSeg2", ["abs", "dos", "sig"]]]) { const sg = document.getElementById(id); if (sg) { sg.hidden = !ks.includes(k); sg.querySelectorAll("[data-cs]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.cs === k))); } } segPos();
    const P = { auj:$("#ccAuj"), cmd:$("#app"), abs:$("#ccAbs"), hor:$("#ccHor"), sig:$("#ccSig"), dos:$("#ccDos"), mag:$("#ccMag"), rech:$("#ccRech") };
    for (const n in P) P[n].hidden = n !== k;
    const el = P[k]; el.classList.remove("cc-in"); void el.offsetWidth; if (sansAnim) { el.style.removeProperty("--cc-dx"); PREC = k; } else
    { const O = ["auj", "cmd", "rech", "mag", "hor", "abs", "dos", "sig"], d = O.indexOf(k) - O.indexOf(PREC); el.style.setProperty("--cc-dx", (d > 0 ? 28 : d < 0 ? -28 : 0) + "px"); PREC = k;   /* 20 déc. : le contenu arrive du côté de l'onglet touché */
      el.classList.add("cc-in"); }
    /* 18 déc. (Jeremy : « quand je glisse vers le haut, ça bogue ») : l'animation d'entrée (fill both) bloquait le transform du « tirer pour actualiser »
       sur la page, pas sur les boutons du haut → chevauchement. On retire la classe une fois l'animation finie. */
    el.addEventListener("animationend", () => el.classList.remove("cc-in"), { once:true });
    placer(!!sansAnim);
    if (k === "auj") { aujourdhui(); if (HOR && !HOR_FAIT) horaire().then(() => window.ccAujMaj && ccAujMaj()); } if (k === "hor") horaire(); if (k === "sig") signaler(); if (k === "dos") dossiers(); clearTimeout(MAG_T); if (k === "mag") comptoir(); if (k === "rech") chercherArticle();
    window.scrollTo(0, k === "hor" ? 0 : SCROLL[k] || 0);
    if (k === "hor" && window.mpHoraire && mpHoraire.revenir && HOR_FAIT) mpHoraire.revenir(); if (k === "hor") { semObs(); setTimeout(semBande, 120); } }   /* 21 déc. : l'Horaire s'ouvre toujours à aujourd'hui */

  /* 3 déc. (Jeremy : « améliore l'interface des dossiers et du signalement, ça fait vide ») : cartes avec initiale de couleur (par groupe), en-tête de groupe avec le nombre */
  const teinte = g => { let h = 7; for (const ch of String(g || "")) h = (h * 131 + ch.charCodeAt(0)) >>> 0; return [210, 25, 150, 275, 345, 45, 185, 0][h % 8]; };   /* 8 teintes bien distinctes */
  const carteNom = (x, sous, extra) => `<button class="cc-nom" data-c="${esc(x.c)}" data-g="${esc(x.g)}" data-eq="${esc(x.eq || "")}" data-n="${esc(norm(x.p))}" style="--h:${teinte(x.g)}"><span class="cc-av">${esc(String(x.p || "?").charAt(0).toUpperCase())}</span><span class="cc-q"><b>${esc(x.p)}</b><small>${esc(sous)}</small>${extra || ""}</span></button>`;
  const enteteG = (g, n) => `<div class="cc-gt" style="--h:${teinte(g)}"><i></i>${esc(g || "Autres élèves")}<span>${n} élève${n > 1 ? "s" : ""}</span></div>`;
  /* ---------- Chercher un article (tous les enseignants) ----------
     même recherche que le comptoir (js/magasin-recherche.js, et un numéro de case comme « I35 » donne les pièces de la case) */
  /* 23 déc. (Jeremy : « améliorer la page Chercher, avec les catégories; l'admin pourrait modifier les articles avec un appui long ») */
  let RC = "", RM = "", RN = 40;
  const admArt = () => typeof COMPTES !== "undefined" && COMPTES[ENS] && COMPTES[ENS].admin;
  async function chercherArticle(){
    const z = $("#ccRech");
    if (!z.dataset.fait) { z.dataset.fait = "1";
      z.innerHTML = `<h1>Chercher un article</h1>
        <div class="cc-dh"><input id="ccRq" class="cc-ch" type="search" autocomplete="off" spellcheck="false" placeholder="Nom, numéro de pièce ou case" aria-label="Cherche un article du magasin"></div>
        <div class="cc-dw"><div class="cc-dchips" id="ccRc" role="group" aria-label="Catégorie"></div><div class="cc-dchips cc-rm" id="ccRm" role="group" aria-label="Matériau" hidden></div><div id="ccRr" class="cc-rr"></div></div>`;
      let t0 = 0; $("#ccRq").oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { RN = 40; afficherArticles(); }, 150); };
      /* appui long (ou clic droit) sur un article : l'administrateur le modifie */
      const r = $("#ccRr"); let lp = null; const fin = () => { if (lp) { clearTimeout(lp.t); lp.el.classList.remove("cc-press"); lp = null; } };
      r.addEventListener("pointerdown", ev => { if (!admArt()) return; const c = ev.target.closest(".cc-art[data-id]"); if (!c) return; fin(); c.classList.add("cc-press");
        lp = { el:c, x:ev.clientX, y:ev.clientY, t:setTimeout(() => { const id = c.dataset.id; fin(); try { navigator.vibrate && navigator.vibrate(15); } catch(e){} modifierArticle(id); }, 500) }; });
      r.addEventListener("pointermove", ev => { if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) fin(); }, { passive:true });
      ["pointerup", "pointercancel", "pointerleave"].forEach(t => r.addEventListener(t, fin)); addEventListener("scroll", fin, { passive:true });
      r.addEventListener("contextmenu", ev => { const c = ev.target.closest(".cc-art[data-id]"); if (!c || !admArt()) return; ev.preventDefault(); fin(); modifierArticle(c.dataset.id); }); }
    try { if (typeof CAT !== "undefined" && !CAT.length && typeof chargerCatalogue === "function") await chargerCatalogue(); } catch(e){}
    afficherArticles(); if (!matchMedia("(pointer:coarse)").matches) setTimeout(() => { const q = $("#ccRq"); q && q.focus({ preventScroll:true }); }, 60); }
  function afficherArticles(){
    const t = ($("#ccRq").value || "").trim(), z = $("#ccRr"), zc = $("#ccRc"), zm = $("#ccRm"); if (!z) return;
    if (typeof CAT === "undefined" || !CAT.length) { zc.innerHTML = ""; zm.hidden = true; z.innerHTML = `<p class="sous cc-vide">Catalogue pas encore chargé. Réessaie dans un instant.</p>`; return; }
    const NC = {}; CAT.forEach(a => { const c = a.cat || "Autres"; NC[c] = (NC[c] || 0) + 1; }); const CS = Object.keys(NC).sort((a, b) => NC[b] - NC[a]); if (RC && !NC[RC]) RC = "";
    zc.innerHTML = [["", "Tout", CAT.length]].concat(CS.map(c => [c, c, NC[c]])).map(([c, n, k]) => `<button type="button" data-rc="${esc(c)}" aria-pressed="${c === RC}">${esc(n)}<i>${k}</i></button>`).join("");
    zc.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => { RC = b.dataset.rc; RM = ""; RN = 40; afficherArticles(); });
    const NM = {}; if (RC) CAT.forEach(a => { if ((a.cat || "Autres") === RC && a.mat) NM[a.mat] = (NM[a.mat] || 0) + 1; }); const MS = Object.keys(NM).sort((a, b) => NM[b] - NM[a]); if (RM && !NM[RM]) RM = "";
    zm.hidden = MS.length < 2; zm.innerHTML = [["", "Tous les matériaux"]].concat(MS.map(m => [m, m])).map(([m, n]) => `<button type="button" data-rm="${esc(m)}" aria-pressed="${m === RM}">${esc(n)}</button>`).join("");
    zm.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { RM = b.dataset.rm; RN = 40; afficherArticles(); });
    const cs = a => { try { return casesDe({ id:a.id }).map(caseTxt); } catch(e){ return []; } };
    const filtre = a => (!RC || (a.cat || "Autres") === RC) && (!RM || a.mat === RM);
    if (!t && !RC) {   /* accueil : une tuile par catégorie */
      z.innerHTML = `<div class="cc-rcat">` + CS.map(c => `<button type="button" data-rc="${esc(c)}" style="--h:${teinte(c)}"><b>${esc(c)}</b><small>${NC[c]} article${NC[c] > 1 ? "s" : ""}</small></button>`).join("") + `</div>`;
      z.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => { RC = b.dataset.rc; RM = ""; RN = 40; afficherArticles(); window.scrollTo(0, 0); }); return; }
    let C = []; try { C = t && typeof parCase === "function" ? parCase(t).filter(filtre) : []; } catch(e){}
    const T = C.length ? C : ((window.RechercheMag ? RechercheMag.chercher(t, filtre) : { L:[] }).L || []), L = T.slice(0, RN);
    z.innerHTML = `<div class="cc-gt" style="--h:25"><i></i>${C.length ? "Case " + esc(t.toUpperCase()) : esc(RC || "Résultats") + (RM ? " · " + esc(RM) : "")}<span>${T.length} article${T.length > 1 ? "s" : ""}</span></div>`
      + (L.length ? `<div class="cc-rl">` + L.map(a => `<div class="cc-art" data-id="${esc(a.id)}">${typeof vignette === "function" ? vignette(a) : ""}<span class="cc-artn"><b>${esc(a.nom)}</b><small>${esc([a.n, a.mat, a.d ? a.d + " po" : ""].filter(Boolean).join(" · "))}</small></span>${cs(a).length ? `<span class="cc-acc">Case ${esc(cs(a).join(", "))}</span>` : ""}</div>`).join("") + `</div>`
          + (T.length > L.length ? `<button type="button" class="cc-rplus">Afficher plus (${T.length - L.length})</button>` : "")
        : `<p class="sous cc-vide">Aucun article trouvé${t ? " pour « " + esc(t) + " »" : ""}.</p>`);
    const pl = z.querySelector(".cc-rplus"); if (pl) pl.onclick = () => { RN += 60; afficherArticles(); }; }
  /* administrateur : feuille de modification d'un article (corrections gardées dans la base, par-dessus le catalogue) */
  function modifierArticle(id){ const a = (typeof CAT !== "undefined" ? CAT : []).find(x => x.id === id); if (!a) return; document.querySelectorAll(".hm-set").forEach(x => x.remove());
    const cats = [...new Set(CAT.map(x => x.cat).filter(Boolean))].sort(), corr = !!(window.ART_CORR && ART_CORR[id]);
    const ch = (k, t, v, x) => `<label class="cc-af"><span>${t}</span><input data-k="${k}" value="${esc(v == null ? "" : String(v))}" ${x || ""}></label>`;
    const d = document.createElement("div"); d.className = "hm-set cc-aset"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Modifier l'article");
    d.innerHTML = `<div class="hm-sv"></div><div class="hm-sp"><div class="hm-sg"></div><h3>Modifier l'article</h3>`
      + ch("nom", "Nom", a.nom, 'maxlength="160"') + `<div class="cc-af2">` + ch("n", "Numéro de pièce", a.n, 'maxlength="40"') + ch("r", "Case", a.r, 'maxlength="20"') + `</div>`
      + `<label class="cc-af"><span>Catégorie</span><select data-k="cat">${cats.map(c => `<option${c === a.cat ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>`
      + `<div class="cc-af2">` + ch("mat", "Matériau", a.mat, 'maxlength="40"') + ch("d", "Diamètre (po)", a.d, 'maxlength="20"') + `</div>` + ch("prix", "Prix ($)", a.prix, 'inputmode="decimal"')
      + `<p class="hm-rr" data-r></p><button type="button" class="hm-sok" data-ok>Enregistrer</button>`
      + `<button type="button" class="hm-sb" data-cache>Retirer du magasin</button>` + (corr ? `<button type="button" class="hm-sb" data-orig>Revenir au catalogue d'origine</button>` : "") + `<button type="button" class="hm-sb hm-sx">Annuler</button></div>`;
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add("on"));
    const fermer = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 280); }, R = d.querySelector("[data-r]");
    d.querySelector(".hm-sv").onclick = fermer; d.querySelector(".hm-sx").onclick = fermer;
    const envoyer = async (donnees, b) => { b.disabled = true; R.textContent = ""; let o = null; try { o = await rpc("magasin_article_ecrire", { p_ens:ENS, p_jeton:JETON, p_id:id, p_donnees:donnees }); } catch(e){}
      if (!o || !o.ok) { b.disabled = false; R.textContent = o && o.err === "admin" ? "Réservé aux administrateurs." : o && o.err === "donnees" ? "Vérifie le nom et le prix." : "Pas enregistré : exécute outils/magasin-articles.sql dans Supabase, ou vérifie la connexion."; return; }
      try { await chargerCatalogue(); } catch(e){} fermer(); afficherArticles(); toast(donnees === null ? "Article remis comme au catalogue" : donnees.cache ? "Article retiré du magasin" : "Article modifié"); };
    d.querySelector("[data-ok]").onclick = ev => { const D = {}; d.querySelectorAll("[data-k]").forEach(i => { D[i.dataset.k] = i.value.trim(); });
      const px = parseFloat(String(D.prix).replace(",", ".")); if (D.prix === "") delete D.prix; else if (isNaN(px) || px < 0) { R.textContent = "Le prix doit être un nombre."; return; } else D.prix = px;
      if (D.nom.length < 2) { R.textContent = "Écris le nom de l'article."; return; } envoyer(D, ev.currentTarget); };
    d.querySelector("[data-cache]").onclick = ev => { if (!confirm("Retirer « " + a.nom + " » du magasin ? Les élèves ne le verront plus. Tu pourras le remettre dans Supabase.")) return; envoyer({ nom:a.nom, cache:true }, ev.currentTarget); };
    const og = d.querySelector("[data-orig]"); if (og) og.onclick = ev => envoyer(null, ev.currentTarget); }

  /* ---------- onglet Comptoir (administrateur) ----------
     18 déc. (Jeremy : « les commandes du magasinier pourraient apparaître dans mon Portail, sur un nouvel onglet, seulement dans mon compte
     administrateur ») : ce que voit le comptoir (à préparer, prêtes), en consultation seulement. Clé « prof:<compte>:<jeton> » acceptée
     par panier_magasin_c (outils/magasin-modifier.sql). Prénoms : la liste des élèves de l'appareil (NOMS), sinon « Élève <code> ». */
  let MAG_T = 0; const ERRC = { t:0, L:null };
  const depuis = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000)); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : "il y a " + Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };
  async function comptoir(){
    const z = $("#ccMag"); clearTimeout(MAG_T);
    if (!z.dataset.fait) { z.dataset.fait = "1"; z.innerHTML = `<h1>Comptoir</h1><div id="ccMagL"><p class="sous">Chargement…</p></div>`; }
    let L; try { L = await rpc("panier_magasin_c", { p_cle:"prof:" + ENS + ":" + JETON }) || []; }
    catch(e){ $("#ccMagL").innerHTML = `<p class="err">Pas de connexion pour l'instant. On réessaie tout seul.</p>`; MAG_T = setTimeout(() => { if (ONG === "mag") comptoir(); }, 20000); return; }
    try { if (typeof prenomsComptoir === "function") await prenomsComptoir(L); } catch(e){}
    let N = {}; try { N = Object.assign({}, NOMS, (typeof prenomsDossier === "function" ? await prenomsDossier() : null) || {}); } catch(e){}
    const nom = p => N[p.code] || (p.prenom && !/^[A-Za-z0-9+/=]{40,}$/.test(p.prenom) ? p.prenom : "") || "Élève " + p.code;
    const prof = c => (typeof COMPTES !== "undefined" && COMPTES[c] && (COMPTES[c].nom || "").split(" ")[0]) || c || "";
    const auj = new Date().toDateString();
    const A = L.filter(p => p.etat === "approuve").sort((a, b) => new Date(a.t_app || a.t) - new Date(b.t_app || b.t));
    const R = L.filter(p => p.etat === "remis" && p.t_remis && new Date(p.t_remis).toDateString() === auj).sort((a, b) => new Date(b.t_remis) - new Date(a.t_remis));
    const carte = (p, pret) => `<div class="carte cc-mc${pret ? " pret" : ""}" style="--h:${teinte(p.groupe)}"><div class="cc-mh"><span class="cc-av">${esc(nom(p).charAt(0).toUpperCase())}</span><div><b>${esc(nom(p))}</b><small>${esc([p.groupe, prof(p.ens)].filter(Boolean).join(" · "))}</small></div><em>${esc(pret ? "prête " + depuis(p.t_remis) : "approuvée " + depuis(p.t_app || p.t))}</em></div>`
      + `<ul class="cc-mi">${(p.items || []).map(i => `<li><span>${+i.q || 1}</span>${esc(i.nom || "")}</li>`).join("")}</ul>${p.note && !/^§/.test(p.note) ? `<p class="cc-mn">${esc(p.note.replace(/§or/g, "").trim())}</p>` : ""}</div>`;
    $("#ccMagL").innerHTML = `<div class="cc-gt" style="--h:25"><i></i>À préparer<span>${A.length} commande${A.length > 1 ? "s" : ""}</span></div>`
      + (A.length ? A.map(p => carte(p, false)).join("") : `<p class="sous cc-vide">Aucune commande à préparer.</p>`)
      + `<div class="cc-gt" style="--h:150"><i></i>Prêtes aujourd'hui<span>${R.length}</span></div>`
      + (R.length ? R.map(p => carte(p, true)).join("") : `<p class="sous cc-vide">Aucune commande prête aujourd'hui.</p>`);
    /* 18 déc. (Jeremy : « je veux aussi la liste des choses que le magasinier m'a données à commander ») : liste « À commander » du comptoir;
       « Commandé » la marque faite (comme au comptoir), la ligne disparaît */
    let C = null; try { C = (await rpc("magasin_acommander_liste_c", { p_cle:"prof:" + ENS + ":" + JETON }) || []).filter(x => !x.fait); } catch(e){}
    /* 18 déc. (Jeremy : « je veux les numéros de case dans les pièces à commander ») : case(s) du catalogue, comme au comptoir */
    try { if (typeof CAT !== "undefined" && !CAT.length && typeof chargerCatalogue === "function") await chargerCatalogue(); } catch(e){}
    const cases = x => { try { if (typeof casesDe !== "function") return ""; const a = CAT.find(c => (x.n && c.n === x.n) || (!x.n && c.nom === x.nom)); return a ? casesDe({ id:a.id }).map(caseTxt).join(", ") : ""; } catch(e){ return ""; } };
    $("#ccMagL").insertAdjacentHTML("beforeend", `<div class="cc-gt" style="--h:275"><i></i>À commander (du magasinier)<span>${C ? C.length : "?"}</span></div>`
      + (C === null ? `<p class="sous cc-vide">Liste pas disponible pour l'instant.</p>` : C.length ? `<div class="carte cc-ac">${C.map(x => `<div class="cc-acl"><span class="cc-acq">× ${+x.q || 1}</span><span class="cc-acn"><b>${esc(x.nom || "")}</b>${cases(x) ? `<span class="cc-acc">Case ${esc(cases(x))}</span>` : ""}<small>${esc([x.n, x.t ? "demandé " + depuis(x.t) : ""].filter(Boolean).join(" · "))}</small>${x.note ? `<em>${esc(x.note)}</em>` : ""}</span><button class="cc-acf" data-acf="${+x.id}">Commandé</button></div>`).join("")}</div>`
        : `<p class="sous cc-vide">Rien à commander pour l'instant.</p>`));
    $("#ccMagL").querySelectorAll("[data-acf]").forEach(bt => bt.onclick = async () => { bt.disabled = true; bt.textContent = "…";
      try { const ok = await rpc("magasin_acommander_maj_c", { p_cle:"prof:" + ENS + ":" + JETON, p_id:+bt.dataset.acf, p_fait:true, p_retirer:false }); if (ok !== true) throw 0;
        const l = bt.closest(".cc-acl"); l.classList.add("fait"); setTimeout(() => { l.remove(); }, 350); }
      catch(e){ bt.disabled = false; bt.textContent = "Réessayer"; } });
    /* 21 déc. (Jeremy : « vont-elles apparaître sur mon portail ? ») : erreurs du catalogue déclarées au comptoir (boîte des signalements, lue aux 2 min);
       « Corrigé » est retenu sur cet appareil seulement (catErrFaits) */
    if (window.mpBoite && (!ERRC.t || Date.now() - ERRC.t > 120000)) { try { const r = await mpBoite.lire("metierplus-signal-f3ce60fd2f6c0f46", 720); if (r.ok) { ERRC.L = (await r.text()).split("\n").map(l => { try { return JSON.parse(l); } catch(e){ return null; } }).filter(m => m && m.event === "message" && /^Catalogue du magasin/.test(m.title || "")); ERRC.t = Date.now(); } } catch(e){} }
    { let F = []; try { F = JSON.parse(localStorage.getItem("catErrFaits") || "[]"); } catch(e){}
      const E = (ERRC.L || []).filter(m => !F.includes(m.id)).sort((x, y) => y.time - x.time), champ = (m, k) => ((m.message || "").match(new RegExp("^" + k + " : (.*)$", "m")) || [])[1] || "";
      $("#ccMagL").insertAdjacentHTML("beforeend", `<div class="cc-gt" style="--h:350"><i></i>Erreurs du catalogue<span>${ERRC.L ? E.length : "?"}</span></div>`
        + (!ERRC.L ? `<p class="sous cc-vide">Liste pas disponible sur cet appareil (clé d'administrateur requise).</p>` : E.length ? `<div class="carte cc-ac">${E.map(m => `<div class="cc-acl"><span class="cc-acq cc-er">!</span><span class="cc-acn"><b>${esc(champ(m, "Raccord") || "Erreur générale")}</b><span class="cc-acc">${esc(champ(m, "Type"))}</span>${champ(m, "Rangée") ? `<small>Rangée ${esc(champ(m, "Rangée"))}</small>` : ""}<small>${esc("déclarée " + depuis(new Date(m.time * 1000).toISOString()))}</small>${champ(m, "Précision") ? `<em>${esc(champ(m, "Précision"))}</em>` : ""}</span><button class="cc-acf" data-erf="${esc(m.id)}">Corrigé</button></div>`).join("")}</div>`
          : `<p class="sous cc-vide">Aucune erreur signalée.</p>`));
      $("#ccMagL").querySelectorAll("[data-erf]").forEach(bt => bt.onclick = () => { try { const L = JSON.parse(localStorage.getItem("catErrFaits") || "[]"); L.push(bt.dataset.erf); localStorage.setItem("catErrFaits", JSON.stringify(L.slice(-300))); } catch(e){}
        const l = bt.closest(".cc-acl"); l.classList.add("fait"); setTimeout(() => l.remove(), 350); }); }
    /* 21 déc. (Jeremy) : onglet Comptoir au style du nouveau comptoir : bandeau résumé marine */
    { const nE = (() => { try { const F = JSON.parse(localStorage.getItem("catErrFaits") || "[]"); return (ERRC.L || []).filter(m => !F.includes(m.id)).length; } catch(e){ return 0; } })();
      $("#ccMagL").insertAdjacentHTML("afterbegin", `<div class="cc-res"><div class="cc-r1"><b>${A.length}</b><span>commande${A.length > 1 ? "s" : ""}<br>à préparer</span></div><div class="cc-r2"><div><b>${R.length}</b><small>prêtes aujourd'hui</small></div><div><b>${C ? C.length : "–"}</b><small>à commander</small></div><div><b>${ERRC.L ? nE : "–"}</b><small>erreurs catalogue</small></div></div></div>`); }
    const b = document.querySelector('#ccSeg [data-cs="mag"] .cc-n'); if (b) { b.hidden = !A.length; b.textContent = A.length > 9 ? "9+" : String(A.length || ""); }
    MAG_T = setTimeout(() => { if (ONG === "mag" && !document.hidden) comptoir(); else if (ONG === "mag") MAG_T = setTimeout(comptoir, 20000); }, 20000); }

  /* ---------- onglet Dossiers (tous les enseignants depuis le 18 déc.; effacer = administrateur) ---------- */
  let DOS_FAIT = false;
  let DOS_G = "", RDVL = {};
  async function dossiers(){
    const z = $("#ccDos");
    /* 23 déc. (Jeremy : « la page Dossiers, le style et tout pas optimal, tu peux tout refaire ») : maquette approuvée : recherche dans l'en-tête,
       « À voir », filtre par groupe en pastilles, une carte par groupe, pastilles à droite */
    const filtrer = () => { const q = norm($("#ccDch").value || "").trim();
      z.querySelectorAll(".cc-dgr").forEach(sc => { let vu = false; sc.querySelectorAll(".cc-nom").forEach(b => { const h = (!!q && !b.dataset.n.split(/[\s-]+/).some(m => m.startsWith(q)) && !b.dataset.n.includes(q)) || (!!DOS_G && !q && sc.dataset.g !== DOS_G); b.hidden = h; if (!h) vu = true; }); sc.hidden = !vu; });
      const v = $("#ccDv"); if (v) v.classList.toggle("cc-cache", !!q || !!DOS_G); };
    if (!DOS_FAIT) { DOS_FAIT = true;
      z.innerHTML = `<h1>Dossiers des élèves</h1>
        <div class="cc-dh"><input id="ccDch" class="cc-ch" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Cherche un élève" aria-label="Cherche un élève (prénom)"><button type="button" id="ccDrdv" aria-label="Rendez-vous avec un élève" title="Rendez-vous avec un élève"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M12 10.5v6M9 13.5h6"/></svg></button></div>
        <div class="cc-dw"><div id="ccDv" hidden></div><div class="cc-dchips" id="ccDg" role="group" aria-label="Groupe"></div><div id="ccDnoms"><p class="sous cc-vide">Chargement…</p></div></div>`;
      $("#ccDch").oninput = filtrer;
      $("#ccDrdv").onclick = () => { if (window.mpHoraireRdv) mpHoraireRdv({ g:DOS_G || "" }); else toast("Ouvre l'onglet Horaire une fois, puis réessaie."); }; }
    cssDossier();   /* 24 déc. : la mise en page du dossier se charge d'avance */
    let N = {}; try { N = Object.assign({}, await prenomsDossier()); } catch(e){}
    const I = infos(), L = Object.keys(N).map(c => ({ c, p:N[c], g:(I[c] && I[c].g) || (CLES_DOSSIER[c] && CLES_DOSSIER[c].g) || "", eq:(I[c] && I[c].eq) || "" })).sort((a, b) => a.g.localeCompare(b.g) || a.p.localeCompare(b.p, "fr"));
    const zn = $("#ccDnoms"), zg = $("#ccDg"), zv = $("#ccDv"); if (!L.length) { zg.innerHTML = ""; zv.hidden = true; zn.innerHTML = `<p class="sous cc-vide">Tes élèves apparaissent ici quand ton dossier (Gestion de classe) est sur cet appareil.</p>`; return; }
    const NB = {}; L.forEach(x => NB[x.g] = (NB[x.g] || 0) + 1); const GS = Object.keys(NB); if (DOS_G && !NB[DOS_G]) DOS_G = "";
    zg.hidden = GS.length < 2; zg.innerHTML = [["", "Tous", L.length]].concat(GS.map(g => [g, g || "Autres", NB[g]])).map(([g, t, n]) => `<button type="button" data-dg="${esc(g)}" aria-pressed="${g === DOS_G}">${esc(t)}<i>${n}</i></button>`).join("");
    zg.querySelectorAll("[data-dg]").forEach(b => b.onclick = () => { DOS_G = b.dataset.dg; zg.querySelectorAll("[data-dg]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); filtrer(); });
    zn.innerHTML = GS.map(g => `<section class="cc-dgr" data-g="${esc(g)}">${enteteG(g, NB[g])}<div class="cc-noms">`
      + L.filter(x => x.g === g).map(x => carteNom(x, ["N° " + x.c, x.eq ? "Équipe " + x.eq : ""].filter(Boolean).join(" · "), '<span class="cc-px"></span>')).join("") + `</div></section>`).join("");
    const ouvre = b => ouvrirDossier({ c:b.dataset.c, p:N[b.dataset.c], g:b.dataset.g, k:(CLES_DOSSIER[b.dataset.c] || {}).k || "" });
    zn.querySelectorAll(".cc-nom").forEach(b => b.onclick = () => ouvre(b));
    filtrer();
    /* « À voir » : absences à décider, puis avis du magasinier et santé-sécurité des 7 derniers jours */
    const aVoir = () => { const d7 = Date.now() - 7 * 864e5, A = new Set((window.ccAbsL || []).map(a => a.c)), V = [];
      zn.querySelectorAll(".cc-nom").forEach(b => { const a = b._ap, t = (a && a.t) || {}, r = k => (t[k] || []).filter(x => x >= d7).length, P = [];
        if (A.has(b.dataset.c)) P.push(["ab", "Absence à décider"]); { const r2 = RDVL[b.dataset.c]; if (r2) P.push(r2 === "oui" ? ["ok", "Rendez-vous accepté"] : ["ab", "Rendez-vous refusé"]); } if (r("avis")) P.push(["av", "Avis du magasinier"]); if (r("sst")) P.push(["ss", "Santé-sécurité"]);
        if (P.length) V.push({ b, P, o:A.has(b.dataset.c) ? 0 : 1 }); });
      V.sort((x, y) => x.o - y.o); zv.hidden = !V.length; if (!V.length) return;
      zv.innerHTML = `<div class="cc-gt"><i></i>À voir<span>${V.length}</span></div><div class="cc-noms">` + V.slice(0, 6).map(v => { const b = v.b;
        return carteNom({ c:b.dataset.c, p:N[b.dataset.c], g:b.dataset.g, eq:b.dataset.eq }, [b.dataset.g, v.P[0][1] + (v.o ? " cette semaine" : "")].filter(Boolean).join(" · "), `<span class="cc-px">${v.P.map(([k, t]) => `<i class="${k}">${t.split(" ")[0]}</i>`).join("")}</span>`); }).join("") + `</div>`;
      zv.querySelectorAll(".cc-nom").forEach(b => b.onclick = () => ouvre(b)); };
    aVoir(); apercus(zn).then(aVoir);
    /* rendez-vous à venir auxquels l'élève a répondu (outils/rdv-prof.sql) */
    (async () => { try { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || '""') || ""; } catch(e){} if (!id || !j) return;
        const r = await fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/rdv_liste_prof", { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify({ p_ens:id, p_jeton:j }) }); if (!r.ok) return;
        const L2 = await r.json(), auj = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (!Array.isArray(L2)) return;
        try { const vus = new Set(JSON.parse(localStorage.getItem("ccRdvVus|" + id) || "[]")), nv = L2.filter(x => x && x.rdv && x.rdv.d >= auj && (x.rep === "oui" || x.rep === "non") && !vus.has(x.id + x.rep));
          if (nv.length) { let N2 = {}; try { N2 = await prenomsDossier(); } catch(e){} const x = nv[0], qui = N2[String(x.rdv.c)] || "Un élève";
            toast(nv.length > 1 ? nv.length + " réponses à tes rendez-vous : vois « À voir »." : qui + " a " + (x.rep === "oui" ? "accepté" : "refusé") + " ton rendez-vous.");
            nv.forEach(y => vus.add(y.id + y.rep)); localStorage.setItem("ccRdvVus|" + id, JSON.stringify([...vus].slice(-80))); } } catch(e){}
        RDVL = {}; L2.forEach(x => { if (x && x.rdv && x.rdv.c && x.rdv.d >= auj && (x.rep === "oui" || x.rep === "non")) RDVL[String(x.rdv.c)] = x.rep; }); aVoir(); } catch(e){} })(); }
  /* pastilles des 30 derniers jours (absences, avis du magasinier, santé-sécurité) : DOSSIER_EL.apercu, 4 à la fois */
  async function apercus(zn){
    try { if (!window.DOSSIER_EL) { await new Promise(ok => { const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=22"; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }); }
      if (!window.DOSSIER_EL || !DOSSIER_EL.apercu) return;
      const B = [...zn.querySelectorAll(".cc-nom")]; let i = 0;
      if (window.mpOrDuMois) B.forEach(b => { const K = CLES_DOSSIER[b.dataset.c]; if (!K || !K.k) return;   /* 5 déc. (Jeremy : « je ne la vois pas dans l'onglet Dossiers du Portail ») */
        mpOrDuMois(b.dataset.g || K.g, b.dataset.c, K.k).then(v => { if (v && !b.querySelector(".mp-cour")) { (b.querySelector("b") || b).insertAdjacentHTML("beforeend", " " + mpCouronne); b.classList.add("or"); } }); });
      const un = async () => { while (i < B.length) { const b = B[i++]; let a = null; try { a = await DOSSIER_EL.apercu(b.dataset.c); } catch(e){} if (!a || !b.isConnected) continue;
        const P = [a.abs ? `<i class="ab">${a.abs} abs.</i>` : "", a.avis ? `<i class="av">${a.avis} avis</i>` : "", a.sst ? `<i class="ss">${a.sst} SST</i>` : ""].filter(Boolean).join("");
        b._ap = a; const z = b.querySelector(".cc-px"); if (z) z.innerHTML = P || `<i class="ok">Rien en 30 jours</i>`; } };
      await Promise.all([un(), un(), un(), un()]); } catch(e){} }
  let CSSD = null;
  function cssDossier(){ if (CSSD) return CSSD; return CSSD = new Promise(ok => { let l = document.querySelector('link[href^="css/dossier-eleve.css"]');
      const pret = () => { try { return !!(l.sheet && l.sheet.cssRules.length); } catch(e){ return false; } }; let fini = false; const fin = v => { if (fini) return; fini = true; if (!v) { CSSD = null; try { l.remove(); } catch(e){} } ok(v); };
      if (l && pret()) return fin(true);
      if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/dossier-eleve.css?v=14"; document.head.appendChild(l); }
      l.addEventListener("load", () => fin(true)); l.addEventListener("error", () => fin(false)); const t0 = Date.now(), v = setInterval(() => { if (pret()) { clearInterval(v); fin(true); } else if (Date.now() - t0 > 12000) { clearInterval(v); fin(false); } }, 150); }); }
  async function ouvrirDossier(e){
    /* 24 déc. (capture de Jeremy, réseau faible : dossier affiché sans mise en page) : on attend que la feuille de style soit arrivée avant d'ouvrir le dossier */
    if (!(await cssDossier())) { toast("Le dossier n'a pas pu s'ouvrir. Vérifie la connexion."); return; }
    if (!window.DOSSIER_EL) {
      await new Promise(ok => { const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=22"; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }); }
    if (!window.DOSSIER_EL) { toast("Le dossier n'a pas pu s'ouvrir. Vérifie la connexion."); return; }
    const d = document.createElement("dialog"); d.className = "cc-dos"; document.body.appendChild(d);
    d.addEventListener("close", () => d.remove()); d.addEventListener("click", ev => { if (ev.target === d) d.close(); });
    const eq = (infos()[e.c] || {}).eq || "";
    DOSSIER_EL.ouvrir(d, { e, dep:0, formations:{ fait:0, total:0, demo:0, html:"" }, equipe:"<div>" + (eq ? "Équipe " + esc(eq) : "Aucune équipe") + "</div>", coffres:"", coffresN:0, histo:[], vider:!!(typeof COMPTES !== "undefined" && COMPTES[ENS] && COMPTES[ENS].admin), rouvrir:() => { toast("Données effacées"); ouvrirDossier(e); } }); d.showModal();
    /* 23 déc. : bouton « Signaler » (santé-sécurité) dans le dossier, à la place de l'onglet */
    { let n = 0; const poser = () => { const a = d.querySelector(".de-act"); if (!a) { if (n++ < 40 && d.isConnected) setTimeout(poser, 100); return; } if (a.querySelector("[data-sig]")) return;
        a.insertAdjacentHTML("afterbegin", '<button type="button" data-sig class="de-bt plein"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4.5M12 17.5v.01"/></svg><span>Signaler</span></button>');
        a.querySelector("[data-sig]").onclick = async () => { d.close(); aller("sig"); try { await signaler(); } catch(x){} choisir(e.c, e.g, eq); if (SIG.el && !SIG.el.prenom && e.p) { SIG.el.prenom = e.p; etat(); } }; };
      poser(); } }

  /* ---------- onglet Horaire ---------- */
  function horaire(){
    const z = $("#ccHor"); if (HOR_FAIT) return HOR_P; HOR_FAIT = true; return HOR_P = new Promise(fin => {
    const t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--cc-haut", Math.round(t.getBoundingClientRect().bottom) + "px");
    z.innerHTML = ""; if (!(window.mpHoraireMobile && mpHoraireMobile.squelette(z))) z.innerHTML = `<p class="sous" style="margin-top:12px">Chargement de l'horaire…</p>`;   /* 22 déc. : au cellulaire, le chargement a l'allure du nouvel horaire */
    const go = () => window.mpHoraire.ouvrir({ enseignant:true, dans:z, acces:LECTEUR }).then(ok => { const p = z.querySelector(":scope>p.sous"); if (p) p.remove(); if (!ok) throw new Error("vide"); horModif(z); try { window.mpHoraireMobile && mpHoraireMobile.monter(); } catch(e){} fin(true); })
      .catch(() => { fin(false); HOR_FAIT = false; z.innerHTML = `<p class="err" style="margin-top:14px">L'horaire n'a pas pu s'ouvrir. Vérifie la connexion, puis touche de nouveau Horaire.</p>`; });
    if (window.mpHoraire) return go();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?v=71"; document.head.appendChild(l);
    const s = document.createElement("script"); s.src = "js/horaire-groupe.js?v=80"; s.onload = go; s.onerror = () => { fin(false); HOR_FAIT = false; z.innerHTML = `<p class="err">L'horaire n'a pas pu s'ouvrir (réseau).</p>`; }; document.head.appendChild(s); }); }
  let HOR_P = null;
  /* 21 déc. (Jeremy : « changer l'horaire sur mon portail », administrateurs seulement) : lien vers Administration → Horaire (enregistré sans publier) */
  function horModif(z){ const id = localStorage.getItem("dernierId") || ""; if (!id || z.querySelector(".cc-hmod")) return;
    fetch("comptes.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : null).then(o => { const c = o && o.comptes && o.comptes[id]; if (!c || !c.admin || z.querySelector(".cc-hmod")) return;
      window.mpHoraireModifier = ouvrirEditeurH;   /* 22 déc. : appui long sur un cours (js/horaire-groupe.js) */
      setTimeout(() => (window.requestIdleCallback || setTimeout)(edhPreparer, { timeout:4000 }), 2500);   /* préparé d'avance, caché, une fois le Portail affiché */
      const a = document.createElement("button"); a.type = "button"; a.className = "btn cc-hmod"; a.onclick = () => ouvrirEditeurH();
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg><span>Modifier l\'horaire</span>'; z.prepend(a);
      const h = document.createElement("p"); h.className = "cc-hmodA"; h.textContent = "Ou garde le doigt sur un cours (ou une case vide) pour le modifier, le copier, le coller ou le supprimer."; a.after(h); }).catch(() => {}); }
  /* 22 déc. (Jeremy : « ça me ramène à la page administration; un appui long sur la plage devrait faire apparaître Modifier, Copier, Coller ») :
     l'éditeur d'horaire s'ouvre ici, en plein écran, sans quitter le Portail (index.html?seul=horaire). « Enregistrer » = en ligne tout de suite, sans publier. */
  let EDH_PRET = false, EDH_C = null;
  function edhPreparer(){ let d = document.getElementById("ccEdH"); if (d) return d;
    d = document.createElement("div"); d.id = "ccEdH"; d.className = "cc-edh"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Modifier l'horaire"); d.setAttribute("aria-hidden", "true");
    d.innerHTML = '<div class="cc-edhB"><div><b>Modifier l\'horaire</b><small>Chaque changement s\'enregistre tout seul : les élèves le voient tout de suite.</small></div><button type="button" class="btn">Terminé</button></div>'
      + '<div class="cc-edhZ"><iframe src="index.html?seul=horaire&v=' + (((document.querySelector('script[src*="centre-controle.js"]') || {}).src || '').match(/v=(\d+)/) || [0, 0])[1] + '" title="Modifier l\'horaire"></iframe><div class="cc-edhL"><i></i><span>Ouverture de l\'éditeur…</span></div></div>';
    document.body.appendChild(d);
    d.querySelector(".cc-edhB button").onclick = () => { d.classList.remove("on"); d.setAttribute("aria-hidden", "true"); document.documentElement.classList.remove("cc-edhOn");
      edhRafraichir(); };
    return d; }
  addEventListener("message", ev => { if (ev.origin !== location.origin || !ev.data || ev.data.mp !== "horaire-pret") return; EDH_PRET = true;
    const d = document.getElementById("ccEdH"); if (d) d.classList.add("pret"); });
  /* 22 déc. (Jeremy : « je veux que ça reste sur l'app sans rien quitter », « ça prend une éternité ») : l'éditeur est préparé d'avance, caché, dès que
     l'onglet Horaire s'ouvre (administrateur); toucher longtemps un cours ou « Modifier l'horaire » le montre tout de suite, au bon cours. */
  /* 22 déc. (Jeremy : « ça ouvre pas directement modifié, ça m'amène à un deuxième horaire ») : garder le doigt sur un cours de SON horaire
     → petit menu ici (Modifier, Copier, Dupliquer, Supprimer; case vide : Ajouter, Coller). L'éditeur caché fait le travail; seule la fenêtre
     de modification paraît, par-dessus. Tout s'enregistre seul et l'horaire du Portail se met à jour. */
  let EDH_CLIP = false, EDH_Q = [], EDH_CLIPG = null;
  function edhEnvoyer(m){ const d = edhPreparer(); if (!EDH_PRET) { EDH_Q.push(m); return; } try { d.querySelector("iframe").contentWindow.postMessage(m, location.origin); } catch(e){} }
  function edhMode(tir){ const d = edhPreparer(); d.classList.toggle("tir", tir); if (!tir) d.classList.remove("on");   /* 22 déc. : montrée seulement quand la fenêtre de modification est ouverte (pas de page blanche « Chargement ») */
    if (tir) d.removeAttribute("aria-hidden"); else d.setAttribute("aria-hidden", "true");
    document.documentElement.classList.toggle("cc-edhOn", tir); clearTimeout(edhMode.t);
    if (tir) edhEnvoyer({ mp:"horaire-mode", tir:true });
    else edhMode.t = setTimeout(() => { if (!d.classList.contains("tir")) edhEnvoyer({ mp:"horaire-mode", tir:false }); }, 400); }   /* 22 déc. (Jeremy : « encore un petit flash à la fermeture ») : l'éditeur ne réapparaît dans la fenêtre cachée qu'une fois le fondu fini */
  async function edhRafraichir(){ FICHIER = null; window.mpHoraireBase && mpHoraireBase.oublier();
    if (window.mpHoraire && mpHoraire.recharger && await mpHoraire.recharger().catch(() => false)) { try { window.mpHoraireMobile && mpHoraireMobile.rendre(); } catch(e){} return; }   /* 22 déc. : sur place, sans tout refaire */
    HOR_FAIT = false; const z = $("#ccHor"); if (z) { const y = scrollY; z.innerHTML = ""; horaire(); setTimeout(() => scrollTo(0, y), 600); } }
  addEventListener("message", ev => { if (ev.origin !== location.origin || !ev.data) return; const m = ev.data;
    if (m.mp === "horaire-pret") { const q = EDH_Q; EDH_Q = []; q.forEach(edhEnvoyer); const t = document.getElementById("ccHtoast"); if (t && t.classList.contains("att")) t.classList.remove("on", "att"); }
    if (m.mp === "horaire-tiroir" && m.ouvert && document.querySelector("#ccEdH.tir")) { document.querySelector("#ccEdH").classList.add("on"); const t = document.getElementById("ccHtoast"); if (t && t.classList.contains("att")) t.classList.remove("on", "att"); }
    if (m.mp === "horaire-tiroir" && !m.ouvert && document.querySelector("#ccEdH.tir")) edhMode(false);
    if (m.mp === "horaire-fait") { EDH_CLIP = !!m.clip; if (!m.ok) toastH("Ce cours n'a pas été trouvé dans l'horaire. Rafraîchis la page."); else if (m.a === "copier") { toastH("Cours copié."); clipBande(true); } else if (m.a === "coller") clipBande(false); }
    if (m.mp === "horaire-enregistre") { toastH("Horaire enregistré : les élèves le voient tout de suite."); edhRafraichir(); } });
  function toastH(t, att){ let e = document.getElementById("ccHtoast"); if (!e) { e = document.createElement("div"); e.id = "ccHtoast"; e.className = "cc-htoast"; e.setAttribute("role", "status"); document.body.appendChild(e); }
    e.textContent = t; e.classList.remove("on"); e.classList.toggle("att", !!att); void e.offsetWidth; e.classList.add("on"); clearTimeout(e._t); if (!att) e._t = setTimeout(() => e.classList.remove("on"), 3200); }
  function clipBande(on){ let b = document.getElementById("ccClip"); if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "ccClip"; b.className = "cc-clip"; b.setAttribute("role", "status");
      b.innerHTML = '<span><b>1 cours copié</b> Touche une case libre (ou garde le doigt sur un cours) pour le coller.</span><button type="button">Annuler</button>'; document.body.appendChild(b);
      b.querySelector("button").onclick = () => { EDH_CLIP = false; clipBande(false); }; } }
  window.mpHoraireColler = c => { if (!EDH_CLIP) return false; edhEnvoyer(Object.assign({ mp:"horaire-action", a:"coller" }, c, { g:c.g || EDH_CLIPG })); return true; };   /* 22 déc. : toucher une case libre colle */
  function menuH(c, el){ if (c.vide && !c.g) c.g = EDH_CLIPG || (window.mpHoraire && mpHoraire.etat && mpHoraire.etat.groupe) || null; document.querySelectorAll(".cc-hmenu").forEach(x => x.remove());
    const L = c.vide ? [["ajouter", "Ajouter un cours"]].concat(EDH_CLIP ? [["coller", "Coller ici"]] : []).concat(window.mpHoraireRdv ? [["rdv", "Rendez-vous avec un élève"]] : []) : [["modifier", "Modifier"], ["copier", "Copier"]].concat(EDH_CLIP ? [["coller", "Coller ici"]] : []).concat([["dupliquer", "Dupliquer"]]).concat(c.de && window.mpHoraire && mpHoraire.mobFiche ? [["enseignant", "Changer l'enseignant"]] : []).concat(window.mpHoraireRdv ? [["rdv", "Rendez-vous avec un élève"]] : []).concat([["supprimer", "Supprimer"]]);
    const m = document.createElement("div"); m.className = "cc-hmenu"; m.setAttribute("role", "menu");
    m.innerHTML = L.map(([a, t]) => '<button type="button" role="menuitem" data-a="' + a + '"' + (a === "supprimer" ? ' class="dang"' : '') + '>' + t + '</button>').join("");
    document.body.appendChild(m); const r = (el || document.body).getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; m.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + "px";
    if (el) { el.classList.add("cc-hsel"); }
    const fermer = () => { m.remove(); if (el) el.classList.remove("cc-hsel"); removeEventListener("pointerdown", dehors, true); };
    const dehors = ev => { if (!m.contains(ev.target)) fermer(); }; setTimeout(() => addEventListener("pointerdown", dehors, true), 50);
    m.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { const a = b.dataset.a; fermer();
      if (a === "rdv") { setTimeout(() => mpHoraireRdv(c), 220); return; }   /* 23 déc. */
      if (a === "enseignant") { if (mpHoraire.mobFiche(c.g, c.d, c.de)) setTimeout(() => { const x = document.querySelector("#hgOv .hg-bulle:not([hidden]) [data-echp]"); if (x) x.click(); }, 60); else toastH("Ce cours ne peut pas changer d'enseignant."); return; }   /* 22 déc. (Jeremy) : remplacement / échange depuis l'appui long */
      if (!EDH_PRET) toastH("Un instant : ouverture de l'éditeur…", true);
      if (a === "modifier" || a === "dupliquer" || a === "ajouter") edhMode(true);
      if (a === "copier") EDH_CLIPG = c.g; edhEnvoyer(Object.assign({ mp:"horaire-action", a }, c)); }); }
  function ouvrirEditeurH(c, el){ if (c && c.d && (c.g || c.vide)) return menuH(c, el);
    if (c && c.remplacer) { edhMode(true); edhEnvoyer({ mp:"horaire-action", a:"remplacer" }); return; }   /* 22 déc. : « Remplacer un enseignant… » depuis les réglages : sa fenêtre seule, par-dessus l'horaire */   /* 22 déc. : case libre / fête en « Moi » (sans groupe) = même menu, pas l'éditeur complet */
    const d = edhPreparer(); d.classList.remove("tir"); edhEnvoyer({ mp:"horaire-mode", tir:false }); d.classList.add("on"); d.removeAttribute("aria-hidden"); document.documentElement.classList.add("cc-edhOn"); }
  /* 21 déc. (Jeremy : idée 2) : bande des jours de la semaine au-dessus de Mon horaire (cellulaire) : Lun à Ven, points de couleur par cours,
     aujourd'hui dans un rond orange, le jour à l'écran souligné; toucher un jour = y aller. Construite à partir de la bande de l'horaire (rien de neuf chargé). */
  let SEM_B = null;
  function semBande(){ horMenu();
    const z = $("#ccHor"), band = z && z.querySelector(".hg-moi:not(.hg-grs) .hg-band"); let st = z && z.querySelector(".cc-sem");
    if (!band || window.innerWidth > 760 || z.querySelector(".hg-mois")) { if (st) st.remove(); return; }
    if (!st || !st.isConnected) { st = document.createElement("div"); st.className = "cc-sem"; st.setAttribute("role", "group"); st.setAttribute("aria-label", "Jours de la semaine");
      const bd = z.querySelector(".hg-bd"); if (!bd) return; bd.before(st);
      st.onclick = e => { const b = e.target.closest("[data-d]"), bb = z.querySelector(".hg-moi .hg-band"); if (!b || !bb) return; const c = bb.querySelector('.hg-dc[data-d="' + b.dataset.d + '"]');
        if (c) { bb.scrollTo({ left:c.offsetLeft - bb.firstElementChild.offsetLeft, behavior:"smooth" }); st.querySelectorAll("button").forEach(x => x.classList.toggle("vu", x === b)); } }; }
    if (SEM_B !== band) { SEM_B = band; band.addEventListener("scroll", () => { clearTimeout(band.__semT); band.__semT = setTimeout(semMaj, 60); }, { passive:true }); }
    semMaj(); }
  /* 21 déc. (Jeremy : « ça commence à faire chargé », « il manque le bouton à repenser ») : au cellulaire, une seule rangée de commandes :
     « Mon horaire | Groupes » + bouton « ⋯ » qui ouvre une petite fiche (Jours / Mois, rendez-vous et absences affichés ou non, Échanges, PDF).
     Les boutons d'origine restent dans la page (cachés) : la fiche les actionne, même logique. */
  function horMenu(){
    const z = $("#ccHor"), mg = z && z.querySelector(".hg-mgs"); if (!mg || window.innerWidth > 760) return;
    if (!mg.parentNode.classList.contains("cc-mrow")) { const r = document.createElement("div"); r.className = "cc-mrow"; mg.before(r); r.append(mg);
      const b = document.createElement("button"); b.type = "button"; b.className = "cc-plus"; b.setAttribute("aria-label", "Options de l'horaire");
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>'; r.append(b); b.onclick = horOptions; } }
  function horOptions(){
    const z = $("#ccHor"), q = s2 => z.querySelector(s2), mois = !!q('[data-jm="mois"].on'), disc = q("[data-disc]"), cache = disc && disc.getAttribute("aria-pressed") === "true";
    let M = $("#ccHm"); if (!M) { M = document.createElement("div"); M.id = "ccHm"; M.hidden = true; M.setAttribute("role", "dialog"); M.setAttribute("aria-label", "Options de l'horaire"); document.body.append(M);
      M.addEventListener("click", e => { if (e.target === M) fermer(); }); }
    const fermer = () => { M.classList.remove("vu"); setTimeout(() => { if (!M.classList.contains("vu")) M.hidden = true; }, 300); };
    M.innerHTML = `<div class="hm-f"><i class="fi-poi" aria-hidden="true"></i><p class="hm-k">Affichage</p>
      <div class="cc-seg cc-segok" style="--n:2;--i:${mois ? 1 : 0}"><button type="button" data-hm="jours" aria-pressed="${!mois}">Jours</button><button type="button" data-hm="mois" aria-pressed="${mois}">Mois</button></div>
      ${disc ? `<label class="hm-o"><span><b>Rendez-vous et absences</b><small>${cache ? "Cachés dans l'horaire" : "Affichés dans l'horaire"}</small></span><input type="checkbox" data-hm="disc"${cache ? "" : " checked"}></label>` : ""}
      <div class="hm-l">${q(".hg-ech") ? `<button type="button" data-hm="ech"><span class="aj-ic b"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg></span>Échanges avec mes collègues<i>›</i></button>` : ""}
      ${q(".hg-pdf:not(.hg-ech)") ? `<button type="button" data-hm="pdf"><span class="aj-ic o"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></span>Envoyer mon horaire en PDF<i>›</i></button>` : ""}</div>
      <button type="button" class="hm-x">Fermer</button></div>`;
    M.querySelector(".hm-x").onclick = fermer;
    M.querySelectorAll('[data-hm="jours"],[data-hm="mois"]').forEach(b => b.onclick = () => { const o = q('[data-jm="' + b.dataset.hm + '"]'); if (o) o.click(); fermer(); });
    const cb = M.querySelector('[data-hm="disc"]'); if (cb) cb.onchange = () => { const o = q("[data-disc]"); if (o) o.click(); setTimeout(fermer, 250); };
    const e1 = M.querySelector('[data-hm="ech"]'); if (e1) e1.onclick = () => { fermer(); setTimeout(() => { const o = q(".hg-ech"); if (o) o.click(); }, 280); };
    const p1 = M.querySelector('[data-hm="pdf"]'); if (p1) p1.onclick = () => { fermer(); setTimeout(() => { const o = q(".hg-pdf:not(.hg-ech)"); if (o) o.click(); }, 280); };
    M.hidden = false; requestAnimationFrame(() => M.classList.add("vu")); }
  function semMaj(){
    const z = $("#ccHor"), band = z && z.querySelector(".hg-moi .hg-band"), st = z && z.querySelector(".cc-sem"); if (!band || !st) return;
    const D = [...band.querySelectorAll(".hg-dc[data-d]")]; if (!D.length) return;
    const x0 = band.scrollLeft + 4, vis = D.find(c => c.offsetLeft - D[0].offsetLeft >= band.scrollLeft - 20) || D[0], dv = vis.dataset.d, aj = (band.querySelector(".hg-dc.auj") || {}).dataset;
    const dd = new Date(dv + "T12:00:00"), lun = new Date(dd); lun.setDate(dd.getDate() - ((dd.getDay() + 6) % 7)); const J = ["Lun", "Mar", "Mer", "Jeu", "Ven"], iso = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    st.innerHTML = J.map((j, i) => { const x = new Date(lun); x.setDate(lun.getDate() + i); const k = iso(x), col = band.querySelector('.hg-dc[data-d="' + k + '"]');
      const pts = col ? [...col.querySelectorAll(".hg-gc")].slice(0, 4).map(g => `<i style="background:${(g.style.getPropertyValue("--p") || "#8a97ad").trim()}"></i>`).join("") : "";
      return `<button type="button" data-d="${k}" class="${aj && aj.d === k ? "auj" : ""}${k === dv ? " vu" : ""}${col ? "" : " hors"}" aria-label="${j} ${x.getDate()}"><span>${j}</span><b>${x.getDate()}</b><em>${pts}</em></button>`; }).join(""); }
  let SEM_O = null;
  function semObs(){ const z = $("#ccHor"); if (SEM_O || !z) return; let t = 0;
    SEM_O = new MutationObserver(R => { if (R.every(r => r.target.closest && r.target.closest(".cc-sem"))) return; clearTimeout(t); t = setTimeout(() => { if (ONG === "hor") semBande(); }, 80); });
    SEM_O.observe(z, { childList:true, subtree:true }); }

  /* ---------- 20 déc. : onglet « Aujourd'hui » (Jeremy : « montre-moi le 1 » → « go ») ----------
     Premier onglet, ouvert par défaut : commandes à approuver (grosse carte orange seulement s'il y en a), cours en cours ou prochain
     (horaire chiffré, mpHoraire.resume()), absences à juger, cours qui restent, état du magasin, raccourcis Chercher / Signaler.
     Aucune nouvelle donnée : tout vient de ce que le Portail charge déjà. localStorage.mpPortailDefaut = "cmd" → ouvrir sur Commandes. */
  let ABSN = 0;
  function aujourdhui(){
    const z = $("#ccAuj"); if (!z) return; const A = window.__ccAtt || [], R = HOR && window.mpHoraire && mpHoraire.resume ? mpHoraire.resume() : null;
    /* première image : on attend les commandes et l'horaire (au plus 2,5 s) pour ne pas dessiner deux fois */
    if (!AJ_X && (window.__ccAtt === undefined || !HOR_SU || (HOR && !R)) && Date.now() - AJ_D0 < 2500) { clearTimeout(AJ_R); AJ_R = setTimeout(() => { if (ONG === "auj") aujourdhui(); }, 150); return; }
    const h = new Date().getHours(), sal = h < 5 ? "Bonne nuit" : h < 12 ? "Bon matin" : h < 18 ? "Bon après-midi" : "Bonsoir", pn = (($("#tQui") && $("#tQui").textContent) || "").trim().split(/\s+/)[0] || "";
    const moment = h < 5 || h >= 20 ? "nuit" : h < 11 ? "matin" : h < 17 ? "jour" : "soir";
    const nb = (A.length ? 1 : 0) + (ABSN ? 1 : 0), pl = (n, a, b) => n > 1 ? b : a, piec = p => (p.items || []).reduce((t, i) => t + (+i.q || 1), 0);
    /* 20 déc. (« c'est pas encore wow ») : grande carte « ciel » qui change avec l'heure (matin, jour, soir, nuit étoilée), salutation et prochain cours avec compte à rebours */
    let ciel = `<p class="aj-sal2">${esc(sal)}${pn ? ", " + esc(pn) : ""}</p><p class="aj-res">${nb ? nb + " " + pl(nb, "chose t'attend", "choses t'attendent") : "Tout est à jour"}</p>`;
    if (R && (R.maintenant || R.module)) {
      ciel += `<div class="aj-cours"><p class="aj-ck">${R.maintenant ? "En cours" : R.repos ? esc(R.repos) + " · prochain cours" : "Prochain cours"}</p><p class="aj-cm">${esc(R.module)}</p>
        <p class="aj-cs">${esc(R.heures)}${R.local ? ` · <b>${esc(R.local)}</b>` : ""}${R.groupe ? " · " + esc(R.groupe) : ""}</p>
        <p class="aj-cd"></p>${R.maintenant ? `<span class="aj-pg"><i style="width:${Math.round(R.prog * 100)}%"></i></span>` : ""}</div>`; }
    else if (R && R.repos) ciel += `<div class="aj-cours"><p class="aj-cm">${esc(R.repos)}</p></div>`;
    else if (HOR && !R) ciel += `<div class="aj-cours"><p class="aj-cs">Chargement de l'horaire…</p></div>`;
    let x = `<button type="button" class="aj-ciel m-${moment}"${HOR ? ' data-aj="hor"' : ""}>${ciel}</button>`;
    /* tuiles : commandes (orange si des paniers attendent) et absences, avec pastille d'icône de couleur, chiffre qui compte */
    x += `<div class="aj-g">
      <button type="button" class="aj-t${A.length ? " chaud" : ""}" data-aj="cmd"><span class="aj-ic o">${ico("cmd")}</span><b class="aj-nb" data-n="${A.length}">0</b><span class="aj-tl">${A.length ? pl(A.length, "Commande à approuver", "Commandes à approuver") : "Rien à approuver"}</span>
        <span class="aj-ts">${A.length ? A.slice(0, 2).map(p => esc(p.prenom || "Élève " + (p.code || "")) + " · " + piec(p)).join(", ") + (A.length > 2 ? "…" : "") : "Les paniers arrivent ici"}</span></button>
      <button type="button" class="aj-t" data-aj="abs"><span class="aj-ic r">${ico("abs")}</span><b class="aj-nb${ABSN ? " r" : ""}" data-n="${ABSN}">0</b><span class="aj-tl">${ABSN ? pl(ABSN, "Absence à juger", "Absences à juger") : "Aucune absence"}</span><span class="aj-ts">${ABSN ? "Touche pour décider" : "Rien à juger"}</span></button></div>`;
    const lignes = [];
    if (typeof etatMag === "function") { const e = etatMag(); lignes.push(`<li><span class="aj-ic ${e.ouvert ? "v" : "g"}">${ico("mag")}</span><span>${e.ouvert ? "Magasin ouvert" : "Magasin fermé"}<small>${esc((typeof etatTxt === "function" ? etatTxt(e) : "").replace(/^Magasin (ouvert|fermé)\s*·?\s*/i, "") || (e.ouvert ? "Les élèves peuvent commander" : ""))}</small></span><i class="aj-dot ${e.ouvert ? "v" : "r"}"></i></li>`); }
    if (R && R.reste && R.reste.length) R.reste.slice(0, 4).forEach(c => lignes.push(`<li><span class="aj-ic b">${ico("hor")}</span><span>${esc(c.module)}<small>${esc(c.groupe)}${c.local ? " · " + esc(c.local) : ""}</small></span><em>${esc(c.de)}</em></li>`));
    if (lignes.length) x += `<div class="sec">${R && R.reste && R.reste.length ? "Plus tard aujourd'hui" : "Atelier"}</div><ul class="aj-li">${lignes.join("")}</ul>`;
    x += `<div class="sec">Raccourcis</div><div class="aj-rac"><button type="button" data-aj="rech"><span class="aj-ic o"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></span>Chercher une pièce</button><button type="button" data-aj="sig"><span class="aj-ic r">${ico("sig")}</span>Signaler un élève</button><button type="button" data-aj="dos"><span class="aj-ic b">${ico("dos")}</span>Dossiers des élèves</button>${HOR ? `<button type="button" data-aj="hor"><span class="aj-ic v">${ico("hor")}</span>Mon horaire</button>` : ""}</div>`;
    /* 20 déc. (Jeremy : « quand ça ouvre, les infos réapparaissent deux fois ») : on ne redessine que si le contenu a changé, et la cascade
       d'entrée ne joue qu'une fois (la classe est retirée après); les mises à jour suivantes changent sans animation */
    AJ_CD = R ? { deb:R.debut - R.decal, fin:R.fin - R.decal, mt:R.maintenant } : null;   /* hors du HTML : l'heure exacte change à chaque appel */
    if (x === AJ_X) { ajCompte(); return; } AJ_X = x;
    const prem = !z.children.length; z.classList.remove("aj-prem"); z.innerHTML = x;
    /* chiffres qui comptent jusqu'à leur valeur (seulement à la première image ou quand la valeur change) */
    z.querySelectorAll(".aj-nb").forEach(b => { const n = +b.dataset.n, av = AJ_N[b.closest("[data-aj]").dataset.aj]; AJ_N[b.closest("[data-aj]").dataset.aj] = n;
      if (av === n || !n || matchMedia("(prefers-reduced-motion:reduce)").matches) { b.textContent = n; return; }
      const t0 = performance.now(), d0 = av || 0, f = t => { const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(d0 + (n - d0) * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    ajCompte(); devoiler(); if (prem) { z.classList.add("aj-prem"); clearTimeout(AJ_T); AJ_T = setTimeout(() => z.classList.remove("aj-prem"), 1000); } }
  function devoiler(){ document.documentElement.classList.remove("cc-pre"); }
  const AJ_N = {}; let AJ_X = "", AJ_CD = null, AJ_T = 0, AJ_R = 0, HOR_SU = false; const AJ_D0 = Date.now();
  /* compte à rebours du prochain cours (chaque minute) */
  function ajCompte(){ const c = document.querySelector("#ccAuj .aj-cd"); if (!c || !AJ_CD) return; const now = Date.now(), deb = AJ_CD.deb, fin = AJ_CD.fin;
    const fmt = ms => { const m = Math.max(0, Math.round(ms / 60000)), j = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60), mm = m % 60; return j ? j + " j " + hh + " h" : hh ? hh + " h " + String(mm).padStart(2, "0") : mm + " min"; };
    c.textContent = AJ_CD.mt ? "Fin dans " + fmt(fin - now) : deb > now ? "Dans " + fmt(deb - now) : ""; }
  setInterval(() => { if (ONG === "auj") ajCompte(); }, 30000);
  window.ccAujMaj = () => { if (ONG === "auj") aujourdhui(); };

  /* ---------- 20 déc. : fiche de commande qui monte du bas (Jeremy : « fais aussi le 2 et le 7 ») ----------
     Toucher une commande en attente (ou une notification de panier) ouvre la fiche : élève, travail, pièces avec photo, quantité, numéro et case,
     gros boutons Approuver / Refuser (ils actionnent les boutons de la carte : même logique, même motif de refus). On la ferme en la glissant vers le bas. */
  let FICHE = null;
  function fiche(id){
    const A = window.__ccAtt || [], p = A.find(x => String(x.id) === String(id)); if (!p) return false;
    if (!FICHE) { FICHE = document.createElement("div"); FICHE.id = "ccFi"; FICHE.hidden = true; FICHE.setAttribute("role", "dialog"); FICHE.setAttribute("aria-modal", "true"); document.body.append(FICHE);
      FICHE.addEventListener("click", e => { if (e.target === FICHE || e.target.closest(".fi-x")) fermerFiche(); });
      addEventListener("keydown", e => { if (e.key === "Escape" && FICHE && !FICHE.hidden) fermerFiche(); });
      let y0 = null, dy = 0; const f = () => FICHE.querySelector(".fi-f");
      FICHE.addEventListener("touchstart", e => { const sc = f(); if (!sc || sc.scrollTop > 0 || !e.target.closest(".fi-f")) return; y0 = e.touches[0].clientY; dy = 0; }, { passive:true });
      FICHE.addEventListener("touchmove", e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); f().style.transform = "translateY(" + dy + "px)"; f().style.transition = "none"; }, { passive:true });
      FICHE.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; const sc = f(); sc.style.transition = ""; if (dy > 110) fermerFiche(); else sc.style.transform = ""; }); }
    const nm = p.prenom || "Élève " + (p.code || ""), cases = i => { try { if (typeof casesDe !== "function" || typeof CAT === "undefined") return ""; const a = CAT.find(c => c.id === i.id || (i.n && c.n === i.n)); return a ? casesDe({ id:a.id }).map(caseTxt).join(", ") : ""; } catch(e){ return ""; } };
    const vg = i => { try { return typeof vigCmd === "function" ? vigCmd(i) : ""; } catch(e){ return ""; } };
    const tot = (p.items || []).reduce((t, i) => t + (+i.q || 1), 0);
    FICHE.innerHTML = `<div class="fi-f" aria-label="Commande de ${esc(nm)}"><i class="fi-poi" aria-hidden="true"></i>
      <div class="fi-h"><span class="fi-av">${esc(nm.charAt(0).toUpperCase())}</span><div><b>${esc(nm)}</b><small>${esc(p.groupe || "")}${p.t && typeof heure === "function" ? " · " + esc(heure(p.t)) : ""}</small></div><button type="button" class="fi-x" aria-label="Fermer">×</button></div>
      <button type="button" class="fi-dos"><span>Dossier de l'élève</span><small>Commandes, absences, santé-sécurité</small><i>›</i></button>
      ${p.note ? `<p class="fi-note"><b>Travail</b>${esc(p.note)}</p>` : ""}
      <p class="fi-k">${tot} ${tot > 1 ? "pièces" : "pièce"}</p>
      <ul class="fi-li">${(p.items || []).map(i => { const c = cases(i); return `<li><span class="fi-q">${+i.q || 1}</span><span class="fi-vg">${vg(i)}</span><span class="fi-t">${esc(i.nom)}<small>${esc(i.n || "")}${c ? ` · <em>Case ${esc(c.replace(/^Case\s*/i, ""))}</em>` : ""}</small></span></li>`; }).join("")}</ul>
      <div class="fi-act"><button type="button" class="fi-non">Refuser</button><button type="button" class="fi-ok">Approuver</button></div></div>`;
    const carte = () => document.querySelector(`#app .cmd[data-cid="${CSS.escape(String(p.id))}"]`);
    FICHE.querySelector(".fi-dos").onclick = () => { fermerFiche(); setTimeout(() => dossierEl(p.code, p.groupe, p.prenom), 300); };
    FICHE.querySelector(".fi-ok").onclick = () => { const b = carte() && carte().querySelector("[data-ok]"); FICHE.querySelector(".fi-f").classList.add("fi-fait"); try { navigator.vibrate && navigator.vibrate(30); } catch(x){}
      setTimeout(() => { fermerFiche(); if (b) b.click(); }, 520); };
    FICHE.querySelector(".fi-non").onclick = () => { fermerFiche(); const k = carte(); if (ONG !== "cmd") aller("cmd"); setTimeout(() => { const k2 = carte() || k; if (!k2) return; k2.scrollIntoView({ behavior:"smooth", block:"center" }); const b = k2.querySelector("[data-non]"); if (b) b.click(); }, 380); };
    FICHE.hidden = false; requestAnimationFrame(() => FICHE.classList.add("vu")); document.documentElement.classList.add("cc-fiche"); return true; }
  function fermerFiche(){ if (!FICHE || FICHE.hidden) return; FICHE.classList.remove("vu"); document.documentElement.classList.remove("cc-fiche"); const f = FICHE.querySelector(".fi-f"); if (f) f.style.transform = "";
    setTimeout(() => { if (!FICHE.classList.contains("vu")) FICHE.hidden = true; }, 320); }
  /* 20 déc. (Jeremy : idée 5, « fiche d'élève partout ») : toucher l'élève d'une commande (pastille), d'une absence ou le lien de la fiche = son dossier.
     Seulement pour les élèves de ses groupes (clé du dossier sur cet appareil ou dans son coffre); sinon un message. */
  async function dossierEl(code, groupe, prenom){
    if (!code) return; try { if (typeof prenomsDossier === "function" && !CLES_DOSSIER[code]) await prenomsDossier([code]); } catch(e){}
    const K = (typeof CLES_DOSSIER !== "undefined" && CLES_DOSSIER[code]) || null;
    if (!K || !K.k) { toast("Cet élève n'est pas dans tes groupes : son dossier n'est pas sur cet appareil."); return; }
    ouvrirDossier({ c:code, p:prenom || "", g:groupe || K.g || "", k:K.k }); }
  document.addEventListener("click", e => {
    const a = e.target.closest("#ccAbs [data-el]"); if (a && !e.target.closest("button,a,input,select,textarea")) { dossierEl(a.dataset.el, a.dataset.elg, a.dataset.elp); return; }
    const v = e.target.closest("#app .cmd[data-cid] .h .av"); if (v) { e.stopPropagation(); const p = (window.__ccAtt || []).find(x => String(x.id) === v.closest(".cmd").dataset.cid); if (p) dossierEl(p.code, p.groupe, p.prenom); } }, true);
  /* toucher une carte en attente (hors boutons, champs et liens) = fiche */
  document.addEventListener("click", e => { const k = e.target.closest("#app .cmd[data-cid]"); if (!k || !k.querySelector("[data-ok]") || e.target.closest("button,a,input,textarea,select,label,.refus") || Date.now() - (+k.dataset.gl || 0) < 700) return; fiche(k.dataset.cid); });
  /* notification d'un panier : magasin.html?mode=prof&cmd=<id> (sw.js) → la fiche s'ouvre dès que la commande est chargée */
  { let CMDQ = new URLSearchParams(location.search).get("cmd"); if (CMDQ) { let n = 0; const t = setInterval(() => { if (fiche(CMDQ) || ++n > 40) { clearInterval(t); CMDQ = null; try { history.replaceState(null, "", "magasin.html?mode=prof"); } catch(e){} } }, 500); } }

  /* ---------- onglet Signaler ----------
     29 nov. (Jeremy : « améliore l'onglet Signaler, on cherche juste par nom ») : un seul champ « Cherche un élève » qui filtre en direct
     les élèves de ses groupes (gros boutons, triés par groupe, le dernier élève signalé en haut). Plus de carte ni de code à taper :
     le code reste interne (envoyé au serveur sans prénom). Élève choisi → sa carte compacte + manquements + note + « Signaler ». */
  const SIG = { el:null, regle:0 };   /* el = { code, groupe, prenom } (le prénom reste sur cet appareil) */
  let NOMS = {}, SIG_FAIT = false;
  const DERN = "ccDernierSig";   /* code du dernier élève signalé (cet appareil seulement) */
  /* groupe et équipe de chaque élève, tirés du dossier de l'enseignant sur cet appareil (registre de la Gestion d'atelier) */
  function infos(){ const R = {}; try { const el = (JSON.parse(localStorage.getItem("passeportOutils") || "null") || {}).el || {};
    for (const id in el) { const e = el[id]; if (e && e.c && !e.x) R[e.c] = { g:e.g || "", eq:e.eq || "" }; } } catch(e){} return R; }
  async function signaler(){
    const z = $("#ccSig");
    if (!SIG_FAIT) { SIG_FAIT = true;
      z.innerHTML = `<div class="cc-a"><h1>Signaler</h1>
          <input id="ccCh" class="cc-ch" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Cherche un élève" aria-label="Cherche un élève (prénom)">
          <div class="cc-noms" id="ccNoms"></div></div>
        <div class="cc-b" hidden><div id="ccEl"></div>
          <div class="sec">Manquement</div><div class="cc-regles" role="group" aria-label="Manquement">${SST_ORDRE.map(i => `<button class="cc-r" data-r="${i}" aria-pressed="false">${esc(SST_L[i])}</button>`).join("")}</div>
          <div class="sec">Date</div><div class="cc-sdate"><input id="ccDate" type="date" aria-label="Date du manquement"></div>
          <div class="cc-note"><input id="ccNote" maxlength="80" autocomplete="off" placeholder="Note (facultative)" aria-label="Note courte"><small class="cc-av" id="ccNoteQ">Aucun détail de santé ni aucun nom. 80 caractères au plus.</small></div>
          <button class="btn p cc-go" id="ccGo" disabled>${ico("sig")}<span>Signaler</span></button>
          <p class="cc-aide" id="ccAide">Choisis le manquement.</p></div>`;
      z.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { SIG.regle = +b.dataset.r; z.querySelectorAll("[data-r]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        $("#ccNote").placeholder = SIG.regle === 9 ? "Note (obligatoire pour « Autre »)" : "Note (facultative)"; if (SIG.regle === 9) $("#ccNote").focus({ preventScroll:true }); maj(); });
      $("#ccNote").oninput = maj;
      $("#ccGo").onclick = envoyer;
      $("#ccCh").oninput = filtrer; }
    etat();
    try { NOMS = Object.assign({}, await prenomsDossier()); } catch(e){ NOMS = {}; }
    liste();
    /* 1er déc. (Jeremy : « chez Michel, Signaler est tout blanc ») : un collègue à qui on partage un groupe n'a pas encore les élèves sur son
       cellulaire tant qu'il n'a pas ouvert la Gestion de classe. On la charge ici, en arrière-plan (synchro du partage), puis on relit. */
    if (!Object.keys(NOMS).length && !window.__ccClasse) { window.__ccClasse = 1; const z = $("#ccNoms"); if (z) z.innerHTML = `<p class="sous cc-vide">Chargement des élèves de tes groupes…</p>`;
      try { await classeIci(); for (let i = 0; i < 8 && !Object.keys(NOMS).length; i++) { await new Promise(r => setTimeout(r, i ? 2500 : 800));
          try { PRD = null; PRD_CF_T = 0; } catch(e){} try { NOMS = Object.assign({}, await prenomsDossier()); } catch(e){} }
      } catch(e){}
      liste(); } }
  window.mpClasseIci = () => classeIci();   /* 23 déc. : groupes et élèves pour le rendez-vous de l'horaire */
  function classeIci(){ const charge = src => new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
    return (async () => { if (!window.COFFRE) await charge("coffre.js?v=296"); if (!window.SYNC) await charge("sync-partage.js"); if (!window.CLASSE) await charge("js/classe-donnees.js?v=6");
      await window.CLASSE.pret(); try { await window.CLASSE._.releve(); } catch(e){} })(); }   /* releve : élèves envoyés par le collègue qui partage le groupe */
  function etat(anim){
    const a = $("#ccSig .cc-a"), b = $("#ccSig .cc-b"); a.hidden = !!SIG.el; b.hidden = !SIG.el;
    if (SIG.el) { const e = SIG.el;
      { const K = CLES_DOSSIER[e.code]; if (K && K.k && window.mpOrDuMois) mpOrDuMois(e.groupe || K.g, e.code, K.k).then(v => { const n = v && $("#ccEl .cc-elv b"); if (n && !n.querySelector(".mp-cour")) n.insertAdjacentHTML("beforeend", " " + mpCouronne); }); }
      $("#ccEl").innerHTML = `<div class="carte cc-elv${anim ? " cc-in" : ""}"><span class="av">${esc((e.prenom || "É").charAt(0).toUpperCase())}</span><div><b>${esc(e.prenom || "Élève")}</b><small>${esc([e.groupe, e.eq ? "Équipe " + e.eq : ""].filter(Boolean).join(" · "))}</small></div><button class="btn cc-chg" id="ccElX">Changer</button></div>`;
      $("#ccElX").onclick = () => { SIG.el = null; etat(); const c = $("#ccCh"); c.value = ""; filtrer(); window.scrollTo(0, 0); setTimeout(() => c.focus({ preventScroll:true }), 30); };
      if (anim) b.classList.add("cc-in"); } }
  function liste(){
    const z = $("#ccNoms"); if (!z) return; const I = infos(), d = localStorage.getItem(DERN) || "";
    const L = Object.keys(NOMS).map(c => ({ c, p:NOMS[c], g:(I[c] && I[c].g) || (CLES_DOSSIER[c] && CLES_DOSSIER[c].g) || "", eq:(I[c] && I[c].eq) || "" }))
      .sort((a, b) => (b.c === d) - (a.c === d) || a.g.localeCompare(b.g) || a.p.localeCompare(b.p, "fr"));
    if (!L.length) { z.innerHTML = `<p class="sous cc-vide">Tes élèves apparaissent ici quand ton dossier (Gestion d'atelier) est sur cet appareil.</p>`; return; }
    const NB = {}; L.forEach(x => NB[x.g] = (NB[x.g] || 0) + 1);
    let g0 = null; z.innerHTML = L.map(x => { let t = "";
      if (x.c === d) t = `<div class="cc-gt cc-gd"><i></i>Dernier signalé</div>`; else if (x.g !== g0) { g0 = x.g; t = enteteG(x.g, NB[x.g]); }
      return t + carteNom(x, [x.g, x.eq ? "Équipe " + x.eq : ""].filter(Boolean).join(" · ")); }).join("");
    z.querySelectorAll(".cc-nom").forEach(b => b.onclick = () => choisir(b.dataset.c, b.dataset.g, b.dataset.eq));
    if (!window.mpOrDuMois && !liste.ch) { liste.ch = 1; const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=22"; sc.onload = () => liste(); document.head.append(sc); }
    if (window.mpOrDuMois) z.querySelectorAll(".cc-nom").forEach(b => { const c = b.dataset.c, K = CLES_DOSSIER[c]; if (!K || !K.k) return;   /* 5 déc. : couronne de l'élève du mois */
      mpOrDuMois(b.dataset.g || K.g, c, K.k).then(v => { if (v && !b.querySelector(".mp-cour")) { const n = b.querySelector("b") || b; n.insertAdjacentHTML("beforeend", " " + mpCouronne); b.classList.add("or"); } }); });
    filtrer(); }
  function filtrer(){
    const q = norm(($("#ccCh") || {}).value || "").trim(), B = [...document.querySelectorAll("#ccNoms .cc-nom")];
    B.forEach(b => b.hidden = !!q && !b.dataset.n.split(/[\s-]+/).some(m => m.startsWith(q)) && !b.dataset.n.includes(q));
    document.querySelectorAll("#ccNoms .cc-gt").forEach(t => { let n = t.nextElementSibling, v = false; while (n && n.classList.contains("cc-nom")) { if (!n.hidden) v = true; n = n.nextElementSibling; } t.hidden = !!q || !v; }); }
  function maj(){
    const n = ($("#ccNote") || {}).value || "", ok = !!SIG.el && !!SIG.regle && (SIG.regle !== 9 || n.trim().length > 0);
    $("#ccGo").disabled = !ok;
    $("#ccAide").textContent = !SIG.regle ? "Choisis le manquement." : SIG.regle === 9 && !n.trim() ? "Écris une note courte pour « Autre »." : "C'est ajouté au dossier de l'élève."; }
  function choisir(code, groupe, eq){
    SIG.el = { code, groupe:groupe || "", eq:eq || "", prenom:NOMS[code] || "" }; etat(true); maj(); window.scrollTo(0, 0);
    { const d = $("#ccDate"); if (d) { d.max = jourIci(); d.min = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10); d.value = jourIci(); } } }
  async function envoyer(){
    const b = $("#ccGo"); if (b.disabled) return; b.disabled = true;
    const n = $("#ccNote").value.trim().slice(0, 80);
    /* 3 déc. (Jeremy : « les renseignements santé-sécurité devraient être chiffrés ») : le manquement et la note sont chiffrés ici,
       une enveloppe par compte enseignant (clé publique de comptes.json; pas les comptes de groupe ni claude.assistant).
       Le serveur ne garde en clair que le code, le groupe, la date et l'enseignant (outils/sst-chiffre.sql). */
    const dj = ($("#ccDate") || {}).value || "", auj = jourIci(), dOk = /^\d{4}-\d\d-\d\d$/.test(dj) && dj < auj && dj >= new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);   /* 24 déc. (Jeremy : « signaler pour une date passée ») : la date va dans l'enveloppe chiffrée */
    const D = {}, txt = JSON.stringify(dOk ? { r:SIG.regle, n:n || "", d:dj } : { r:SIG.regle, n:n || "" });
    try { for (const id of Object.keys(COMPTES)) { const c = COMPTES[id]; if (!c || c.eleve || id === "claude.assistant" || id === "comptoir.magasin" || !c.pub) continue;
        const e = await envPour(c.pub, txt).catch(() => null); if (e) D[id] = e; } } catch(e){}
    if (!D[ENS]) { toast("Ton compte ne peut pas chiffrer le signalement sur cet appareil. Reconnecte-toi, puis réessaie.", false, 4500); b.disabled = false; return; }
    const a = { p_ens:ENS, p_jeton:JETON, p_code:SIG.el.code, p_data:D, p_groupe:SIG.el.groupe || null };
    let r = null;
    try { r = await rpc("sst_signaler_c", a); }
    catch(e){ toast(/ 404$/.test(e.message) ? "Le signalement n'est pas encore installé dans la base de données." : "Pas de connexion pour l'instant. Réessaie.", false, 4000); b.disabled = false; return; }
    if (!r || !r.ok) { toast(r && r.err === "refus" ? "Ton compte n'est pas reconnu sur cet appareil. Ouvre Métier+ sur cet appareil, puis réessaie." : "Signalement refusé.", false, 4000); maj(); return; }
    bravo();
    toast("Ajouté au dossier de l'élève.", true, 4000);   /* 3 déc. (Jeremy) : plus de rappel sur le cellulaire de l'élève */
    try { localStorage.setItem(DERN, SIG.el.code); } catch(e){}
    SIG.el = null; SIG.regle = 0; $("#ccNote").value = ""; $("#ccNote").placeholder = "Note (facultative)"; document.querySelectorAll("#ccSig [data-r]").forEach(x => x.setAttribute("aria-pressed", "false"));
    $("#ccCh").value = ""; etat(); liste(); maj(); window.scrollTo({ top:0, behavior:"smooth" }); }

  /* 3 déc. : Absences → « Voir dans l'horaire » : onglet Horaire, au jour de l'absence (mpHoraire.voir) */
  async function voirHoraire(d, id){ if (!HOR) return; aller("hor");
    for (let i = 0; i < 40; i++) { if (window.mpHoraire && mpHoraire.voir && mpHoraire.etat && $("#ccHor .hg-moi, #ccHor .hg-band")) { await new Promise(r => setTimeout(r, 150)); mpHoraire.voir(d, id); return; } await new Promise(r => setTimeout(r, 200)); } }
  window.CC = { init, reglages, aller, voirHoraire, fiche, get horaire(){ return !!HOR; }, get onglet(){ return ONG; }, SST_L };
})();
