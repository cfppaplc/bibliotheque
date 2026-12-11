/* © 2026 Jérémy Raymond. Tous droits réservés. */
/* Barre de navigation commune (8 nov., « la barre de navigation présente dans toutes les pages ») : passer d'un outil à l'autre sans revenir à l'accueil.
   Ailleurs que dans la bibliothèque, les liens ouvrent index.html?ouvrir=… (la bibliothèque ouvre l'outil dès que la session est prête). */
window.MP_NAV = [
  ["biblio", "Bibliothèque", '<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'],
  ["plans", "Plans", '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'],
  ["activites", "Formatifs", '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>'],
  ["outils", "Gestion d'atelier", '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'],
  ["labo", "Labo", '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>'],
  ["labo3d", "Labo 3D", '<text x="12" y="17.2" text-anchor="middle" font-size="14.5" font-weight="900" letter-spacing="-0.5" font-family="Arial,Helvetica,sans-serif" fill="currentColor" stroke="none">3D</text>'],   /* 11 déc. (Jeremy : icône « 3D » sur l'accueil du site) */
  ["accueil", "Accueil de classe", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  ["tableau", "Tableau blanc", '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>']];
/* 29 nov. (Jeremy : « on peut la retirer du menu principal, Gestion d'atelier est une fonction admin ») : plus dans la barre, le rail ni le pied de page.
   On y va par Administration → Comptes → Gestion de classe (30 nov. : Classe et atelier retirée), ou par le menu du compte (chefs de groupe, groupes partagés). L'adresse outils-atelier.html reste valide. */
window.MP_NAV_MENU = () => MP_NAV.filter(([k]) => k !== "outils");
window.mpNavHTML = ici => '<nav class="mp-nav" aria-label="Outils">' + MP_NAV_MENU().map(([k, t, d]) => `<a href="${k === "labo" ? "labo.html" : k === "labo3d" ? "labo3d/" : k === "outils" ? "outils-atelier.html" : k === "biblio" ? "./" : "./?ouvrir=" + k}" data-nav="${k}"${k === ici ? ' class="ici" aria-current="page"' : ""}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${t}</a>`).join("") + "</nav>";


/* Pied de page commun (8 nov., piste A choisie par Jeremy) : logo + phrase, colonnes Outils et Aide, bande ©, « Né au Pavillon de l'Avenir ».
   Dans la bibliothèque, les liens ouvrent l'outil sans recharger (index.html les intercepte); ailleurs : index.html?ouvrir=… */
window.mpPiedHTML = () => {
  const outils = MP_NAV_MENU().map(([k, t]) => `<li><a href="${k === "labo" ? "labo.html" : k === "labo3d" ? "labo3d/" : k === "outils" ? "outils-atelier.html" : k === "biblio" ? "./" : "./?ouvrir=" + k}" data-pied="${k}">${t}</a></li>`).join("");
  return '<div class="mp-pied-haut"><div class="mp-pied-marque"><img class="lg-b" src="img/metier-plus-blanc.svg" alt="Métier+"><img class="lg-c" src="img/metier-plus.svg" alt="Métier+">'
    + '<p>La plateforme pédagogique des enseignants en formation professionnelle. Livres animés, plans, formatifs, quiz et simulations.</p></div>'
    + '<div><h4>Outils</h4><ul>' + outils + '</ul></div>'
    + '<div><h4>Aide</h4><ul><li><a href="./?ouvrir=neuf" data-pied="neuf">Quoi de neuf</a></li><li><a href="./?ouvrir=aide" data-pied="aide">Aide</a></li><li><a href="presentation.html">Présentation de Métier+</a></li><li><a href="confidentialite.html">Confidentialité</a></li><li class="mp-pied-acces"><a href="./?ouvrir=compte" data-pied="compte">Demander un accès</a></li></ul></div></div>'
    + '<div class="mp-pied-bas"><span>© 2026 Jérémy Raymond · Tous droits réservés · Réservé aux élèves et enseignants du Pavillon de l\'Avenir</span><span class="mp-pied-pav">Né au Pavillon de l\'Avenir <img src="img/pavillon-avenir.png" alt="Pavillon de l\'Avenir"></span></div>';
};
(function(){
  if (!document.getElementById("mpPiedCss")){ const st = document.createElement("style"); st.id = "mpPiedCss"; st.textContent =
    '.mp-pied{text-align:left!important;padding:0!important;margin-top:40px;border-top:1px solid rgba(128,128,128,.22);background:rgba(128,128,128,.06);font-size:14px;line-height:1.5;color:inherit;opacity:1!important}'
    + '.mp-pied-haut{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:40px;padding:40px 4vw 30px}'
    + '.mp-pied-marque img{height:30px;width:auto;display:block}.mp-pied .lg-c{display:none}body.clair .mp-pied .lg-b,html.clair .mp-pied .lg-b{display:none}body.clair .mp-pied .lg-c,html.clair .mp-pied .lg-c{display:block}'
    + '.mp-pied-marque p{margin:12px 0 0;max-width:340px;opacity:.68}'
    + '.mp-pied h4{margin:0 0 12px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}'
    + '.mp-pied ul{list-style:none;margin:0;padding:0;display:grid;gap:9px}.mp-pied ul a{color:inherit;text-decoration:none;opacity:.85}.mp-pied ul a:hover{opacity:1;color:#EB6A22}'
    + '.mp-pied-bas{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:16px 4vw 22px;border-top:1px solid rgba(128,128,128,.22);font-size:12.5px;opacity:.75}'
    + '.mp-pied-pav{display:flex;align-items:center;gap:10px}.mp-pied-pav img{height:24px;width:auto;background:#fff;border-radius:5px;padding:2px 6px}'
    + 'body.connecte .mp-pied-acces{display:none}'
    + '@media (max-width:760px){.mp-pied-haut{grid-template-columns:1fr 1fr;gap:28px 20px;padding:30px 18px 22px}.mp-pied-marque{grid-column:1/-1}.mp-pied-bas{padding:14px 18px 22px;flex-direction:column;align-items:flex-start}}';
    document.head.append(st); }
  const poser = () => document.querySelectorAll(".droits").forEach(d => { if (d.dataset.pied) return; d.dataset.pied = "1"; d.removeAttribute("style"); d.classList.add("mp-pied"); d.innerHTML = mpPiedHTML(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poser); else poser();
})();
/* Mention « ALPHA » collée au coin du logo Métier+ (8 nov., option A choisie par Jeremy). Pour la retirer : ALPHA = false. */
(function(){
  /* (15 nov.) Étiquette réglée dans Administration → Site (reglages.json : etiquette = "ALPHA" | "BÊTA" | ""); copie locale pour l'affichage immédiat */
  let ET = "ALPHA"; try { const v = localStorage.getItem("mpEtiquette"); if (v !== null) ET = v; } catch(e){}
  const poserEt = v => { document.documentElement.style.setProperty("--mp-et", JSON.stringify(v)); document.documentElement.classList.toggle("sansEt", !v); ET = v; document.querySelectorAll(".mp-alpha i").forEach(i => i.textContent = v); };
  poserEt(ET);
  fetch("reglages.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : null).then(R => { if (!R) return; try { mpForcer(R.forcer); mpAnnonce(R.annonce); } catch(e){}
    /* 28 nov. : version allégée de la coquille forcée pour tous (reglages.allege = "oui" | "non"; absent = automatique) */
    try { if (R.allege === "oui" || R.allege === "non") localStorage.setItem("mpAllege", R.allege); else localStorage.removeItem("mpAllege"); } catch(e){}
    if (R.etiquette === undefined) return; try { localStorage.setItem("mpEtiquette", R.etiquette); } catch(e){} poserEt(R.etiquette); }).catch(() => {});
  /* 25 nov. (Administration → Message et mise à jour) : « Forcer la mise à jour » = reglages.forcer (date). Un appareil qui voit une nouvelle date
     vide sa copie hors ligne et recharge une seule fois; un appareil qui n'avait encore rien noté garde simplement la date. */
  function mpForcer(v){ if (!v) return; let vu = null; try { vu = localStorage.getItem("mpForce"); localStorage.setItem("mpForce", v); } catch(e){ return; }
    if (vu === null || vu === v) return;
    Promise.resolve().then(() => window.caches ? caches.keys().then(k => Promise.all(k.filter(n => n !== "biblio-livres").map(n => caches.delete(n)))) : 0)
      .then(() => navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(L => Promise.all(L.map(r => r.update().catch(() => {})))) : 0)
      .catch(() => {}).then(() => location.reload()); }
  /* 25 nov. : message de l'administrateur à tous les enseignants (reglages.annonce = {id, texte, jusqu}), une fois « Compris » il ne revient plus */
  function mpAnnonce(a){
    if (!a || !a.texte || !a.id) return; let vu = ""; try { if (!localStorage.dernierId) return; vu = localStorage.getItem("mpAnnVue") || ""; } catch(e){ return; }
    if (vu === a.id || (a.jusqu && new Date().toLocaleDateString("en-CA") > a.jusqu)) return;
    if (/accueil|quiz|simulateur|telecommande|loup-garou|ecran/.test(location.pathname) || (window !== window.top && window.name !== "mpCoquille")) return;   /* pas sur les écrans projetés aux élèves */
    const poser = () => { if (document.getElementById("mpAnn")) return; const d = document.createElement("div"); d.id = "mpAnn"; d.setAttribute("role", "status");
      d.innerHTML = '<div><b>Message de l\'administrateur</b><p></p></div><button type="button">Compris</button>'; d.querySelector("p").textContent = a.texte;
      d.querySelector("button").onclick = () => { try { localStorage.setItem("mpAnnVue", a.id); } catch(e){} d.remove(); };
      const css = document.createElement("style"); css.textContent = "#mpAnn{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:100002;width:min(620px,calc(100vw - 24px));display:flex;gap:14px;align-items:center;padding:14px 16px;border-radius:14px;background:#161d2c;color:#eef1f6;border:1px solid rgba(235,106,34,.6);box-shadow:0 12px 32px rgba(0,0,0,.35);font:15px/1.4 system-ui,sans-serif}#mpAnn div{flex:1}#mpAnn b{color:#EB6A22;font-size:.8rem;text-transform:uppercase;letter-spacing:.06em}#mpAnn p{margin:3px 0 0;white-space:pre-line}#mpAnn button{flex:none;min-height:42px;padding:0 18px;border-radius:10px;border:0;background:#EB6A22;color:#fff;font:inherit;font-weight:700;cursor:pointer}html.clair #mpAnn,body.clair #mpAnn{background:#fff;color:#1E2A44}";
      document.head.appendChild(css); document.body.appendChild(d); };
    if (document.body) poser(); else addEventListener("DOMContentLoaded", poser, { once:true }); }
  const st = document.createElement("style");
  st.textContent = ".logo-pav{position:relative}"
    + ".logo-pav::after,.mp-alpha i{content:var(--mp-et,'ALPHA');position:absolute;top:-9px;font:800 9px/1 system-ui,sans-serif;font-style:normal;letter-spacing:.08em;color:#fff;background:#EB6A22;padding:3px 5px 2px;border-radius:5px;pointer-events:none;white-space:nowrap}"
    + ".logo-pav::after{right:-10px}"
    + ".mp-alpha{flex:none;width:0;align-self:center;height:22px;position:relative;overflow:visible!important;min-width:0!important;padding:0!important;border:0!important;background:none!important}.mp-alpha i{right:-6px;top:-10px}"
    + ".reader.wbon .reader-bar>.mp-alpha{order:-2}.reader:not(.wbon) .reader-bar>.mp-alpha{display:none}"
    + "html.sansEt .logo-pav::after,html.sansEt .mp-alpha{display:none!important}"
    + "@media (max-width:640px){.logo-pav::after,.mp-alpha i{font-size:8px;padding:2px 4px 1px;top:-8px}}";
  document.head.append(st);
  const poser = () => document.querySelectorAll(".mp-tete, .pl-top, .act-top, .reader-bar").forEach(bar => {
    if (bar._alpha || bar.querySelector(":scope>.mp-alpha")) { bar._alpha = 1; return; }
    const imgs = [...bar.children].filter(e => e.tagName === "IMG" && /metier-plus/.test(e.getAttribute("src") || ""));
    if (!imgs.length) return;
    const g = parseFloat(getComputedStyle(bar).columnGap) || 0;   // l'espace ajouté par la pastille est repris : rien ne bouge
    const s = document.createElement("span"); s.className = "mp-alpha"; s.style.marginLeft = (-g) + "px"; s.innerHTML = "<i></i>"; s.firstChild.textContent = ET; s.setAttribute("aria-hidden", "true");
    const o = getComputedStyle(imgs[imgs.length - 1]).order; if (!bar.classList.contains("reader-bar") && o !== "0") s.style.order = o;   // logo placé en tête par « order »
    imgs[imgs.length - 1].after(s);
  });
  let f = 0; const plus_tard = () => { if (!f) f = requestAnimationFrame(() => { f = 0; poser(); }); };
  /* 17 nov. (journal du TNI : « go » = 455 ms au chargement) : posé après le chargement, quand la page est déjà affichée */
  const go = () => { plus_tard(); new MutationObserver(plus_tard).observe(document.body, { childList:true, subtree:true }); };
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once:true });
})();

/* Lien « Signaler un problème » du pied de page : ouvre la fenêtre sur place (signaler.js) au lieu de changer de page */
document.addEventListener("click", function(e){ var a = e.target.closest && e.target.closest('a[data-pied="signal"]'); if (!a || !window.mpSignaler) return; e.preventDefault(); e.stopPropagation(); window.mpSignaler(); }, true);

/* Barre trop pleine (15 nov., « un … serait envisageable ») : les derniers liens qui ne tiennent pas passent dans un menu « … » */
(function(){
  const css = document.createElement("style");
  css.textContent = `.mp-nav .mp-plus{display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:32px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:18px;font-weight:700;letter-spacing:1px;cursor:pointer;opacity:.78;padding:0 8px}
.mp-nav .mp-plus:hover,.mp-nav .mp-plus.on{opacity:1;background:rgba(128,128,128,.14)}.mp-nav .mp-plus.ici{opacity:1;color:#EB6A22;background:rgba(235,106,34,.16)}
.mp-plusM{position:fixed;z-index:100001;min-width:200px;padding:6px;border-radius:12px;background:#161d2c;color:#eef1f6;box-shadow:0 12px 32px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.1)}
html.clair .mp-plusM,body.clair .mp-plusM{background:#fff;color:#1E2A44;border-color:#E5DAC6}
.mp-plusM a{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;color:inherit;text-decoration:none;font-size:14px;font-weight:600}
.mp-plusM a:hover{background:rgba(128,128,128,.14)}.mp-plusM a.ici{color:#EB6A22}`;
  document.head.appendChild(css);
  let menu = null; const fermer = () => { if (menu){ menu.remove(); menu = null; document.querySelectorAll(".mp-plus.on").forEach(b => b.classList.remove("on")); } };
  function plier(nav){
    nav.querySelectorAll(":scope > a").forEach(a => a.style.removeProperty("display")); const b0 = nav.querySelector(".mp-plus"); if (b0) b0.remove();
    if (!nav.offsetParent) return;
    const n0 = nav.getBoundingClientRect(), pr = nav.parentElement.getBoundingClientRect();
    let lim = pr.right - (parseFloat(getComputedStyle(nav.parentElement).paddingRight) || 0);
    let lim0 = lim; [...nav.parentElement.children].forEach(s => { if (s === nav || s.classList.contains("mp-esp") || !s.offsetParent) return; const r = s.getBoundingClientRect(), w = Math.max(r.width, s.scrollWidth); if (w && r.left > n0.left + 20){ lim0 -= w + 10; lim = Math.min(lim, r.left - 10); } }); lim = Math.min(lim, lim0);
    if (nav.getBoundingClientRect().right <= lim) return;
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "mp-plus"; btn.textContent = "…"; btn.title = "Plus d'outils"; btn.setAttribute("aria-label", "Plus d'outils"); nav.appendChild(btn);
    /* 17 nov. : toutes les mesures d'abord, puis on cache (avant : une mise en page par lien) */
    const liens = [...nav.querySelectorAll(":scope > a")].reverse(), caches = [];
    let trop = nav.getBoundingClientRect().right - lim; const larg = liens.map(a => a.getBoundingClientRect().width + (parseFloat(getComputedStyle(nav).columnGap) || 0));
    for (let i = 0; i < liens.length && trop > 0; i++){ trop -= larg[i]; caches.unshift(liens[i]); }
    caches.forEach(a => a.style.setProperty("display", "none", "important"));
    if (caches.some(a => a.classList.contains("ici"))) btn.classList.add("ici");
    btn.onclick = e => { e.preventDefault(); e.stopPropagation(); if (menu){ fermer(); return; }
      menu = document.createElement("div"); menu.className = "mp-plusM";
      caches.forEach(a => { const c = a.cloneNode(true); c.style.removeProperty("display"); c.onclick = ev => { ev.preventDefault(); fermer(); a.click(); }; menu.appendChild(c); });
      document.body.appendChild(menu); const r = btn.getBoundingClientRect();
      menu.style.top = (r.bottom + 6) + "px"; menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)) + "px"; btn.classList.add("on"); };
  }
  /* 25 nov. (journal du TNI : 649 ms dans la bibliothèque) : refait seulement quand la place de la barre change vraiment
     (ResizeObserver, lu après la mise en page) ou quand une barre apparaît; plus à chaque changement de classe de la page */
  const navs = document.getElementsByClassName("mp-nav"), vues = new WeakSet(), larg0 = new WeakMap();
  let cle0 = ""; const tout = (force) => { if (menu) return; const cle = innerWidth + "|" + navs.length + "|" + [...navs].map(n => larg0.get(n.parentElement) || 0).join(","); if (force !== true && cle === cle0) return; cle0 = cle; [...navs].forEach(plier); };
  let p = 0; const bientot = () => { cancelAnimationFrame(p); p = requestAnimationFrame(tout); };
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(es => { let ch = false; es.forEach(e => { const w = Math.round(e.contentRect.width); if (larg0.get(e.target) !== w){ larg0.set(e.target, w); ch = true; } }); if (ch) bientot(); }) : null;
  const suivre = () => { [...navs].forEach(n => { const par = n.parentElement; if (par && !vues.has(par)){ vues.add(par); if (ro) ro.observe(par); } }); };
  addEventListener("resize", () => { fermer(); bientot(); }); document.addEventListener("click", e => { if (menu && !menu.contains(e.target)) fermer(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
  const go = () => { suivre(); bientot();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { cle0 = ""; bientot(); });   /* polices arrivées = largeurs changées */
    let nb = navs.length; new MutationObserver(() => { if (navs.length !== nb){ nb = navs.length; suivre(); bientot(); } }).observe(document.body, { childList:true, subtree:true });
    if (!ro) new MutationObserver(() => bientot()).observe(document.documentElement, { attributes:true, attributeFilter:["class"] }); };
  window.mpNavPlier = () => { cancelAnimationFrame(p); p = requestAnimationFrame(() => tout(true)); };
})();

/* 15 nov. (Jeremy : « Gestion d'atelier devrait seulement être affiché si tu as un groupe partagé avec toi ») :
   le lien est montré à l'administrateur et aux enseignants à qui un groupe est partagé (rangée publique du registre).
   Résultat gardé dans localStorage.gaVisible ("1"/"0"), revérifié au plus aux 10 min. Inconnu = caché. */
(() => {
  const H = document.documentElement, ici = /outils-atelier|passeport|coffres/.test(location.pathname);
  if (!document.getElementById("gaCss")) { const st = document.createElement("style"); st.id = "gaCss";
    st.textContent = '[data-nav="outils"]:not([data-plus]),[data-pied="outils"]{display:none!important}'; document.head.appendChild(st); }   /* 29 nov. : retirée du menu principal pour tous (html.sansGA = pas de permission : sert au menu du compte) */
  const vis = v => { H.classList.toggle("sansGA", !v && !ici); if (window.mpNavPlier) try { window.mpNavPlier(); } catch(e) {} };
  /* 15 nov. (« mon compte admin ne voit plus Gestion d'atelier ») : le compte est lu dans la session de la bibliothèque
     (IndexedDB « acces »), pas seulement dans dernierId (absent si la connexion date d'avant le 8 nov.) */
  let c = null; try { c = JSON.parse(localStorage.getItem("gaVisible") || "null"); } catch(e) {}
  vis(!!(c && c.v));
  const session = () => new Promise(ok => { try { const r = indexedDB.open("acces", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onerror = () => ok("");
    r.onsuccess = () => { try { const t = r.result.transaction("s").objectStore("s").get("session"); t.onsuccess = () => ok((t.result && t.result.id) || ""); t.onerror = () => ok(""); } catch(e) { ok(""); } };
  } catch(e) { ok(""); } });
  (async () => { let moi = await session(); if (!moi) try { if (localStorage.getItem("etaitConnecte")) moi = localStorage.getItem("dernierId") || ""; } catch(e) {}
  if (!moi) { vis(false); return; }
  vis(!!(c && c.id === moi && c.v));
  if (c && c.id === moi && Date.now() - c.t < 600000) return;
  const API = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/coffre_lire", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const hache = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
  (async () => { try {
    const C = (await (await fetch("comptes.json", {cache: "no-store"})).json()).comptes || {};
    let v = !!(C[moi] && (C[moi].admin || C[moi].chef));
    if (!v) await Promise.all(Object.keys(C).filter(id => id !== moi && !C[id].eleve).map(async id => {
      const r = await fetch(API, {method: "POST", headers: {apikey: CLE, "Content-Type": "application/json"}, body: JSON.stringify({p_id: await hache("metier+|partage-passeport|" + id)})});
      if (!r.ok) return; const row = (await r.json() || [])[0], d = row && row.data ? JSON.parse(row.data) : {};
      for (const g in (d.part || {})) if ((d.part[g] || []).includes(moi)) v = true; }));
    localStorage.setItem("gaVisible", JSON.stringify({id: moi, v, t: Date.now()})); vis(v);
  } catch(e) {} })(); })();
})();

/* ===== Refonte du site (28 nov., étapes 1 et 2) : la coquille — rail de navigation à gauche (barre du bas au cellulaire) et barre du haut.
   Styles : css/coquille.css (tout sous html.mc). Pages : bibliothèque (enseignant connecté), Labo, Gestion d'atelier, Registre, Coffres.
   Jamais dans un cadre (sauf la coquille plein écran « mpCoquille »), ni côté élève (passeport ?o=, coffres ?c=), ni dans le lecteur de livres.
   Pour revenir à l'ancienne barre sur un appareil : localStorage.mpCoquille = "0" (ou ?coquille=0). */
(function(){
  if (window.__mcFait) return; window.__mcFait = 1;   /* garde-nav.js peut arriver deux fois (rechargement de secours de la bibliothèque) */
  const H = document.documentElement, P = location.pathname, Q = new URLSearchParams(location.search);
  const lire = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const BIB = /\/(index\.html)?$/.test(P), PROPRE = /\/labo(\.html)?$/.test(P) ? "labo" : /outils-atelier/.test(P) ? "outils" : "";
  const PAGE = BIB ? "biblio" : PROPRE || (/passeport|coffres/.test(P) ? "outils" : "");
  if (!PAGE || (window !== window.top && window.name !== "mpCoquille") || lire("mpCoquille") === "0" || Q.get("coquille") === "0") return;
  if ((/passeport/.test(P) && Q.get("o")) || (/coffres/.test(P) && Q.get("c"))) return;

  /* version allégée : réglage de l'administrateur, choix de l'appareil (mpLeger), sinon automatique (TNI Android, ou images lentes mesurées) */
  const leger = () => { const u = Q.get("leger"); if (u !== null) return u !== "0";
    const a = lire("mpAllege"), m = lire("mpLeger"); if (a === "oui" || m === "1") return true; if (a === "non" || m === "0") return false;
    if (/Android/.test(navigator.userAgent) && !/Mobile/.test(navigator.userAgent)) return true;
    if (H.classList.contains("leger") || H.classList.contains("sobre")) return true;
    if (cellu()) return false;   /* 29 nov. : au cellulaire, animations gardées (sinon tout change d'un coup); le flou est retiré par le CSS */
    try { return !!JSON.parse(lire("mpLegerMesure") || "{}").l; } catch(e){ return false; } };
  function cellu(){ try { return matchMedia("(pointer:coarse)").matches && Math.min(screen.width, screen.height) <= 600; } catch(e){ return false; } }
  /* changement de page (29 nov.) : View Transitions (css/coquille.css, section 8); version allégée = fondu court (html.mc-vtc), plus sautée.
     La pastille est placée avant la 1re image de la nouvelle page (pagereveal), pour qu'elle glisse de l'ancienne place à la nouvelle sans clignoter. */
  const vtc = () => { H.classList.toggle("mc-vtc", leger());
    try { const f = document.body && getComputedStyle(document.body).getPropertyValue("--mc-fond").trim(); if (f) H.style.setProperty("--mc-vt-fond", f); } catch(e){} };
  vtc(); if (!("onpagereveal" in window)) H.classList.add("mc-sansvt");
  addEventListener("pagereveal", e => { if (!e.viewTransition) return;
    /* 29 nov. : une transition sautée ou interrompue rejette ces promesses (« Transition was aborted… Page already revealed », erreur JS au cellulaire) */
    [e.viewTransition.ready, e.viewTransition.updateCallbackDone].forEach(p => { if (p && p.catch) p.catch(() => {}); });
    if (!H.classList.contains("mc")) return e.viewTransition.skipTransition(); vtc();
    H.classList.add("mc-vt"); const f = () => H.classList.remove("mc-vt"); e.viewTransition.finished.then(f, f);
    /* page gardée (garde.js : corps caché le temps de vérifier le compte) : la transition attend que la page soit prête (au plus 700 ms), sinon on verrait une page vide */
    e.viewTransition.ready.then(() => { if (!H.classList.contains("garde-attente") || !window.gardeOk) return;
      const an = document.getAnimations().filter(a => a.effect && /view-transition/.test(a.effect.pseudoElement || "")); an.forEach(a => a.pause());
      Promise.race([window.gardeOk, new Promise(r => setTimeout(r, 700))]).then(() => requestAnimationFrame(() => an.forEach(a => { try { a.play(); } catch(er){} }))); }).catch(() => {}); });

  const I = {
    biblio:'<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H19"/>',
    plans:'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    activites:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M9 10h6M9 14h6M9 18h3"/>',
    outils:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    labo:'<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 14h9"/>',
    labo3d:'<text x="12" y="17.2" text-anchor="middle" font-size="14.5" font-weight="900" letter-spacing="-0.5" font-family="Arial,Helvetica,sans-serif" fill="currentColor" stroke="none">3D</text>',
    accueil:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tableau:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    aide:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.6M12 17h.01"/>',
    plus:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    neuf:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    soleil:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    lune:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    liste:'<path d="M6 3h12v18l-6-4-6 4z"/>', gros:'<path d="M4 18L9 6l5 12M5.8 14h6.4M15 18l3-7 3 7M16 16h4"/>', compte:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  /* 29 nov. : logo du rail intégré (copie de img/metier-plus-icone.svg) : affiché dès la 1re image d'une nouvelle page (avant : absent une image pendant la transition) */
  const LOGO = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MCA4MCIgd2lkdGg9IjgwIiBoZWlnaHQ9IjgwIj48dGl0bGU+TcOpdGllcis8L3RpdGxlPjxyZWN0IHdpZHRoPSI4MCIgaGVpZ2h0PSI4MCIgcng9IjIwIiBmaWxsPSIjMUUyQTQ0Ii8+PGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoOS43IDIyKSI+PHBhdGggZD0iTTEuNzE4NzUgMzUuMkgxMC40ODQzNzVWMjIuODI1MDAwMDAwMDAwMDAzQzEwLjQ4NDM3NSAyMC43NjI1MDAwMDAwMDAwMDMgMTAuMzEyNSAxNi42NTg5ODQzNzUwMDAwMDMgMTAuMjA1MDc4MTI1IDEyLjcwNTg1OTM3NTAwMDAwM0MxMS4yMzYzMjgxMjUgMTYuNjE2MDE1NjI1MDAwMDAzIDEyLjMxMDU0Njg3NSAyMC42NTUwNzgxMjUwMDAwMDMgMTIuOTc2NTYyNSAyMi44MjUwMDAwMDAwMDAwMDNMMTYuNzU3ODEyNSAzNS4ySDIzLjk3NjU2MjVMMjcuNjkzMzU5Mzc1IDIyLjgyNTAwMDAwMDAwMDAwM0MyOC4zNTkzNzUgMjAuNTY5MTQwNjI1MDAwMDAzIDI5LjQ3NjU2MjUgMTYuMzM2NzE4NzUwMDAwMDAzIDMwLjQ4NjMyODEyNSAxMi4zMTkxNDA2MjUwMDAwMDNDMzAuNDAwMzkwNjI1IDE2LjM3OTY4NzUwMDAwMDAwMyAzMC4yMDcwMzEyNSAyMC42NzY1NjI1MDAwMDAwMDMgMzAuMjA3MDMxMjUgMjIuODI1MDAwMDAwMDAwMDAzVjM1LjJIMzguOTcyNjU2MjVWMy4xODgyODEyNTAwMDAwMDNIMjUuNTg3ODkwNjI1TDIyLjc1MTk1MzEyNSAxMy4yMDAwMDAwMDAwMDAwMDNDMjIuMTI4OTA2MjUgMTUuMzY5OTIxODc1MDAwMDAzIDIxLjE4MzU5Mzc1IDE5LjA4NjcxODc1MDAwMDAwMyAyMC4zNjcxODc1IDIyLjM3MzgyODEyNTAwMDAwM0MxOS41NTA3ODEyNSAxOS4wODY3MTg3NTAwMDAwMDMgMTguNTgzOTg0Mzc1IDE1LjM2OTkyMTg3NTAwMDAwMyAxNy45NjA5Mzc1IDEzLjIwMDAwMDAwMDAwMDAwM0wxNS4wODIwMzEyNSAzLjE4ODI4MTI1MDAwMDAwM0gxLjcxODc1WiIgZmlsbD0iI2ZmZiIvPjwvZz48cmVjdCB4PSI0OSIgeT0iMTMiIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgcng9IjYiIGZpbGw9IiNFQjZBMjIiLz48cGF0aCBkPSJNNTkgMTcuNXYxMU01My41IDIzaDExIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMy40IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=";
  const HREF = { biblio:"./", plans:"./?ouvrir=plans", activites:"./?ouvrir=activites", outils:"outils-atelier.html", labo:"labo.html", labo3d:"labo3d/", accueil:"./?ouvrir=accueil", tableau:"./?ouvrir=tableau" };
  const NOM = { biblio:"Bibliothèque", plans:"Plans", activites:"Formatifs", outils:"Gestion d'atelier", labo:"Labo", labo3d:"Labo 3D", accueil:"Accueil de classe", tableau:"Tableau blanc" };
  const CELL_PLUS = ["labo3d", "accueil", "tableau"];   /* 29 nov. : Gestion d'atelier retirée du menu principal */
  const cell = () => innerWidth <= 700;
  const $ = s => document.querySelector(s), clic = id => { const x = document.getElementById(id); if (x){ x.click(); return true; } return false; };
  let ici = BIB && HREF[Q.get("ouvrir")] ? Q.get("ouvrir") : PAGE, verrou = 0, rail = null;
  /* bibliothèque : outil ouvert par-dessus (Plans, Formatifs, accueil de classe, tableau blanc) */
  const vis = s => { const x = $(s); return !!x && !x.hidden; };
  const etat = () => $("#reader.open.wbon") ? "tableau" : vis("#accueilOv") ? "accueil" : vis("#actOv") ? "activites" : vis("#planOv") ? "plans" : "biblio";

  /* ----- la page est-elle « coquille »? Oui partout. Bibliothèque (28 nov., lot B) : aussi pour les élèves (comptes de groupe), les visiteurs et le mode classe,
     mais SANS les outils d'enseignant : html.mc-el = pas de rail, barre du haut simple (logo, recherche, Quoi de neuf, thème, compte). Styles : css/biblio-mc.css. ----- */
  const prof = () => !BIB || document.body.matches(":is(.connecte,.pre-co):not(.eleve):not(.classe)");
  const actif = () => true;
  function appliquer(){ const el = !prof(); if (el !== H.classList.contains("mc-el")) H.classList.toggle("mc-el", el);
    const a = actif(); if (a !== H.classList.contains("mc")){ H.classList.toggle("mc", a); if (a) requestAnimationFrame(() => placer(true)); } }

  /* ----- rail ----- */
  function construire(){
    if (document.getElementById("mpRail")) return;
    rail = document.createElement("aside"); rail.id = "mpRail"; rail.setAttribute("aria-label", "Navigation");
    rail.innerHTML = `<a class="mc-logo logo-pav" href="./" data-mc="logo" aria-label="Métier+ : bibliothèque"><img src="${LOGO}" alt="" decoding="sync"${/^#[0-9a-f]{6}$/i.test(lire("logoCouleur") || "") ? ' data-m0="img/metier-plus-icone.svg"' : ""}></a>`
      + `<nav class="mc-nav" aria-label="Outils"><i class="mc-pill cache" aria-hidden="true"></i>`
      + Object.keys(NOM).filter(k => k !== "outils").map(k => `<a href="${HREF[k]}" data-mc="${k}"${k === "outils" ? ' data-nav="outils"' : ""}${CELL_PLUS.includes(k) ? ' class="mc-cacheCell"' : ""} aria-label="${NOM[k]}">${svg(k)}<span class="mc-lib">${NOM[k]}</span><span class="mc-bulle" aria-hidden="true">${NOM[k]}</span></a>`).join("")
      + `</nav>`   /* 29 nov. : plus d'onglet « Plus » au cellulaire : tout est dans le menu de l'avatar (menu unique) */
      + `<div class="mc-bas"><a class="mc-rond" href="./?ouvrir=aide" data-mc="aide" title="Aide" aria-label="Aide">${svg("aide")}</a></div>`;
    document.body.prepend(rail);
    const fond = document.createElement("div"); fond.id = "mcFondRail"; document.body.prepend(fond);
    const haut = document.createElement("div"); haut.id = "mcFondHaut"; document.body.prepend(haut);   /* 29 nov. : zone haute opaque sous la barre (page défilée) */
    let rd = 0; const defile = () => { rd = 0; H.classList.toggle("mc-defile", scrollY > 2); };
    addEventListener("scroll", () => { if (!rd) rd = requestAnimationFrame(defile); }, { passive:true }); defile();
    rail.addEventListener("click", surClic);
    /* 29 nov. (rail à icônes seules) : au toucher (TNI, tablette), le nom du bouton paraît dans sa bulle pendant que la page s'ouvre (un seul toucher) */
    rail.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") return; const a = e.target.closest(".mc-nav>a"); if (!a) return;
      rail.querySelectorAll(".mc-bulle-on").forEach(x => x.classList.remove("mc-bulle-on")); a.classList.add("mc-bulle-on"); clearTimeout(a._bt); a._bt = setTimeout(() => a.classList.remove("mc-bulle-on"), 1100); });
    document.body.classList.toggle("leger", leger());
  }
  /* 29 nov. (Jeremy : « l'animation du rail de l'Administration fonctionne numéro un; celle de l'accueil devrait fonctionner PAREIL ») :
     même pastille que le panneau d'administration (js/acces.js, pastilleGlisser) : transform seulement (translateY + scale), le bord avant part
     en 360 ms (out3), le bord arrière suit en 550 ms (inOut3) = étirement pendant le glissement, plus étroite quand elle s'étire; les libellés
     passent en couleur au passage de la pastille. Calcul partagé : window.mpPastilleCalc (aussi utilisé par acces.js). Cellulaire : barre du bas inchangée. */
  const out3 = t => 1 - Math.pow(1 - t, 3), inOut3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  window.mpPastilleCalc = (de, a, ms) => { const bas = a.top > de.top, eAv = out3(Math.min(1, ms / 360)), eAr = inOut3(Math.min(1, ms / 550));
    return bas ? { top: de.top + (a.top - de.top) * eAr, bot: de.bot + (a.bot - de.bot) * eAv, fini: ms >= 550 }
               : { top: de.top + (a.top - de.top) * eAv, bot: de.bot + (a.bot - de.bot) * eAr, fini: ms >= 550 }; };
  const PIL = { cur: null, anim: null };
  function pilPoser(pill, top, bot){ const b0 = rail.querySelector(".mc-nav>[data-mc]"), base = b0 ? b0.offsetWidth : 72, b1 = pill.offsetHeight || 54;
    const h = bot - top, w = base - Math.min(10, Math.max(0, h - base) * .05);
    PIL.cur = { top, bot }; pill.style.transform = "translateY(" + top + "px) scale(" + (w / base).toFixed(4) + "," + (h / b1).toFixed(4) + ")";
    if (PIL.anim) rail.querySelectorAll(".mc-nav>[data-mc]").forEach(x => { if (!x.offsetParent) return; const m = x.offsetTop + x.offsetHeight / 2; x.classList.toggle("sur", m > top + 8 && m < bot - 8); }); }
  function placer(saut){
    if (!rail || !H.classList.contains("mc")) return;
    const pill = rail.querySelector(".mc-pill"); let b = rail.querySelector(`.mc-nav>[data-mc="${ici}"]`);
    if (b && !b.offsetParent) b = null;
    const marquer = () => rail.querySelectorAll(".mc-nav>[data-mc]").forEach(x => { x.classList.toggle("sur", x === b); if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
    if (!b || !b.offsetParent){ PIL.anim = null; marquer(); pill.classList.add("cache"); return; }
    if (cell()){ PIL.anim = null; PIL.cur = null; marquer();
      if (saut || pill.classList.contains("cache")) pill.style.transition = "none";
      pill.classList.remove("cache"); pill.style.setProperty("--mc-pw", b.offsetWidth + "px"); pill.style.transform = `translateX(${b.offsetLeft}px)`;
      if (pill.style.transition){ pill.offsetWidth; pill.style.transition = ""; } return; }
    pill.style.removeProperty("--mc-pw");
    const cible = { top: b.offsetTop, bot: b.offsetTop + b.offsetHeight };
    if (saut || pill.classList.contains("cache") || !PIL.cur){ PIL.anim = null; pill.classList.remove("cache"); pilPoser(pill, cible.top, cible.bot); marquer(); return; }
    if (PIL.anim ? PIL.anim.b === b : (Math.abs(PIL.cur.top - cible.top) < .5 && Math.abs(PIL.cur.bot - cible.bot) < .5)){ if (!PIL.anim) marquer(); return; }
    rail.querySelectorAll(".mc-nav>[data-mc]").forEach(x => { if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
    const A = PIL.anim = { de: PIL.cur, b, t0: performance.now() };
    const pas = now => { if (PIL.anim !== A) return; if (!A.b.offsetParent){ PIL.anim = null; return placer(true); }
      const r = window.mpPastilleCalc(A.de, { top: A.b.offsetTop, bot: A.b.offsetTop + A.b.offsetHeight }, Math.max(0, now - A.t0));
      pilPoser(pill, r.top, r.bot); if (r.fini){ PIL.anim = null; marquer(); return; } requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  }
  /* 29 nov. : même mouvement dans la bibliothèque qu'entre deux pages (View Transition du document) pour Plans, Formatifs et l'accueil de classe.
     maj(fin) fait le changement puis appelle fin() quand l'écran final est prêt (au plus 700 ms). Jamais pour le lecteur ni le tableau blanc. */
  let enVT = false, enAttente = null;
  const vtOk = () => { try { return !!document.startViewTransition && !leger() && !matchMedia("(prefers-reduced-motion:reduce)").matches && !$("#reader.open"); } catch(e){ return false; } };
  function vt(maj){
    if (enVT || !vtOk()){ maj(() => {}); return; }
    enVT = true; let t; const libre = () => { enVT = false; H.classList.remove("mc-vt");
      if (enAttente){ const k = enAttente; enAttente = null; setTimeout(() => aller(k), 0); } };   /* clic pendant la transition : fait juste après */
    try { vtc(); H.classList.add("mc-vt"); t = document.startViewTransition(() => new Promise(fin => { let fait = false; const f = () => { if (!fait){ fait = true; fin(); } }; setTimeout(f, 700); try { maj(f); } catch(er){ f(); } })); }
    catch(er){ libre(); maj(() => {}); return; }
    t.finished.then(libre, libre); t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
  }
  /* l'outil demandé est affiché seul (navigation.js ouvre le nouveau puis ferme l'ancien 260 ms plus tard) */
  const rendu = k => etat() === k && ["#planOv", "#actOv", "#accueilOv"].filter(vis).length <= (k === "biblio" ? 0 : 1);
  function attendreRendu(k, fin){ const t0 = Date.now(); const v = () => { if (rendu(k) || Date.now() - t0 > 650) return setTimeout(fin, 40); setTimeout(v, 30); }; setTimeout(v, 30); }
  function aller(k, e, href){
    href = href || HREF[k];
    if (BIB && window.mpAller && k !== "labo" && k !== "labo3d" && k !== "outils"){
      if (e) e.preventDefault();
      if (enVT){ enAttente = k; verrou = Date.now(); return; }
      if ($("#modal.open") && window.closeModal) try { closeModal(); } catch(er){}   /* fiche d'un livre ouverte : on la ferme et on continue (avant : 1er clic perdu) */
      const avant = etat();
      if (k === "biblio" && avant === "biblio"){ ici = k; placer(); const v = $('#topbar nav a[data-view="all"]'); if (v) v.click(); scrollTo({ top:0, behavior:"smooth" }); return; }
      if (k === avant){ ici = k; placer(); return; }   /* outil déjà ouvert : rien (avant : un 2e clic le refermait et la pastille revenait sur Bibliothèque) */
      ici = k; verrou = Date.now();
      const fr = $("#accueilFrame");
      /* 29 nov. (soir) : plus de View Transition à l'ouverture : elle figeait l'écran le temps d'ouvrir l'outil et la pastille partait en retard.
         La pastille part tout de suite (comme dans l'Administration); l'outil arrive en fondu + montée (css/coquille.css, mcOvEntre). */
      /* sans transition : la pastille part tout de suite; l'outil s'ouvre 2 images plus tard (sinon son ouverture, lourde, fige le glissement) */
      placer(); requestAnimationFrame(() => requestAnimationFrame(() => window.mpAller(k))); return; }
    if (k === PROPRE && !location.search){ if (e) e.preventDefault(); scrollTo({ top:0, behavior:"smooth" }); return; }
    try { sessionStorage.setItem("mcDe", ici); } catch(er){}   /* la page suivante fait glisser sa pastille depuis cette place */
    ici = k; placer();
    /* navigateur sans transition entre les pages : la page s'efface (140 ms) avant de partir */
    if (!("onpagereveal" in window) && !leger() && e){ e.preventDefault(); H.classList.add("mc-part"); setTimeout(() => { location.href = href; }, 140); }
  }
  function surClic(e){
    const a = e.target.closest("[data-mc]"); if (!a) return; const k = a.dataset.mc;
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (k === "aide"){ if (BIB && clic("lienAide")) e.preventDefault(); return; }
    aller(k === "logo" ? "biblio" : k, e, a.getAttribute("href"));
  }
  /* bibliothèque : la pastille suit l'outil ouvert (Plans, Formatifs, accueil, tableau blanc), aussi quand il est fermé par son propre bouton */
  function suivreBiblio(){
    /* 29 nov. : fermeture de Plans / Formatifs / accueil par leur propre bouton = même transition que l'ouverture */
    document.addEventListener("click", e => {
      if (enVT || !e.isTrusted || e.button) return; const b = e.target.closest && e.target.closest("#plClose,#actBack,#accueilClose"); if (!b || !vtOk()) return;
      e.stopImmediatePropagation(); e.preventDefault(); verrou = Date.now();
      vt(fin => { b.click(); setTimeout(() => { const k = etat(); if (k !== ici){ ici = k; placer(); } fin(); }, 40); }); }, true);
    let t = 0; const maj = () => { clearTimeout(t); t = setTimeout(() => { if (Date.now() - verrou < 700) return maj(); const k = etat(); if (k !== ici){ ici = k; placer(); } }, 60); };
    const mo = new MutationObserver(maj);
    ["planOv", "actOv", "accueilOv", "reader"].forEach(id => { const x = document.getElementById(id); if (x) mo.observe(x, { attributes:true, attributeFilter:["hidden", "class"] }); });
    new MutationObserver(appliquer).observe(document.body, { attributes:true, attributeFilter:["class"] });
  }

  /* ----- barre du haut ----- */
  const theme = () => H.classList.contains("clair") || document.body.classList.contains("clair");
  function basculerTheme(){
    if (BIB && clic("themeBtn")) return majTheme();
    const c = !theme(); try { localStorage.setItem("accueilClair", c ? "1" : "0"); } catch(e){}
    H.classList.toggle("clair", c); majTheme(); }
  const majTheme = () => document.querySelectorAll(".mc-theme").forEach(b => { b.innerHTML = svg(theme() ? "lune" : "soleil"); b.title = theme() ? "Thème foncé" : "Thème clair"; });
  function initiales(){ const id = lire("dernierId") || ""; const p = id.split(/[.\-_ @]/).filter(Boolean); return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : (id.slice(0, 2) || "").toUpperCase(); }
  function barre(){
    const ar = (parent, nom) => `<img class="mc-logoCell" src="img/metier-plus-icone.svg" alt=""><span class="mc-ariane"><a href="./">Métier+</a><i>›</i>${parent ? `<a href="${HREF[parent]}">${NOM[parent]}</a><i>›</i>` : ""}<b>${nom}</b></span>`;
    /* 29 nov. (Jeremy : retirer les doublons de la barre du haut) : Quoi de neuf, thème et plein écran sont dans le menu de l'avatar seulement.
       Il ne reste que le fil d'Ariane, la recherche (bibliothèque) et l'avatar. Le point « nouveau » de Quoi de neuf passe sur l'avatar (html.mc-neufPt). */
    const t = $("#topbar");
    if (BIB && t && !t.querySelector(".mc-ariane")){
      t.insertAdjacentHTML("afterbegin", ar("", "Bibliothèque"));
      /* 29 nov. : initiales du compte dès la 1re image (avant : bouton vide jusqu'à la vérification de la session, puis « JR » apparaissait) */
      const cb = document.getElementById("compteBtn"); if (cb && !cb.textContent.trim() && lire("etaitConnecte") && initiales()) cb.innerHTML = '<span class="ini">' + initiales() + "</span>";
      const qp = document.getElementById("qnPoint");
      if (qp){ const s = () => H.classList.toggle("mc-neufPt", !qp.hidden); s(); new MutationObserver(s).observe(qp, { attributes:true, attributeFilter:["hidden"] }); }
      return; }
    const tete = $(".mp-tete"); if (!tete || tete.querySelector(".mc-ariane")) return;
    document.body.classList.add("mc-pageTete");
    const nomP = (tete.querySelector(".mp-nom") || {}).textContent || NOM[PAGE];
    tete.insertAdjacentHTML("afterbegin", PROPRE ? ar("", NOM[PROPRE]) : ar("outils", nomP));
    const ini = initiales();
    tete.insertAdjacentHTML("beforeend", `<span class="mc-outils"><a class="mc-av" href="./?ouvrir=compte" title="Menu du compte" aria-label="Menu du compte" aria-haspopup="menu" aria-expanded="false">${ini || svg("compte")}</a></span>`);
    neufPoint();
  }
  /* autres pages : du neuf pas encore vu ? (même règle que js/quoi-de-neuf.js : dernière date de nouveautes.json > localStorage.nouvVu) */
  function neufPoint(){
    let vu = ""; try { vu = JSON.parse(lire("nouvVu") || "null") || ""; } catch(e){}
    fetch("nouveautes.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : []).then(d => {
      const der = (Array.isArray(d) ? d : []).filter(n => n && !n.cache && n.date).map(n => n.date).sort().pop() || "";
      H.classList.toggle("mc-neufPt", !!der && der > vu); }).catch(() => {});
  }

  /* ----- menu unique du compte (29 nov., Jeremy : « il y a comme un double menu : celui du profil et les 3 petits points, tant sur mobile que sur le site. Rassemble ça. »)
     UNE seule porte d'entrée : l'avatar (rond avec initiales) de la barre du haut, sur toutes les pages de la coquille. L'onglet « Plus » de la barre du bas est retiré.
     Bibliothèque : js/acces.js remplit #accesMenu (entrées du compte selon le rôle, son propre clic) puis appelle mpMenu.ouvrir(m) : ici on regroupe en sections
     (compte, outils, affichage, aide, déconnexion) et on ajoute ce qui venait du menu Plus. Autres pages : même menu, entrées du compte reprises de la dernière
     ouverture à la bibliothèque (localStorage.mpMenuCompte) et ouvertes là-bas (./?ouvrir=compte:<entrée>). Ordinateur / TNI : menu déroulant sous l'avatar;
     cellulaire (≤ 700 px) : feuille du bas (glisser vers le bas, voile, Échap ou retour = fermer). Styles : css/coquille.css, section « Menu unique ». ----- */
  Object.assign(I, { prefs:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    changer:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>', sortir:'<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
    gerer:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', ajout:'<path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    horaire:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3"/>',
    mdp:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    bio:'<path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9.5v1M15 9.5v1M12 9v4h-1M9.5 16a3.5 3.5 0 0 0 5 0"/>',   /* 4 déc. : Face ID (l'icône manquait) */
    plein:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', leger:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    confid:'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>', connexion:'<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M14 16l4-4-4-4M18 12H8"/>',
    demande:'<path d="M12 5v14M5 12h14"/>' });
  I.atelier = I.outils; I.horaireEl = I.horaire; I.groupes = '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 2.9-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><circle cx="17" cy="9" r="2.6"/><path d="M15.6 13.9c2.4.1 4.3 1.8 4.9 4.6"/>';
  const SEC = { gerer:"outils", atelier:"outils", groupes:"outils", ajout:"outils", horaire:"outils", horaireEl:"outils", neuf:"aide", aide:"aide", signal:"aide", sortir:"sortir" };   /* autre entrée de acces.js (Mon accès, Ma carte…) = section compte */
  const ORDRE = ["gerer", "atelier", "groupes", "horaire", "horaireEl", "ajout"];
  let mOuvert = null, mVoile = null, mPousse = false, mSilence = false;
  const enFeuille = () => cell();
  const fsOk = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const enFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const ecrire = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){} };
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const ligne = (k, t, ic, x) => `<button type="button" role="menuitem" data-m="${k}" class="mc-ico">${svg(ic || k)}<span>${t}</span>${x || ""}</button>`;
  const tuile = (k, t, ic, on, x) => `<button type="button" role="menuitem" data-m="${k}" class="mc-tuile${on ? " on" : ""}"${on !== undefined ? ` aria-pressed="${!!on}"` : ""}>${x || ""}${svg(ic || k)}<span>${t}</span></button>`;
  function lireCache(){ try { const c = JSON.parse(lire("mpMenuCompte") || "null"); return c && c.id && c.id === lire("dernierId") ? c : null; } catch(e){ return null; } }
  function remplir(m){
    const S = BIB && window.ACCES ? ACCES.session : null, cache = BIB ? null : lireCache(), connu = !!(S || cache || (!BIB && lire("etaitConnecte")));
    const qui = S || cache || { nom: lire("etaitConnecte") && lire("etaitConnecte") !== "1" ? lire("etaitConnecte") : (lire("dernierId") || ""), id: lire("dernierId") || "" };
    const R = { compte:[], outils:[], aide:[], sortir:[] };
    /* entrées du compte (acces.js) : déplacées telles quelles (leur clic reste celui de acces.js) */
    if (S) [...m.querySelectorAll(":scope>button[data-a]")].forEach(b => { const k = b.dataset.a; if (k === "neuf" || k === "aide" || k === "signal") return b.remove();
      if (I[k]) { b.classList.add("mc-ico"); if (!b.querySelector("svg")) b.innerHTML = svg(k) + "<span>" + b.innerHTML + "</span>"; } b.setAttribute("role", "menuitem"); (R[SEC[k] || "compte"]).push(b); });
    else if (cache) cache.a.forEach(([k, t]) => { if (k === "neuf" || k === "aide" || k === "signal") return; R[SEC[k] || "compte"].push(ligne("a:" + k, esc(t), I[k] ? k : "compte")); });
    else if (connu) { R.compte.push(ligne("a:", "Mon compte", "compte")); R.sortir.push(ligne("a:sortir", "Se déconnecter", "sortir")); }
    else { R.compte.push(ligne("connexion", "Se connecter", "connexion")); if (BIB && window.ACCES && ACCES.dlgDemande) R.compte.push(ligne("demande", "Demander un accès", "demande")); }
    R.outils.sort((a, b) => ORDRE.indexOf(a.dataset ? a.dataset.a : String(a).match(/data-m="a:(\w+)/)[1]) - ORDRE.indexOf(b.dataset ? b.dataset.a : String(b).match(/data-m="a:(\w+)/)[1]));
    /* ce qui était dans « Plus » au cellulaire : outils du rail cachés à cette taille (enseignant), Ma liste */
    if (cell() && prof() && connu) CELL_PLUS.forEach(k => R.outils.push(ligne("nav:" + k, NOM[k], k)));
    if (BIB && cell()){ const f = $('#topbar nav a[data-view="fav"]'); if (f && !f.hidden && connu) R.outils.push(ligne("liste", "Ma liste", "liste")); }
    const T = [tuile("theme", theme() ? "Thème foncé" : "Thème clair", theme() ? "lune" : "soleil")];
    if (fsOk()) T.push(tuile("plein", enFs() ? "Quitter le plein écran" : "Plein écran", "plein"));
    T.push(tuile("leger", "Version allégée", "leger", leger()));
    if (BIB && document.getElementById("grosBtn")) T.push(tuile("gros", "Texte plus gros", "gros", document.body.classList.contains("gros")));
    const pt = H.classList.contains("mc-neufPt");
    const A = [tuile("neuf", "Quoi de neuf", "neuf", undefined, pt ? '<i class="mc-pt" aria-hidden="true"></i>' : ""), tuile("aide", "Aide", "aide"), tuile("confid", "Confidentialité", "confid")];
    const ini = (qui.nom || qui.id || "").split(/[\s.\-_@]+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase();
    const role = qui.admin ? "Administrateur" : qui.eleve ? "Groupe d'élèves" : connu ? "Enseignant" : "";
    m.innerHTML = `<div class="mc-poignee" aria-hidden="true"></div><div class="qui mc-qui"><span class="mc-qui-av">${connu ? esc(ini) : svg("compte")}</span><span class="mc-qui-tx"><b>${connu ? esc(qui.nom || qui.id) : "Bienvenue"}</b><small>${connu ? esc(role + (qui.id && qui.id !== qui.nom ? " · " + qui.id : "")) : "Livres protégés : connecte-toi"}</small></span></div>`;
    const sec = (k, L, cls) => { if (!L.length) return; const d = document.createElement("div"); d.className = "mc-sec" + (cls ? " " + cls : ""); d.dataset.s = k; L.forEach(x => typeof x === "string" ? d.insertAdjacentHTML("beforeend", x) : d.append(x)); m.append(d); };
    sec("compte", R.compte); sec("outils", R.outils); sec("affichage", T, "mc-tuiles"); sec("aide", A, "mc-tuiles"); sec("sortir", R.sortir);
    m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Menu du compte"); m.classList.add("mc-menu", "acces-menu");
    if (S && S.id) ecrire("mpMenuCompte", JSON.stringify({ id: S.id, nom: S.nom, admin: !!S.admin, eleve: !!S.eleve, a: R.compte.concat(R.outils, R.sortir).filter(b => b.dataset && b.dataset.a).map(b => [b.dataset.a, b.textContent.trim()]) }));
  }
  function poser(m){
    const f = enFeuille(); m.classList.toggle("mc-feuille", f); m.style.cssText = "";
    if (!f){ const av = [...document.querySelectorAll("#compteBtn, .mc-av")].find(x => x.offsetParent), r = av ? av.getBoundingClientRect() : { bottom: 64, right: innerWidth - 16 };
      m.style.top = Math.round(r.bottom + 10) + "px"; m.style.right = Math.max(8, Math.round(innerWidth - r.right)) + "px";
      m.style.maxHeight = Math.max(240, innerHeight - r.bottom - 20) + "px"; }
  }
  function ouvrirMenu(m){
    if (!m){ m = document.getElementById("accesMenu"); if (!m){ m = document.createElement("div"); m.id = "accesMenu"; m.hidden = true; document.body.append(m); } }
    if (mSilence){ remplir(m); m.hidden = true; return; }
    if (mOuvert && !m.hidden && m.dataset.mcPret) return fermerMenu();
    remplir(m); m.dataset.mcPret = "1"; poser(m);
    if (!mVoile){ mVoile = document.createElement("div"); mVoile.id = "mcMenuVoile"; mVoile.hidden = true; mVoile.addEventListener("click", () => fermerMenu()); document.body.append(mVoile); }
    mVoile.classList.toggle("mc-feuille", enFeuille()); mVoile.hidden = false;
    m.hidden = false; mOuvert = m;
    document.querySelectorAll("#compteBtn, .mc-av").forEach(x => x.setAttribute("aria-expanded", "true"));
    if (enFeuille() && !mPousse){ try { history.pushState(Object.assign({}, history.state, { mpMenu: 1 }), ""); mPousse = true; } catch(e){} }
    if (!m.dataset.mcEcoute){ m.dataset.mcEcoute = "1"; m.addEventListener("click", clicMenu); glisser(m);
      new MutationObserver(() => { if (m.hidden && mOuvert === m) apresFermeture(); }).observe(m, { attributes: true, attributeFilter: ["hidden"] }); }
    requestAnimationFrame(() => { const b = m.querySelector("button"); if (b && !enFeuille()) try { b.focus({ preventScroll: true }); } catch(e){} });
  }
  function apresFermeture(){
    mOuvert = null; if (mVoile) mVoile.hidden = true;
    document.querySelectorAll("#compteBtn, .mc-av").forEach(x => x.setAttribute("aria-expanded", "false"));
    /* retour arrière pour retirer l'entrée « menu ouvert », SAUF si l'entrée choisie change de page (ex. Gestion d'atelier) : le retour annulait le départ */
    if (mPousse){ mPousse = false; setTimeout(() => { if (mPart) return; try { if (history.state && history.state.mpMenu) history.back(); } catch(e){} }, 60); }
  }
  let mPart = false; addEventListener("beforeunload", () => { mPart = true; }); addEventListener("pageshow", () => { mPart = false; });
  try { if (window.navigation) navigation.addEventListener("navigate", e => { if (e.navigationType !== "traverse" && !(e.destination && e.destination.sameDocument)) mPart = true; }); } catch(e){}
  function fermerMenu(){ const m = mOuvert || document.getElementById("accesMenu"); if (m && !m.hidden) m.hidden = true; else if (mOuvert) apresFermeture(); }
  addEventListener("popstate", () => { if (mPousse){ mPousse = false; if (mOuvert) mOuvert.hidden = true; } });
  function clicMenu(e){
    const b = e.target.closest("[data-m]"); if (!b) return; const k = b.dataset.m;
    if (k === "theme"){ basculerTheme(); const n = theme(); b.innerHTML = svg(n ? "lune" : "soleil") + "<span>" + (n ? "Thème foncé" : "Thème clair") + "</span>"; return; }   /* affichage : le menu reste ouvert */
    if (k === "leger"){ const on = !leger(); ecrire("mpLeger", on ? "1" : "0"); document.body.classList.toggle("leger", on); b.classList.toggle("on", leger()); b.setAttribute("aria-pressed", leger()); return; }
    if (k === "gros"){ clic("grosBtn"); const on = document.body.classList.contains("gros"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); return; }
    const go = () => {
      if (k === "plein"){ const f = document.getElementById("fsBtn"); if (f) return f.click(); const D = document.documentElement;
        if (enFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (D.requestFullscreen || D.webkitRequestFullscreen).call(D); return; }
      if (k === "neuf" || k === "aide"){ if (BIB && clic(k === "neuf" ? "quoiNeuf" : "lienAide")) return; location.href = "./?ouvrir=" + k; return; }
      if (k === "confid"){ location.href = "confidentialite.html"; return; }
      if (k === "connexion"){ if (BIB && window.ACCES) ACCES.dlgConnexion(); else location.href = "./?ouvrir=compte"; return; }
      if (k === "demande"){ if (window.ACCES) ACCES.dlgDemande(false); return; }
      if (k === "liste"){ const f = $('#topbar nav a[data-view="fav"]'); if (f) f.click(); scrollTo({ top: 0 }); return; }
      if (k.startsWith("nav:")){ const n = k.slice(4); if (BIB) return aller(n, null, HREF[n]); try { sessionStorage.setItem("mcDe", ici); } catch(er){} location.href = HREF[n]; return; }
      if (k.startsWith("a:")) location.href = "./?ouvrir=compte" + (k.length > 2 ? ":" + k.slice(2) : ""); };
    /* action qui change de page : l'entrée « menu ouvert » de l'historique est remplacée (pas de retour arrière qui se croiserait avec le départ) */
    if (k === "confid" || k.startsWith("a:") || (!BIB && /^(neuf|aide|connexion|nav:)/.test(k))){ if (mPousse){ mPousse = false; try { const st = Object.assign({}, history.state); delete st.mpMenu; history.replaceState(st, ""); } catch(er){} } }
    fermerMenu(); go();
  }
  /* feuille du bas : glisser vers le bas pour fermer */
  function glisser(m){
    let y0 = null, dy = 0;
    m.addEventListener("touchstart", e => { if (!m.classList.contains("mc-feuille") || m.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    m.addEventListener("touchmove", e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 4){ m.style.transition = "none"; m.style.transform = `translateY(${dy}px)`; } }, { passive: true });
    m.addEventListener("touchend", () => { if (y0 === null) return; y0 = null; m.style.transition = ""; m.style.transform = ""; if (dy > 70) fermerMenu(); dy = 0; });
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && mOuvert) fermerMenu(); });
  /* autres pages : l'avatar ouvre le même menu (au lieu d'aller à la bibliothèque) */
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest(".mc-av"); if (!a || e.button || e.ctrlKey || e.metaKey) return; e.preventDefault(); ouvrirMenu(); });
  document.addEventListener("pointerdown", e => { if (mOuvert && !enFeuille() && !mOuvert.contains(e.target) && !e.target.closest("#compteBtn, .mc-av")) fermerMenu(); });
  window.mpMenu = { actif: () => H.classList.contains("mc"), ouvrir: ouvrirMenu, fermer: fermerMenu,
    silencieux(f){ mSilence = true; try { f(); } finally { mSilence = false; } } };
  /* bibliothèque : entrées du compte gardées pour les autres pages; ?ouvrir=compte:<entrée> (lien d'une autre page) = cette entrée du menu */
  if (BIB) addEventListener("load", () => { if (!window.ACCES || !ACCES.pret) return; ACCES.pret.then(() => setTimeout(() => {
    const s = ACCES.session, m = document.getElementById("accesMenu"); if (!s || !m || !m.hidden) return;
    window.mpMenu.silencieux(() => ACCES.menu());
    const q = Q.get("ouvrir") || ""; if (!/^compte:?/.test(q)) return; const k = q.slice(7);
    try { history.replaceState(history.state, "", location.pathname); } catch(e){}
    if (!k) return ouvrirMenu();
    const b = m.querySelector(`[data-a="${k.replace(/[^\w-]/g, "")}"]`); if (b) b.click(); else ouvrirMenu(); }, 350)); }, { once: true });

  /* ----- mesure de fluidité (pages autres que la bibliothèque, qui a la sienne) : une fois par semaine, après le chargement ----- */
  function mesurer(){
    if (BIB || cellu() || !window.requestAnimationFrame || lire("mpLeger") || lire("mpAllege")) return;
    try { const m = JSON.parse(lire("mpLegerMesure") || "null"); if (m && Date.now() - m.t < 7 * 864e5) return; } catch(e){}
    const d = []; let prec = 0;
    const f = ts => { if (document.hidden) return; if (prec) d.push(ts - prec); prec = ts; if (d.length < 40) return requestAnimationFrame(f);
      const s = d.slice(5).sort((a, b) => a - b), med = s[s.length >> 1], l = med > 28;
      try { localStorage.setItem("mpLegerMesure", JSON.stringify({ l, med: Math.round(med), t: Date.now() })); } catch(e){}
      if (l) document.body.classList.add("leger"); };
    requestAnimationFrame(f);
  }

  const go = () => {
    construire(); appliquer();
    /* 29 nov. : pastille en place dès la 1re image (avant : au DOMContentLoaded, elle apparaissait d'un coup); arrivée par le rail = elle part de l'ancienne place et glisse */
    let de = null; try { de = sessionStorage.getItem("mcDe"); sessionStorage.removeItem("mcDe"); } catch(er){}
    const debut = () => { if (de && de !== ici && NOM[de]){ const k = ici; ici = de; placer(true); ici = k; } else placer(true); };
    debut(); requestAnimationFrame(() => { debut(); requestAnimationFrame(() => { de = null; placer(); }); });
    if (BIB) suivreBiblio();
    const fin = () => { barre(); placer(); };
    /* 29 nov. : barre complétée dès que son en-tête est lu (avant : au DOMContentLoaded, la 1re image montrait une barre vide puis le fil d'Ariane apparaissait) */
    const tete = () => { const t = $("#topbar .hbtns") ? $("#topbar") : $(".mp-tete"); return t && (t.nextElementSibling || document.readyState !== "loading") ? t : null; };
    if (tete()) barre(); else if (document.readyState === "loading"){ const mo = new MutationObserver(() => { if (tete()){ mo.disconnect(); barre(); } }); mo.observe(document.body, { childList:true, subtree:true }); document.addEventListener("DOMContentLoaded", () => mo.disconnect()); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fin); else fin();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!enVT) placer(); });   /* sans « saut » : ne coupe pas un glissement en cours */
    let rt = 0; addEventListener("resize", () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(() => { if (mOuvert && mOuvert.classList.contains("mc-feuille") !== enFeuille()) fermerMenu(); else if (mOuvert) poser(mOuvert); placer(true); }); });
    let ga = H.classList.contains("sansGA");   /* Gestion d'atelier montrée ou cachée (html.sansGA) : la pastille se replace */
    new MutationObserver(() => { const v = H.classList.contains("sansGA"); if (v !== ga){ ga = v; placer(true); } }).observe(H, { attributes:true, attributeFilter:["class"] });
    addEventListener("pageshow", e => { if (e.persisted){ H.classList.remove("mc-part"); ici = BIB ? "biblio" : PAGE; placer(true); } });
    addEventListener("load", () => setTimeout(mesurer, 2500), { once:true });
  };
  if (document.body) go(); else new MutationObserver((l, o) => { if (document.body){ o.disconnect(); go(); } }).observe(H, { childList:true });
})();
