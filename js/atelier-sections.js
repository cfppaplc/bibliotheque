/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — atelier-sections.js (29 nov.)
   Gestion d'atelier réorganisée (Jeremy : « je trouve juste ça bizarre comment Gestion d'atelier est fait », « on ne sait pas où est quoi »,
   « c'est comme une autre page qui s'ouvre ») : même logique que l'Administration et le Portail.
   - en haut : vue d'ensemble du groupe choisi (sélecteur de groupe, chiffres clés, À faire);
   - puis 4 sections : Élèves, Formations, Coffres, Groupe (réglages du groupe, administrateur ou chef de groupe);
     ordinateur : onglets collés sous la barre du haut; cellulaire : barre d'onglets en bas (pastille qui glisse, transform seulement);
   - Formations et Coffres (cadres) prennent la hauteur de leur contenu : une seule zone de défilement (la page);
   - fiche de l'élève (DOSSIER_EL) en tiroir à droite (ordinateur) ou en feuille qui monte (cellulaire), liste visible derrière;
     ouverture et fermeture animées; Échap, retour du navigateur, toucher le voile ou glisser vers le bas = fermer.
   Aucune fonction retirée : les boutons d'origine (mêmes id, mêmes gestionnaires) sont seulement déplacés.
   Seulement avec la coquille (html.mc, page ouverte seule) : ancienne présentation (mpCoquille = "0") et cadre de l'Administration inchangés.
   Adresse : #eleves, #formations, #coffres, #groupe (section), #eleve-<id> (fiche). Styles : css/atelier-sections.css. */
(function(){
  "use strict";
  if (!/outils-atelier/.test(location.pathname)) return;
  const H = document.documentElement, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const leger = () => !!(document.body && document.body.classList.contains("leger"));
  const cell = () => matchMedia("(max-width:700px)").matches;
  const SEC = { el:"eleves", fo:"formations", co:"coffres", gr:"groupe" }, DEPUIS = Object.fromEntries(Object.entries(SEC).map(([k, v]) => [v, k]));
  const ICO = {
    el:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.2c2.4-.3 4.2 1.2 4.7 4"/>',
    fo:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 11l2 2 4-4M9 17h6"/>',
    co:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M11 12v2h2v-2"/>',
    gr:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    pl:'<rect x="3" y="4" width="7" height="7" rx="2"/><rect x="14" y="4" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M17.5 14v7M14 17.5h7"/>',
    loc:'<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>',
    ens:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',
    nv:'<path d="M12 5v14M5 12h14"/>',
    eff:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    aide:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7M12 17.2v.1"/>',
    fl:'<path d="m9 6 6 6-6 6"/>' };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
  let fait = false;
  /* Administration → Comptes → Gestion de classe (cadre ?gestion=1) : seulement le dossier de l'élève en tiroir / feuille du bas */
  const ADMIN_GR = (() => { try { for (let w = window; ; w = w.parent){ if (/[?&]gestion=1/.test(w.location.search)) return true; if (w === w.parent) return false; } } catch(e){ return false; } })();
  if (ADMIN_GR){ const go = () => { if (!$("#fiche")) return; H.classList.add("ga-tir"); tiroir(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go(); return; }
  if (window !== window.top) return;

  function preparer(){
    if (fait || !H.classList.contains("mc") || H.classList.contains("admin-gr") || !window.GA || !document.body) return;
    const main = $("main"), bar = $(".ga-bar"), ong = $(".ga-ong"), hero = $(".ga-hero"); if (!main || !bar || !ong || !hero) return;
    fait = true; H.classList.add("ga-sx");

    /* ----- en-tête : le choix du groupe (étiquette claire) et l'aide « ? » à droite du titre ----- */
    bar.classList.add("gs-grp"); bar.insertAdjacentHTML("afterbegin", `<span class="mc-etiq gs-etiq">Groupe</span>`);
    const q = $("#gaQ"); hero.append(bar); if (q) hero.append(q);

    /* ----- vue d'ensemble du groupe ----- */
    const tdb = document.createElement("section"); tdb.className = "gs-tdb"; tdb.setAttribute("aria-label", "Vue d'ensemble du groupe");
    tdb.innerHTML = `<div class="gs-tuiles"></div><div class="gs-af mc-carte"><div class="gs-af-t"><span class="mc-etiq">À faire</span></div></div>`;
    hero.after(tdb); $(".gs-af", tdb).append($("#afaire"));

    /* ----- sections : barre d'onglets (collée en haut à l'ordinateur, en bas au cellulaire) ----- */
    const nav = document.createElement("nav"); nav.className = "gs-nav"; nav.setAttribute("aria-label", "Sections de la Gestion d'atelier");
    tdb.after(nav); nav.append(ong); ong.removeAttribute("role");
    const LIB = { el:"Élèves", fo:"Formations", co:"Coffres", gr:"Groupe" };
    ong.insertAdjacentHTML("beforeend", `<button data-t="gr"${localStorage.getItem("gaAdm") === "1" ? "" : " hidden"}>Groupe</button>`);   /* dernier état connu : la barre ne saute pas quand les droits arrivent */
    $$(":scope>button", ong).forEach(b => { const t = b.dataset.t, n = b.querySelector("b"); b.innerHTML = svg(t) + `<span class="ga-lib">${LIB[t]}</span>`; if (n) b.append(n); b.onclick = () => GA.onglet(t); });

    /* ----- section Groupe : les boutons des « Réglages du groupe » (mêmes id) en cartes ----- */
    const gr = document.createElement("section"); gr.className = "ga-t"; gr.id = "t-gr"; gr.hidden = true;
    gr.innerHTML = `<p class="gs-intro">Réglages du groupe <b class="gs-gnom"></b> : équipes, locaux et enseignants.</p><div class="gs-cartes"></div><p class="gs-intro gs-zd">Fin d'année</p><div class="gs-cartes gs-danger"></div>`;
    $("#t-co").after(gr);
    const carte = (id, ico, cont) => { const b = $(id); if (!b) return; const c = document.createElement("div"); c.className = "gs-c"; c.dataset.ico = ico;
      c.innerHTML = `<span class="gs-ci">${svg(ico)}</span><span class="gs-cf">${svg("fl")}</span>`; c.insertBefore(b, c.lastChild); (cont || $(".gs-cartes", gr)).append(c); };
    carte("#mPl", "pl"); carte("#peLoc", "loc"); carte("#peShare", "ens");
    const nv = $("#gaGrpN"); if (nv){ nv.innerHTML = `<b>Nouveau groupe</b><small>Créer un groupe et ajouter ses élèves</small>`; carte("#gaGrpN", "nv"); }
    carte("#mEff", "eff", $(".gs-danger", gr));
    $("#mPl").addEventListener("click", () => { GA.onglet("el"); allerSections(); });
    /* placement des équipes : la bannière va dans la section Élèves */
    const ban = $("#plBan"); if (ban) $("#t-el").prepend(ban);

    /* ----- vue d'ensemble : dessinée à chaque mise à jour de la page ----- */
    document.addEventListener("ga:dessin", majTdb); document.addEventListener("ga:onglet", e => apresOnglet(e.detail));
    $("#peG").addEventListener("change", majTdb);
    tdb.addEventListener("click", e => { const t = e.target.closest("[data-va]"); if (!t) return; GA.onglet(t.dataset.va); allerSections(); });
    $("#afaire").addEventListener("click", e => { if (e.target.closest("[data-o]")) allerSections(); });

    /* aide : décrit la nouvelle organisation */
    const aide = $("#gaAide"); if (aide) aide.innerHTML = `<h3>Gestion d'atelier</h3>
      <p>En haut : le <b>groupe</b> choisi, ses chiffres (élèves, formations, coffres) et <b>À faire</b>. Touche une ligne pour aller au bon endroit.</p>
      <p><b>Élèves</b> : chaque élève, ses formations et son coffre. Touche un élève pour ouvrir son dossier.</p>
      <p><b>Formations</b> : les codes QR des outils, les signatures et les démonstrations à faire.</p>
      <p><b>Coffres</b> : l'état de chaque coffre, ce qui manque et qui l'avait juste avant.</p>
      <p><b>Groupe</b> (administrateur ou chef de groupe) : placer les équipes (l'équipe 3 a le coffre 3 du local du groupe, comme au ménage; changer un élève d'équipe fait refaire l'inventaire du coffre), les locaux (fin de session : décoche le local, chaque équipe remet son coffre), les enseignants du groupe, un nouveau groupe et, en fin d'année, effacer le groupe.</p>
      <p>Tout se met à jour seul quand un élève signe ou scanne un coffre.</p><button onclick="this.parentNode.close()">Compris</button>`;
    cadres(); tiroir();
    /* adresse : section (#eleves…) ou fiche d'un élève (#eleve-<id>) */
    const h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^eleve-(.+)$/);
    if (DEPUIS[h]) GA.onglet(DEPUIS[h]);
    else { let t = localStorage.getItem("gestionOnglet") || "el"; GA.onglet(t); }
    if (m){ const essai = (n) => { if ($(`[data-el="${CSS.escape(m[1])}"]`)) GA.fiche(m[1]); else if (n < 40) setTimeout(() => essai(n + 1), 250); }; essai(0); }
    addEventListener("hashchange", () => { const k = DEPUIS[location.hash.slice(1)]; if (k) GA.onglet(k); });
    majTdb(); requestAnimationFrame(() => H.classList.add("ga-sx-pret"));
  }

  /* haut de la section choisie : ordinateur = onglets collés en haut; cellulaire = début de la section, sous la barre du haut */
  function cible(){ const n = $(".gs-nav"), s = $$(".ga-t").find(x => !x.hidden); if (!n || !s) return 0;
    return Math.max(0, Math.round(cell() ? s.getBoundingClientRect().top + scrollY - 84 : n.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(n).top || 0) - 2)); }
  /* depuis la vue d'ensemble (tuile, À faire, Placer les équipes) : la page glisse jusqu'à la section */
  function allerSections(){ requestAnimationFrame(() => scrollTo({ top:cible(), behavior:leger() ? "auto" : "smooth" })); }

  let derOng = null;
  function apresOnglet(t){
    if (!fait) return;
    if (SEC[t]) { const u = location.pathname + location.search + "#" + SEC[t]; if (location.hash !== "#" + SEC[t] && !/^#eleve-/.test(location.hash)) history.replaceState(history.state, "", u); }
    /* changement d'onglet : la nouvelle section commence en haut de l'écran (cellulaire : sous la vue d'ensemble, qu'on retrouve en remontant) */
    if (derOng && derOng !== t){ const y = cible(); if (cell() || scrollY > y) scrollTo({ top:y }); }
    derOng = t; setTimeout(cadreTaille, 30);
  }

  function nb(n){ return String(n); }
  function tuile(k, va, titre, n, suite, sous, extra){
    return `<button type="button" class="gs-tu mc-carte" data-tu="${k}" data-va="${va}"><span class="gs-tu-h">${svg(va)}<small>${esc(titre)}</small></span><b><span data-n>${esc(n)}</span>${suite ? `<em>${esc(suite)}</em>` : ""}</b><span class="gs-tu-s">${sous}</span>${extra || ""}</button>`; }
  function majTdb(){
    if (!fait || !window.GA) return; const R = GA.resume(), tdb = $(".gs-tdb"); if (!tdb) return;
    const adm = GA.ADM(); H.classList.toggle("ga-adm", adm);
    if (GA.droitsConnus && GA.droitsConnus()) try { localStorage.setItem("gaAdm", adm ? "1" : "0"); } catch(e){}
    const connus = !GA.droitsConnus || GA.droitsConnus(), bg = $('.ga-ong [data-t="gr"]'); if (bg && connus && bg.hidden === adm){ bg.hidden = !adm; if (!adm && !$("#t-gr").hidden) GA.onglet("el"); }
    const gn = $(".gs-gnom"); if (gn) gn.textContent = R.g || "";
    const pct = R.possibles ? Math.round(R.signe * 100 / R.possibles) : 0;
    const eqTxt = R.equipes.length ? `${R.equipes.length} équipe${R.equipes.length > 1 ? "s" : ""}${R.sansEq && R.avecCoffres ? ` · ${R.sansEq} sans équipe` : ""}` : "Aucune équipe";
    const html = [
      tuile("el", "el", "Élèves", nb(R.eleves), "", esc(R.eleves ? eqTxt : "Aucun élève dans ce groupe")),
      tuile("fo", "fo", "Formations", nb(R.signe), " sur " + R.possibles + " signées", R.demos ? `<span class="gs-acc">${R.demos} démonstration${R.demos > 1 ? "s" : ""} à faire</span>` : esc(R.possibles ? pct + " % du groupe" : R.outils + " outils au registre"),
        `<span class="gs-barre" aria-hidden="true"><i style="transform:scaleX(${pct / 100})"></i></span>`),
      R.avecCoffres ? tuile("co", "co", "Coffres", nb(R.complets), " sur " + R.coffres + " complets",
        R.manque || R.attente ? `<span class="gs-rouge">${[R.manque ? R.manque + " avec un manque" : "", R.attente ? R.attente + " en changement d'équipe" : ""].filter(Boolean).join(" · ")}</span>` : "Rien ne manque",
        `<span class="gs-pts" aria-hidden="true">${R.equipes.flatMap(e => e.cf).map(c => `<i class="${c}"></i>`).join("")}</span>`)
      : tuile("co", "co", "Coffres", "–", "", "Formations seulement (aucun local avec des coffres)") ].join("");
    const T = $(".gs-tuiles", tdb);
    if (T.dataset.h !== html){
      const avant = $$("[data-tu] [data-n]", T).map(x => x.textContent); T.dataset.h = html; T.innerHTML = html;
      if (window.mpPremium && mpPremium.rouler) $$("[data-tu] [data-n]", T).forEach((x, i) => { const v = parseInt(x.textContent, 10), a = parseInt(avant[i], 10);
        if (!isNaN(v) && !isNaN(a) && v !== a) mpPremium.rouler(x, v, { de:a }); }); }
    const coT = $('[data-tu="co"]', T); if (coT) coT.hidden = !R.avecCoffres && !adm;
    const af = $(".gs-af"); if (af) af.classList.toggle("gs-ok", !R.afaire);
  }

  /* ----- Formations et Coffres : le cadre prend la hauteur de son contenu (pas de zone qui défile dans la page) ----- */
  const CSS_CADRE = `html.gsx,html.gsx body{overflow:hidden!important;height:auto!important}
    html.gsx .ov{position:absolute!important;inset:auto!important;left:0!important;right:0!important;top:var(--gs-vt,0px)!important;height:var(--gs-vh,100vh)!important}
    html.gsx .ov .bx{max-height:calc(var(--gs-vh,100vh) - 32px);overflow:auto;overscroll-behavior:contain}
    html.gsx .toast{position:absolute!important;bottom:auto!important;top:calc(var(--gs-vt,0px) + var(--gs-vh,100vh) - 76px)!important}`;
  function cadres(){
    $$("#fFo,#fCo").forEach(f => { const prep = () => { try { const d = f.contentDocument; if (!d || !d.body || d.readyState === "loading" || d.getElementById("gsCadre")) return;   /* cadre pas encore chargé : on attend « load » */
        const st = d.createElement("style"); st.id = "gsCadre"; st.textContent = CSS_CADRE; (d.head || d.documentElement).append(st); d.documentElement.classList.add("gsx");
        const w = f.contentWindow, ro = new w.ResizeObserver(() => cadreTaille()); ro.observe(d.body || d.documentElement); const m = d.querySelector("main"); if (m) ro.observe(m);
        new w.MutationObserver(() => { cadreTaille(); verrou(); }).observe(d.body, { attributes:true, subtree:true, attributeFilter:["hidden", "class", "style"], childList:true });
      } catch(e){} cadreTaille(); };
      f.addEventListener("load", prep); prep(); });
    addEventListener("scroll", vue, { passive:true }); addEventListener("resize", () => { cadreTaille(); vue(); });
  }
  function hauteur(f){ try { const d = f.contentDocument, m = d && d.querySelector("main"); if (!m) return 0; const s = getComputedStyle(m);
    return Math.ceil(m.offsetTop + m.offsetHeight + parseFloat(s.marginBottom || 0)) + 8; } catch(e){ return 0; } }
  function cadreTaille(){ $$("#fFo,#fCo").forEach(f => { const h = Math.max(cell() ? 360 : 420, hauteur(f)); if (Math.abs((parseFloat(f.style.height) || 0) - h) > 2) f.style.height = h + "px"; }); vue(); }
  /* fenêtres du registre et des coffres : centrées dans la partie visible de l'écran */
  function vue(){ $$("#fFo,#fCo").forEach(f => { if (f.closest(".ga-t").hidden) return; try { const r = f.getBoundingClientRect(), d = f.contentDocument.documentElement;
      if (f.classList.contains("gs-plein")){ d.style.setProperty("--gs-vt", d.scrollTop + "px"); d.style.setProperty("--gs-vh", innerHeight + "px"); return; }
      const bas = cell() ? (innerHeight - ($(".gs-nav") ? $(".gs-nav").getBoundingClientRect().top : innerHeight)) : 0, haut = Math.max(0, r.top) , vt = Math.max(0, -r.top);
      d.style.setProperty("--gs-vt", vt + "px"); d.style.setProperty("--gs-vh", Math.max(240, Math.min(innerHeight - bas, r.bottom) - haut) + "px"); } catch(e){} }); }
  /* une fenêtre ouverte dans un cadre (Codes des élèves, signature, inventaire…) : le cadre passe par-dessus tout l'écran le temps de la fenêtre
     (sinon elle serait coupée sous le bas de l'écran); la page ne défile pas derrière */
  function verrou(){ let ouv = false; $$("#fFo,#fCo").forEach(f => { let o = false; try { const d = f.contentDocument;
      o = !f.closest(".ga-t").hidden && [...d.querySelectorAll(".ov")].some(x => !x.hidden && getComputedStyle(x).display !== "none");
      if (o && !f.classList.contains("gs-plein")){ const r = f.getBoundingClientRect(); f.classList.add("gs-plein"); d.documentElement.scrollTop = Math.max(0, -r.top); }
      else if (!o && f.classList.contains("gs-plein")){ f.classList.remove("gs-plein"); d.documentElement.scrollTop = 0; }
    } catch(e){} if (o) ouv = true; });
    H.classList.toggle("gs-fige", ouv); vue(); }

  /* ----- fiche de l'élève : tiroir (ordinateur) ou feuille du bas (cellulaire) ----- */
  function tiroir(){
    const dlg = $("#fiche"); if (!dlg) return; dlg.classList.add("gs-tiroir");
    const fermer0 = HTMLDialogElement.prototype.close; let sortie = 0, viaRetour = false, pousse = false;
    dlg.close = function(v){
      if (!this.open) return; if (this.classList.contains("gs-sort")) return;
      if (leger() || !this.animate){ fermer0.call(this, v); return; }
      this.classList.add("gs-sort"); this.style.transform = "";
      const fin = () => { clearTimeout(sortie); this.removeEventListener("animationend", fin); if (!this.classList.contains("gs-sort")) return; this.classList.remove("gs-sort"); fermer0.call(this, v); };
      this.addEventListener("animationend", fin); sortie = setTimeout(fin, 420); };
    dlg.addEventListener("cancel", e => { e.preventDefault(); dlg.close(); });
    /* toucher le voile (hors du tiroir) = fermer */
    dlg.addEventListener("click", e => { if (e.target !== dlg) return; const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); });
    /* retour du navigateur = fermer la fiche (sans quitter la page) */
    new MutationObserver(() => { if (dlg.open && !dlg.dataset.gsF){   /* le tiroir prend le focus (pas de contour sur le premier bouton) */ dlg.dataset.gsF = "1"; dlg.tabIndex = -1; try { dlg.focus({ preventScroll:true }); } catch(e){} }
      if (!dlg.open) delete dlg.dataset.gsF;
      if (dlg.open && !pousse){ pousse = true; try { history.pushState({ gaFiche:1 }, "", location.href); } catch(e){} } })
      .observe(dlg, { attributes:true, attributeFilter:["open"] });
    addEventListener("popstate", () => { if (pousse){ pousse = false; if (dlg.open){ viaRetour = true; dlg.close(); } } });
    dlg.addEventListener("close", () => { if (pousse && !viaRetour){ pousse = false; try { if (history.state && history.state.gaFiche) history.back(); } catch(e){} } viaRetour = false;
      dlg.style.transform = ""; if (/^#eleve-/.test(location.hash)) history.replaceState(history.state, "", location.pathname + location.search + "#eleves"); });
    /* cellulaire : glisser la feuille vers le bas pour la fermer (depuis l'en-tête, ou n'importe où si le contenu est en haut) */
    let y0 = 0, dy = 0, t0 = 0, actif = false;
    dlg.addEventListener("touchstart", e => { if (!cell() || e.touches.length !== 1) return; const b = dlg.querySelector(".de-b,.fi-b"), surTete = !!e.target.closest(".fi-t") || e.touches[0].clientY - dlg.getBoundingClientRect().top < 40;
      if (!surTete && b && b.scrollTop > 0) return; if (e.target.closest("button,a,input,select,textarea,label") && !surTete) return;
      actif = true; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); dlg.classList.add("gs-glisse"); }, { passive:true });
    dlg.addEventListener("touchmove", e => { if (!actif) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 4) { dlg.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); } }, { passive:false });
    const lacher = () => { if (!actif) return; actif = false; dlg.classList.remove("gs-glisse"); const v = dy / Math.max(1, Date.now() - t0);
      if (dy > 120 || (dy > 40 && v > .6)) { dlg.style.setProperty("--gs-dy", dy + "px"); dlg.close(); } else dlg.style.transform = ""; };
    dlg.addEventListener("touchend", lacher); dlg.addEventListener("touchcancel", lacher);
  }

  const essayer = () => { if (!fait) preparer(); };
  new MutationObserver(essayer).observe(H, { attributes:true, attributeFilter:["class"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", essayer); else essayer();
  document.addEventListener("ga:pret", essayer);
  window.mpAtelierSections = { get pret(){ return fait; }, majTdb };
})();
