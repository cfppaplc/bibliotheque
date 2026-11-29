/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — centre-controle.js (29 nov.)
   « Centre de contrôle » des enseignants = raccourci « Contrôle » (magasin.html?mode=prof : même adresse, les raccourcis déjà installés continuent de fonctionner).
   Jeremy : « Ils reçoivent les commandes, ont accès à leur horaire et pourraient signaler des élèves qui ne respectent pas les mesures
   de santé-sécurité; ça serait ajouté à leur dossier », puis « l'élève reçoit un rappel ET c'est ajouté au dossier — pas deux options ».
   Barre d'onglets en bas (style de la coquille au cellulaire, pastille qui glisse) :
     1) Commandes : #app, dessiné par magasin.html (dessinerProf), inchangé;
     2) Horaire : js/horaire-groupe.js intégré dans la page (mpHoraire.ouvrir({ dans })), seulement si le compte connecté sur cet appareil
        a une enveloppe dans horaires/groupes.chiffre.json (même règle que le menu du compte). La clé du compte vient de la session
        Métier+ de cet appareil (IndexedDB « acces », même origine; rien n'est envoyé);
     3) Signaler : élève (carte scannée ou tapée, ou prénom du dossier de l'enseignant, déchiffré sur l'appareil) + manquement → sst_signaler
        (outils/sst.sql) : ajouté au dossier ET rappel à l'élève (notification « Rappel santé-sécurité »). Aucun prénom envoyé au serveur.
   Utilise les variables globales de magasin.html : ENS, JETON, rpc, esc, norm, toast, bravo, lireCarte, prenomsDossier, CLES_DOSSIER, COMPTES. */
(function(){
  "use strict";
  if (window.CC) return;
  /* même liste que outils/sst.sql, js/dossier-eleve.js et la fonction panier-avis */
  const SST_L = [null, "Lunettes de sécurité", "Bottes de sécurité", "Protection auditive", "Gants", "Cheveux attachés / bijoux", "Ménage du poste", "Usage dangereux d'un outil", "Soudage / brasage : protection inadéquate", "Autre"];
  const I = {
    cmd:'<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    hor:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/>',
    sig:'<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z"/><path d="M12 8v5M12 16h.01"/>' };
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

  /* ---------- barre d'onglets ---------- */
  function init(){
    if (BAR) return;
    document.documentElement.classList.add("cc-on");
    $("#tTitre").textContent = "Centre de contrôle"; document.title = "Centre de contrôle";
    const app = $("#app");
    app.insertAdjacentHTML("afterend", `<main id="ccHor" class="cc-p" hidden aria-label="Horaire"></main><main id="ccSig" class="cc-p" hidden aria-label="Signaler"></main>`);
    BAR = document.createElement("nav"); BAR.id = "ccBar"; BAR.setAttribute("aria-label", "Centre de contrôle");
    BAR.innerHTML = `<i class="cc-pill" aria-hidden="true"></i>`
      + `<button data-cc="cmd" aria-current="page">${ico("cmd")}<span>Commandes</span></button>`
      + `<button data-cc="hor" hidden>${ico("hor")}<span>Horaire</span></button>`
      + `<button data-cc="sig">${ico("sig")}<span>Signaler</span></button>`;
    document.body.appendChild(BAR);
    BAR.onclick = e => { const b = e.target.closest("[data-cc]"); if (b) aller(b.dataset.cc); };
    addEventListener("resize", placer);
    requestAnimationFrame(placer);
    horairePermis().then(ok => { HOR = ok; BAR.querySelector('[data-cc="hor"]').hidden = !ok; placer(true);
      const v = sessionStorage.getItem("ccOnglet"); if (v && v !== "cmd" && (v !== "hor" || ok)) aller(v, true); });
  }
  function placer(saut){
    if (!BAR) return; const b = BAR.querySelector(`[data-cc="${ONG}"]`), p = BAR.querySelector(".cc-pill"); if (!b || !b.offsetWidth) return;
    if (saut === true || prem) { p.classList.add("saut"); }
    p.style.width = b.offsetWidth + "px"; p.style.transform = `translateX(${b.offsetLeft}px)`;
    if (saut === true || prem) { void p.offsetWidth; p.classList.remove("saut"); } prem = false; }
  function aller(k, sansAnim){
    if (k === "hor" && !HOR) k = "cmd";
    if (k === ONG) { if (!sansAnim) window.scrollTo({ top:0, behavior:"smooth" }); return; }
    SCROLL[ONG] = window.scrollY; ONG = k; try { sessionStorage.setItem("ccOnglet", k); } catch(e){}
    BAR.querySelectorAll("[data-cc]").forEach(b => { if (b.dataset.cc === k) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    const P = { cmd:$("#app"), hor:$("#ccHor"), sig:$("#ccSig") };
    for (const n in P) P[n].hidden = n !== k;
    const el = P[k]; el.classList.remove("cc-in"); void el.offsetWidth; el.classList.add("cc-in");
    placer(!!sansAnim);
    if (k === "hor") horaire(); if (k === "sig") signaler();
    window.scrollTo(0, SCROLL[k] || 0); }

  /* ---------- onglet Horaire ---------- */
  function horaire(){
    const z = $("#ccHor"); if (HOR_FAIT) return; HOR_FAIT = true;
    const t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--cc-haut", Math.round(t.getBoundingClientRect().bottom) + "px");
    z.innerHTML = `<p class="sous" style="margin-top:12px">Chargement de l'horaire…</p>`;
    const go = () => window.mpHoraire.ouvrir({ enseignant:true, dans:z, acces:LECTEUR }).then(ok => { const p = z.querySelector(":scope>p.sous"); if (p) p.remove(); if (!ok) throw new Error("vide"); })
      .catch(() => { HOR_FAIT = false; z.innerHTML = `<p class="err" style="margin-top:14px">L'horaire n'a pas pu s'ouvrir. Vérifie la connexion, puis touche de nouveau Horaire.</p>`; });
    if (window.mpHoraire) return go();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?v=10"; document.head.appendChild(l);
    const s = document.createElement("script"); s.src = "js/horaire-groupe.js?v=9"; s.onload = go; s.onerror = () => { HOR_FAIT = false; z.innerHTML = `<p class="err">L'horaire n'a pas pu s'ouvrir (réseau).</p>`; }; document.head.appendChild(s); }

  /* ---------- onglet Signaler ---------- */
  const SIG = { el:null, regle:0, note:"" };   /* el = { code, groupe, prenom } (le prénom reste sur cet appareil) */
  let NOMS = {}, SIG_FAIT = false;
  async function signaler(){
    const z = $("#ccSig");
    if (!SIG_FAIT) { SIG_FAIT = true;
      z.innerHTML = `<h1>Signaler un manquement</h1><p class="sous">Santé-sécurité à l'atelier. Le signalement est ajouté au dossier de l'élève et l'élève reçoit un rappel sur son cellulaire.</p>
        <div class="sec">1. Élève</div><div id="ccEl"></div>
        <div class="sec">2. Manquement</div><div class="cc-regles" role="group" aria-label="Manquement">${SST_L.slice(1).map((t, i) => `<button class="cc-r" data-r="${i + 1}" aria-pressed="false">${esc(t)}</button>`).join("")}</div>
        <div class="cc-note" hidden><label for="ccNote"><b>Note courte</b> <small id="ccNoteQ">(facultative)</small></label><input id="ccNote" maxlength="80" autocomplete="off" placeholder="Ex. : meuleuse sans protecteur"><small class="cc-av">Aucun détail de santé ni aucun nom. 80 caractères au plus.</small></div>
        <button class="btn p cc-go" id="ccGo" disabled>${ico("sig")}<span>Signaler</span></button>
        <p class="cc-aide" id="ccAide">Choisis l'élève et le manquement.</p>`;
      z.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { SIG.regle = +b.dataset.r; z.querySelectorAll("[data-r]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        const n = z.querySelector(".cc-note"); if (n.hidden) { n.hidden = false; n.classList.remove("cc-in"); void n.offsetWidth; n.classList.add("cc-in"); }
        $("#ccNoteQ").textContent = SIG.regle === 9 ? "(obligatoire pour « Autre »)" : "(facultative)"; if (SIG.regle === 9) $("#ccNote").focus({ preventScroll:true }); maj(); });
      $("#ccNote").oninput = maj;
      $("#ccGo").onclick = envoyer; }
    dessinerEl();
    try { NOMS = Object.assign({}, await prenomsDossier()); } catch(e){ NOMS = {}; }
    if (!SIG.el) dessinerEl(); }
  function maj(){
    const n = ($("#ccNote") || {}).value || "", ok = !!SIG.el && !!SIG.regle && (SIG.regle !== 9 || n.trim().length > 0);
    $("#ccGo").disabled = !ok;
    $("#ccAide").textContent = !SIG.el ? "Choisis l'élève." : !SIG.regle ? "Choisis le manquement." : SIG.regle === 9 && !n.trim() ? "Écris une note courte pour « Autre »." : "L'élève reçoit un rappel et c'est ajouté à son dossier."; }
  function choisir(code, groupe){
    const d = CLES_DOSSIER[code];
    SIG.el = { code, groupe:groupe || (d && d.g) || "", prenom:NOMS[code] || "" }; dessinerEl(true); maj(); }
  function dessinerEl(anim){
    const z = $("#ccEl"); if (!z) return;
    if (SIG.el) { const e = SIG.el;
      z.innerHTML = `<div class="carte cc-elv${anim ? " cc-in" : ""}"><span class="av">${esc((e.prenom || "É").charAt(0).toUpperCase())}</span><div><b>${esc(e.prenom || "Élève " + e.code)}</b><br><small class="sous">${e.prenom ? "Code " + esc(e.code) : "Pas dans ton dossier sur cet appareil"}${e.groupe ? " · " + esc(e.groupe) : ""}</small></div><button class="lien" id="ccElX">Changer</button></div>`;
      $("#ccElX").onclick = () => { SIG.el = null; dessinerEl(); maj(); setTimeout(() => { const i = $("#ccCode"); i && i.focus({ preventScroll:true }); }, 30); }; return; }
    const L = Object.keys(NOMS).map(c => ({ c, p:NOMS[c], g:(CLES_DOSSIER[c] && CLES_DOSSIER[c].g) || "" })).sort((a, b) => a.p.localeCompare(b.p, "fr") || a.c.localeCompare(b.c));
    const dbl = {}; L.forEach(x => dbl[x.p] = (dbl[x.p] || 0) + 1);
    z.innerHTML = `<div class="carte cc-trouve"><label for="ccCode"><b>Scanne sa carte ou tape son code</b></label><div class="cc-lig"><input id="ccCode" class="cc-code" inputmode="numeric" autocomplete="off" autocapitalize="characters" placeholder="00000" aria-label="Carte ou code de l'élève"><button class="btn" id="ccCodeOk">OK</button></div><p class="err" id="ccErr" style="min-height:0;margin:6px 0 0"></p>
      ${L.length ? `<label for="ccCh" class="cc-ou"><b>ou choisis son prénom</b></label><input id="ccCh" class="cc-ch" type="search" autocomplete="off" placeholder="Chercher un prénom"><div class="cc-noms" id="ccNoms">${L.map(x => `<button class="cc-nom" data-c="${esc(x.c)}" data-g="${esc(x.g)}" data-n="${esc(norm(x.p))}">${esc(x.p)}${dbl[x.p] > 1 ? ` <small>${esc(x.c)}</small>` : ""}</button>`).join("")}</div>`
        : `<p class="sous" style="margin:10px 0 0">Les prénoms de tes élèves apparaissent ici quand ton dossier (Gestion d'atelier) est sur cet appareil.</p>`}</div>`;
    const inp = $("#ccCode"), go = () => { const c = lireCarte(inp.value); if (!c || c.code.length !== 5) { $("#ccErr").textContent = "Code à 5 chiffres ou carte MP-00000-…"; return; } choisir(c.code); };
    inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); go(); } };
    inp.oninput = () => { $("#ccErr").textContent = ""; if (/^MP-\d{5}-[A-Z0-9]{4,12}$/i.test(inp.value.trim())) go(); };   /* lecteur de codes-barres */
    $("#ccCodeOk").onclick = go;
    const ch = $("#ccCh"); if (ch) ch.oninput = () => { const q = norm(ch.value.trim()); document.querySelectorAll("#ccNoms .cc-nom").forEach(b => b.hidden = !!q && !b.dataset.n.includes(q) && !b.dataset.c.startsWith(q)); };
    document.querySelectorAll("#ccNoms .cc-nom").forEach(b => b.onclick = () => choisir(b.dataset.c, b.dataset.g)); }
  async function envoyer(){
    const b = $("#ccGo"); if (b.disabled) return; b.disabled = true;
    const n = $("#ccNote").value.trim().slice(0, 80);
    /* rien d'autre que le code, le groupe, le manquement et la note : le prénom reste sur cet appareil (Loi 25) */
    const a = { p_ens:ENS, p_jeton:JETON, p_code:SIG.el.code, p_regle:SIG.regle, p_note:n || null, p_groupe:SIG.el.groupe || null };
    let r = null;
    try { r = await rpc("sst_signaler", a); }
    catch(e){ toast(/ 404$/.test(e.message) ? "Le signalement n'est pas encore installé dans la base de données." : "Pas de connexion pour l'instant. Réessaie.", false, 4000); b.disabled = false; return; }
    if (!r || !r.ok) { toast(r && r.err === "refus" ? "Ton compte n'est pas reconnu sur cet appareil. Ouvre Métier+ sur cet appareil, puis réessaie." : "Signalement refusé.", false, 4000); maj(); return; }
    bravo();
    toast(r.avise ? "Ajouté au dossier. Rappel envoyé à l'élève." : "Ajouté au dossier. L'élève n'a pas activé les notifications.", true, 4500);
    SIG.el = null; SIG.regle = 0; $("#ccNote").value = ""; document.querySelectorAll("#ccSig [data-r]").forEach(x => x.setAttribute("aria-pressed", "false")); $("#ccSig .cc-note").hidden = true;
    dessinerEl(); maj(); window.scrollTo({ top:0, behavior:"smooth" }); }

  window.CC = { init, aller, get onglet(){ return ONG; }, SST_L };
})();
