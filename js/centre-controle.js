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
  const SST_L = [null, "Lunettes de sécurité", "Bottes de sécurité", "Protection auditive", "Gants", "Cheveux attachés / bijoux", "Ménage du poste", "Usage dangereux d'un outil", "Soudage / brasage : protection inadéquate", "Autre"];
  const I = {
    cmd:'<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    dos:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 14h6"/>',
    hor:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/>',
    sig:'<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z"/><path d="M12 8v5M12 16h.01"/>',
    abs:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M10 13.5l4 4M14 13.5l-4 4"/>',
    mag:'<path d="M3 10h18v10H3Z"/><path d="M5 10 6.5 5h11L19 10M9 15h6"/>' };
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
    app.insertAdjacentHTML("afterend", `<main id="ccAbs" class="cc-p" hidden aria-label="Absences"><h1>Absences</h1><p class="sous">Absences signalées par tes élèves. Décide si elles sont motivées.</p><div id="absZ"></div></main><main id="ccHor" class="cc-p" hidden aria-label="Horaire"></main><main id="ccSig" class="cc-p" hidden aria-label="Signaler"></main><main id="ccDos" class="cc-p" hidden aria-label="Dossiers"></main><main id="ccMag" class="cc-p" hidden aria-label="Comptoir"></main><main id="ccRech" class="cc-p" hidden aria-label="Chercher un article"></main>`);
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
    $("#ccAbs").insertAdjacentHTML("beforebegin", `<div id="ccSeg2" class="cc-seg" role="group" aria-label="Élèves" hidden><button data-cs="abs" aria-pressed="false">Absences<b class="cc-n" hidden></b></button><button data-cs="dos" aria-pressed="false">Dossiers</button><button data-cs="sig" aria-pressed="false">Signaler</button></div>`);
    $("#ccSeg2").onclick = e => { const b2 = e.target.closest("[data-cs]"); if (b2) aller(b2.dataset.cs); };
    document.body.appendChild(BAR); segPos();
    BAR.onclick = e => { const b = e.target.closest("[data-cc]"); if (b) aller(GRP(ONG) === b.dataset.cc ? ONG : b.dataset.cc === "dos" ? SOUS_DOS : b.dataset.cc); };
    addEventListener("resize", placer);
    requestAnimationFrame(placer);
    horairePermis().then(ok => { HOR = ok; BAR.querySelector('[data-cc="hor"]').hidden = !ok; placer(true);
      const v = sessionStorage.getItem("ccOnglet"); if (v && v !== "cmd" && (v !== "hor" || ok)) aller(v, true); });
  }
  window.ccAbsN = n => { for (const b of document.querySelectorAll('#ccBar [data-cc="dos"] .cc-n, #ccSeg2 [data-cs="abs"] .cc-n')) { b.hidden = !n; b.textContent = n > 9 ? "9+" : String(n || ""); } };
  /* 20 déc. : contrôle segmenté : la pastille blanche glisse vers le choix (variables --i / --n lues par le CSS) */
  function segPos(){ for (const sg of document.querySelectorAll(".cc-seg")) { const bs = [...sg.querySelectorAll("[data-cs]")], i = bs.findIndex(b => b.getAttribute("aria-pressed") === "true");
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
    { const t = $("#ccLTt"), tt = { cmd:"Commandes", hor:"Horaire", dos:"Dossiers" }[GRP(k)] || "Portail"; if (t && t.textContent !== tt) { t.textContent = tt; t.classList.remove("cc-tin"); void t.offsetWidth; t.classList.add("cc-tin"); } const n = $("#ccNavT"); if (n) n.textContent = tt; }
    BAR.querySelectorAll("[data-cc]").forEach(b => { if (b.dataset.cc === GRP(k)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (GRP(k) === "dos") { SOUS_DOS = k; try { sessionStorage.setItem("ccSousDos", k); } catch(e){} }
    for (const [id, ks] of [["ccSeg", ["cmd", "rech", "mag"]], ["ccSeg2", ["abs", "dos", "sig"]]]) { const sg = document.getElementById(id); if (sg) { sg.hidden = !ks.includes(k); sg.querySelectorAll("[data-cs]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.cs === k))); } } segPos();
    const P = { cmd:$("#app"), abs:$("#ccAbs"), hor:$("#ccHor"), sig:$("#ccSig"), dos:$("#ccDos"), mag:$("#ccMag"), rech:$("#ccRech") };
    for (const n in P) P[n].hidden = n !== k;
    const el = P[k]; el.classList.remove("cc-in"); void el.offsetWidth;
    { const O = ["cmd", "rech", "mag", "hor", "abs", "dos", "sig"], d = O.indexOf(k) - O.indexOf(PREC); el.style.setProperty("--cc-dx", (d > 0 ? 28 : d < 0 ? -28 : 0) + "px"); PREC = k; }   /* 20 déc. : le contenu arrive du côté de l'onglet touché */
    el.classList.add("cc-in");
    /* 18 déc. (Jeremy : « quand je glisse vers le haut, ça bogue ») : l'animation d'entrée (fill both) bloquait le transform du « tirer pour actualiser »
       sur la page, pas sur les boutons du haut → chevauchement. On retire la classe une fois l'animation finie. */
    el.addEventListener("animationend", () => el.classList.remove("cc-in"), { once:true });
    placer(!!sansAnim);
    if (k === "hor") horaire(); if (k === "sig") signaler(); if (k === "dos") dossiers(); clearTimeout(MAG_T); if (k === "mag") comptoir(); if (k === "rech") chercherArticle();
    window.scrollTo(0, SCROLL[k] || 0); }

  /* 3 déc. (Jeremy : « améliore l'interface des dossiers et du signalement, ça fait vide ») : cartes avec initiale de couleur (par groupe), en-tête de groupe avec le nombre */
  const teinte = g => { let h = 7; for (const ch of String(g || "")) h = (h * 131 + ch.charCodeAt(0)) >>> 0; return [210, 25, 150, 275, 345, 45, 185, 0][h % 8]; };   /* 8 teintes bien distinctes */
  const carteNom = (x, sous, extra) => `<button class="cc-nom" data-c="${esc(x.c)}" data-g="${esc(x.g)}" data-eq="${esc(x.eq || "")}" data-n="${esc(norm(x.p))}" style="--h:${teinte(x.g)}"><span class="cc-av">${esc(String(x.p || "?").charAt(0).toUpperCase())}</span><span class="cc-q"><b>${esc(x.p)}</b><small>${esc(sous)}</small>${extra || ""}</span></button>`;
  const enteteG = (g, n) => `<div class="cc-gt" style="--h:${teinte(g)}"><i></i>${esc(g || "Autres élèves")}<span>${n} élève${n > 1 ? "s" : ""}</span></div>`;
  /* ---------- Chercher un article (tous les enseignants) ----------
     même recherche que le comptoir (js/magasin-recherche.js, et un numéro de case comme « I35 » donne les pièces de la case) */
  async function chercherArticle(){
    const z = $("#ccRech");
    if (!z.dataset.fait) { z.dataset.fait = "1";
      z.innerHTML = `<h1>Chercher un article</h1><p class="sous">Nom, numéro de pièce ou case (ex. « coude 1 1/2 », « P2A0201 », « I35 »).</p>
        <input id="ccRq" class="cc-ch" type="search" autocomplete="off" spellcheck="false" placeholder="Cherche un article" aria-label="Cherche un article du magasin"><div id="ccRr" class="cc-rr"></div>`;
      let t0 = 0; $("#ccRq").oninput = () => { clearTimeout(t0); t0 = setTimeout(afficherArticles, 150); }; }
    try { if (typeof CAT !== "undefined" && !CAT.length && typeof chargerCatalogue === "function") await chargerCatalogue(); } catch(e){}
    afficherArticles(); if (!matchMedia("(pointer:coarse)").matches) setTimeout(() => { const q = $("#ccRq"); q && q.focus({ preventScroll:true }); }, 60); }
  function afficherArticles(){
    const t = ($("#ccRq").value || "").trim(), z = $("#ccRr"); if (!z) return;
    if (typeof CAT === "undefined" || !CAT.length) { z.innerHTML = `<p class="sous cc-vide">Catalogue pas encore chargé. Réessaie dans un instant.</p>`; return; }
    if (!t) { z.innerHTML = `<p class="sous cc-vide">${CAT.length} articles dans le magasin.</p>`; return; }
    let C = []; try { C = typeof parCase === "function" ? parCase(t) : []; } catch(e){}
    const L = C.length ? C.slice(0, 40) : ((window.RechercheMag ? RechercheMag.chercher(t) : { L:[] }).L || []).slice(0, 30);
    const cs = a => { try { return casesDe({ id:a.id }).map(caseTxt); } catch(e){ return []; } };
    z.innerHTML = (C.length ? `<div class="cc-gt" style="--h:25"><i></i>Case ${esc(t.toUpperCase())}<span>${C.length} pièce${C.length > 1 ? "s" : ""}</span></div>` : "")
      + (L.length ? L.map(a => `<div class="carte cc-art">${typeof vignette === "function" ? vignette(a) : ""}<span class="cc-artn"><b>${esc(a.nom)}</b><small>${esc(a.n || "")}</small>${cs(a).length ? `<span class="cc-acc">Case ${esc(cs(a).join(", "))}</span>` : ""}</span></div>`).join("")
        : `<p class="sous cc-vide">Aucun article trouvé pour « ${esc(t)} ».</p>`); }

  /* ---------- onglet Comptoir (administrateur) ----------
     18 déc. (Jeremy : « les commandes du magasinier pourraient apparaître dans mon Portail, sur un nouvel onglet, seulement dans mon compte
     administrateur ») : ce que voit le comptoir (à préparer, prêtes), en consultation seulement. Clé « prof:<compte>:<jeton> » acceptée
     par panier_magasin_c (outils/magasin-modifier.sql). Prénoms : la liste des élèves de l'appareil (NOMS), sinon « Élève <code> ». */
  let MAG_T = 0;
  const depuis = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000)); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : "il y a " + Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0"); };
  async function comptoir(){
    const z = $("#ccMag"); clearTimeout(MAG_T);
    if (!z.dataset.fait) { z.dataset.fait = "1"; z.innerHTML = `<h1>Comptoir</h1><p class="sous">Les commandes du magasinier, comme au comptoir, et ce qu'il t'a demandé de commander.</p><div id="ccMagL"><p class="sous">Chargement…</p></div>`; }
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
    const b = document.querySelector('#ccSeg [data-cs="mag"] .cc-n'); if (b) { b.hidden = !A.length; b.textContent = A.length > 9 ? "9+" : String(A.length || ""); }
    MAG_T = setTimeout(() => { if (ONG === "mag" && !document.hidden) comptoir(); else if (ONG === "mag") MAG_T = setTimeout(comptoir, 20000); }, 20000); }

  /* ---------- onglet Dossiers (tous les enseignants depuis le 18 déc.; effacer = administrateur) ---------- */
  let DOS_FAIT = false;
  async function dossiers(){
    const z = $("#ccDos");
    if (!DOS_FAIT) { DOS_FAIT = true;
      z.innerHTML = `<h1>Dossiers des élèves</h1><p class="sous">Absences, commandes, avis du magasinier et santé-sécurité de chaque élève.</p>
        <input id="ccDch" class="cc-ch" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Cherche un élève" aria-label="Cherche un élève (prénom)">
        <div class="cc-noms" id="ccDnoms"><p class="sous cc-vide">Chargement…</p></div>`;
      $("#ccDch").oninput = () => { const q = norm($("#ccDch").value || "").trim(); z.querySelectorAll(".cc-nom").forEach(b => b.hidden = !!q && !b.dataset.n.split(/[\s-]+/).some(m => m.startsWith(q)) && !b.dataset.n.includes(q));
        z.querySelectorAll(".cc-gt").forEach(t => { let n = t.nextElementSibling, vu = false; while (n && !n.classList.contains("cc-gt")) { if (!n.hidden) vu = true; n = n.nextElementSibling; } t.hidden = !vu; }); }; }
    let N = {}; try { N = Object.assign({}, await prenomsDossier()); } catch(e){}
    const I = infos(), L = Object.keys(N).map(c => ({ c, p:N[c], g:(I[c] && I[c].g) || (CLES_DOSSIER[c] && CLES_DOSSIER[c].g) || "", eq:(I[c] && I[c].eq) || "" })).sort((a, b) => a.g.localeCompare(b.g) || a.p.localeCompare(b.p, "fr"));
    const zn = $("#ccDnoms"); if (!L.length) { zn.innerHTML = `<p class="sous cc-vide">Tes élèves apparaissent ici quand ton dossier (Gestion de classe) est sur cet appareil.</p>`; return; }
    const NB = {}; L.forEach(x => NB[x.g] = (NB[x.g] || 0) + 1);
    let g0 = null; zn.innerHTML = L.map(x => (x.g !== g0 ? (g0 = x.g, enteteG(x.g, NB[x.g])) : "")
      + carteNom(x, ["N° " + x.c, x.eq ? "Équipe " + x.eq : ""].filter(Boolean).join(" · "), '<span class="cc-px"></span>')).join("");
    apercus(zn);
    zn.querySelectorAll(".cc-nom").forEach(b => b.onclick = () => ouvrirDossier({ c:b.dataset.c, p:N[b.dataset.c], g:b.dataset.g, k:(CLES_DOSSIER[b.dataset.c] || {}).k || "" }));
    $("#ccDch").oninput(); }
  /* pastilles des 30 derniers jours (absences, avis du magasinier, santé-sécurité) : DOSSIER_EL.apercu, 4 à la fois */
  async function apercus(zn){
    try { if (!window.DOSSIER_EL) { await new Promise(ok => { const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=20"; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }); }
      if (!window.DOSSIER_EL || !DOSSIER_EL.apercu) return;
      const B = [...zn.querySelectorAll(".cc-nom")]; let i = 0;
      if (window.mpOrDuMois) B.forEach(b => { const K = CLES_DOSSIER[b.dataset.c]; if (!K || !K.k) return;   /* 5 déc. (Jeremy : « je ne la vois pas dans l'onglet Dossiers du Portail ») */
        mpOrDuMois(b.dataset.g || K.g, b.dataset.c, K.k).then(v => { if (v && !b.querySelector(".mp-cour")) { (b.querySelector("b") || b).insertAdjacentHTML("beforeend", " " + mpCouronne); b.classList.add("or"); } }); });
      const un = async () => { while (i < B.length) { const b = B[i++]; let a = null; try { a = await DOSSIER_EL.apercu(b.dataset.c); } catch(e){} if (!a || !b.isConnected) continue;
        const P = [a.abs ? `<i class="ab">${a.abs} abs.</i>` : "", a.avis ? `<i class="av">${a.avis} avis</i>` : "", a.sst ? `<i class="ss">${a.sst} SST</i>` : ""].filter(Boolean).join("");
        const z = b.querySelector(".cc-px"); if (z) z.innerHTML = P || `<i class="ok">Rien en 30 jours</i>`; } };
      await Promise.all([un(), un(), un(), un()]); } catch(e){} }
  async function ouvrirDossier(e){
    if (!document.querySelector('link[href^="css/dossier-eleve.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/dossier-eleve.css?v=13"; document.head.appendChild(l); }   /* 3 déc. : le script peut déjà être là (pastilles de la liste) sans la feuille de style */
    if (!window.DOSSIER_EL) {
      await new Promise(ok => { const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=20"; sc.onload = sc.onerror = ok; document.head.appendChild(sc); }); }
    if (!window.DOSSIER_EL) { toast("Le dossier n'a pas pu s'ouvrir. Vérifie la connexion."); return; }
    const d = document.createElement("dialog"); d.className = "cc-dos"; document.body.appendChild(d);
    d.addEventListener("close", () => d.remove()); d.addEventListener("click", ev => { if (ev.target === d) d.close(); });
    const eq = (infos()[e.c] || {}).eq || "";
    DOSSIER_EL.ouvrir(d, { e, dep:0, formations:{ fait:0, total:0, demo:0, html:"" }, equipe:"<div>" + (eq ? "Équipe " + esc(eq) : "Aucune équipe") + "</div>", coffres:"", coffresN:0, histo:[], vider:!!(typeof COMPTES !== "undefined" && COMPTES[ENS] && COMPTES[ENS].admin), rouvrir:() => { toast("Données effacées"); ouvrirDossier(e); } }); d.showModal(); }

  /* ---------- onglet Horaire ---------- */
  function horaire(){
    const z = $("#ccHor"); if (HOR_FAIT) return; HOR_FAIT = true;
    const t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--cc-haut", Math.round(t.getBoundingClientRect().bottom) + "px");
    z.innerHTML = `<p class="sous" style="margin-top:12px">Chargement de l'horaire…</p>`;
    const go = () => window.mpHoraire.ouvrir({ enseignant:true, dans:z, acces:LECTEUR }).then(ok => { const p = z.querySelector(":scope>p.sous"); if (p) p.remove(); if (!ok) throw new Error("vide"); })
      .catch(() => { HOR_FAIT = false; z.innerHTML = `<p class="err" style="margin-top:14px">L'horaire n'a pas pu s'ouvrir. Vérifie la connexion, puis touche de nouveau Horaire.</p>`; });
    if (window.mpHoraire) return go();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?v=60"; document.head.appendChild(l);
    const s = document.createElement("script"); s.src = "js/horaire-groupe.js?v=56"; s.onload = go; s.onerror = () => { HOR_FAIT = false; z.innerHTML = `<p class="err">L'horaire n'a pas pu s'ouvrir (réseau).</p>`; }; document.head.appendChild(s); }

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
      z.innerHTML = `<div class="cc-a"><h1>Signaler</h1><p class="sous">Santé-sécurité à l'atelier : ajouté au dossier de l'élève.</p>
          <input id="ccCh" class="cc-ch" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Cherche un élève" aria-label="Cherche un élève (prénom)">
          <div class="cc-noms" id="ccNoms"></div></div>
        <div class="cc-b" hidden><div id="ccEl"></div>
          <div class="sec">Manquement</div><div class="cc-regles" role="group" aria-label="Manquement">${SST_L.slice(1).map((t, i) => `<button class="cc-r" data-r="${i + 1}" aria-pressed="false">${esc(t)}</button>`).join("")}</div>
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
    if (!window.mpOrDuMois && !liste.ch) { liste.ch = 1; const sc = document.createElement("script"); sc.src = "js/dossier-eleve.js?v=20"; sc.onload = () => liste(); document.head.append(sc); }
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
    SIG.el = { code, groupe:groupe || "", eq:eq || "", prenom:NOMS[code] || "" }; etat(true); maj(); window.scrollTo(0, 0); }
  async function envoyer(){
    const b = $("#ccGo"); if (b.disabled) return; b.disabled = true;
    const n = $("#ccNote").value.trim().slice(0, 80);
    /* 3 déc. (Jeremy : « les renseignements santé-sécurité devraient être chiffrés ») : le manquement et la note sont chiffrés ici,
       une enveloppe par compte enseignant (clé publique de comptes.json; pas les comptes de groupe ni claude.assistant).
       Le serveur ne garde en clair que le code, le groupe, la date et l'enseignant (outils/sst-chiffre.sql). */
    const D = {}, txt = JSON.stringify({ r:SIG.regle, n:n || "" });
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
  window.CC = { init, reglages, aller, voirHoraire, get horaire(){ return !!HOR; }, get onglet(){ return ONG; }, SST_L };
})();
