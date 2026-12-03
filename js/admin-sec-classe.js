/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-classe.js (30 nov.)
   Administration → Comptes → « Gestion de classe » : VRAIE section du panneau (Jeremy : « pas outils-atelier.html dans un cadre »,
   « qu'il ne réutilise pas l'ancienne Gestion d'atelier et qu'il s'adapte comme les beaux autres onglets », « pas de duplicata d'interface »).
   Même langage que les sections refaites (admin-sec-comptes, -magasin, -sorties, -livres) : cartes, tuiles, grand chiffre, tiroirs,
   pastille qui glisse (transform seulement), version claire et foncée, cellulaire en une colonne (css/admin-mobile.css + css/admin-sec-classe.css).
   Données : window.CLASSE (js/classe-donnees.js) et window.COFFRES (js/coffres-donnees.js), chargés avant ce fichier (une seule copie par onglet).
   - en haut : groupe choisi (segmenté à l'ordinateur, menu au cellulaire) + « Nouveau groupe » (cartes activées toutes seules, une publication);
   - onglets Groupe · Dossiers · Formations · Coffre (Horaire retiré le 30 nov.) (adresse index.html#classe=<onglet>[=<sous>]);
   - Coffre : le composant de js/coffres-admin.js (CF_ADMIN.monter), par l'API COFFRES.
   Chef de groupe (pas de panneau) : la même section, limitée (sans Dossiers ni cartes), ouverte seule par ADMIN_CLASSE.seul().
   Loi 25 : prénoms et numéros d'élèves seulement, lus sur cet appareil (registre chiffré); rien de nouveau n'est recueilli. */
window.ADMIN_CLASSE = (function(){
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const sansAcc = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = {
    el:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.4-.3 4.2 1.2 4.7 4"/>',
    ca:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
    ens:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',
    loc:'<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>',
    nv:'<path d="M12 5v14M5 12h14"/>', et:'<path d="M4 4h10l6 6v10H4z"/><path d="M14 4v6h6"/>',
    pl:'<rect x="3" y="4" width="7" height="7" rx="2"/><rect x="14" y="4" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M17.5 14v7M14 17.5h7"/>',
    eff:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', fl:'<path d="m9 6 6 6-6 6"/>',
    fo:'<path d="M5 4h11l3 3v13H5z"/><path d="m9 13 2 2 4-4"/>', q:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    x:'<path d="M6 6l12 12M18 6 6 18"/>', or:'<path d="M4 18 3 7l5 4 4-7 4 7 5-4-1 11z"/><path d="M4 21h16"/>', th:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/>', vo:'<path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8-4.3-4.1 5.9-.8z"/>', men:'<path d="M19.5 3.5l-7 7"/><path d="M11 9.5c-2.8-.6-5 .6-6.3 3L3 20.5l7.4-1.9c2.4-1.4 3.4-3.6 2.6-6.4z"/><path d="M7.5 16.5 6 18"/>',
    cf:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V8M3 13h18M10 13v2.5h4V13"/>', imp:'<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>' };
  const ONG = [["groupe", "Groupe"], ["dossiers", "Dossiers"], ["formations", "Formations"], ["coffre", "Coffre"]];   /* 30 nov. (Jeremy) : onglet Horaire retiré (#classe=horaire → Groupe) */
  const LIM_SANS = ["dossiers"];
  const cell = () => matchMedia("(max-width:760px)").matches;
  /* 30 nov. (Jeremy : « il manquerait un petit graphique ou une animation ») : version allégée = valeurs finales, aucune animation */
  const leger = () => document.documentElement.classList.contains("leger") || !!(document.body && document.body.classList.contains("leger"));
  /* nombre qui roule (mpPremium.rouler) seulement s'il change; ap = texte après (« % », « /12 ») */
  const rouler = (el, n, ap) => { if (!el) return; const t = n + (ap || ""); if (el.dataset.v === t) return; const de = el.dataset.v == null ? 0 : null; el.dataset.v = t;
    if (window.mpPremium && mpPremium.rouler && !leger() && /^\d+$/.test(String(n))) mpPremium.rouler(el, n, Object.assign({ apres:ap || "" }, de === 0 ? { de:0 } : {})); else el.textContent = t; };
  /* relance la cascade et les graphiques (ouverture, changement d'onglet ou de groupe) : 1,6 s, puis plus rien ne bouge */
  const relancer = () => { if (!Z || leger()) return; Z.classList.remove("cl-anime"); void Z.offsetWidth; Z.classList.add("cl-anime"); clearTimeout(relancer.t); relancer.t = setTimeout(() => Z && Z.classList.remove("cl-anime"), 1600); };
  const CL = () => window.CLASSE;

  let Z = null, LIM = false, SEUL = null, G = "", ONGLET = "groupe", SOUS = "", GRS = [], ELS = [], REG = null, COMPTES = {}, LOCX = null;
  let ETAT_C = {}, APER = {}, APER_EN = false, Q = { el:"", dos:"" }, OFF = null, OFF_CF = null, RAF = 0, AUTO_SIG = "", AUTO_EN = false, PRET = null;

  /* ---------- outils communs ---------- */
  const racine = () => (SEUL && SEUL.isConnected) ? SEUL : document.getElementById("accesBox") || document.body;
  const admin = () => { try { return !LIM && !!(window.ACCES && ACCES.session && ACCES.session.admin); } catch(e){ return false; } };
  const admHaut = () => { try { return admin() && ACCES._cx && ACCES._cx.brouillon(); } catch(e){ return false; } };
  function toast(t){ const r = racine(); let d = r.querySelector(":scope>.cl-toast"); if (!d){ d = document.createElement("div"); d.className = "cl-toast"; d.setAttribute("role", "status"); r.appendChild(d); }
    d.textContent = t; d.classList.remove("on"); void d.offsetWidth; d.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => d.classList.remove("on"), 4200); }
  const CHARGES = {};   /* une promesse par fichier : un 2e appel attend la fin du même chargement */
  const charger = (src, css) => CHARGES[src] || (CHARGES[src] = new Promise(ok => { if (css && !document.querySelector('link[href^="' + css.split("?")[0] + '"]')){ const l = document.createElement("link"); l.rel = "stylesheet"; l.href = css; document.head.appendChild(l); }
    const deja = document.querySelector('script[src^="' + src.split("?")[0] + '"]'); if (deja && (window.DOSSIER_EL || window.mpHoraire || deja.dataset.fait)) return setTimeout(ok, 0);
    const s = document.createElement("script"); s.src = src; s.onload = s.onerror = () => { s.dataset.fait = "1"; ok(); }; document.head.appendChild(s); }));
  /* tiroir à droite (feuille du bas au cellulaire) : mêmes classes que les tiroirs du panneau (.ad-voile / .ad-tiroir) */
  function tiroir(titre, remplir, o){ o = o || {}; const B = racine(); B.querySelectorAll(":scope>.ad-voile,:scope>.ad-tiroir").forEach(e => e.remove());
    B.insertAdjacentHTML("beforeend", '<div class="ad-voile"></div><aside class="ad-tiroir cl-tir' + (o.large ? ' large' : '') + (o.sansTete ? ' cl-nu' : '') + '" role="dialog" aria-label="' + esc(titre) + '">'
      + (o.sansTete ? '' : '<div class="ad-th"><h2>' + esc(titre) + '</h2><button type="button" class="ad-tf" aria-label="Fermer">' + SVG(ICO.x) + '</button></div>') + '<div class="ad-tl"></div></aside>');
    const v = B.querySelector(":scope>.ad-voile"), t = B.querySelector(":scope>.ad-tiroir");
    const fermer = () => { if (!t.isConnected || t.dataset.ferme) return; t.dataset.ferme = "1"; v.classList.remove("on"); t.classList.remove("on"); setTimeout(() => { v.remove(); t.remove(); }, 450); if (o.apres) o.apres(); };
    v.onclick = fermer; const x = t.querySelector(".ad-tf"); if (x) x.onclick = fermer;
    const esc2 = e => { if (e.key === "Escape" && t.isConnected){ e.stopPropagation(); fermer(); } }; addEventListener("keydown", esc2, true);
    new MutationObserver((m, ob) => { if (!t.isConnected){ removeEventListener("keydown", esc2, true); ob.disconnect(); } }).observe(B, { childList:true });
    remplir(t.querySelector(".ad-tl"), fermer, t);
    requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add("on"); t.classList.add("on"); }));
    return fermer; }
  /* boîte « dialog » ouverte DANS un tiroir (CARTE_CX.admin et DOSSIER_EL.ouvrir écrivent dans un <dialog> et appellent close()) */
  function dlgTiroir(titre, f, o){ let dlg = null;
    const fermer = tiroir(titre, (z, fe) => { dlg = document.createElement("dialog"); dlg.className = "cl-dlg"; dlg.setAttribute("open", ""); z.appendChild(dlg); dlg.addEventListener("close", fe); }, Object.assign({ sansTete:true, large:true }, o || {}));
    return { dlg, fermer, pret:Promise.resolve().then(() => f(dlg)) }; }
  /* confirmation au 2e toucher (même règle que le reste du site) */
  const confirmer = (b, t, f) => { if (!b.dataset.sur){ b.dataset.sur = "1"; b.dataset.av = b.innerHTML; b.classList.add("cl-rouge"); b.textContent = t; setTimeout(() => { if (b.isConnected && b.dataset.sur){ delete b.dataset.sur; b.innerHTML = b.dataset.av; b.classList.remove("cl-rouge"); } }, 5000); return; } delete b.dataset.sur; f(); };

  /* ---------- données ---------- */
  async function lire(){
    if (!CL()) return;
    try { if (!window.__moi && window.ACCES && ACCES.session) window.__moi = ACCES.session.id; } catch(e){}   /* compte du panneau */
    await (PRET || (PRET = CL().pret().catch(() => {})));
    GRS = await CL().groupes(); COMPTES = await CL().comptes() || {};
    if (!GRS.some(x => x.g === G)){ let g0 = ""; try { g0 = localStorage.getItem("passeportGroupe") || ""; } catch(e){} G = GRS.some(x => x.g === g0) ? g0 : (GRS[0] || {}).g || ""; }
    ELS = G ? await CL().eleves(G) : [];
    /* 30 nov. (Jeremy : « trier les élèves par équipe ») : équipe 1, 2, 3…, puis sans équipe; prénom ensuite */
    { const n = e => { const v = parseInt(e && e.eq, 10); return isNaN(v) || v <= 0 ? 1e9 : v; }; ELS.sort((a, b) => (n(a) - n(b)) || String(a.p || "").localeCompare(String(b.p || ""), "fr")); } REG = G ? await CL().registre(G) : null;
  }
  const grp = () => GRS.find(x => x.g === G) || null;
  const prenomEns = id => String(((COMPTES[id] || {}).nom || id || "")).split(/\s+/)[0];
  async function locaux(){ if (LOCX) return LOCX; let L = []; try { L = (await (await fetch("locaux.json", { cache:"no-store" })).json()).locaux || []; } catch(e){}
    try { await COFFRES.pret({ releve:false }); const A = await COFFRES.ateliers(); A.filter(a => !a.partage).forEach(a => { if (!L.some(l => l.id === a.id)) L.push({ id:a.id, nom:a.nom }); }); } catch(e){}
    return LOCX = L; }
  const nomLocal = id => ((LOCX || []).find(l => l.id === id) || {}).nom || id;

  /* ---------- section ---------- */
  function squelette(z){
    z.innerHTML = '<div class="cl cl-anime' + (LIM ? ' cl-lim' : '') + '">'
      + '<div class="cl-tete ap-c" style="--i:0"><div class="cl-grp"><span class="cl-etq">Groupe</span><div class="cl-seg" role="tablist" aria-label="Groupe"><i class="cl-segp" aria-hidden="true"></i></div><select class="cl-sel" aria-label="Groupe"></select></div>'
      + '<button type="button" class="ad-prim cl-nv" data-a="nouveau">' + SVG(ICO.nv) + '<span>Nouveau groupe</span></button></div>'
      + '<div class="cl-ban" role="status" hidden></div>'
      + '<div class="ad-carte cl-hero ap-c" style="--i:1"><div class="cl-hg"><div class="ad-surt" id="clSurt">Groupe</div><div class="ad-gros"><b id="clN">0</b><small id="clNs">élèves</small></div><p class="ad-phrase" id="clPh"></p>'
      + '<div class="cl-chips"><span><b id="clEq">–</b> équipes</span></div></div>'
      /* anneau « Cartes » (NIP choisi / en attente / bloquées, CARTE_CX.etatGroupe) + mini-barre « Formations signées » */
      + '<div class="cl-hd"><div class="cl-viz cl-hca"><div class="cl-ann"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="cl-afd" cx="60" cy="60" r="48"/>'
      + ["a", "t", "b"].map(k => '<circle class="cl-arc ' + k + '" cx="60" cy="60" r="48" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 60 60)"/>').join("") + '</svg>'
      + '<div class="val"><b id="clCa">–</b><span>actives</span></div></div>'
      + '<div class="cl-lg" role="list" aria-label="Cartes des élèves"><div role="listitem"><i class="a"></i><span>NIP choisi</span><b id="clLa">–</b></div><div role="listitem"><i class="t"></i><span>En attente</span><b id="clLt">–</b></div><div role="listitem"><i class="b"></i><span>Bloquées</span><b id="clLb">–</b></div></div></div>'
      + '<div class="cl-fob"><div class="cl-fob-t"><span>Formations signées</span><b id="clFo">–</b></div><span class="cl-pil" role="progressbar" aria-label="Formations signées" aria-valuemin="0" aria-valuemax="100"><i id="clFoBar"></i></span><small id="clFoS"></small></div></div></div>'
      + '<nav class="cl-ong ap-c" style="--i:2" role="tablist" aria-label="Gestion de classe"><i class="cl-pas" aria-hidden="true"></i>'
      + ONG.filter(([k]) => !(LIM && LIM_SANS.includes(k))).map(([k, t]) => '<button type="button" role="tab" data-o="' + k + '" aria-selected="false">' + t + '</button>').join("") + '</nav>'
      + ONG.map(([k]) => '<section class="cl-p ap-c" style="--i:3" data-p="' + k + '" hidden></section>').join("") + '</div>';
    const c = z.firstChild;
    c.addEventListener("click", clic); c.addEventListener("input", saisie); c.addEventListener("change", e => { if (e.target.classList.contains("cl-sel")) choisir(e.target.value); });
    if (leger()) c.classList.remove("cl-anime"); else setTimeout(() => c.classList.remove("cl-anime"), 1600);
    return c;
  }
  /* entrée : Administration (ADMIN_PLUS.dessiner("groupes", z)) ou ADMIN_CLASSE.seul() (chef de groupe) */
  async function vue(z, hash, o){
    if (!z) return; o = o || {}; LIM = !!o.lim;
    if (!CL()){ z.innerHTML = '<p class="acces-err">La Gestion de classe n\'a pas pu se charger (données). Recharge la page.</p>'; return; }
    const neuf = !Z || !Z.isConnected || Z.parentNode !== z;
    if (neuf){ Z = squelette(z); ecouter(); }
    const m = String(hash || "").replace(/^#/, "").replace(/^classe=?/, "").match(/^(groupe|dossiers|formations|horaire|coffre)(?:=([\w-]{1,80}))?$/);
    if (m){ ONGLET = m[1]; SOUS = m[2] || ""; }
    if (neuf && !hash) ONGLET = ONGLET || "groupe";
    if (neuf) Z.querySelectorAll(".cl-p").forEach(p => p.innerHTML = '<p class="cl-vide">Chargement…</p>');
    allerOnglet(ONGLET, SOUS, true);
    await lire(); dessiner();
    if (!LIM) setTimeout(autoCartes, neuf ? 900 : 0);
  }
  function ecouter(){
    if (OFF) OFF(); OFF = CL().surChangement(ev => { if (!Z || !Z.isConnected){ OFF && OFF(); OFF = null; return; }
      if (ev.quoi === "sauver" || ev.quoi === "hotes" || ev.quoi === "sync" || ev.quoi === "droits" || ev.quoi === "partage" || ev.quoi === "formation"){ cancelAnimationFrame(RAF); RAF = requestAnimationFrame(() => lire().then(dessiner)); } });
    if (!ecouter.fait){ ecouter.fait = 1;
      /* quitter la section (rail, onglets, fermer) : l'adresse #classe=… est retirée */
      document.addEventListener("click", e => { if (e.target.closest && e.target.closest(".ad-nav [data-sec], .ad-onglets [data-ong]:not([data-ong=groupes]), #adFerme, #gNon") && /^#classe/.test(location.hash)) history.replaceState(history.state, "", location.pathname + location.search); }, true);
      addEventListener("resize", () => { pastille(false); segPastille(false); }); }
  }
  function choisir(g){ if (!g || g === G) return; G = g; try { localStorage.setItem("passeportGroupe", g); } catch(e){} APER = {};
    lire().then(() => { relancer(); dessiner(); fondu(panneau(ONGLET)); fondu(Z.querySelector(".cl-hero"), "cl-fondu2"); if (ONGLET === "coffre") coffre(true); }); }
  /* fondu + léger glissé (transform et opacité seulement) */
  const fondu = (el, c) => { if (!el || leger()) return; c = c || "cl-fondu"; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  function adresse(){ if (SEUL) return; const h = "#classe=" + ONGLET + (SOUS ? "=" + SOUS : ""); if (location.hash !== h) history.replaceState(history.state, "", location.pathname + location.search + h); }
  function allerOnglet(k, sous, sansDessin){
    if (LIM && LIM_SANS.includes(k)) k = "groupe";
    if (!ONG.some(x => x[0] === k)) k = "groupe";
    const change = k !== ONGLET; ONGLET = k; SOUS = sous || "";
    Z.querySelectorAll(".cl-ong [data-o]").forEach(b => { const on = b.dataset.o === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    if (change && !sansDessin) relancer();
    Z.querySelectorAll(".cl-p").forEach(p => { const on = p.dataset.p === k; if (on && p.hidden){ p.hidden = false; fondu(p); } else if (!on) p.hidden = true; });
    pastille(!sansDessin || change); adresse();
    if (!sansDessin) dessinerOnglet();
  }
  /* pastille de l'onglet (transform seulement) */
  function pastille(anim){ const n = Z && Z.querySelector(".cl-ong"), b = n && n.querySelector("[data-o].on"), p = n && n.querySelector(".cl-pas"); if (!b || !p || !b.offsetWidth) return;
    if (!anim) p.style.transition = "none"; p.style.width = b.offsetWidth + "px"; p.style.height = b.offsetHeight + "px"; p.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)"; if (!anim){ void p.offsetWidth; p.style.transition = ""; } }
  function segPastille(anim){ const n = Z && Z.querySelector(".cl-seg"), b = n && n.querySelector("[data-g].on"), p = n && n.querySelector(".cl-segp"); if (!p) return; if (!b || !b.offsetWidth){ p.style.opacity = 0; return; }
    if (!anim) p.style.transition = "none"; p.style.opacity = 1; p.style.width = b.offsetWidth + "px"; p.style.height = b.offsetHeight + "px"; p.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)"; if (!anim){ void p.offsetWidth; p.style.transition = ""; } }

  function dessiner(){
    if (!Z || !Z.isConnected) return;
    /* groupes : segmenté (ordinateur) ou menu (cellulaire, beaucoup de groupes) */
    const seg = Z.querySelector(".cl-seg"), sig = GRS.map(x => x.g + ":" + x.nb).join("|") + "/" + G;
    if (seg.dataset.s !== sig){ const anc = seg.dataset.s; seg.dataset.s = sig;
      seg.querySelectorAll("[data-g]").forEach(b => b.remove());
      seg.insertAdjacentHTML("beforeend", GRS.map(x => '<button type="button" role="tab" data-g="' + esc(x.g) + '" class="' + (x.g === G ? "on" : "") + '" aria-selected="' + (x.g === G) + '">' + esc(x.g) + '<i>' + x.nb + '</i></button>').join(""));
      Z.querySelector(".cl-sel").innerHTML = GRS.length ? GRS.map(x => '<option value="' + esc(x.g) + '"' + (x.g === G ? " selected" : "") + '>' + esc(x.g) + " (" + pl(x.nb, "élève") + ")</option>").join("") : '<option value="">Aucun groupe</option>';
      Z.classList.toggle("cl-beaucoup", GRS.length > 6); requestAnimationFrame(() => segPastille(!!anc)); }
    /* grand chiffre du groupe */
    const x = grp(), n = ELS.length, eqs = new Set(ELS.map(e => e.eq).filter(Boolean)).size;
    Z.querySelector("#clSurt").textContent = G ? G + (x && x.dep ? " · DEP " + x.dep : "") : "Gestion de classe";
    rouler(Z.querySelector("#clN"), n);
    Z.querySelector("#clNs").textContent = n > 1 ? "élèves" : "élève";
    Z.querySelector("#clPh").textContent = !G ? "Aucun groupe. Crée le premier avec « Nouveau groupe »." : [x && x.prog ? (x.prog === "egi" ? "Entretien général d'immeubles" : "Plomberie et chauffage") : "",
      x && x.enseignants.length ? "avec " + x.enseignants.map(prenomEns).join(", ") : "toi seulement", x && x.hote ? "partagé par " + prenomEns(x.hote) : "",
      x && x.locaux.length ? (LOCX ? x.locaux.map(nomLocal).join(" + ") : pl(x.locaux.length, "local", "locaux")) : "aucun local"].filter(Boolean).join(" · ") + ".";
    rouler(Z.querySelector("#clEq"), eqs);
    const tot = REG ? REG.outils.length * REG.eleves.length : 0, sg = REG ? REG.eleves.reduce((s, e) => s + Object.values(e.f).filter(v => v.etat === "forme").length, 0) : 0, pc = tot ? Math.round(sg / tot * 100) : 0;
    if (tot) rouler(Z.querySelector("#clFo"), pc, " %"); else { const f = Z.querySelector("#clFo"); f.textContent = "–"; delete f.dataset.v; }
    Z.querySelector("#clFoS").textContent = tot ? sg + " sur " + tot + " · " + pl(REG.outils.length, "outil") : "Aucune formation à signer";
    const pb = Z.querySelector(".cl-pil"); pb.setAttribute("aria-valuenow", pc); poserGraph(() => Z.querySelector("#clFoBar").style.setProperty("--p", tot ? sg / tot : 0));
    const ec = ETAT_C[G], ok = ec && ec.actif, ca = Z.querySelector("#clCa");
    if (ec === undefined || ec === null){ ca.textContent = "–"; delete ca.dataset.v; } else if (ok) rouler(ca, ec.active, "/" + n); else rouler(ca, 0);
    [["#clLa", "active"], ["#clLt", "attente"], ["#clLb", "bloquee"]].forEach(([s, k]) => { const b = Z.querySelector(s); if (ok) rouler(b, ec[k]); else { b.textContent = "–"; delete b.dataset.v; } });
    anneau(ok ? ec : null, n);
    Z.querySelector(".cl-nv").hidden = !admin() && !LIM;
    if (!LOCX) locaux().then(() => { if (Z && Z.isConnected) dessiner(); });
    dessinerOnglet();
  }
  /* les graphiques partent de zéro à l'ouverture (2 images plus tard, pour que la transition se voie); ensuite ils glissent d'une valeur à l'autre */
  function poserGraph(f){ if (!Z) return; if (leger() || Z.dataset.gv){ f(); return; } requestAnimationFrame(() => requestAnimationFrame(() => { if (Z){ Z.dataset.gv = "1"; f(); } })); }
  /* anneau « Cartes » : NIP choisi (vert), en attente (orange), bloquées (rouge); le reste = sans carte (piste) */
  function anneau(ec, n){ const t = ec ? Math.max(n, ec.active + ec.attente + ec.bloquee + (ec.sans || 0)) : 0, A = Z.querySelectorAll(".cl-ann .cl-arc");
    const v = ec && t ? [ec.active, ec.attente, ec.bloquee].map(x => x / t * 100) : [0, 0, 0], esp = v.filter(x => x > 0).length > 1 ? 2.5 : 0;
    poserGraph(() => { let o = 0; v.forEach((x, i) => { const l = x > 0 ? Math.max(.8, x - esp) : 0; A[i].setAttribute("stroke-dasharray", l + " 100"); A[i].setAttribute("stroke-dashoffset", -o); A[i].classList.toggle("nul", !l); o += x; }); });
    Z.querySelector(".cl-ann").setAttribute("aria-label", ec ? ec.active + " cartes actives, " + ec.attente + " en attente, " + ec.bloquee + " bloquées" : "Cartes : pas encore lues"); }
  function dessinerOnglet(){ if (!Z) return; ({ groupe:pGroupe, dossiers:pDossiers, formations:pFormations, coffre:() => coffre(false) })[ONGLET](); }
  const panneau = k => Z.querySelector('.cl-p[data-p="' + k + '"]');
  const poser = (p, html) => { if (p.dataset.h === html) return false; p.dataset.h = html; p.innerHTML = html; return true; };
  const vide = t => '<p class="cl-vide">' + t + '</p>';

  /* ---------- Groupe ---------- */
  function tuile(k, ico, titre, n, sous, i){ return '<button type="button" class="ad-carte cl-tu" data-a="' + k + '" style="--i:' + i + '"><span class="cl-tu-h">' + SVG(ICO[ico]) + '<small>' + esc(titre) + '</small></span>' + (n !== "" ? '<b>' + n + '</b>' : '') + '<span class="cl-tu-s">' + sous + '</span></button>'; }
  const action = (k, ico, t, s, cls) => '<button type="button" class="ad-carte cl-a' + (cls ? " " + cls : "") + '" data-a="' + k + '">' + '<span class="cl-ic">' + SVG(ICO[ico]) + '</span><span class="tx"><b>' + esc(t) + '</b><span>' + esc(s) + '</span></span></button>';
  /* 30 nov. : venus de la section « Classe et atelier » (retirée) : ménage de la semaine et inventaires de coffres à valider (aussi sans groupe : ils suivent les locaux) */
  const rangee2 = () => '<div class="cl-act cl-act2">' + action("menage", "men", "Ménage de la semaine", menageSous())
    + action("cfVal", "cf", "Inventaires à valider", "Coffres : prises et remises", "cl-val").replace('class="ad-carte cl-a cl-val"', 'class="ad-carte cl-a cl-val" hidden') + '</div>';
  function pGroupe(){
    const p = panneau("groupe"); if (!p) return;
    if (!G){ poser(p, vide("Aucun groupe pour l'instant. Touche « Nouveau groupe » pour créer le premier (ex. 2608PLCA1).") + rangee2()); majVal(p); return; }
    const x = grp() || { enseignants:[], locaux:[] }, eqs = new Set(ELS.map(e => e.eq).filter(Boolean)).size, ec = ETAT_C[G];
    if (!LIM && admin() && !(G in ETAT_C)) lireCartes(G);
    const cartes = ec === undefined ? "…" : ec === null ? "" : ec.actif ? String(ec.active) : "0";
    const csous = ec === undefined ? "Lecture…" : ec === null ? "Cartes et NIP des élèves" : !ec.actif ? "En préparation"
      : [ec.attente ? ec.attente + " NIP pas choisi" + (ec.attente > 1 ? "s" : "") : "", ec.bloquee ? '<span class="cl-r">' + pl(ec.bloquee, "bloquée") + '</span>' : "", ec.sans ? ec.sans + " sans carte" : ""].filter(Boolean).join(" · ") || "Toutes actives";
    const q = sansAcc(Q.el), L = ELS.filter(e => !q || sansAcc(e.p).includes(q) || String(e.c || "").includes(q));
    const html = '<div class="cl-tuiles">'
      + tuile("voirEl", "el", "Élèves", ELS.length, ELS.length ? (eqs ? pl(eqs, "équipe") : "Aucune équipe") : "Aucun élève", 0)
      + (LIM ? "" : tuile("cartes", "ca", "Cartes actives", cartes, csous, 1))
      + tuile("ens", "ens", "Enseignants", "", esc(x.enseignants.length ? "Toi et " + x.enseignants.map(prenomEns).join(", ") : "Toi seulement") + (x.hote ? " · partagé par " + esc(prenomEns(x.hote)) : ""), 2)
      + tuile("loc", "loc", "Locaux", "", esc(x.locaux.length ? x.locaux.map(nomLocal).join(" + ") : "Aucun local choisi"), 3) + '</div>'
      + '<div class="cl-act">'
      + (LIM ? "" : action("cartes", "ca", "Cartes et NIP", "Débloquer, code d'activation, NIP à zéro", "prim"))
      + action("ajouter", "nv", "Ajouter des élèves", "Prénom seulement")
      + action("etiquettes", "et", "Étiquettes et Accès étudiant", "Numéros et codes QR à imprimer")
      + action("placer", "pl", "Placer les équipes", "Une équipe par élève")
      + (LIM ? "" : action("vote", "vo", "Sondages", "Élève du mois ou ta question, confidentiel"))
      + (LIM || !admin() ? "" : action("themes", "th", "Apparences", "Thèmes que les élèves du groupe peuvent choisir")) + (LIM || !admin() ? "" : action("or", "or", "Élève du mois", "Code qui débloque l'édition Or pour un élève")) + '</div>'
      + rangee2()
      + '<div class="cl-h"><h3>Élèves <small>' + ELS.length + '</small></h3><label class="cl-q">' + SVG(ICO.q) + '<input type="search" data-q="el" placeholder="Chercher un élève" aria-label="Chercher un élève par son prénom" value="' + esc(Q.el) + '"></label></div>'
      + '<div class="cl-els">' + (L.length ? L.map((e, i) => '<button type="button" class="ad-carte cl-el" data-el="' + esc(e.id) + '" style="--i:' + Math.min(i, 14) + '"><span class="cl-av">' + esc((e.p || "?").slice(0, 1).toUpperCase()) + '</span><span class="tx"><b>' + esc(e.p) + '</b><span>' + (e.c ? "n° " + esc(e.c) : "sans numéro") + '</span></span>' + (e.eq ? '<em class="cl-eq">Équipe ' + e.eq + '</em>' : '<em class="cl-eq v">Sans équipe</em>') + '</button>').join("")
        : vide(ELS.length ? "Aucun élève trouvé." : "Aucun élève dans ce groupe. Touche « Ajouter des élèves ».")) + '</div>'
      + (x.hote ? "" : '<h3 class="cl-h cl-zd">Fin d\'année</h3>' + (admin() ? action("renommer", "et", "Corriger le code du groupe", "Mauvais code : renommer, ou joindre à un groupe existant") : "") + '<button type="button" class="ad-carte cl-a cl-dang" data-a="effacer"><span class="cl-ic">' + SVG(ICO.eff) + '</span><span class="tx"><b>Effacer ce groupe</b><span>Élèves et signatures du groupe effacés</span></span></button>');
    majVal(p);
    const foc = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.q === "el";
    if (poser(p, html) && foc){ const i = p.querySelector('[data-q="el"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
  async function lireCartes(g){ ETAT_C[g] = undefined;
    let r = null; try { if (window.ACCES && ACCES._cx){ await ACCES._cx.charger(); }   /* charger() d'abord : il charge CARTE_CX (sinon « – » jusqu'à une autre action) */
      if (window.CARTE_CX && CARTE_CX.etatGroupe){ r = await CARTE_CX.etatGroupe(g, await CL().elevesCartes(g)); } } catch(e){ r = null; }
    ETAT_C[g] = r; if (g === G) dessiner(); }

  /* cartes activées toutes seules (Jeremy, 29 nov. : « plus d'étape Activer les cartes ») : groupes dont un élève n'a pas de carte, puis UNE publication */
  function ban(t, cls, btn, f){ const b = Z && Z.querySelector(".cl-ban"); if (!b) return; if (!t){ b.hidden = true; return; } b.hidden = false; b.className = "cl-ban " + (cls || "");
    b.innerHTML = '<span>' + esc(t) + '</span>' + (btn ? '<button type="button" class="cl-b">' + esc(btn) + '</button>' : ""); const k = b.querySelector("button"); if (k) k.onclick = f; }
  async function republier(){ ban("Publication…", "en"); try { await ACCES._cx.publier(); ban("Cartes publiées", "ok"); setTimeout(() => ban(""), 6000); } catch(e){ ban("Pas encore publié : " + e.message, "err", "Réessayer", republier); } }
  async function autoCartes(force){
    if (!Z || !Z.isConnected || AUTO_EN || LIM || !admHaut()) return;
    const L = []; for (const x of GRS) L.push([x.g, (await CL().elevesCartes(x.g)).map(e => e.c).sort()]);
    const sig = JSON.stringify(L.filter(x => x[1].length)); if ((!force && sig === AUTO_SIG) || sig === "[]") return; AUTO_SIG = sig; AUTO_EN = true;
    try { await ACCES._cx.charger(); const r = await CL().activerCartes(null, { etape:t => ban(t, "en") }), n = r.faits.length; if (!n) return;
      ETAT_C = {}; if (window.CARTE_CX && CARTE_CX.oublierEtat) CARTE_CX.oublierEtat(); dessiner();
      if (r.err) ban("Cartes prêtes, pas encore publiées : " + r.err, "err", "Réessayer", republier);
      else { ban("Cartes prêtes pour " + pl(n, "groupe"), "ok"); setTimeout(() => ban(""), 6000); } }
    catch(e){ ban("Cartes pas encore prêtes : " + (/crypto|decrypt|CryptoKey|administrateur/i.test(e.message) ? "ouvre d'abord une session d'administrateur complète sur cet appareil (mot de passe)." : e.message), "err", "Réessayer", () => { AUTO_SIG = ""; autoCartes(true); }); }
    finally { AUTO_EN = false; } }

  /* ---------- actions ---------- */
  function clic(e){
    const t = e.target.closest("button, [data-a]"); if (!t || !Z.contains(t) || t.disabled) return; const d = t.dataset;
    if (d.o) return allerOnglet(d.o, "");
    if (d.g) return choisir(d.g);
    if (d.el) return LIM ? ficheEleve(d.el) : dossier(d.el);
    if (d.dos) return dossier(d.dos);
    if (d.fo){ const [eid, oid] = d.fo.split("|"); return formation(eid, oid); }
    switch (d.a){
      case "nouveau": return nouveauGroupe();
      case "voirEl": { const l = Z.querySelector(".cl-els"); if (l) l.scrollIntoView({ block:"start", behavior:"smooth" }); return; }
      case "cartes": return cartes();
      case "ajouter": return ajouter();
      case "etiquettes": return etiquettes();
      case "placer": return placer();
      case "vote": return vote();
      case "themes": return themes();
      case "or": return eleveDuMois();
      case "ens": return enseignants();
      case "loc": return dlgLocaux();
      case "effacer": return effacer();
      case "renommer": return renommer();
      case "cfVal": return allerOnglet("coffre", "valider");
      case "menage": return menage();
      case "listeFo": return ADMIN_PLUS.ici(Z, "passeport.html?formations=1&gestion=1", "Formations du registre", null, "Gestion de classe");
    }
  }
  function saisie(e){ const k = e.target.dataset && e.target.dataset.q; if (!k) return; Q[k] = e.target.value; if (k === "el") pGroupe(); else pDossiers(); }

  function nouveauGroupe(){
    tiroir("Nouveau groupe", (z, fermer) => {
      const P = Object.entries(COMPTES).filter(([id, c]) => !c.eleve && id !== CL().moi() && id !== "claude.assistant").sort((a, b) => String(a[1].nom || a[0]).localeCompare(String(b[1].nom || b[0]), "fr"));
      z.innerHTML = '<p class="sous">Le code du groupe donne le programme et la session (ex. 2608PLCA1 : août 2026, plomberie). Les cartes des élèves se préparent toutes seules.</p>'
        + '<label class="cl-chp"><span>Code du groupe</span><input id="clNg" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="2608PLCA1"></label>'
        + (P.length ? '<div class="cl-chp"><span>Enseignants du groupe (en plus de toi)</span><div class="cl-ck">' + P.map(([id, c]) => '<label><input type="checkbox" value="' + esc(id) + '"><span>' + esc(c.nom || id) + '</span></label>').join("") + '</div></div>' : "")
        + '<label class="cl-chp"><span>Élèves (facultatif) : un prénom par ligne</span><textarea id="clNe" rows="6" placeholder="Alex&#10;Zoé B."></textarea></label>'
        + '<p class="cl-err" hidden></p><div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Créer le groupe</button></div>';
      const er = z.querySelector(".cl-err"); z.querySelector("[data-x]").onclick = fermer; setTimeout(() => z.querySelector("#clNg").focus(), 400);
      z.querySelector("[data-ok]").onclick = async ev => { const g = z.querySelector("#clNg").value.trim().toUpperCase().replace(/\s+/g, ""), b = ev.currentTarget;
        if (!/^[A-Z0-9-]{3,20}$/.test(g)){ er.hidden = false; er.textContent = "Écris le code du groupe (lettres et chiffres, ex. 2608PLCA1)."; return; }
        if (GRS.some(x => x.g === g)){ er.hidden = false; er.textContent = "Ce groupe existe déjà."; return; }
        b.disabled = true; b.textContent = "Création…";
        const ens = [...z.querySelectorAll(".cl-ck input:checked")].map(i => i.value), r = await CL().creerGroupe(g, { enseignants:ens, choisir:true });
        if (!r.ok){ b.disabled = false; b.textContent = "Créer le groupe"; er.hidden = false; er.textContent = "Le groupe n'a pas été créé."; return; }
        const t = z.querySelector("#clNe").value; let n = 0; if (t.trim()){ const a = await CL().ajouterEleves(r.g, t); n = a.ids.length; }
        G = r.g; try { localStorage.setItem("passeportGroupe", G); } catch(e){} fermer(); await lire(); dessiner();
        toast("Groupe « " + r.g + " » créé" + (n ? " avec " + pl(n, "élève") : "") + (r.partage === false ? ". Le partage n'a pas fonctionné : réessaie avec « Enseignants »." : "."));
        partagerAteliers(); if (n) autoCartes(true); };
    });
  }
  function ajouter(){
    if (!G) return;
    tiroir("Ajouter des élèves · " + G, (z, fermer) => {
      z.innerHTML = '<p class="sous">Un prénom par ligne (une initiale au besoin : « Zoé B. »). Le nom de famille n\'est jamais gardé (Loi 25). Chaque élève reçoit un numéro et sa carte.</p>'
        + '<label class="cl-chp"><span>Prénoms</span><textarea id="clAe" rows="10" placeholder="Alex&#10;Zoé B."></textarea></label><p class="cl-err" hidden></p>'
        + '<div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Ajouter</button></div>';
      z.querySelector("[data-x]").onclick = fermer; setTimeout(() => z.querySelector("#clAe").focus(), 400);
      z.querySelector("[data-ok]").onclick = async () => { const t = z.querySelector("#clAe").value; if (!t.trim()) return;
        const r = await CL().ajouterEleves(G, t); fermer(); await lire(); dessiner();
        toast(pl(r.ids.length, "élève ajouté", "élèves ajoutés") + (r.ignores.length ? " · " + pl(r.ignores.length, "ligne ignorée", "lignes ignorées") + " (trop court)" : "") + ".");
        if (r.ids.length) autoCartes(true); };
    });
  }
  function cartes(){
    if (!G || LIM) return;
    dlgTiroir("Cartes et NIP · " + G, async dlg => {
      dlg.innerHTML = '<p class="cl-vide">Lecture des cartes…</p>';
      try { if (!window.ACCES || !ACCES._cx || !window.CARTE_CX) throw new Error("Ouvre la Gestion de classe depuis l'Administration.");
        await ACCES._cx.charger(); await CARTE_CX.admin(dlg, { g:G, eleves:await CL().elevesCartes(G), toast }); }
      catch(e){ dlg.innerHTML = '<p class="cl-err">' + esc(e.message) + '</p>'; } },
      { apres:() => { ETAT_C = {}; try { CARTE_CX.oublierEtat(); } catch(e){} dessiner(); } });
  }
  /* Étiquettes : choix ici; l'impression est celle du registre (passeport.html chargé caché, même CLASSE), « À l'écran » : ici même */
  const FORMATS = [["carte", "Accès étudiant (à coller, 3,25 x 2 po)", "8 par feuille autocollante"], ["5160", "Avery 5160 / 8160", "30 par feuille (2⅝ x 1 po)"], ["5163", "Avery 5163 / 8163", "10 par feuille (4 x 2 po)"],
    ["main", "Feuille ordinaire", "À découper"], ["tel", "Fiches « Mon accès »", "Pour le cellulaire (l'élève scanne le code QR)"], ["ecran", "À l'écran", "Un code QR à la fois, les élèves viennent le scanner"]];
  function etiquettes(){
    if (!G) return; const L = ELS.filter(e => e.c); if (!L.length) return toast("Aucun élève avec un numéro dans ce groupe.");
    let f0 = "carte"; try { f0 = localStorage.getItem("passEtqFormat") || "carte"; } catch(e){}
    tiroir("Étiquettes et Accès étudiant · " + G, (z, fermer) => {
      z.innerHTML = '<p class="sous">À l\'impression, garde l\'échelle à 100 % (pas « Ajuster à la page »).</p><div class="cl-rad">'
        + FORMATS.map(([k, t, s]) => '<label><input type="radio" name="clFmt" value="' + k + '"' + (k === f0 ? " checked" : "") + '><span><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span></label>').join("") + '</div>'
        + '<div class="cl-chp"><span>Élèves</span><div class="cl-ck cl-ck2">' + L.map(e => '<label><input type="checkbox" value="' + esc(e.id) + '" checked><span>' + esc(e.p) + ' <small>' + esc(e.c) + '</small></span></label>').join("") + '</div></div>'
        + '<label class="cl-chp" id="clPosL"><span>Commencer à l\'étiquette n° (pour finir une feuille entamée)</span><input type="number" id="clPos" min="1" max="30" value="1" inputmode="numeric"></label>'
        + '<p class="cl-err" hidden></p><div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Imprimer</button></div>';
      const fmt = () => z.querySelector("[name=clFmt]:checked").value, maj = () => { z.querySelector("#clPosL").hidden = /^(main|tel|ecran)$/.test(fmt()); z.querySelector("[data-ok]").textContent = fmt() === "ecran" ? "Afficher" : "Imprimer"; };
      z.querySelectorAll("[name=clFmt]").forEach(r => r.onchange = maj); maj(); z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = async ev => { const k = fmt(), ids = [...z.querySelectorAll(".cl-ck input:checked")].map(i => i.value), er = z.querySelector(".cl-err");
        if (!ids.length){ er.hidden = false; er.textContent = "Coche au moins un élève."; return; } try { localStorage.setItem("passEtqFormat", k); } catch(e){}
        if (k === "ecran"){ fermer(); return distribuer(ELS.filter(e => ids.includes(e.id) && e.c && e.k)); }
        const b = ev.currentTarget; b.disabled = true; b.textContent = "Préparation…";
        const ok = await imprimeur().then(() => CL().etiquettes(G, k, { ids, pos:+z.querySelector("#clPos").value || 1 })).catch(() => false);
        if (ok){ fermer(); toast("Préparation du PDF…"); } else { b.disabled = false; b.textContent = "Imprimer"; er.hidden = false; er.textContent = "L'impression n'a pas pu se préparer. Réessaie dans un instant."; } };
    });
  }
  /* cadre caché d'impression (hors de la section, retiré après) : la page du registre, qui réutilise la même CLASSE */
  function cadreCache(url, pret){
    let f = document.getElementById("clImp" + url.length); if (f && f.dataset.url === url) return f.__p;
    if (f) f.remove(); f = document.createElement("iframe"); f.id = "clImp" + url.length; f.dataset.url = url; f.className = "cl-cache"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.src = url; document.body.appendChild(f);
    f.__p = new Promise((ok, ko) => { const t0 = Date.now(), iv = setInterval(() => { let w = null; try { w = f.contentWindow; } catch(e){} if (w && pret(w)){ clearInterval(iv); ok(w); } else if (Date.now() - t0 > 20000){ clearInterval(iv); f.remove(); ko(new Error("délai")); } }, 150); });
    clearTimeout(f.__t); f.__t = setTimeout(() => f.remove(), 10 * 60000); return f.__p; }
  const imprimeur = () => cadreCache("passeport.html?imp=1", w => !!(w.CLASSE && w.CLASSE._imprimeur));
  function distribuer(L){
    if (!L.length) return toast("Aucune carte à distribuer dans ce groupe.");
    const fait = new Set(), o = document.createElement("div"); o.className = "cl-dist"; let minu = 0;
    const base = location.origin + location.pathname.replace(/[^/]*$/, ""), lien = e => base + "carte.html#c=" + encodeURIComponent("MP-" + e.c + "-" + e.k) + "&g=" + encodeURIComponent(G) + "&p=" + encodeURIComponent((e.p || "").split(/\s+/)[0]);
    const fin = () => { clearTimeout(minu); o.remove(); };
    const liste = () => { clearTimeout(minu);
      o.innerHTML = '<div class="cl-dl-i"><div class="cl-dl-t"><h2>Distribuer les cartes · ' + esc(G) + '</h2><button type="button" class="cl-b" data-fin>Terminer</button></div><p>Touche le prénom de l\'élève qui se présente. Il scanne le code avec l\'appareil photo de son cellulaire. ' + fait.size + ' sur ' + L.length + '.</p>'
        + '<div class="cl-dl-g">' + L.map((e, i) => '<button type="button" class="cl-b' + (fait.has(e.id) ? "" : " prim") + '" data-i="' + i + '">' + (fait.has(e.id) ? "✓ " : "") + esc((e.p || "").split(/\s+/)[0]) + '</button>').join("") + '</div></div>';
      o.querySelector("[data-fin]").onclick = fin; o.querySelectorAll("[data-i]").forEach(b => b.onclick = () => montrer(+b.dataset.i)); };
    const montrer = i => { const e = L[i]; clearTimeout(minu); minu = setTimeout(liste, 60000);
      const src = window.QRLib ? QRLib.url(lien(e), { logo:true }) : "";
      o.innerHTML = '<div class="cl-dl-i cl-dl-c"><h2>' + esc((e.p || "").split(/\s+/)[0]) + '</h2><p>Scanne ce code avec l\'appareil photo de ton cellulaire</p><img src="' + src + '" alt="">'
        + '<div class="cl-dl-b"><button type="button" class="cl-b prim" data-ok>C\'est fait</button><button type="button" class="cl-b" data-l>Liste</button></div></div>';
      o.querySelector("[data-ok]").onclick = () => { fait.add(e.id); liste(); }; o.querySelector("[data-l]").onclick = liste; };
    (async () => { try { if (window.QRLib && QRLib.logoPret) await QRLib.logoPret(); } catch(e){} document.body.appendChild(o); liste(); })();
  }
  /* placer les équipes : chaque élève reçoit son numéro d'équipe (l'inventaire des coffres se déclenche ensuite dans l'onglet Coffre) */
  function placer(){
    if (!G || !ELS.length) return toast("Aucun élève dans ce groupe.");
    const plan = {}; let plus = 0; ELS.forEach(e => plan[e.id] = e.eq || 0);
    const max = () => Math.max(6, ...ELS.map(e => +plan[e.id] || 0)) + plus;
    tiroir("Placer les équipes · " + G, (z, fermer) => {
      const enr = async () => { const r = await CL().placerEquipes(G, plan); await lire(); dessiner(); return r.changes.length; };
      const peindre = () => { const N = max();
        z.innerHTML = '<p class="sous">Touche le numéro d\'équipe de chaque élève (le même numéro = la même équipe). Rien ne change pour les coffres : ensuite, « Attribuer les coffres ».</p>'
          + '<div class="cl-pl">' + ELS.map(e => '<div class="cl-plr"><b>' + esc(e.p) + '</b><div class="cl-pls" role="group" aria-label="Équipe de ' + esc(e.p) + '">'
            + [0, ...Array.from({ length:N }, (_, i) => i + 1)].map(n => '<button type="button" data-pe="' + esc(e.id) + '" data-n="' + n + '" class="' + ((plan[e.id] || 0) === n ? "on" : "") + '" aria-pressed="' + ((plan[e.id] || 0) === n) + '">' + (n || "Aucune") + '</button>').join("")
            + '</div></div>').join("") + '</div>'
          + '<div class="cl-pied"><button type="button" class="cl-lien" data-plus>+ Une équipe de plus</button><button type="button" class="cl-lien" data-attr>Attribuer les coffres</button><span class="cl-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Enregistrer</button></div>';
        z.querySelector("[data-x]").onclick = fermer;
        z.querySelector("[data-plus]").onclick = () => { plus++; peindre(); };
        z.querySelector("[data-attr]").onclick = async () => { await enr(); fermer(); allerOnglet("coffre", "attrib"); };
        z.querySelector("[data-ok]").onclick = async () => { const n = await enr(); fermer(); toast(n ? pl(n, "élève placé", "élèves placés") + ". Coffres : onglet Coffre › Attributions, puis « Changement d'équipe… »." : "Aucun changement."); }; };
      z.addEventListener("click", e => { const b = e.target.closest("[data-pe]"); if (!b) return; plan[b.dataset.pe] = +b.dataset.n;
        b.parentNode.querySelectorAll("[data-pe]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); });
      peindre();
    }, { large:true });
  }
  /* enseignants du groupe (CLASSE.partager) : les ateliers des locaux du groupe suivent (comme avant) */
  function enseignants(){
    if (!G) return; const x = grp() || { enseignants:[] };
    if (x.hote) return toast("Ce groupe t'est partagé par " + prenomEns(x.hote) + " : lui seul choisit ses enseignants.");
    tiroir("Enseignants · " + G, (z, fermer) => {
      const P = Object.entries(COMPTES).filter(([id, c]) => !c.eleve && id !== CL().moi() && id !== "claude.assistant").sort((a, b) => String(a[1].nom || a[0]).localeCompare(String(b[1].nom || b[0]), "fr"));
      z.innerHTML = '<p class="sous">Toi, et les collègues cochés. Ils voient les élèves de ce groupe, leurs formations et les coffres de ses locaux, et reçoivent les paniers du magasin.</p>'
        + (P.length ? '<div class="cl-ck">' + P.map(([id, c]) => '<label><input type="checkbox" value="' + esc(id) + '"' + (x.enseignants.includes(id) ? " checked" : "") + '><span>' + esc(c.nom || id) + '</span></label>').join("") + '</div>' : vide("Aucun autre enseignant n'a de compte pour l'instant."))
        + '<p class="cl-err" hidden></p><div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Enregistrer</button></div>';
      z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = async ev => { const L = [...z.querySelectorAll(".cl-ck input:checked")].map(i => i.value), b = ev.currentTarget; b.disabled = true;
        try { await CL().partager(G, L); fermer(); await lire(); dessiner(); partagerAteliers(); toast(L.length ? "Partage enregistré" : "Ce groupe n'est plus partagé"); }
        catch(e){ b.disabled = false; const er = z.querySelector(".cl-err"); er.hidden = false; er.textContent = "L'enregistrement n'a pas fonctionné. Vérifie la connexion Internet et réessaie."; } };
    });
  }
  /* ateliers de coffres : partagés avec tous les collègues des groupes qui ont ce local (règle d'outils-atelier.html, partagerAteliers) */
  async function partagerAteliers(){ try { if (!admin() && !LIM) return; await COFFRES.pret({ releve:false }); const A = {};
    for (const x of await CL().groupes()){ if (x.hote) continue; x.locaux.forEach(at => { A[at] = A[at] || new Set(); x.enseignants.forEach(id => A[at].add(id)); }); }
    for (const a of await COFFRES.ateliers()) if (!a.partage) await COFFRES.partager(a.id, [...(A[a.id] || [])]); } catch(e){} }
  function dlgLocaux(){
    if (!G) return;
    tiroir("Locaux · " + G, async (z, fermer) => {
      z.innerHTML = vide("Chargement…"); LOCX = null; const L = await locaux(), on = (grp() || { locaux:[] }).locaux;
      z.innerHTML = '<p class="sous">Coche les locaux où le groupe a des coffres. Fin de session : décoche le local, puis lance la remise dans l\'onglet Coffre (« Changement d\'équipe… »).</p>'
        + (L.length ? '<div class="cl-ck">' + L.map(l => '<label><input type="checkbox" value="' + esc(l.id) + '"' + (on.includes(l.id) ? " checked" : "") + '><span>' + esc(l.nom) + '</span></label>').join("") + '</div>' : vide("Aucun local pour l'instant (Administration → Classe et atelier → Locaux)."))
        + '<div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Enregistrer</button></div>';
      z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = async () => { const neuf = [...z.querySelectorAll(".cl-ck input:checked")].map(i => i.value); await CL().reglerLocaux(G, neuf); fermer(); await lire(); dessiner(); partagerAteliers(); toast("Locaux enregistrés"); };
    });
  }
  /* 30 nov. (Jeremy : groupe « 2609… » créé par erreur, c'est le 2608) : corriger le code du groupe (administrateur seulement).
     Aperçu (CLASSE.apercuRenommer, rien d'écrit) → Confirmer : CLASSE.renommerGroupe (fusion si le code existe), puis les cartes suivent
     (CARTE_CX.deplacerGroupe : compte du nouveau groupe, horaire du nouveau code, ancien compte retiré, une publication). */
  function renommer(){
    if (!G || LIM || !admin()) return; const g = G;
    tiroir("Corriger le code du groupe " + g, (z, fermer) => {
      z.innerHTML = '<label class="cl-chp"><span>Bon code du groupe (ex. 2608PLC1)</span><input id="clRn" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"></label>'
        + '<div class="cl-rn-ap" aria-live="polite"></div>'
        + '<div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok disabled>Confirmer</button></div>';
      const i = z.querySelector("#clRn"), ap = z.querySelector(".cl-rn-ap"), ok = z.querySelector("[data-ok]"); z.querySelector("[data-x]").onclick = fermer;
      let A = null, nipN = null, seq = 0;
      const raison = r => ({ vide:"Écris le bon code.", format:"Lettres et chiffres seulement (ex. 2608PLC1).", pareil:"C'est déjà le code de ce groupe.", introuvable:"Groupe introuvable.",
        partage:"Ce groupe est partagé par " + prenomEns(r.hote) + " : seul lui peut le changer." })[r.raison] || "Impossible.";
      const montrer = () => { if (!A || !A.ok){ ap.innerHTML = A ? '<p class="cl-err">' + esc(raison(A)) + '</p>' : ""; ok.disabled = true; return; }
        const L = [];
        L.push(A.fusion ? '<b>Le groupe ' + esc(A.nouveau) + ' existe déjà (' + pl(A.nbCible, "élève") + ') : les ' + pl(A.nb, "élève") + ' de ' + esc(A.ancien) + ' le rejoignent.</b>'
          : '<b>' + esc(A.ancien) + ' devient ' + esc(A.nouveau) + ' (' + pl(A.nb, "élève") + ').</b>');
        L.push("Gardés : prénoms, numéros d'élèves, équipes, signatures et formations, dossiers, coffres.");
        if (A.doublons.length) L.push('<span class="cl-r">Même prénom dans les deux groupes : ' + esc(A.doublons.map(d => d.p).join(", ")) + '. Ils restent deux élèves distincts : vérifie-les ensuite (Dossiers → Modifier → Retirer le doublon).</span>');
        if (A.equipesCommunes.length) L.push('<span class="cl-r">Équipe' + (A.equipesCommunes.length > 1 ? "s " : " ") + A.equipesCommunes.join(", ") + ' déjà utilisée' + (A.equipesCommunes.length > 1 ? "s" : "") + ' dans ' + esc(A.nouveau) + ' : vérifie « Placer les équipes ».</span>');
        if (A.locaux.length) L.push("Locaux : " + esc(A.locaux.map(nomLocal).join(" + ")) + ".");
        if (A.enseignants.length) L.push("Enseignants : " + esc(A.enseignants.map(prenomEns).join(", ")) + ".");
        if (admHaut()) L.push(nipN === null ? "Cartes des élèves : lecture…" : nipN.compte
          ? "Cartes : elles suivent (compte du groupe " + esc(A.nouveau) + ", son horaire). L'ancien compte « " + esc(A.ancien.toLowerCase()) + " » est retiré. "
            + (nipN.nip ? '<span class="cl-r">' + pl(nipN.nip, "élève a", "élèves ont") + " déjà choisi un NIP : il" + (nipN.nip > 1 ? "s devront" : " devra") + " en choisir un nouveau à sa prochaine entrée (carte ou code d'activation). Le NIP ne peut pas suivre : il protège la clé de l'ancien groupe.</span>" : "Aucun élève n'avait encore choisi son NIP.")
          : "Cartes : préparées pour " + esc(A.nouveau) + " (avec son horaire).");
        ap.innerHTML = '<div class="cl-alerte">' + L.map(t => '<p>' + t + '</p>').join("") + '</div>'; ok.disabled = false; };
      i.oninput = async () => { const s0 = ++seq; A = await CL().apercuRenommer(g, i.value); if (s0 !== seq) return; montrer(); };
      if (admHaut()) (async () => { try { await ACCES._cx.charger(); nipN = await CARTE_CX.etatDeplacer(g, await CL().elevesCartes(g)); } catch(e){ nipN = { compte:false, nip:0 }; } montrer(); })();
      ok.onclick = async () => { if (!A || !A.ok) return; ok.disabled = true; ok.textContent = "Un instant…"; AUTO_EN = true;
        let r; try { r = await CL().renommerGroupe(g, i.value); } catch(e){ r = { ok:false, raison:"" }; }
        if (!r.ok){ AUTO_EN = false; ok.textContent = "Confirmer"; A = r; montrer(); return; }
        fermer(); G = r.nouveau; try { localStorage.setItem("passeportGroupe", G); } catch(e){} ETAT_C = {}; await lire(); relancer(); dessiner();
        toast(r.fusion ? pl(r.ids.length, "élève") + " joint" + (r.ids.length > 1 ? "s" : "") + " au groupe " + G + "." : "Groupe renommé : " + G + ".");
        if (r.partage === false) ban("Enseignants du groupe : pas encore enregistrés (réseau). Ils le seront à la prochaine synchronisation.", "err");
        if (!admHaut()){ AUTO_EN = false; return; }
        try { await ACCES._cx.charger(); const c = await CARTE_CX.deplacerGroupe(g, G, await CL().elevesCartes(G), { etape:t => ban(t, "en") });
          ETAT_C = {}; try { CARTE_CX.oublierEtat(); } catch(e){} dessiner();
          if (c.err) ban("Cartes déplacées, pas encore publiées : " + c.err, "err", "Réessayer", republier);
          else { ban("Cartes du groupe " + G + " prêtes" + (c.nip ? " · " + pl(c.nip, "élève") + " choisira un nouveau NIP" : ""), "ok"); setTimeout(() => ban(""), 8000); } }
        catch(e){ ban("Cartes pas encore déplacées : " + e.message, "err", "Réessayer", async () => { try { const c = await CARTE_CX.deplacerGroupe(g, G, await CL().elevesCartes(G), { etape:t => ban(t, "en") }); ban(c.err ? "Pas encore publié : " + c.err : "Cartes prêtes", c.err ? "err" : "ok"); } catch(x){ ban(x.message, "err"); } }); }
        finally { AUTO_EN = false; AUTO_SIG = ""; } };
      setTimeout(() => { try { i.focus({ preventScroll:true }); } catch(e){} }, 60);
    });
  }
  function effacer(){
    if (!G) return; const g = G;
    tiroir("Effacer le groupe " + g, (z, fermer) => {
      z.innerHTML = '<div class="cl-alerte"><b>Fin d\'année seulement.</b> Les ' + pl(ELS.length, "élève") + ' du groupe, leurs signatures et leurs équipes seront effacés sur tous tes appareils. Ce n\'est pas réversible.</div>'
        + '<label class="cl-chp"><span>Pour confirmer, écris le code du groupe : <b>' + esc(g) + '</b></span><input id="clEf" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>'
        + '<div class="cl-pied"><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b rouge" data-ok disabled>Effacer le groupe</button></div>';
      const i = z.querySelector("#clEf"), ok = z.querySelector("[data-ok]"); z.querySelector("[data-x]").onclick = fermer;
      i.oninput = () => ok.disabled = i.value.trim().toUpperCase() !== g.toUpperCase();
      ok.onclick = async () => { const r = await CL().effacerGroupe(g); fermer();
        if (!r.ok) return toast(r.raison === "partage" ? "Ce groupe t'est partagé par " + prenomEns(r.hote) + " : seul lui peut l'effacer." : "Impossible d'effacer ce groupe.");
        G = ""; await lire(); dessiner(); toast("Groupe « " + g + " » effacé."); };
    });
  }
  /* fiche courte de l'élève (prénom, groupe, retirer) : « Modifier » du dossier, et le chef de groupe */
  async function ficheEleve(id){
    const e = await CL().eleve(id); if (!e) return;
    tiroir(e.p, (z, fermer) => {
      z.innerHTML = '<p class="sous">Numéro d\'élève : <b class="cl-num">' + esc(e.c || "–") + '</b></p>'
        + '<label class="cl-chp"><span>Prénom</span><input id="clEp" maxlength="22" value="' + esc(e.p) + '"></label>'
        + '<label class="cl-chp"><span>Groupe</span><select id="clEg">' + GRS.map(x => '<option' + (x.g === e.g ? " selected" : "") + '>' + esc(x.g) + '</option>').join("") + '</select></label>'
        + '<div class="cl-pied"><button type="button" class="cl-lien rouge" data-ret>Retirer du groupe</button><span class="cl-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Enregistrer</button></div>';
      z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = async () => { const r = await CL().modifierEleve(id, { p:z.querySelector("#clEp").value, g:z.querySelector("#clEg").value }); if (!r.ok && r.raison === "prenom") return toast("Prénom trop court.");
        fermer(); await lire(); dessiner(); toast("Élève modifié"); };
      z.querySelector("[data-ret]").onclick = ev => confirmer(ev.currentTarget, "Sûr ? Touche encore", async () => { await CL().retirerEleve(id); fermer(); await lire(); dessiner(); toast(e.p + " retiré du groupe"); });
    });
  }

  /* ---------- Dossiers ---------- */
  function pDossiers(){
    const p0 = panneau("dossiers"); if (!p0 || LIM) return;
    /* deux parties : la frise des 30 jours (redessinée seulement si ses données changent) et le reste (liste, recherche) */
    if (!p0.querySelector(":scope>.cl-dc")){ p0.innerHTML = '<div class="ad-carte cl-fr"></div><div class="cl-dc"></div>'; delete p0.dataset.h; }
    const p = p0.querySelector(":scope>.cl-dc"), zf = p0.querySelector(":scope>.cl-fr");
    zf.hidden = !G; if (!G){ poser(p, vide("Choisis un groupe.")); return; }
    frise(zf);
    const q = sansAcc(Q.dos), L = ELS.filter(e => !q || sansAcc(e.p).includes(q) || String(e.c || "").includes(q));
    const pt = (n, t, cls) => n ? '<span class="cl-pt ' + cls + '">' + n + " " + t + '</span>' : "";
    const tot = { abs:0, avis:0, sst:0 }; ELS.forEach(e => { const a = APER[e.c]; if (a) for (const k in tot) tot[k] += a[k]; });
    const html = '<div class="cl-tuiles cl-t3">' + [["abs", "Absences", "30 derniers jours"], ["avis", "Avis du magasinier", "30 derniers jours"], ["sst", "Santé-sécurité", "30 derniers jours"]].map(([k, t, s], i) => '<div class="ad-carte cl-tu cl-tu-f" style="--i:' + i + '"><span class="cl-tu-h"><small>' + t + '</small></span><b>' + tot[k] + '</b><span class="cl-tu-s">' + s + '</span></div>').join("") + '</div>'
      + '<div class="cl-h"><h3>Dossiers <small>' + ELS.length + '</small></h3><label class="cl-q">' + SVG(ICO.q) + '<input type="search" data-q="dos" placeholder="Chercher un élève" aria-label="Chercher un élève" value="' + esc(Q.dos) + '"></label></div>'
      + '<div class="cl-dl">' + (L.length ? L.map((e, i) => { const a = APER[e.c];
        const s = !e.c ? '<span class="cl-pt">sans numéro</span>' : a === undefined ? '<span class="cl-pt">…</span>' : a === null ? '<span class="cl-pt">Aperçu non disponible</span>' : (pt(a.abs, a.abs > 1 ? "absences" : "absence", "a") + pt(a.avis, "avis", "v") + pt(a.sst, "santé-sécurité", "s")) || '<span class="cl-pt ok">Rien en 30 jours</span>';
        return '<button type="button" class="ad-carte cl-d" data-dos="' + esc(e.id) + '" style="--i:' + Math.min(i, 14) + '"><span class="cl-av">' + esc((e.p || "?").slice(0, 1).toUpperCase()) + '</span><span class="tx"><b>' + esc(e.p) + '</b><span>' + (e.c ? "n° " + esc(e.c) : "") + (e.eq ? " · équipe " + e.eq : "") + '</span></span><span class="cl-dp">' + s + '</span>' + SVG(ICO.fl) + '</button>'; }).join("")
        : vide(ELS.length ? "Aucun élève trouvé." : "Aucun élève dans ce groupe.")) + '</div>';
    const foc = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.q === "dos";
    if (poser(p, html) && foc){ const i = p.querySelector('[data-q="dos"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    const manque = ELS.filter(e => e.c && !(e.c in APER)); if (manque.length) lireApercus(manque);
    if (SOUS && ELS.some(e => e.id === SOUS)){ const id = SOUS; SOUS = ""; adresse(); dossier(id); }
  }
  /* frise des 30 derniers jours : absences + avis + santé-sécurité du groupe, une barre par jour (empilée), barres qui montent */
  const FR_C = [["abs", "Absences"], ["avis", "Avis du magasinier"], ["sst", "Santé-sécurité"]];
  function frise(z){
    const L = ELS.filter(e => e.c), pret = L.every(e => e.c in APER), dispo = L.some(e => APER[e.c]);
    const j0 = new Date(); j0.setHours(0, 0, 0, 0); const J = Array.from({ length:30 }, (_, i) => ({ d:new Date(j0.getTime() - (29 - i) * 864e5), abs:0, avis:0, sst:0 }));
    if (pret) L.forEach(e => { const a = APER[e.c]; if (!a || !a.t) return; FR_C.forEach(([k]) => (a.t[k] || []).forEach(t => { const d = new Date(t); d.setHours(0, 0, 0, 0); const i = 29 - Math.round((j0 - d) / 864e5); if (i >= 0 && i < 30) J[i][k]++; })); });
    const sig = G + "|" + (pret ? (dispo ? J.map(x => x.abs + "." + x.avis + "." + x.sst).join(",") : "nd") : "lecture");
    if (z.dataset.s === sig) return; z.dataset.s = sig;
    const tot = J.reduce((s, x) => s + x.abs + x.avis + x.sst, 0), max = Math.max(3, ...J.map(x => x.abs + x.avis + x.sst));
    const W = Math.round(Math.max(300, Math.min(1400, (z.clientWidth || 1000) - 40))), H = 96, pas = W / 30, lb = Math.min(14, pas * .58), r = lb / 2, jr = d => d.toLocaleDateString("fr-CA", { day:"numeric", month:"short" });
    let svg = '<svg class="cl-frs" viewBox="0 0 ' + W + ' ' + (H + 22) + '" role="img" aria-label="Événements par jour, 30 derniers jours"><defs>';
    J.forEach((x, i) => { const v = x.abs + x.avis + x.sst; if (v) svg += '<clipPath id="clFc' + i + '"><rect x="' + (i * pas + (pas - lb) / 2).toFixed(1) + '" y="' + (H - Math.max(lb, v / max * (H - 6))).toFixed(1) + '" width="' + lb.toFixed(1) + '" height="' + Math.max(lb, v / max * (H - 6)).toFixed(1) + '" rx="' + r.toFixed(1) + '"/></clipPath>'; });
    svg += '</defs>';
    J.forEach((x, i) => { const v = x.abs + x.avis + x.sst, X = i * pas + (pas - lb) / 2, h = v ? Math.max(lb, v / max * (H - 6)) : 0, auj = i === 29;
      svg += '<g class="cl-fj' + (auj ? " auj" : "") + '"><title>' + esc(jr(x.d) + " : " + (v ? FR_C.filter(([k]) => x[k]).map(([k, t]) => x[k] + " " + t.toLowerCase()).join(", ") : "rien")) + '</title>'
        + '<rect class="cl-fpi" x="' + X.toFixed(1) + '" y="6" width="' + lb.toFixed(1) + '" height="' + (H - 6) + '" rx="' + r.toFixed(1) + '"/>';
      if (v){ let y = H; svg += '<g class="cl-fb" style="--i:' + i + '" clip-path="url(#clFc' + i + ')">';
        FR_C.forEach(([k]) => { if (!x[k]) return; const hk = x[k] / v * h; y -= hk; svg += '<rect class="' + k + '" x="' + X.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + lb.toFixed(1) + '" height="' + (hk + .5).toFixed(1) + '"/>'; }); svg += '</g>'; }
      if (i % 7 === 1 || auj) svg += '<text x="' + (X + lb / 2).toFixed(1) + '" y="' + (H + 17) + '" text-anchor="middle">' + (auj ? "auj." : esc(jr(x.d))) + '</text>';
      svg += '</g>'; });
    svg += '</svg>';
    z.innerHTML = '<div class="cl-fr-t"><div><h3>30 derniers jours</h3><span>' + (!pret ? "Lecture des dossiers…" : !dispo ? "Aperçu non disponible sur cet appareil" : tot ? pl(tot, "événement") + " dans le groupe" : "Rien à signaler dans le groupe") + '</span></div>'
      + '<span class="cl-leg">' + FR_C.map(([k, t]) => '<span class="cl-lgi"><i class="' + k + '"></i>' + t + '</span>').join("") + '</span></div>' + svg;
    /* les barres montent quand les données arrivent (pas en version allégée, pas pour un simple redessin identique) */
    if (pret && dispo && tot && !leger()){ z.classList.remove("cl-fr-go"); void z.offsetWidth; z.classList.add("cl-fr-go"); clearTimeout(frise.t); frise.t = setTimeout(() => z.classList.remove("cl-fr-go"), 2600); }
  }
  async function lireApercus(L){ if (APER_EN) return; APER_EN = true;
    try { await charger("js/dossier-eleve.js?v=13", "css/dossier-eleve.css?v=8"); if (!window.DOSSIER_EL || !DOSSIER_EL.apercu){ L.forEach(e => APER[e.c] = null); return; }
      for (let i = 0; i < L.length; i += 3){ await Promise.all(L.slice(i, i + 3).map(async e => { APER[e.c] = await DOSSIER_EL.apercu(e.c).catch(() => null); })); if (ONGLET === "dossiers") pDossiers(); } }
    finally { APER_EN = false; if (ONGLET === "dossiers") pDossiers(); } }
  /* dossier complet (DOSSIER_EL, js/dossier-eleve.js) dans un tiroir à droite (feuille du bas au cellulaire) */
  async function dossier(id){
    if (LIM) return ficheEleve(id);
    const e = await CL().eleve(id); if (!e) return;
    await charger("js/dossier-eleve.js?v=13", "css/dossier-eleve.css?v=8");
    if (!window.DOSSIER_EL) return ficheEleve(id);
    const R = REG && REG.eleves.find(x => x.id === id), O = REG ? REG.outils : [], f = R ? R.f : {};
    const fait = O.filter(o => (f[o.id] || {}).etat === "forme").length, demo = O.filter(o => (f[o.id] || {}).etat === "demo").length;
    const jr = t => new Date(t).toLocaleDateString("fr-CA", { day:"numeric", month:"short" });
    const foHtml = O.map(o => { const v = f[o.id] || {}; return v.etat === "forme" ? '<div><span class="s ok">✓</span>' + esc(o.nom) + '<small>' + jr(v.m || v.d) + '</small></div>' : v.etat === "demo" ? '<div><span class="s dm">◐</span>' + esc(o.nom) + '<small>démonstration à faire</small></div>' : ""; }).join("");
    const H = []; O.forEach(o => { const v = f[o.id] || {}; if (v.d) H.push([v.d, "Signe la formation " + o.nom]); if (v.m && v.sig) H.push([v.m, "Démonstration réussie : " + o.nom]); }); H.sort((a, b) => b[0] - a[0]);
    let cfs = []; try { await COFFRES.pret({ releve:false }); cfs = (await COFFRES.coffres()).filter(c => (c.attribution.eleves || []).includes(id)); } catch(x){}
    const cf = cfs.length ? cfs.map(c => { const mq = c.etat.manques || []; return '<div><span class="s ' + (mq.length ? "r" : "ok") + '">' + (mq.length ? "!" : "✓") + '</span>' + esc(c.nom) + '<small>' + esc(c.etat.libelle || "") + '</small></div>'; }).join("")
      : '<div><span class="s">–</span>' + (e.eq ? "Aucun coffre attribué à son équipe" : "Choisis son équipe pour lui donner un coffre") + '</div>';
    const T = dlgTiroir("Dossier · " + e.p, dlg => {
      const z = DOSSIER_EL.ouvrir(dlg, { e, dep:(grp() || {}).dep || 0, adm:admin(), vider:admin(), formations:{ fait, total:O.length, demo, html:foHtml }, equipe:'<div>' + (e.eq ? "Équipe " + esc(e.eq) : "Aucune équipe") + '</div>', coffres:cf, coffresN:cfs.length, histo:H,
        modifier:() => { dlg.close(); setTimeout(() => ficheEleve(id), 460); },
        imprimerTout:() => window.mpImprimer && mpImprimer("Historique · " + e.p, [e.g, e.c ? "numéro " + e.c : "", e.eq ? "équipe " + e.eq : ""].filter(Boolean).join(" · "), ["Date et heure", "Action"], H.map(([t, x]) => [window.mpDateHeure ? mpDateHeure(t) : new Date(t).toLocaleString("fr-CA"), x])) });
      dlg.classList.add("cl-dos"); if (admin()) acces(dlg, e, z && z.acces); }, { large:true });
    return T;
  }
  /* accès de l'élève (carte) dans son dossier : clé, réponses dans ses livres, carte perdue (administrateur) */
  function acces(dlg, e, slot){
    if (!slot || !e.c || !e.k) return;
    /* 3 déc. (Jeremy : « améliore la fiche dossier de l'élève, c'est pas beau ») : actions en tuiles (icône, titre, explication), clé en tête, carte perdue en bas */
    slot.innerHTML = '<h4>Accès de l\'élève</h4><div class="de-cle"><span class="de-cle-i"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/></svg></span><span>Clé de sa carte</span><b data-cle class="cl-num">MP-' + esc(e.c) + '-••••••</b><button type="button" class="de-lien" data-voircle>Afficher</button></div>'
      + '<div class="de-ax"><button type="button" class="de-axb" data-msg><span class="de-axi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4V5Z"/><path d="M8 9h8M8 12h5"/></svg></span><b>Message</b><small>Sur son cellulaire et dans Mon accès</small></button>'
      + '<button type="button" class="de-axb" data-rdv><span class="de-axi"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v4M10 15h4"/></svg></span><b>Rendez-vous</b><small>Récup, rencontre, reprise : dans son horaire</small></button>'
      + '<button type="button" class="de-axb" data-rep><span class="de-axi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/></svg></span><b>Ses réponses</b><small>Ce qu\'il a écrit dans ses livres</small></button></div>'
      + '<div data-msgz class="de-axz" hidden></div><div data-rdvz class="de-axz" hidden></div><div data-repl class="de-axz" hidden></div>'
      + '<div class="de-perdue"><button type="button" class="de-lien rouge" data-nouv>Carte perdue ou volée : faire une nouvelle carte</button></div>'; slot.hidden = false;
    let k = e.k; const $ = s => slot.querySelector(s);
    slot.querySelectorAll(".de-axb").forEach(b => b.addEventListener("click", () => setTimeout(() => { const z = { msg:"[data-msgz]", rdv:"[data-rdvz]", rep:"[data-repl]" };
      slot.querySelectorAll(".de-axb").forEach(x => { const k2 = Object.keys(z).find(q => x.hasAttribute("data-" + q)), Z = slot.querySelector(z[k2]); x.classList.toggle("on", !!Z && !Z.hidden); x.setAttribute("aria-expanded", !!Z && !Z.hidden); }); }, 0)));
    /* 2 déc. (Jeremy : « envoyer une modif ou une récup à un seul élève ») : message à cet élève seulement (outils/messages-eleve.sql) :
       avis sur ses cellulaires + encadré « Message pour toi » dans son Mon accès. Jamais de nom dans le texte (Loi 25). */
    $("[data-msg]").onclick = () => { const Z = $("[data-msgz]"); Z.hidden = !Z.hidden; if (Z.hidden || Z.dataset.ok) return; Z.dataset.ok = 1;
      Z.innerHTML = '<label class="cl-chp">Message <small class="sous">(240 caractères, sans nom)</small><textarea rows="3" maxlength="240" data-mt placeholder="Ex. : Récupération jeudi 13 h au local de plomberie."></textarea></label>'
        + '<label class="cl-chp">Affiché dans son Mon accès<select data-mj><option value="1">Aujourd\'hui</option><option value="3" selected>3 jours</option><option value="7">1 semaine</option><option value="14">2 semaines</option></select></label>'
        + '<div class="cl-pied"><button type="button" class="ad-prim" data-me>Envoyer à cet élève</button></div><p class="sous" data-mr></p>';
      Z.querySelector("[data-me]").onclick = async ev => { const b = ev.currentTarget, t = Z.querySelector("[data-mt]").value.trim(), R = Z.querySelector("[data-mr]");
        if (t.length < 3) { R.textContent = "Écris le message."; return; } b.disabled = true; b.textContent = "Envoi…";
        try { const r = await rpcV("message_envoyer_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c), p_texte:t, p_jours:+Z.querySelector("[data-mj]").value }));
          if (!r || !r.ok) throw new Error(r && r.err === "cle" ? "ouvre « Portail » sur cet appareil (clé d'approbation)" : r && r.err === "trop" ? "trop de messages aujourd'hui" : "refusé par le serveur");
          R.textContent = "Envoyé. " + (r.appareils ? "Avis sur " + r.appareils + " cellulaire(s)." : "Son cellulaire n'est pas encore inscrit aux avis : il le verra en ouvrant Mon accès.");
          Z.querySelector("[data-mt]").value = ""; b.textContent = "Envoyer à cet élève"; b.disabled = false; }
        catch(er){ R.textContent = "Pas envoyé : " + (/installé|404/.test(er.message) ? "installe outils/messages-eleve.sql dans Supabase" : er.message) + "."; b.textContent = "Envoyer à cet élève"; b.disabled = false; } }; };
    /* 2 déc. (Jeremy : « récup avec Jeremy dans l'horaire d'un élève ») : rendez-vous dans l'horaire de CET élève (outils/rdv-eleve.sql) + avis sur son cellulaire */
    $("[data-rdv]").onclick = async () => { const Z = $("[data-rdvz]"); Z.hidden = !Z.hidden; if (Z.hidden) return;
      const moi = (localStorage.getItem("dernierId") || CL().moi() || "").split(".")[0], avec = moi ? moi.charAt(0).toUpperCase() + moi.slice(1) : "";
      const dm = new Date(); dm.setDate(dm.getDate() + 1); const j0 = dm.getFullYear() + "-" + String(dm.getMonth() + 1).padStart(2, "0") + "-" + String(dm.getDate()).padStart(2, "0");
      Z.innerHTML = '<label class="cl-chp">Type<select data-rt><option>Récupération</option><option>Rencontre</option><option>Reprise d\'examen</option><option>Rattrapage</option><option>Suivi</option></select></label>'
        + '<label class="cl-chp">Avec<input data-ra maxlength="40" value="' + esc(avec) + '"></label>'
        + '<div class="cl-vo-dd"><label class="cl-chp">Date<input type="date" data-rd value="' + j0 + '"></label><label class="cl-chp">Précision <small class="sous">(facultatif)</small><input data-rx maxlength="60" placeholder="ex. Local de plomberie"></label></div>'
        + '<div class="cl-vo-dd"><label class="cl-chp">De<input type="time" data-r1 value="13:00" step="300"></label><label class="cl-chp">À<input type="time" data-r2 value="14:00" step="300"></label></div>'
        + '<div class="cl-pied"><button type="button" class="ad-prim" data-re>Ajouter à son horaire</button></div><p class="sous" data-rr></p><div data-rl></div>';
      const liste = async () => { const B = Z.querySelector("[data-rl]"); let L = []; try { L = await rpcV("message_liste_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c) })); } catch(er){ return; }
        L = (L || []).filter(m => m.rdv); B.innerHTML = L.length ? '<small>À venir pour cet élève :</small>' + L.map(m => '<div class="cl-rdv"><span>' + esc(m.texte) + '</span><button type="button" class="de-lien rouge" data-rx2="' + m.id + '">Retirer</button></div>').join("") : "";
        B.querySelectorAll("[data-rx2]").forEach(b => b.onclick = async () => { try { await rpcV("message_retirer", Object.assign(jetonV(), { p_id:+b.dataset.rx2 })); } catch(er){} liste(); }); };
      liste();
      Z.querySelector("[data-re]").onclick = async ev => { const b = ev.currentTarget, R = Z.querySelector("[data-rr]"), q = s => Z.querySelector(s).value.trim();
        const r = { d:q("[data-rd]"), de:q("[data-r1]"), a:q("[data-r2]"), type:q("[data-rt]"), avec:q("[data-ra]"), etx:q("[data-rx]") }; if (!r.etx) delete r.etx; if (!r.avec) delete r.avec;
        if (!r.d || !r.de || !r.a || r.a <= r.de) { R.textContent = "Choisis la date et une heure de fin après le début."; return; }
        const jl = new Date(r.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }), h = x => x.replace(":", " h ").replace(/ h 00$/, " h");
        const texte = r.type + (r.avec ? " avec " + r.avec : "") + ", " + jl + ", " + h(r.de) + " à " + h(r.a) + (r.etx ? " (" + r.etx + ")" : "");
        b.disabled = true; b.textContent = "Envoi…";
        try { const x = await rpcV("rdv_envoyer_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c), p_rdv:r, p_texte:texte }));
          if (!x || !x.ok) throw new Error(x && x.err === "cle" ? "ouvre « Portail » sur cet appareil (clé d'approbation)" : x && x.err === "date" ? "date passée ou trop loin" : "refusé par le serveur");
          R.textContent = "Ajouté à son horaire. " + (x.appareils ? "Avis sur " + x.appareils + " cellulaire(s)." : "Son cellulaire n'est pas inscrit aux avis : il le verra dans Mon accès."); liste(); }
        catch(er){ R.textContent = "Pas ajouté : " + (/installé|404/.test(er.message) ? "installe outils/rdv-eleve.sql dans Supabase" : er.message) + "."; }
        b.disabled = false; b.textContent = "Ajouter à son horaire"; }; };
    $("[data-voircle]").onclick = ev => { $("[data-cle]").textContent = "MP-" + e.c + "-" + k; ev.currentTarget.remove(); };
    $("[data-rep]").onclick = async () => { const L = $("[data-repl]"); L.hidden = false; L.innerHTML = '<small>Chargement…</small>';
      const livres = window.ELEVE_CARTES ? await ELEVE_CARTES.livres(e.c, k) : [], nom = f => { try { const l = LIVRES.find(y => y.fichier === f); return l ? l.titre : f; } catch(x){ return f; } };
      L.innerHTML = livres.length ? livres.map(f => '<button type="button" class="de-lien" data-ouv="' + esc(f) + '">' + esc(nom(f)) + '</button>').join("") + '<small>Ce que tu écris dans son livre (corrections) va dans le sien.</small>' : '<small>Aucune réponse enregistrée pour l\'instant.</small>';
      L.querySelectorAll("[data-ouv]").forEach(o => o.onclick = async () => { if (!window.ELEVE_REP) return toast("Réponses non disponibles ici.");
        dlg.close(); try { const ov = document.getElementById("accesOv"); if (ov) ov.hidden = true; document.documentElement.style.overflow = ""; } catch(x){} await ELEVE_REP.voir(e.c, k, o.dataset.ouv); }); };
    $("[data-nouv]").onclick = ev => { const b = ev.currentTarget; confirmer(b, "Confirmer : l'ancienne carte ne marchera plus", async () => {
      b.disabled = true; b.textContent = "Transfert de ses réponses…";
      try { const k1 = await CL().cleCarte(), k0 = k, n = window.ELEVE_CARTES ? await ELEVE_CARTES.transferer(e.c, k0, k1) : 0; await CL().modifierEleve(e.id, { k:k1 }); k = k1;
        if (window.ELEVE_CARTES) ELEVE_CARTES.publierCode(Object.assign({}, e, { k:k1 }), k0).catch(() => {});
        $("[data-cle]").textContent = "MP-" + e.c + "-" + k1; b.textContent = "Nouvelle carte faite";
        toast("Nouvelle carte : " + pl(n, "livre transféré", "livres transférés") + ". Imprime-la : Étiquettes et Accès étudiant, coche seulement cet élève. L'élève choisira un nouveau NIP avec sa nouvelle carte."); }
      catch(er){ b.disabled = false; b.textContent = "Carte perdue ou volée : nouvelle carte"; toast("Impossible : " + er.message); } }); };
  }

  /* ---------- Ménage de la semaine (30 nov. : venait de la section « Classe et atelier », retirée) ----------
     locaux.json (publié), même rotation que js/accueil-menage.js : chaque lundi, chaque équipe passe à la tâche suivante. Locaux du groupe en premier. */
  const lundi = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  function rotation(m){
    const eq = Math.max(0, +m.equipes || 0), n = (m.taches || []).length, slots = Math.max(eq, n, 1);
    const w = Math.round((lundi(new Date()) - lundi(new Date((m.depart || "2026-11-09") + "T12:00"))) / 6048e5);
    return { eq, n, slots, w, pos:((w % slots) + slots) % slots + 1, equipe:s => { if (!eq) return null; const k = ((s - w) % slots + slots) % slots; return k < eq ? k + 1 : null; } };
  }
  const locMenage = () => { const L = (LOCX || []).filter(l => l.menage && (l.menage.taches || []).length), a = (grp() || {}).locaux || [];
    return L.filter(l => a.includes(l.id)).concat(L.filter(l => !a.includes(l.id))); };
  function menageSous(){ if (!LOCX) return "Rotation des équipes"; const l = locMenage()[0]; if (!l) return "Aucun local avec des tâches";
    const R = rotation(l.menage); return l.nom + " · semaine " + R.pos + " sur " + R.slots; }
  /* ---------- Élève du mois (1er déc., Jeremy : « un lien pour voter pour l'élève du mois, les élèves votent en confidentiel et je reçois
     les résultats ») : un vote par groupe et par mois (outils/vote.sql). À l'ouverture, la liste des prénoms est chiffrée avec une clé K,
     et K est chiffrée pour chaque carte d'élève (même clé que les prénoms des cartes) : aucun prénom en clair sur le serveur.
     L'élève vote dans Mon accès (carte.html?vote) ; ici, seulement le total par élève. ---------- */
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLEP = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  async function rpcV(f, a){ const r = await fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLEP, "Content-Type":"application/json" }, body:JSON.stringify(a) });
    if (!r.ok) throw new Error(r.status === 404 ? "Le vote n'est pas encore installé sur le serveur." : "Serveur : " + r.status); return r.json(); }
  const jetonV = () => { const id = localStorage.getItem("dernierId") || CL().moi() || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(e){} return { p_ens:id, p_jeton:j }; };
  const moisV = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const nomMois = m => new Date(m + "-15T12:00").toLocaleDateString("fr-CA", { month:"long", year:"numeric" });
  async function chiffrerVote(L){ const S = crypto.subtle, te = new TextEncoder(), b64 = u => btoa(String.fromCharCode(...u));
    const K = crypto.getRandomValues(new Uint8Array(32)), kk = await S.importKey("raw", K, "AES-GCM", false, ["encrypt"]), iv = crypto.getRandomValues(new Uint8Array(12));
    const l = b64(new Uint8Array([...iv, ...new Uint8Array(await S.encrypt({ name:"AES-GCM", iv }, kk, te.encode(JSON.stringify(L.map(e => ({ c:e.c, p:e.p }))))))]));
    const c = {}; for (const e of L) { const ck = await S.importKey("raw", await S.digest("SHA-256", te.encode("metier+|carte|" + e.c + "|" + e.k)), "AES-GCM", false, ["encrypt"]);
      const iv2 = crypto.getRandomValues(new Uint8Array(12)); c[e.c] = b64(new Uint8Array([...iv2, ...new Uint8Array(await S.encrypt({ name:"AES-GCM", iv:iv2 }, ck, K))])); }
    return { l, c }; }
  /* 1er déc. 14 h 55 (Jeremy : « on pourrait s'en servir pour autre chose ; laisse l'option à la même place et donne des options pour
     personnaliser le sondage ») : Sondages = élève du mois (choisir un élève du groupe) OU question avec 2 à 8 choix écrits ici.
     Toujours confidentiel (total par choix), un seul sondage ouvert à la fois par groupe, liste des sondages passés. outils/vote-sondages.sql */
  const MODELES = [["Élève du mois", "el", ""], ["Activité de fin de mois", "op", "Sortie à l'extérieur\nDîner pizza\nTournoi en atelier"],
    ["Ton appréciation du module", "op", "Très satisfait\nSatisfait\nPeu satisfait\nPas satisfait"], ["Oui ou non", "op", "Oui\nNon"],
    /* 1er déc. (Jeremy) : modèle complet du souper de Noël : ouvre demain 8 h, note sur le paiement, date suggérée jusqu'au 23 décembre */
    ["Souper de Noël", "op", "Tournesol\nEstaminet\nLoft\nIntercolonial\nPiloup\nPizzeria des Battures\nJe ne pense pas y aller", { q:"Souper de Noël : à quel restaurant veux-tu aller ?", n:"Chaque élève paie son propre repas.", dq:"Suggère une date pour le souper", demain:true, dmax:"12-23" }]];
  /* aaaa-mm-jjThh:mm local (pour <input type=datetime-local>) */
  const isoLocal = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  /* roue de la chance (js/roue.js) : tirer un élève au hasard, ou départager une égalité ; projetable au TNI */
  function roue(noms, titre){ const go = () => window.ROUE.ouvrir(noms, { titre });
    if (window.ROUE) return go(); const sc = document.createElement("script"); sc.src = "js/roue.js?v=3"; sc.onload = go; document.head.appendChild(sc); }
  /* 1er déc. (Jeremy : « choisir qui peut voir quel thème, dans admin à côté des sondages ») : reglages.json → themes[groupe] = thèmes permis
     (Clair toujours). Pas d'entrée = tous permis. Mon accès (carte.html) lit la liste, la garde (localStorage.mpThemesOk) et js/theme-eleve.js revient à Clair sinon. */
  const THEMES = [["fonce", "Foncé", "Fond bleu nuit, accents orange"], ["milwaukee", "Milwaukee", "Noir et rouge, logo Milwaukee"], ["rose", "Milwaukee rose", "Blanc et rose, logo Milwaukee"], ["noel", "Noël", "Vert sapin et rouge, du 30 novembre au 6 janvier"], ["halloween", "Halloween", "Noir, orange et mauve, du 16 octobre au 1er novembre"], ["valentin", "Saint-Valentin", "Bordeaux et rose, du 4 au 14 février"], ["patrick", "Saint-Patrick", "Vert et or, du 10 au 17 mars"], ["paques", "Pâques", "Pastel lavande, les 14 jours avant Pâques"]];
  function themes(){
    const g = G, AA = window.ACCES_ADMIN || {}, R = AA.regl ? AA.regl() : null;
    tiroir("Apparences · " + g, (z, fermerTir) => {
      if (!R) { z.innerHTML = '<p class="sous">Ouvre Administration pour régler les apparences.</p>'; return; }
      const ok = (R.themes && R.themes[g]) || THEMES.map(t => t[0]);
      z.innerHTML = '<p class="sous">Ce que les élèves du groupe peuvent choisir dans « Apparence », en bas de Mon accès. Clair est toujours offert.</p>'
        + '<div class="cl-th"><label class="cl-thl"><input type="checkbox" checked disabled><span><b>Clair</b><small>Toujours offert</small></span></label>'
        + THEMES.map(t => '<label class="cl-thl"><input type="checkbox" data-th="' + t[0] + '"' + (ok.includes(t[0]) ? " checked" : "") + '><span><b>' + esc(t[1]) + '</b><small>' + esc(t[2]) + '</small></span></label>').join("") + '</div>'
        + '<div class="cl-pied"><button type="button" class="ad-prim" data-ok>Enregistrer</button></div><p class="sous">Effet après « Publier ». Un élève qui avait un thème retiré revient à Clair.</p>';
      z.querySelector("[data-ok]").onclick = () => { const L = [...z.querySelectorAll("[data-th]")].filter(x => x.checked).map(x => x.dataset.th);
        R.themes = R.themes || {}; if (L.length === THEMES.length) delete R.themes[g]; else R.themes[g] = L; if (!Object.keys(R.themes).length) delete R.themes;
        try { ACCES._cx.marquer(); } catch(e){} fermerTir(); toast("Apparences de " + g + " enregistrées. Touche « Publier »."); };
    });
  }
  /* 1er déc. (Jeremy : « édition Or pour l'élève du mois », code à donner à l'élève) : un code par groupe et par mois.
     reglages.json garde seulement l'empreinte (or : { mois, h:{ groupe: sha256("metier+|or|mois|CODE") } }); le code en clair reste sur cet appareil (localStorage.mpOrCodes). */
  function eleveDuMois(){
    const g = G, AA = window.ACCES_ADMIN || {}, R = AA.regl ? AA.regl() : null, d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const NOMS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"], nomMois = NOMS[d.getMonth()];
    let C = {}; try { C = JSON.parse(localStorage.getItem("mpOrCodes") || "{}"); } catch(e){}
    try { if (window.QRLib && QRLib.logoPret && !eleveDuMois.logo) { eleveDuMois.logo = 1; QRLib.logoPret().then(() => {}); } } catch(e){}
    tiroir("Élève du mois · " + g, (z, fermerTir) => {
      if (!R) { z.innerHTML = '<p class="sous">Ouvre Administration pour créer le code.</p>'; return; }
      const cle = mois + "|" + g, actif = R.or && R.or.mois === mois && R.or.h && R.or.h[g], code = actif && C[cle];
      /* 2 déc. (Jeremy : « que ça marche sur iPhone sans code », choix 1) : l'enseignant choisit l'élève; empreinte de SA carte dans or.e[groupe] */
      const ELV = ELS.filter(e => e.c && e.k && !e.x).map(e => ({ c:String(e.c), k:String(e.k), p:String(e.p || "").trim().split(/\s+/)[0].slice(0, 20) || String(e.c) })).sort((a, b) => a.p.localeCompare(b.p, "fr"));
      const hE = async e => { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|or|" + mois + "|carte|" + e.c + "|" + e.k)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); };
      const choisiH = R.or && R.or.mois === mois && R.or.e && R.or.e[g];
      z.innerHTML = '<p class="sous">Choisis l\'élève du mois : l\'édition Or (noir et or, couronne, reflets) s\'active toute seule dans son Mon accès, sur tous ses appareils, jusqu\'à la fin de ' + esc(nomMois) + '. Effet après « Publier ». Aucun nom ni numéro n\'est publié.</p>'
        + (ELV.length ? '<div class="cl-ore">' + ELV.map(e => '<button type="button" data-oe="' + esc(e.c) + '">' + esc(e.p) + '</button>').join("") + '</div>' : '<p class="sous">Aucune carte d\'élève dans ce groupe.</p>')
        + (choisiH ? '<div class="cl-pied"><button type="button" class="ad-sec" data-ox>Retirer l\'élève du mois</button></div>' : '')
        + '<details class="cl-ord"' + (actif ? ' open' : '') + '><summary>Code à donner (dépannage)</summary><p class="sous">Pour un élève dont la carte n\'est pas dans la liste : il tape le code dans Mon accès (« J\'ai un code de l\'élève du mois ») ou scanne le code QR.</p>'
        + (actif ? '<div class="cl-orc">' + (code ? '<b>' + esc(code) + '</b>' + (window.QRLib ? '<div class="cl-orq">' + QRLib.svg("https://metierplus.app/carte.html#or=" + code, { logo:true, attr:'role="img" aria-label="Code QR du code de l\'élève du mois"' }) + '</div><small>L\'élève peut aussi scanner ce code avec l\'appareil photo de son cellulaire.</small>' : '') : '<span>Code créé sur un autre appareil</span>') + '<small>' + esc(g) + ' · ' + esc(nomMois) + '</small></div>' : '')
        + '<div class="cl-pied"><button type="button" class="ad-sec" data-n>' + (actif ? "Nouveau code (l'ancien ne marchera plus)" : "Créer un code") + '</button>' + (actif ? '<button type="button" class="ad-sec" data-x>Retirer le code</button>' : '') + '</div></details>'
        + '<p class="sous">Un élève qui l\'a déjà débloqué le garde jusqu\'à la fin du mois.</p>';
      const vide = () => { if (R.or && !Object.keys(R.or.h || {}).length && !Object.keys(R.or.e || {}).length) delete R.or; };
      if (choisiH) ELV.forEach(async e => { if (await hE(e) === choisiH) { const b = z.querySelector('[data-oe="' + e.c + '"]'); if (b) b.classList.add("on"); } });
      z.querySelectorAll("[data-oe]").forEach(b => b.onclick = async () => { const e = ELV.find(x => x.c === b.dataset.oe); if (!e) return;
        if (!R.or || R.or.mois !== mois) R.or = { mois, h:{} }; R.or.e = R.or.e || {}; R.or.e[g] = await hE(e);
        /* 2 déc. : après « Publier », la nouvelle part sur son cellulaire (message à cet élève seulement, sans nom) */
        const gg = g, nm = nomMois; window.MP_APRES_REGLAGES = (window.MP_APRES_REGLAGES || []).filter(f => f.orG !== gg);
        const av = () => rpcV("message_envoyer_eleve", Object.assign(jetonV(), { p_groupe:gg, p_code:e.c, p_texte:"Félicitations ! Tu es l'élève du mois de " + nm + ". Ouvre Mon accès : une surprise t'attend.", p_jours:3 }))
          .then(r => toast(r && r.ok ? "Élève du mois : nouvelle envoyée" + (r.appareils ? " sur son cellulaire." : " (il la verra dans Mon accès).") : "Élève du mois : la nouvelle n'est pas partie (ouvre « Portail » sur cet appareil).")).catch(() => {});
        av.orG = gg; window.MP_APRES_REGLAGES.push(av);
        pub(); fermerTir(); toast(e.p + " est l'élève du mois. Touche « Publier » : l'Or s'activera et il recevra la nouvelle sur son cellulaire."); eleveDuMois(); });
      { const ox = z.querySelector("[data-ox]"); if (ox) ox.onclick = () => { window.MP_APRES_REGLAGES = (window.MP_APRES_REGLAGES || []).filter(f => f.orG !== g); delete R.or.e[g]; if (!Object.keys(R.or.e).length) delete R.or.e; vide(); pub(); fermerTir(); toast("Élève du mois retiré. Touche « Publier »."); eleveDuMois(); }; }
      const pub = () => { try { ACCES._cx.marquer(); } catch(e){} };
      z.querySelector("[data-n]").onclick = async () => {
        const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(4)), nv = "OR-" + [...r].map(x => A[x % A.length]).join("");
        const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|or|" + mois + "|" + nv)), h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
        if (!R.or || R.or.mois !== mois) R.or = { mois, h:{} }; R.or.h = R.or.h || {}; R.or.h[g] = h;
        Object.keys(C).forEach(k => { if (!k.startsWith(mois + "|")) delete C[k]; }); C[cle] = nv; try { localStorage.setItem("mpOrCodes", JSON.stringify(C)); } catch(e){}
        pub(); fermerTir(); toast("Code de l'élève du mois : " + nv + ". Touche « Publier », puis donne-le à l'élève."); eleveDuMois(); };
      const x = z.querySelector("[data-x]"); if (x) x.onclick = () => { delete R.or.h[g]; vide(); delete C[cle]; try { localStorage.setItem("mpOrCodes", JSON.stringify(C)); } catch(e){} pub(); fermerTir(); toast("Code retiré. Touche « Publier »."); };
    });
  }
  function vote(){
    const g = G, lien = "https://metierplus.app/carte.html?vote", J = () => Object.assign(jetonV(), { p_groupe:g });
    const L = ELS.filter(e => e.c && e.k && !e.x).map(e => ({ c:String(e.c), k:String(e.k), p:String(e.p || "").trim().split(/\s+/)[0].slice(0, 20) })).filter(e => e.p);
    const nomEl = c => (L.find(e => e.c === c) || {}).p || "Élève " + c;
    tiroir("Sondages · " + g, (z) => {
      let minuterie = null, vue = "liste", choisi = null;
      const qr = () => window.QRLib ? QRLib.url(lien, { logo:true }) : "";
      const lienH = () => '<div class="cl-vo-lien">' + (qr() ? '<img src="' + qr() + '" alt="Code QR du sondage" width="150" height="150">' : "") + '<div><b>Lien à donner aux élèves</b><p class="sous">' + esc(lien) + '</p><p class="sous">L\'élève scanne sa carte et répond une seule fois. Un bouton bleu apparaît aussi dans son Mon accès. Personne ne voit ce qu\'il a répondu.</p><button type="button" class="btn" data-v="copier">Copier le lien</button></div></div>';
      const brancher = () => { const b = a => z.querySelector('[data-v="' + a + '"]');
        if (b("copier")) b("copier").onclick = async () => { try { await navigator.clipboard.writeText(lien); b("copier").textContent = "Lien copié"; } catch(e){} };
        if (b("nouveau")) b("nouveau").onclick = () => { vue = "nouveau"; dessiner(); };
        if (b("roue")) b("roue").onclick = () => roue(ELS.filter(e => !e.x).map(e => String(e.p || "").trim().split(/\s+/)[0]).filter(Boolean), "Roue de la chance · " + g);
        if (b("egal")) b("egal").onclick = () => roue(JSON.parse(b("egal").dataset.n), "Départager l'égalité");
        if (b("retour")) b("retour").onclick = () => { vue = "liste"; choisi = null; dessiner(); };
        z.querySelectorAll("[data-s]").forEach(x => x.onclick = () => { choisi = x.dataset.s; vue = "res"; dessiner(); });
        if (b("fermer")) b("fermer").onclick = async () => { b("fermer").disabled = true; try { await rpcV("vote_fermer", Object.assign(J(), { p_mois:choisi })); } catch(e){} dessiner(); };
        if (b("rouvrir")) b("rouvrir").onclick = async () => { b("rouvrir").disabled = true; try { await rpcV("vote_rouvrir", Object.assign(J(), { p_mois:choisi })); } catch(e){} dessiner(); }; };
      const dessiner = async () => {
        if (!z.isConnected) { clearInterval(minuterie); return; }
        if (vue === "nouveau") return formulaire();
        if (vue === "liste") {
          let S; try { S = await rpcV("vote_liste", J()); } catch(e){ z.innerHTML = vide(esc(e.message)); return; }
          if (!Array.isArray(S)) S = [];
          z.innerHTML = '<p class="sous">Sondages confidentiels du groupe : élève du mois ou ta propre question. Un seul ouvert à la fois.</p>'
            + '<div class="cl-vo-bt"><button type="button" class="btn p" data-v="nouveau">Nouveau sondage</button><button type="button" class="btn" data-v="roue">Roue de la chance</button></div>'
            + (S.length ? '<div class="cl-vo-liste">' + S.map(s => '<button type="button" class="ad-carte cl-a" data-s="' + esc(s.id) + '"><span class="cl-ic">' + SVG(ICO.vo) + '</span><span class="tx"><b>' + esc(s.q || (s.t === "el" ? "Élève du mois · " + nomMois(s.id) : "Sondage")) + '</b><span>'
                + (s.ouvert ? (s.d && new Date(s.d) > new Date() ? "Programmé" : "Ouvert") : "Fermé") + ' · ' + s.total + ' réponse' + (s.total > 1 ? "s" : "") + ' · ' + esc(new Date(s.cree).toLocaleDateString("fr-CA", { day:"numeric", month:"long" })) + '</span></span></button>').join("") + '</div>'
              : vide("Aucun sondage pour ce groupe."));
          return brancher(); }
        let R; try { R = await rpcV("vote_resultats", Object.assign(J(), { p_mois:choisi })); } catch(e){ z.innerHTML = vide(esc(e.message)); return; }
        if (!R.ok) { z.innerHTML = vide("Ta clé d'enseignant n'est pas encore prête sur cet appareil : ouvre le Portail une fois, puis reviens."); return; }
        if (!R.existe) { vue = "liste"; return dessiner(); }
        const N = R.votes || {}, items = R.t === "op" ? (R.o || []).map((t, i) => ({ k:"o" + (i + 1), n:t })) : L.map(e => ({ k:e.c, n:e.p })).concat(Object.keys(N).filter(k => !L.some(e => e.c === k)).map(k => ({ k, n:nomEl(k) })));
        const max = Math.max(1, ...Object.values(N)), egaux = R.total ? items.filter(e => (N[e.k] || 0) === max).map(e => e.n) : [], tri = items.slice().sort((a, b) => (N[b.k] || 0) - (N[a.k] || 0) || (R.t === "op" ? 0 : a.n.localeCompare(b.n, "fr")));
        z.innerHTML = '<button type="button" class="btn s cl-vo-ret" data-v="retour">‹ Tous les sondages</button>'
          + '<h3 class="cl-vo-q">' + esc(R.q || (R.t === "el" ? "Élève du mois · " + nomMois(choisi) : "Sondage")) + '</h3>'
          + (R.n ? '<p class="cl-vo-note">' + esc(R.n) + '</p>' : "")
          + '<p class="sous"><b>' + (R.ouvert ? (R.d && new Date(R.d) > new Date() ? "Programmé : s'ouvre le " + esc(new Date(R.d).toLocaleString("fr-CA", { weekday:"long", day:"numeric", month:"long", hour:"numeric", minute:"2-digit" })) : "Ouvert") : "Fermé") + '</b> · ' + R.total + ' réponse' + (R.total > 1 ? "s" : "") + ' sur ' + R.inscrits + ' élèves</p>'
          + '<div class="cl-vo-res">' + tri.map((e, i) => { const n = N[e.k] || 0; return '<div class="cl-vo-l' + (i === 0 && n ? " un" : "") + '"><span>' + esc(e.n) + '</span><i style="--w:' + Math.round(n / max * 100) + '%"></i><b>' + n + '</b></div>'; }).join("") + '</div>'
          + (R.dq ? '<h4 class="cl-vo-dq">' + esc(R.dq) + '</h4>' + (Object.keys(R.dates || {}).length ? '<div class="cl-vo-res">' + Object.entries(R.dates).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([d, n], i, A) => '<div class="cl-vo-l' + (i === 0 ? " un" : "") + '"><span>' + esc(new Date(d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" })) + '</span><i style="--w:' + Math.round(n / A[0][1] * 100) + '%"></i><b>' + n + '</b></div>').join("") + '</div>' : '<p class="sous">Aucune date suggérée pour l\'instant.</p>') : "")
          + (egaux.length > 1 ? '<button type="button" class="btn p" data-v="egal" data-n="' + esc(JSON.stringify(egaux)) + '">Départager à la roue (' + egaux.length + ' à égalité)</button>' : "")
          + (R.ouvert ? lienH() + '<button type="button" class="btn" data-v="fermer">Fermer le sondage</button>' : '<button type="button" class="btn" data-v="rouvrir">Rouvrir le sondage</button>');
        brancher(); };
      function formulaire(){
        const mois = moisV();
        z.innerHTML = '<button type="button" class="btn s cl-vo-ret" data-v="retour">‹ Tous les sondages</button>'
          + '<div class="cl-vo-mod">' + MODELES.map((m, i) => '<button type="button" class="btn s" data-m="' + i + '">' + esc(m[0]) + '</button>').join("") + '</div>'
          + '<label class="cl-chp">Question<input id="voQ" maxlength="160" value="' + esc("Élève du mois · " + nomMois(mois)) + '"></label>'
          + '<div class="cl-vo-type" role="radiogroup" aria-label="Type de réponse"><label><input type="radio" name="voT" value="el" checked> Choisir un élève du groupe</label><label><input type="radio" name="voT" value="op"> Choix que j\'écris</label></div>'
          + '<label class="cl-chp" id="voOz" hidden>Choix (un par ligne, 2 à 8)<textarea id="voO" rows="5" maxlength="800" placeholder="Oui&#10;Non"></textarea><small class="sous">Pas de nom d\'élève dans les choix : ils sont gardés en clair.</small></label>'
          + '<label class="cl-vo-soi" id="voSz"><input type="checkbox" id="voS"> L\'élève peut voter pour lui-même</label>'
          + '<label class="cl-chp">Note pour les élèves <small class="sous">(facultatif)</small><textarea id="voN" rows="2" maxlength="300" placeholder="Ex. : chaque élève paie son propre repas."></textarea></label>'
          + '<div class="cl-vo-type" role="radiogroup" aria-label="Ouverture"><label><input type="radio" name="voW" value="now" checked> Ouvrir maintenant</label><label><input type="radio" name="voW" value="plus"> Ouvrir le…</label></div>'
          + '<label class="cl-chp" id="voWz" hidden>Date et heure d\'ouverture<input type="datetime-local" id="voW"></label>'
          + '<label class="cl-vo-soi"><input type="checkbox" id="voDq"> Ajouter une date à suggérer</label>'
          + '<div id="voDz" hidden><label class="cl-chp">Question date<input id="voDqT" maxlength="100" value="Suggère une date"></label><div class="cl-vo-dd"><label class="cl-chp">Du<input type="date" id="voD1"></label><label class="cl-chp">Au<input type="date" id="voD2"></label></div></div>'
          + '<p class="sous">' + L.length + ' élève' + (L.length > 1 ? "s" : "") + ' avec une carte pourront répondre. Ouvrir ce sondage ferme celui qui est ouvert, s\'il y en a un.</p>'
          + '<p class="cl-r" id="voErr"></p><button type="button" class="btn p" id="voOk"' + (L.length ? "" : " disabled") + '>Ouvrir le sondage</button>';
        const type = () => z.querySelector('[name="voT"]:checked').value, maj = () => { const op = type() === "op"; z.querySelector("#voOz").hidden = !op; z.querySelector("#voSz").hidden = op; };
        z.querySelectorAll('[name="voT"]').forEach(r => r.onchange = maj);
        const quand = () => { z.querySelector("#voWz").hidden = z.querySelector('[name="voW"]:checked').value !== "plus"; }, dqm = () => { z.querySelector("#voDz").hidden = !z.querySelector("#voDq").checked; };
        z.querySelectorAll('[name="voW"]').forEach(r => r.onchange = quand); z.querySelector("#voDq").onchange = dqm;
        { const dm = new Date(); dm.setDate(dm.getDate() + 1); z.querySelector("#voD1").value = isoLocal(dm).slice(0, 10); dm.setHours(8, 0, 0, 0); z.querySelector("#voW").value = isoLocal(dm); }
        z.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { const m = MODELES[+b.dataset.m]; z.querySelector("#voQ").value = m[1] === "el" ? "Élève du mois · " + nomMois(mois) : m[0];
          z.querySelector('[name="voT"][value="' + m[1] + '"]').checked = true; z.querySelector("#voO").value = m[2];
          const x = m[3] || {}; z.querySelector("#voN").value = x.n || ""; if (x.q) z.querySelector("#voQ").value = x.q;
          z.querySelector('[name="voW"][value="' + (x.demain ? "plus" : "now") + '"]').checked = true;
          z.querySelector("#voDq").checked = !!x.dq; if (x.dq) z.querySelector("#voDqT").value = x.dq; if (x.dmax) z.querySelector("#voD2").value = new Date().getFullYear() + "-" + x.dmax;
          maj(); quand(); dqm(); });
        z.querySelector("#voOk").onclick = async () => { const x = z.querySelector("#voOk"), err = z.querySelector("#voErr"), t = type(), q = z.querySelector("#voQ").value.trim().slice(0, 160);
          const o = z.querySelector("#voO").value.split("\n").map(s => s.trim().slice(0, 60)).filter(Boolean);
          if (!q) { err.textContent = "Écris la question."; return; } if (t === "op" && (o.length < 2 || o.length > 8)) { err.textContent = "Écris de 2 à 8 choix, un par ligne."; return; }
          x.disabled = true; x.textContent = "Ouverture…"; err.textContent = "";
          try { let data; if (t === "el") data = Object.assign(await chiffrerVote(L), { t, q, s:z.querySelector("#voS").checked });
              else { const c = {}; L.forEach(e => c[e.c] = 1); data = { t, q, o, c }; }
            const n = z.querySelector("#voN").value.trim().slice(0, 300); if (n) data.n = n;
            if (z.querySelector('[name="voW"]:checked').value === "plus"){ const w = z.querySelector("#voW").value; if (!w) throw new Error("Choisis la date d'ouverture."); data.d = new Date(w).toISOString(); }
            if (z.querySelector("#voDq").checked){ data.dq = z.querySelector("#voDqT").value.trim().slice(0, 100) || "Suggère une date"; const d1 = z.querySelector("#voD1").value, d2 = z.querySelector("#voD2").value; if (d1) data.dmin = d1; if (d2) data.dmax = d2; if (d1 && d2 && d2 < d1) throw new Error("La 2e date doit être après la 1re."); }
            const id = t === "el" ? mois : "s" + Date.now().toString(36);
            const r = await rpcV("vote_ouvrir", Object.assign(J(), { p_mois:id, p_data:data })); if (!r.ok) throw new Error(r.err === "cle" ? "Clé d'enseignant refusée." : "Le serveur a refusé ce sondage (mise à jour du serveur à faire ?).");
            choisi = id; vue = "res"; dessiner(); }
          catch(e){ x.disabled = false; x.textContent = "Réessayer"; err.textContent = e.message; } };
        brancher(); }
      z.innerHTML = vide("Lecture…"); dessiner(); minuterie = setInterval(() => { if (vue === "res") dessiner(); }, 15000);
    });
  }
  async function menage(){
    await locaux(); const L = locMenage(), peut = admin() && window.ADMIN_PLUS && ADMIN_PLUS.ici;
    tiroir("Ménage de la semaine", (z, fermer) => {
      z.innerHTML = (L.length ? L.map(l => { const R = rotation(l.menage);
          return '<div class="cl-men"><p class="sous"><b>' + esc(l.nom) + '</b> · semaine du ' + esc(lundi(new Date()).toLocaleDateString("fr-CA", { day:"numeric", month:"long" })) + ' · semaine ' + R.pos + ' sur ' + R.slots + ' de la rotation · ' + pl(R.eq, "équipe") + ', ' + pl(R.n, "tâche") + '. Chaque lundi, chaque équipe passe à la tâche suivante.</p><div class="cl-rot">'
            + l.menage.taches.map((t, s) => { const e = R.equipe(s); return '<div class="cl-rl"><span class="cl-req' + (e ? "" : " v") + '">' + (e ? "É" + e : "—") + '</span><span><b>' + esc(t.t) + '</b><small>' + (e ? "Équipe " + e : "Aucune équipe cette semaine") + '</small></span></div>'; }).join("")
            + (R.eq > R.n ? Array.from({ length:R.slots - R.n }, (_, k) => { const e = R.equipe(R.n + k); return e ? '<div class="cl-rl"><span class="cl-req">É' + e + '</span><span><b>Renfort</b><small>Équipe ' + e + '</small></span></div>' : ""; }).join("") : "")
            + '</div></div>'; }).join("") : vide("Aucun local n'a de tâches de ménage pour l'instant."))
        + (peut ? '<div class="cl-act cl-act2 cl-men-m">' + action("menMod", "men", "Locaux et tâches du ménage", "Modifier les tâches, les équipes, le mot de passe") + '</div>' : "");
      const b = z.querySelector('[data-a="menMod"]'); if (b) b.onclick = () => { fermer(); ADMIN_PLUS.ici(Z, "accueil.html?menage=1", "Locaux et tâches du ménage", null, "Gestion de classe"); };
    });
  }
  /* inventaires de coffres à valider (COFFRES.aValider) : carte affichée seulement s'il y en a */
  async function majVal(p){ let n = 0; await null; try { if (window.COFFRES){ await COFFRES.pret({ releve:false }); n = (await COFFRES.aValider()).length; } } catch(e){}
    const c = p && p.querySelector(".cl-val"); if (!c) return; c.hidden = !n; if (n){ const t = c.querySelector(".tx b"); if (t) t.textContent = n + " " + (n > 1 ? "inventaires" : "inventaire") + " à valider"; } }

  /* ---------- Formations (registre du groupe, en natif) ---------- */
  const court = n => String(n || "").replace(/ \(.*\)$/, "");
  function pFormations(){
    const p = panneau("formations"); if (!p) return;
    /* 30 nov. : « Formations du registre » (liste des outils et machines à signer, pour tous les groupes) venait de Classe et atelier (retirée) */
    const liste = admin() && window.ADMIN_PLUS && ADMIN_PLUS.ici ? '<div class="cl-act cl-act2 cl-fo-l">' + action("listeFo", "fo", "Liste des formations", "Outils et machines à signer, pour tous les groupes") + '</div>' : "";
    if (!G){ poser(p, vide("Choisis un groupe.") + liste); return; }
    if (!REG){ poser(p, vide("Chargement du registre…") + liste); return; }
    const O = REG.outils, E = REG.eleves;
    if (!O.length){ poser(p, vide("Aucune formation pour l'instant." + (liste ? " Touche « Liste des formations » pour en ajouter." : "")) + liste); return; }
    const tot = O.length * E.length, sg = E.reduce((s, e) => s + O.filter(o => e.f[o.id].etat === "forme").length, 0), D = [];
    E.forEach(e => O.forEach(o => { if (e.f[o.id].etat === "demo") D.push([e, o]); }));
    const html = '<div class="cl-tuiles cl-t3"><div class="ad-carte cl-tu cl-tu-f" style="--i:0"><span class="cl-tu-h">' + SVG(ICO.fo) + '<small>Formations</small></span><b>' + O.length + '</b><span class="cl-tu-s">outils et machines à signer</span></div>'
      + '<div class="ad-carte cl-tu cl-tu-f" style="--i:1"><span class="cl-tu-h"><small>Signées</small></span><b>' + (tot ? Math.round(sg / tot * 100) : 0) + ' %</b><span class="cl-tu-s">' + sg + ' sur ' + tot + '</span><span class="cl-pil"><i style="--p:' + (tot ? (sg / tot).toFixed(3) : 0) + '"></i></span></div>'
      + '<div class="ad-carte cl-tu cl-tu-f' + (D.length ? " chaud" : "") + '" style="--i:2"><span class="cl-tu-h"><small>Démonstrations à faire</small></span><b>' + D.length + '</b><span class="cl-tu-s">' + (D.length ? "L'élève montre qu'il sait faire" : "Rien en attente") + '</span></div></div>'
      + (D.length ? '<div class="ad-carte cl-afaire"><h3>À valider devant toi</h3>' + D.map(([e, o]) => '<button type="button" class="cl-af" data-fo="' + esc(e.id + "|" + o.id) + '"><b>' + esc(e.p) + '</b><span>' + esc(court(o.nom)) + '</span><em>Démonstration</em>' + SVG(ICO.fl) + '</button>').join("") + '</div>' : "")
      + '<div class="cl-h"><h3>Registre · ' + esc(G) + '</h3><span class="cl-leg"><i class="f"></i>Formé <i class="d"></i>Démonstration à faire <i></i>Pas encore</span></div>'
      + (E.length ? '<div class="cl-fl">' + E.map((e, i) => { const n = O.filter(o => e.f[o.id].etat === "forme").length;
        return '<div class="ad-carte cl-fe" style="--i:' + Math.min(i, 14) + '"><div class="cl-fe-t"><b>' + esc(e.p) + '</b><small>' + n + ' sur ' + O.length + '</small></div><span class="cl-pil cl-fep' + (n === O.length ? " plein" : "") + '" role="progressbar" aria-label="Formations de ' + esc(e.p) + '" aria-valuemin="0" aria-valuemax="' + O.length + '" aria-valuenow="' + n + '"><i style="--p:' + (n / O.length).toFixed(3) + ';--i:' + Math.min(i, 14) + '"></i></span><div class="cl-fc">'
          + O.map(o => { const v = e.f[o.id]; return '<button type="button" class="' + (v.etat === "forme" ? "f" : v.etat === "demo" ? "d" : "") + '" data-fo="' + esc(e.id + "|" + o.id) + '" aria-label="' + esc(e.p + " · " + o.nom + (v.etat === "forme" ? " (formé)" : v.etat === "demo" ? " (démonstration à faire)" : "")) + '"><i></i>' + esc(court(o.nom)) + '</button>'; }).join("") + '</div></div>'; }).join("") + '</div>'
        : vide("Aucun élève dans ce groupe.")) + liste;
    poser(p, html);
  }
  async function formation(eid, oid){
    const e = REG && REG.eleves.find(x => x.id === eid), o = REG && REG.outils.find(x => x.id === oid); if (!e || !o) return; const v = e.f[oid];
    const jour = t => new Date(t).toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" });
    const sig = v.etat ? await CL().signature(eid, oid) : null;
    const svg = s => !s ? "" : '<svg class="cl-sig" viewBox="0 0 300 100" aria-label="Signature de l\'élève"><path d="' + s.map(tr => "M" + tr.map(p => (+p[0] || 0) + " " + (+p[1] || 0)).join("L")).join("") + '"/></svg>';
    tiroir(e.p + " · " + court(o.nom), (z, fermer) => {
      const fin = async (q, t) => { await CL().formation(eid, oid, q); fermer(); REG = await CL().registre(G); dessiner(); toast(t); };
      if (v.etat === "demo"){
        z.innerHTML = '<p class="sous">Théorie signée le ' + jour(v.d) + '. <b>Il reste la démonstration :</b> l\'élève fait ces manipulations devant toi. Coche celles qui sont réussies.</p>' + svg(sig)
          + '<div class="cl-ck cl-dm">' + o.demo.map((x, i) => '<label><input type="checkbox" data-i="' + i + '"><span>' + esc(x) + '</span></label>').join("") + '</div>'
          + '<div class="cl-pied"><button type="button" class="cl-lien rouge" data-ret>Retirer</button><span class="cl-esp"></span><button type="button" class="cl-b" data-x>Plus tard</button><button type="button" class="cl-b prim" data-ok disabled>Compétence démontrée</button></div>';
        const cs = [...z.querySelectorAll(".cl-dm input")], ok = z.querySelector("[data-ok]"); cs.forEach(c => c.onchange = () => ok.disabled = !cs.every(x => x.checked));
        ok.onclick = () => fin("demo", e.p + " est formé : " + court(o.nom));
      } else if (v.etat === "forme"){
        z.innerHTML = '<p class="sous">' + (v.sig ? "Formation théorique signée par l'élève" : "Validé par toi") + " le " + jour(v.d) + (v.sig && v.n ? " (" + v.n + " étapes cochées)" : "") + "." + (v.m && v.sig ? " Compétence démontrée devant toi le " + jour(v.m) + "." : "") + '</p>' + svg(sig)
          + '<div class="cl-pied"><button type="button" class="cl-lien rouge" data-ret>Retirer</button><span class="cl-esp"></span><button type="button" class="cl-b prim" data-x>Fermer</button></div>';
      } else {
        z.innerHTML = '<p class="sous">Pas encore signé. L\'élève scanne le code QR de l\'outil, suit la formation et signe. Tu peux aussi le valider toi-même (sans signature).</p>'
          + '<div class="cl-pied"><span class="cl-esp"></span><button type="button" class="cl-b" data-x>Fermer</button><button type="button" class="cl-b prim" data-val>Valider moi-même</button></div>';
        z.querySelector("[data-val]").onclick = () => fin("valider", court(o.nom) + " validé pour " + e.p);
      }
      z.querySelector("[data-x]").onclick = fermer;
      const r = z.querySelector("[data-ret]"); if (r) r.onclick = ev => confirmer(ev.currentTarget, "Sûr ? Touche encore pour retirer", () => fin("retirer", "Formation retirée"));
    });
  }

  /* ---------- Coffre : le composant de js/coffres-admin.js (CF_ADMIN.monter), par l'API COFFRES ---------- */
  async function coffre(force){
    const p = panneau("coffre"); if (!p) return;
    if (!window.COFFRES || !window.CF_ADMIN){ poser(p, vide("Les coffres n'ont pas pu se charger. Recharge la page.")); return; }
    let z = p.querySelector(":scope>.cl-cf"); if (!z){ p.innerHTML = '<div class="cl-cf">' + vide("Chargement des coffres…") + '</div>'; delete p.dataset.h; z = p.firstChild; }
    await COFFRES.pret({ releve:true }).catch(() => {});
    if (!OFF_CF) OFF_CF = COFFRES.surChangement(r => { if (r === "sauver") return; if (Z && Z.isConnected && ONGLET === "coffre") CF_ADMIN.maj(); });
    let at = ""; try { const A = await COFFRES.ateliers(), L = (grp() || { locaux:[] }).locaux; at = (L.find(l => A.some(a => a.id === l && !a.partage)) || ""); } catch(e){}
    const ong = SOUS || ""; SOUS = ""; adresse();
    CF_ADMIN.monter(z, { toast, racine, at:force || !z.dataset.m ? at : "", ong, maj:() => { if (ONGLET === "coffre") CF_ADMIN.maj(); },
      imprimerQr:(at, ids) => { toast("Préparation du PDF…"); cadreCache("coffres.html?imp=1", w => typeof w.cfImprimerQr === "function" && w.COFFRES === window.COFFRES).then(w => w.cfImprimerQr(at, ids)).catch(() => toast("L'impression n'a pas pu se préparer. Réessaie dans un instant.")); } });
    z.dataset.m = "1";
  }

  /* ---------- chef de groupe : la même section, ouverte seule (pas de panneau d'administration) ---------- */
  function seul(hash){
    if (SEUL && SEUL.isConnected) SEUL.remove();
    SEUL = document.createElement("div"); SEUL.className = "acces-box gestion cl-seul"; SEUL.setAttribute("role", "dialog"); SEUL.setAttribute("aria-label", "Gestion de classe");
    SEUL.innerHTML = '<div class="cl-seul-b"><b>Gestion de classe</b><span>Chef de groupe</span><button type="button" class="ad-tf cl-seul-x" aria-label="Fermer">' + SVG(ICO.x) + '</button></div><div class="ad-scene cl-seul-s"><div class="cl-seul-z"></div></div>';
    document.body.appendChild(SEUL); document.documentElement.classList.add("cl-fige");
    SEUL.querySelector(".cl-seul-x").onclick = () => { SEUL.remove(); SEUL = null; document.documentElement.classList.remove("cl-fige"); };
    if (document.body.classList.contains("clair")) SEUL.classList.add("clair");
    return vue(SEUL.querySelector(".cl-seul-z"), hash, { lim:true });
  }

  return { vue, seul, aller:(k, s) => { if (Z && Z.isConnected) allerOnglet(k, s); }, get onglet(){ return ONGLET; }, get groupe(){ return G; }, choisir, _etat:() => ({ G, ONGLET, ELS, REG, ETAT_C }) };
})();
