/* © 2026 Jérémy Raymond. Tous droits réservés.
   Administration complète (25 nov., Jeremy : « un vrai panneau d'admin, complet et simple à utiliser ») :
   Tableau de bord · Quoi de neuf (éditeur) · Fluidité (journaux Supabase) · Automatisations (GitHub).
   Branché dans js/acces.js (onglets gPlus_<clé>) et s'appuie sur window.ACCES_ADMIN, ADMIN_SITE et COFFRE. */
window.ADMIN_PLUS = (function(){
  const DEPOT = "cfppaplc/bibliotheque", GH = "https://api.github.com/repos/" + DEPOT;
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const A = () => window.ACCES_ADMIN || {};
  const ilYa = d => { const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.round(m / 60) + " h" : "il y a " + Math.round(m / 1440) + " j"; };
  const dateH = d => { const x = new Date(d); return x.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }) + " " + x.getHours() + " h " + String(x.getMinutes()).padStart(2, "0"); };
  const delai = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error("délai")), ms || 9000))]);
  const ligne = (etat, lab, val, id) => '<div class="as-l ' + (etat === true ? "ok" : etat === false ? "ko" : "neutre") + '"' + (id ? ' id="' + id + '"' : '') + '><i></i><span>' + lab + '</span><b>' + val + '</b></div>';

  /* ---------- GitHub (dépôt public : lecture sans clé) ---------- */
  const WF = [
    { f:"test-pages.yml", nom:"Test des pages et des fonctions", quand:"à chaque publication", txt:"Ouvre les pages principales (ordinateur et cellulaire) et vérifie les fonctions importantes." },
    { f:"surveillance.yml", nom:"Surveillance du site", quand:"toutes les 30 min", txt:"Vérifie que le site et Supabase répondent; avis « Panne Metier+ » dans les signalements." },
    { f:"sauvegarde-supabase.yml", nom:"Sauvegarde de Supabase", quand:"dimanche, 2 h 41", txt:"Copie chiffrée de toutes les données (coffres, statistiques, journaux), gardée 90 jours." },
    { f:"reveil-supabase.yml", nom:"Réveil de Supabase", quand:"aux 3 jours", txt:"Empêche Supabase (gratuit) de se mettre en pause." }
  ];
  let CACHE_WF = null, CACHE_T = 0;
  async function etatWorkflows(force){
    if (CACHE_WF && !force && Date.now() - CACHE_T < 120000) return CACHE_WF;
    const R = {};
    await Promise.all(WF.map(w => delai(fetch(GH + "/actions/workflows/" + w.f + "/runs?per_page=1", { cache:"no-store" }).then(r => r.ok ? r.json() : null))
      .then(j => { const r = j && j.workflow_runs && j.workflow_runs[0]; R[w.f] = r ? { st:r.status, ok:r.conclusion === "success", fini:r.status === "completed", t:r.updated_at || r.created_at, url:r.html_url, conc:r.conclusion } : null; })
      .catch(() => R[w.f] = null)));
    CACHE_WF = R; CACHE_T = Date.now(); return R;
  }
  const etatTxt = r => !r ? [null, "inconnu"] : !r.fini ? [null, "en cours"] : r.ok ? [true, "réussi · " + ilYa(r.t)] : [false, "échec · " + ilYa(r.t)];
  async function lancer(f){
    const j = A().jeton && A().jeton(); if (!j) throw new Error("Cet appareil n'a pas la clé GitHub.");
    const r = await fetch(GH + "/actions/workflows/" + f + "/dispatches", { method:"POST", headers:{ Authorization:"Bearer " + j, Accept:"application/vnd.github+json", "Content-Type":"application/json" }, body:JSON.stringify({ ref:"main" }) });
    if (r.status === 403 || r.status === 404) throw new Error("La clé GitHub de cet appareil n'a pas la permission « Actions » : lance-la sur GitHub (lien dans « Dernières exécutions »).");
    if (!r.ok) throw new Error("GitHub a répondu " + r.status);
  }

  /* ---------- Journaux de fluidité (Supabase, 30 jours) ---------- */
  /* 28 nov. (sécurité) : lecture réservée à l'administrateur (compte + clé d'approbation de cet appareil); avant le SQL (404) : ancienne lecture */
  async function journaux(h){
    const id = localStorage.getItem("dernierId") || "", j = (() => { try { return JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(e){ return ""; } })();
    let r = await delai(fetch(SUPA + "/rest/v1/rpc/journal_lire", { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify({ p_heures:h, p_ens:id, p_jeton:j }), cache:"no-store" }), 12000);
    if (r.status === 404) r = await delai(fetch(SUPA + "/rest/v1/rpc/journal_lire?p_heures=" + h, { headers:{ apikey:CLE }, cache:"no-store" }), 12000);
    else if (!j) throw new Error("Ouvre d'abord « Portail » sur cet appareil (clé d'approbation) pour voir les journaux.");
    if (!r.ok) throw new Error("Supabase a répondu " + r.status); return r.json();
  }
  const appareilDe = t => (String(t).match(/Journal fluidite (\S+)/) || [, "?"])[1];
  const pireDe = x => Math.max(0, ...[...String(x).matchAll(/pire (\d+) ms/g)].map(m => +m[1]));
  const accrDe = x => +((String(x).match(/: (\d+) accrochages/) || [, 0])[1]);

  /* ---------- Accueil (28 nov., nouveau panneau étape 1) : grande carte « à faire » + activité, jauge Santé du site, vignettes ----------
     Les appels réseau sont gardés en mémoire (un redessin du panneau ne refait pas les appels). */
  const MEM = {};
  const memo = (k, ttl, f) => { const c = MEM[k]; if (c && Date.now() - c.t < ttl) return c.p; const e = { t:Date.now() }; e.p = Promise.resolve().then(f); MEM[k] = e;
    e.p.then(v => { e.v = v; e.ok = true; }, () => { if (MEM[k] === e) delete MEM[k]; }); return e.p; };
  const deja = k => MEM[k] && MEM[k].ok ? MEM[k].v : undefined;
  const statsP = () => memo("stats", 600000, () => (A().stats && A().stats()) || COFFRE.statsLire());
  const verifsP = () => memo("verifs", 120000, () => ADMIN_SITE.verifs());
  const journP = () => memo("journ", 300000, () => journaux(24));
  const wfP = () => memo("wf", 120000, () => etatWorkflows());
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24">' + d + '</svg>';
  const FLE = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const lisse = pts => pts.map((p, i) => { if (!i) return "M" + p[0] + " " + p[1]; const q = pts[i - 1], dx = (p[0] - q[0]) / 2; return "C" + (q[0] + dx) + " " + q[1] + " " + (p[0] - dx) + " " + p[1] + " " + p[0] + " " + p[1]; }).join(" ");
  const titreLivre = f => { const l = (window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : [])).find(x => x.fichier === f); return l ? l.titre : f.replace(/[-_]/g, " "); };
  const nf = n => Number(n).toLocaleString("fr-CA").replace(/\s/g, " ");
  function courbe(v, lab){   /* ouvertures par mois : trait qui se dessine, aire en fondu, point sur le dernier mois */
    const W = 560, H = 260, max = Math.max(1, ...v) * 1.12, x = i => i * W / (v.length - 1), y = n => H - n / max * H, pts = v.map((n, i) => [x(i), y(n)]), d = lisse(pts), k = v.length - 1;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><defs><linearGradient id="adGA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#EB6A22" stop-opacity=".30"/><stop offset="1" stop-color="#EB6A22" stop-opacity="0"/></linearGradient></defs>'
      + [0, .5, 1].map(f => '<line x1="0" x2="' + W + '" y1="' + (H - f * H * .89) + '" y2="' + (H - f * H * .89) + '" class="ad-gl"/>').join("")
      + '<path class="ad-fondu ad-aire" d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + 'Z"/><path class="ad-trace" pathLength="1" d="' + d + '" fill="none" stroke="#EB6A22" stroke-width="3.5" stroke-linecap="round"/></svg>'
      + '<i class="ad-pic ad-fondu" style="left:' + (x(k) / W * 100) + '%;--y:' + (y(v[k]) / H).toFixed(4) + '"><em>' + nf(v[k]) + '</em></i>'
      + '<div class="ad-axe">' + lab.map((t, i) => '<span style="left:' + (i * 100 / (lab.length - 1)) + '%;' + (i === 0 ? "transform:none" : i === lab.length - 1 ? "transform:translateX(-100%)" : "") + '">' + esc(t) + '</span>').join("") + '</div>'; }
  async function accueil(z){
    const anime = !!z.closest(".ad-go"), nDem = A().demandes ? A().demandes() : 0, nPub = A().nbPublier ? A().nbPublier() : (A().aPublier && A().aPublier() ? 1 : 0);
    let sig = 0; try { sig = ADMIN_SITE.lire().L.filter(x => !x.ok).length; } catch(e){}
    const faire = [];
    if (nDem) faire.push(["profs", nDem + " demande" + (nDem > 1 ? "s" : "") + " d'accès", "Comptes"]);
    if (sig) faire.push(["site", sig + " signalement" + (sig > 1 ? "s" : "") + " à régler", "État du site"]);
    if (nPub) faire.push(["pub", nPub + " changement" + (nPub > 1 ? "s" : "") + " à publier", "Publier"]);
    const W0 = deja("wf"); if (W0 && W0["test-pages.yml"] && W0["test-pages.yml"].fini && !W0["test-pages.yml"].ok) faire.unshift(["auto", "Un test a échoué après la publication", "Automatisations"]);
    const date = new Date().toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" });
    const puces = () => faire.length ? faire.map(f => '<button type="button" class="ad-puce" data-go="' + f[0] + '"><i></i>' + esc(f[1]) + '<em>' + esc(f[2]) + '</em></button>').join("") : '<p class="ad-phrase">Tout est à jour : aucune demande, aucun signalement, rien à publier.</p>';
    const vig = (cls, im, t, s, go, id) => '<button type="button" class="ad-vig ad-carte ap-c' + cls + '"' + (go ? ' data-go="' + go + '"' : '') + (id ? ' id="' + id + '"' : '') + '>' + im + '<div class="tx"><b>' + t + '</b><span>' + s + '</span></div></button>';
    z.innerHTML = '<div class="ad-acc"><div class="ad-grille"><div class="ad-carte ad-hero ap-c" style="--i:1"><div class="ad-gauche">'
      + '<img class="ad-logo-h lg-blc" src="img/metier-plus-blanc.svg" alt="Métier+"><img class="ad-logo-h lg-clr" src="img/metier-plus.svg" alt="">'
      + '<div class="ad-surt">' + esc(date) + '</div><div class="ad-gros"><b id="acN">' + faire.length + '</b><small id="acNs">' + (faire.length ? (faire.length > 1 ? "choses à faire" : "chose à faire") : "chose à faire") + '</small></div>'
      + '<div class="ad-puces" id="acFaire">' + puces() + '</div>'
      + '<div class="ad-actions">' + (faire.length ? '<button type="button" class="ad-prim" id="acGo">Commencer' + SVG(FLE) + '</button>' : '<button type="button" class="ad-sec" id="acDet">Tout le tableau de bord</button>') + '</div></div>'
      + '<div class="ad-visuel"><div class="ad-lueur"></div><div class="ad-graph" id="acAct"><div class="ad-gt">Activité <span>ouvertures par mois</span></div><div class="ad-gz" id="acCourbe"></div></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Santé du site</h3><div class="ad-ss" id="acVu">Vérification…</div>'
      + '<div class="ad-jauge"><svg viewBox="0 0 200 200"><path d="M47 153 A75 75 0 1 1 153 153" fill="none" class="ad-jfond" stroke-width="14" stroke-linecap="round" pathLength="100"/><path id="acArc" d="M47 153 A75 75 0 1 1 153 153" fill="none" stroke="#EB6A22" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/></svg><div class="val"><b id="acPct">…</b><span id="acPctL">vérification</span></div></div>'
      + '<div class="ad-trois"><div title="Version en ligne"><b id="acVer">…</b><span>version</span></div><div title="Tests après la dernière publication"><b id="acTest">…</b><span>tests</span></div><div title="Base de données"><b id="acSupa">…</b><span>Supabase</span></div></div></div></div>'
      + '<div class="ad-bande" id="acBande">'
      + vig("", '<div class="im ad-vide"></div>', "Livres", "Chargement…", "livres", "acL1") + vig("", '<div class="im ad-vide"></div>', "Livres", "Chargement…", "stats", "acL2")
      + vig("", '<div class="ic">' + SVG('<path d="M3 12h4l3-7 4 14 3-7h4"/>') + '</div>', "Fluidité 24 h", "Chargement…", "journaux", "acFlu")
      + '<button type="button" class="ad-vig ad-carte ad-voir ap-c" id="acTout">Tout le tableau de bord' + SVG(FLE) + '</button></div></div>';
    z.querySelectorAll(".ad-bande .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    if (anime && window.mpPremium) mpPremium.rouler(z.querySelector("#acN"), faire.length, { de:0 });
    const aller = go => { if (go === "pub"){ const b = document.getElementById("adPubBar"); if (b){ b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash"); } return; } A().aller(go); };
    const lier = () => z.querySelectorAll("[data-go]").forEach(b => b.onclick = () => aller(b.dataset.go));
    lier();
    const go = z.querySelector("#acGo"); if (go) go.onclick = () => aller(faire[0][0]);
    z.querySelector("#acTout").onclick = () => tiroir(); const dt = z.querySelector("#acDet"); if (dt) dt.onclick = () => tiroir();
    /* Activité : COFFRE.statsLire() est par mois → 6 derniers mois */
    const activite = (S, an) => { const el = z.querySelector("#acCourbe"); if (!el) return; const rows = (S || []).filter(r => !/^test:/.test(r.cle)), mois = [], lab = [], d = new Date();
      for (let i = 5; i >= 0; i--){ const m = new Date(d.getFullYear(), d.getMonth() - i, 1); mois.push(m.toLocaleDateString("en-CA").slice(0, 7)); lab.push(m.toLocaleDateString("fr-CA", { month:"short" }).replace(".", "")); }
      const v = mois.map(m => rows.filter(r => r.mois === m).reduce((a, r) => a + r.n, 0));
      if (!v.some(Boolean)){ el.innerHTML = '<p class="ad-phrase">Les ouvertures de livres apparaîtront ici dès les premières statistiques.</p>'; return; }
      el.innerHTML = courbe(v, lab); if (an) el.classList.add("ad-anime");
      /* livres les plus ouverts (ce mois-ci, sinon les 12 derniers mois) */
      const top = per => { const s = {}; rows.filter(r => /^livre:/.test(r.cle) && (!per || r.mois === per)).forEach(r => s[r.cle.slice(6)] = (s[r.cle.slice(6)] || 0) + r.n); return Object.entries(s).sort((a, b) => b[1] - a[1]); };
      let T = top(mois[5]), ceMois = true; if (T.length < 2){ T = top(null); ceMois = false; }
      [["acL1", T[0]], ["acL2", T[1]]].forEach(([id, t]) => { const b = z.querySelector("#" + id); if (!b) return;
        if (!t){ b.querySelector("b").textContent = "Statistiques"; b.querySelector("span").textContent = "Toutes les ouvertures"; b.querySelector(".im").outerHTML = '<div class="ic">' + SVG('<path d="M5 20v-7M11 20V5M17 20v-10M3 20h18"/>') + '</div>'; return; }
        const cv = (window.COUVERTURES || {})[t[0]]; b.querySelector(".im").style.backgroundImage = cv ? "url('" + cv + "')" : ""; b.querySelector(".im").classList.toggle("ad-vide", !cv);
        b.querySelector("b").textContent = titreLivre(t[0]); b.querySelector("span").textContent = nf(t[1]) + " ouverture" + (t[1] > 1 ? "s" : "") + (ceMois ? "" : " (12 mois)"); b.title = titreLivre(t[0]); }); };
    const sansStats = () => { const el = z.querySelector("#acCourbe"); if (el) el.innerHTML = '<p class="ad-phrase">Statistiques non disponibles pour l\'instant.</p>';
      ["acL1", "acL2"].forEach((id, i) => { const b = z.querySelector("#" + id); if (!b) return; b.querySelector("b").textContent = i ? "Statistiques" : "Livres"; b.querySelector("span").textContent = i ? "Toutes les ouvertures" : "Visible, nouveau, en vedette";
        const im = b.querySelector(".im"); if (im) im.outerHTML = '<div class="ic">' + SVG(i ? '<path d="M5 20v-7M11 20V5M17 20v-10M3 20h18"/>' : '<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>') + '</div>'; }); };
    const S0 = deja("stats"); if (S0) activite(S0, anime); else statsP().then(S => activite(S, true)).catch(sansStats);
    /* Santé du site : version, Supabase, tests et surveillance */
    const sante = (R, W) => { if (!z.isConnected) return; const t = W && W["test-pages.yml"], s = W && W["surveillance.yml"];
      const ver = R && R.version && R.version.ok ? String(R.version.txt) : "", d = ver ? new Date(ver.replace(" ", "T")) : null;
      const pose = (id, txt, ok) => { const e = z.querySelector("#" + id); if (e){ e.textContent = txt; e.classList.toggle("ko", ok === false); } };
      pose("acVer", d && !isNaN(d) ? d.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }).replace(".", "") : "?", !!ver);
      if (d && !isNaN(d)) z.querySelector("#acVer").parentNode.title = "Version en ligne : " + d.toLocaleString("fr-CA", { day:"numeric", month:"long", hour:"2-digit", minute:"2-digit" });
      pose("acTest", !t ? "?" : !t.fini ? "en cours" : t.ok ? "OK" : "échec", t && t.fini ? t.ok : null);
      pose("acSupa", R && R.supa ? (R.supa.ok ? "OK" : "panne") : "?", R && R.supa ? R.supa.ok : null);
      const L = [R && R.version && R.version.ok, R && R.supa && R.supa.ok, t && t.fini ? t.ok : null, s && s.fini ? s.ok : null].filter(x => x !== null && x !== undefined);
      const ok = L.filter(Boolean).length, pct = L.length ? Math.round(ok / L.length * 100) : 0, ko = L.length - ok;
      const arc = z.querySelector("#acArc"); arc.style.stroke = ko ? "var(--ad-rouge)" : ""; requestAnimationFrame(() => requestAnimationFrame(() => arc.setAttribute("stroke-dasharray", pct + " 100")));
      const b = z.querySelector("#acPct"); if (window.mpPremium && anime) mpPremium.rouler(b, pct, { de:0, apres:" %" }); else b.textContent = pct + " %";
      z.querySelector("#acPctL").textContent = !L.length ? "inconnu" : ko ? ko + (ko > 1 ? " points" : " point") + " à vérifier" : "tout fonctionne";
      z.querySelector("#acVu").textContent = "Vérifié à " + new Date(MEM.verifs ? MEM.verifs.t : Date.now()).toLocaleTimeString("fr-CA", { hour:"2-digit", minute:"2-digit" }).replace(":", " h ");
      if (t && t.fini && !t.ok && !faire.some(f => f[0] === "auto")){ faire.unshift(["auto", "Un test a échoué après la publication", "Automatisations"]); z.querySelector("#acFaire").innerHTML = puces(); z.querySelector("#acN").textContent = faire.length; lier(); } };
    const R0 = deja("verifs"), W1 = deja("wf");
    if (R0 && W1) sante(R0, W1); else Promise.all([verifsP().catch(() => null), wfP().catch(() => null)]).then(([R, W]) => sante(R, W));
    /* Fluidité 24 h : l'appareil le plus lent */
    const flu = L => { const b = z.querySelector("#acFlu"); if (!b) return; const v = (L || []).filter(x => /fluidite/.test(x.titre) && !/essai/.test(x.titre)), sp = b.querySelector("span");
      if (!v.length){ sp.textContent = "Tout a été fluide"; return; }
      const par = {}; v.forEach(x => { const a = appareilDe(x.titre); par[a] = par[a] || { acc:0, pire:0 }; par[a].acc += accrDe(x.texte); par[a].pire = Math.max(par[a].pire, pireDe(x.texte)); });
      const [a, p] = Object.entries(par).sort((x, y) => y[1].pire - x[1].pire)[0], nom = a === "tni" ? "TNI" : a.charAt(0).toUpperCase() + a.slice(1);
      sp.textContent = nom + " : " + p.acc + " accrochage" + (p.acc > 1 ? "s" : "") + " · pire " + p.pire + " ms"; b.classList.toggle("chaud", p.pire >= 300); };
    const J0 = deja("journ"); if (J0) flu(J0); else journP().then(flu).catch(() => { const b = z.querySelector("#acFlu span"); if (b) b.textContent = "Journaux non disponibles"; });
  }
  /* Tiroir à droite : l'ancien tableau de bord complet (À faire, Santé, Fluidité, Plus utilisés, Raccourcis) */
  function tiroir(){
    const B = document.getElementById("accesBox"); B.querySelectorAll(".ad-voile,.ad-tiroir").forEach(e => e.remove());
    B.insertAdjacentHTML("beforeend", '<div class="ad-voile"></div><aside class="ad-tiroir" role="dialog" aria-label="Tableau de bord"><div class="ad-th"><h2>Tableau de bord</h2><button type="button" class="ad-tf" aria-label="Fermer">' + SVG('<path d="M6 6l12 12M18 6 6 18"/>') + '</button></div><div class="ad-tl"></div></aside>');
    const v = B.querySelector(".ad-voile"), t = B.querySelector(".ad-tiroir"), fermerT = () => { v.classList.remove("on"); t.classList.remove("on"); setTimeout(() => { v.remove(); t.remove(); }, 450); };
    v.onclick = fermerT; t.querySelector(".ad-tf").onclick = fermerT;
    tableau(t.querySelector(".ad-tl")); t.querySelector(".ad-tl").addEventListener("click", e => { if (e.target.closest("[data-go],[data-go2]")) fermerT(); });
    requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add("on"); t.classList.add("on"); }));
  }

  /* ---------- Tableau de bord complet (avant le 28 nov. : l'accueil; maintenant dans le tiroir) ---------- */
  async function tableau(z){
    const nDem = A().demandes ? A().demandes() : 0, aPub = A().aPublier && A().aPublier();
    let sig = 0; try { sig = ADMIN_SITE.lire().L.filter(x => !x.ok).length; } catch(e){}
    const faire = [];
    if (nDem) faire.push(['profs', nDem + " demande" + (nDem > 1 ? "s" : "") + " d'accès à traiter", "Comptes et accès"]);
    if (sig) faire.push(['site', sig + " signalement" + (sig > 1 ? "s" : "") + " à régler", "Signalements et état"]);
    if (aPub) faire.push(['', "Des changements attendent d'être publiés", "bouton « Publier » en bas"]);
    { const v = window.SEC_ATELIER && SEC_ATELIER.aValider ? SEC_ATELIER.aValider().n : 0; if (v) faire.push(['cfval', v + " inventaire" + (v > 1 ? "s" : "") + " de coffre à valider", "Gestion de classe → Coffre"]); }   /* 29 nov.; 30 nov. : Classe et atelier retirée → Gestion de classe › Coffre › À valider */
    z.innerHTML = '<div class="as-grille ap-g3">'
      + '<div class="as-carte"><h3>À faire</h3><div id="apFaire">' + (faire.length ? faire.map(f => '<button class="ap-faire" data-go="' + f[0] + '"><b>' + esc(f[1]) + '</b><small>' + esc(f[2]) + '</small></button>').join("") : '<p class="sous ap-rien">Rien à faire pour l\'instant.</p>') + '</div></div>'
      + '<div class="as-carte"><h3>Santé du site</h3><div id="apSante">' + ligne(null, "Version en ligne", "…", "apVer") + ligne(null, "Supabase", "…", "apSupa") + ligne(null, "Tests après publication", "…", "apTest") + ligne(null, "Surveillance", "…", "apSurv") + ligne(null, "Dernière sauvegarde", "…", "apSauv") + '</div>'
      + '<button class="abtn" data-go="auto">Automatisations</button></div>'
      + '<div class="as-carte"><h3>Fluidité (24 h)</h3><div id="apFlu"><p class="sous">Chargement…</p></div><button class="abtn" data-go="journaux">Voir les journaux</button></div>'
      + '</div><div class="as-grille">'
      + '<div class="as-carte"><h3>Les plus utilisés ce mois-ci</h3><div id="apUtil"><p class="sous">Chargement…</p></div><div class="ap-btns"><button class="abtn" data-go="stats">Toutes les statistiques</button><button class="abtn" id="apRap">Rapport à imprimer (direction)</button></div></div>'
      + '<div class="as-carte"><h3>Raccourcis</h3><div class="ap-rac">'
      + [["nouv", "Ajouter une nouveauté", "Quoi de neuf"], ["livres", "Cacher, mettre en vedette, « Nouveau »", "Livres"], ["profs", "Donner des livres, inviter un enseignant", "Comptes et accès"], ["groupes", "Groupes, ménage, formations, coffres", "Gestion de classe"]]
          .map(r => '<button class="as-lien" data-go="' + r[0] + '">' + esc(r[1]) + '<small>' + esc(r[2]) + '</small></button>').join("")
      + '</div></div></div>';
    z.querySelector("#apRap").onclick = () => rapport().catch(e => alert("Rapport impossible : " + e.message));
    z.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { if (b.dataset.go === "cfval") ouvrirIci(z, "outils-atelier.html?gestion=1#coffre=valider"); else if (b.dataset.go) A().aller(b.dataset.go); else { const p = document.getElementById("gPub"); if (p) p.scrollIntoView({ block:"center" }); } });
    const pose = (id, e, txt) => { const el = z.querySelector("#" + id); if (!el) return; el.className = "as-l " + (e === true ? "ok" : e === false ? "ko" : "neutre"); el.querySelector("b").textContent = txt; };
    try { const R = await verifsP(); pose("apVer", R.version.ok, R.version.txt); pose("apSupa", R.supa.ok, R.supa.txt); } catch(e){}
    wfP().then(W => { const t = W["test-pages.yml"], s = W["surveillance.yml"], b = W["sauvegarde-supabase.yml"];
      pose("apTest", ...etatTxt(t)); pose("apSurv", ...etatTxt(s)); pose("apSauv", ...etatTxt(b));
      if (t && t.fini && !t.ok) { const f = z.querySelector("#apFaire"); const r = f.querySelector(".ap-rien"); if (r) r.remove();
        f.insertAdjacentHTML("afterbegin", '<button class="ap-faire ko" data-go2="auto"><b>Un test a échoué après la dernière publication</b><small>Automatisations</small></button>'); f.querySelector("[data-go2]").onclick = () => A().aller("auto"); } });
    journP().then(L => { const el = z.querySelector("#apFlu"); if (!el) return; const v = L.filter(x => /fluidite/.test(x.titre) && !/essai/.test(x.titre));
      if (!v.length) { el.innerHTML = '<p class="sous">Aucun rapport : tout a été fluide, ou personne n\'a utilisé Métier+.</p>'; return; }
      const par = {}; v.forEach(x => { const a = appareilDe(x.titre); par[a] = par[a] || { n:0, acc:0, pire:0 }; par[a].n++; par[a].acc += accrDe(x.texte); par[a].pire = Math.max(par[a].pire, pireDe(x.texte)); });
      el.innerHTML = Object.entries(par).map(([a, p]) => ligne(p.pire < 300, esc(a.charAt(0).toUpperCase() + a.slice(1)), p.acc + " accrochage" + (p.acc > 1 ? "s" : "") + " · pire " + p.pire + " ms")).join(""); })
      .catch(() => { const el = z.querySelector("#apFlu"); if (el) el.innerHTML = '<p class="sous">Journaux non disponibles.</p>'; });
    (async () => { const el = z.querySelector("#apUtil"); try {
      const S = (A().stats && A().stats()) || await COFFRE.statsLire(), mois = new Date().toISOString().slice(0, 7);
      const top = (S || []).filter(r => r.mois === mois && !/^test:/.test(r.cle)).sort((a, b) => b.n - a.n).slice(0, 6);
      const nom = c => { const [k, v] = c.split(":"); const l = (window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : [])).find(x => x.fichier === v); return (l ? l.titre : v.replace(/[-_]/g, " ")) + ({ livre:"", quiz:" (quiz)", outil:" (outil)" }[k] || ""); };
      el.innerHTML = top.length ? top.map(r => '<div class="as-l neutre"><i></i><span>' + esc(nom(r.cle)) + '</span><b>' + r.n + '</b></div>').join("") : '<p class="sous">Pas encore de données ce mois-ci.</p>';
    } catch(e){ el.innerHTML = '<p class="sous">Statistiques non disponibles.</p>'; } })();
  }

  /* ---------- Automatisations ---------- */
  async function auto(z){
    z.innerHTML = '<div class="ap-tete"><h3>Automatisations</h3><p class="sous">Ce qui tourne tout seul. Les tâches GitHub ne coûtent aucun crédit Claude.</p></div>'
      + '<div class="as-carte"><h3>Sur GitHub</h3><div id="apWf"><p class="sous">Chargement…</p></div><p class="acces-err" id="apWfErr" hidden></p></div>'
      + '<div class="as-carte"><h3>Avec Claude</h3>'
      + '<div class="ap-wf"><div><b>Correction de la fluidité</b><small>jours de semaine, 16 h 20</small><p class="sous">Lit les journaux et les erreurs du jour, corrige ce qui est clair, teste, publie et t\'envoie un résumé.</p></div></div>'
      + '<div class="ap-wf"><div><b>Ménage des notes</b><small>le 1er du mois, 18 h 37</small><p class="sous">Range l\'historique de travail dans une archive et en fait un résumé (moins de crédits par session).</p></div></div>'
      + '<p class="sous" style="margin-top:10px">Pour changer l\'heure ou arrêter une de ces tâches, demande-le à Claude.</p></div>'
      + '<div class="as-carte"><h3>Copies de sauvegarde</h3><div id="apSv"><p class="sous">Chargement…</p></div>'
      + '<p class="sous" style="margin-top:10px">Chiffrées avec ton mot de passe de sauvegarde. Pour récupérer des données, demande-le à Claude.</p></div>';
    const W = await etatWorkflows(true), zw = z.querySelector("#apWf");
    zw.innerHTML = WF.map(w => { const r = W[w.f], [e, t] = etatTxt(r);
      return '<div class="ap-wf"><div><b>' + esc(w.nom) + '</b><small>' + esc(w.quand) + '</small><p class="sous">' + esc(w.txt) + '</p></div><div class="ap-wf-d">' + ligne(e, "Dernière fois", esc(t))
        + '<div class="ap-btns"><button type="button" class="abtn" data-runs="' + w.f + '">Dernières exécutions</button>'
        + (w.f === "test-pages.yml" ? "" : '<button class="abtn" data-lance="' + w.f + '">Lancer maintenant</button>') + '</div></div></div>'; }).join("");
    /* 28 nov. (Jeremy : « on ne quitte jamais le panneau ») : les exécutions GitHub se lisent dans un tiroir (GitHub refuse d'être affiché dans un cadre) */
    zw.querySelectorAll("[data-runs]").forEach(b => b.onclick = () => { const w = WF.find(x => x.f === b.dataset.runs), lien = "https://github.com/" + DEPOT + "/actions/workflows/" + w.f;
      tiroirOuvrir(w.nom, async el => { el.innerHTML = '<p class="sous">' + esc(w.txt) + '</p><div id="apRuns"><p class="sous">Chargement…</p></div><div class="ap-btns" style="margin-top:12px"><button type="button" class="abtn" id="apRunsCp">Copier le lien GitHub</button></div>';
        el.querySelector("#apRunsCp").onclick = e => { try { navigator.clipboard.writeText(lien); e.target.textContent = "Lien copié"; } catch(x){} };
        try { const j = await delai(fetch(GH + "/actions/workflows/" + w.f + "/runs?per_page=10", { cache:"no-store" }).then(r => r.json())), L = j.workflow_runs || [];
          el.querySelector("#apRuns").innerHTML = L.length ? L.map(r => { const fini = r.status === "completed", d = fini && r.run_started_at ? Math.round((new Date(r.updated_at) - new Date(r.run_started_at)) / 1000) : 0;
            return ligne(fini ? r.conclusion === "success" : null, dateH(r.created_at), (fini ? (r.conclusion === "success" ? "réussi" : r.conclusion === "cancelled" ? "annulé" : "échec") : "en cours") + (d ? " · " + (d >= 60 ? Math.round(d / 60) + " min" : d + " s") : "") + " · " + ({ push:"publication", schedule:"horaire", workflow_dispatch:"lancé à la main" }[r.event] || esc(r.event))); }).join("") : '<p class="sous">Aucune exécution.</p>'; }
        catch(e){ el.querySelector("#apRuns").innerHTML = '<p class="sous">GitHub ne répond pas.</p>'; } }); });
    zw.querySelectorAll("[data-lance]").forEach(b => b.onclick = async () => { const er = z.querySelector("#apWfErr"); er.hidden = true; b.disabled = true; b.textContent = "Lancé…";
      try { await lancer(b.dataset.lance); setTimeout(() => auto(z), 15000); } catch(e){ er.textContent = e.message; er.hidden = false; b.disabled = false; b.textContent = "Lancer maintenant"; } });
    try { const j = await delai(fetch(GH + "/actions/artifacts?per_page=20", { cache:"no-store" }).then(r => r.json()));
      const L = (j.artifacts || []).filter(a => /^sauvegarde-/.test(a.name)).slice(0, 8), zs = z.querySelector("#apSv");
      zs.innerHTML = L.length ? L.map(a => ligne(!a.expired, dateH(a.created_at), a.expired ? "expirée" : Math.round(a.size_in_bytes / 1024) + " Ko · " + "garde jusqu'au " + new Date(a.expires_at).toLocaleDateString("fr-CA", { day:"numeric", month:"short" }))).join("")
        : '<p class="sous">Aucune copie pour l\'instant.</p>';
    } catch(e){ z.querySelector("#apSv").innerHTML = '<p class="sous">GitHub ne répond pas.</p>'; }
  }

  /* ---------- Fluidité ---------- */
  let J_H = 24, J_APP = "tous";
  async function fluidite(z){
    z.innerHTML = '<div class="ap-tete"><h3>Fluidité</h3><p class="sous">Rapports des appareils des enseignants connectés (accrochages de plus de 80 ms), gardés 30 jours. Aucun nom.</p></div>'
      + '<div class="acces-per">' + [[24, "24 h"], [72, "3 jours"], [168, "7 jours"]].map(([h, l]) => '<button class="abtn' + (J_H === h ? ' prim' : '') + '" data-h="' + h + '">' + l + '</button>').join("") + '</div><div id="apJ"><p class="sous">Chargement…</p></div>';
    z.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { J_H = +b.dataset.h; fluidite(z); });
    const zj = z.querySelector("#apJ");
    let L; try { L = (await journaux(J_H)).filter(x => !/essai/.test(x.titre)); } catch(e){ zj.innerHTML = '<p class="acces-err">' + esc(e.message) + '</p>'; return; }
    if (!L.length) { zj.innerHTML = '<p class="sous">Aucun rapport pour cette période.</p>'; return; }
    const apps = [...new Set(L.map(x => appareilDe(x.titre)))].sort();
    const V = J_APP === "tous" ? L : L.filter(x => appareilDe(x.titre) === J_APP);
    const pages = {}; V.forEach(x => String(x.texte).split("\n").forEach(l => { const m = l.match(/^- (.+?) : (\d+) fois, pire (\d+) ms/); if (!m) return; const k = m[1].replace(/ · (geste|doigt|2 doigts)$/, ""); pages[k] = pages[k] || { n:0, pire:0 }; pages[k].n += +m[2]; pages[k].pire = Math.max(pages[k].pire, +m[3]); }));
    zj.innerHTML = '<div class="acces-per">' + ["tous", ...apps].map(a => '<button class="abtn' + (J_APP === a ? ' prim' : '') + '" data-app="' + esc(a) + '">' + esc(a === "tous" ? "Tous les appareils" : a) + '</button>').join("") + '</div>'
      + '<div class="as-grille"><div class="as-carte"><h3>Où ça accroche</h3>' + (Object.keys(pages).length ? Object.entries(pages).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([k, p]) => ligne(p.pire < 300, esc(k), p.n + " fois · pire " + p.pire + " ms")).join("") : '<p class="sous">Rien.</p>') + '</div>'
      + '<div class="as-carte"><h3>Résumé</h3>' + ligne(null, "Rapports", V.length) + ligne(null, "Accrochages", V.reduce((s, x) => s + accrDe(x.texte), 0)) + ligne(V.every(x => pireDe(x.texte) < 300), "Pire pause", Math.max(0, ...V.map(x => pireDe(x.texte))) + " ms")
      + '<p class="sous" style="margin-top:10px">La tâche de 16 h 20 lit ces rapports et corrige ce qui est clair.</p></div></div>'
      + '<div class="as-carte"><h3>Rapports</h3>' + V.slice(0, 60).map(x => '<details class="ap-rap"><summary><b>' + esc(appareilDe(x.titre)) + '</b><span>' + dateH(x.t) + '</span><em>' + accrDe(x.texte) + ' accrochages · pire ' + pireDe(x.texte) + ' ms</em></summary><pre>' + esc(x.texte) + '</pre></details>').join("") + '</div>';
    zj.querySelectorAll("[data-app]").forEach(b => b.onclick = () => { J_APP = b.dataset.app; fluidite(z); });
  }

  /* ---------- Gestion de classe (25 nov.; nom du 29 nov.; 30 nov. : VRAIE section du panneau, js/admin-sec-classe.js, plus de cadre) ----------
     adresse : GC_HASH (anciennes adresses ci-dessous), sessionStorage.mpClasse (index.html#classe=…), sessionStorage.mpDossier (index.html#dossier=<id>) */
  let GC_HASH = "";
  function groupes(z){
    let h = GC_HASH; GC_HASH = "";
    try { const x = sessionStorage.getItem("mpClasse"); if (x !== null){ sessionStorage.removeItem("mpClasse"); if (!h) h = x; }
      const d = sessionStorage.getItem("mpDossier"); if (d){ sessionStorage.removeItem("mpDossier"); if (!h) h = "#dossiers=" + d; } } catch(e){}
    if (window.ADMIN_CLASSE) return ADMIN_CLASSE.vue(z, h);
    z.innerHTML = '<p class="acces-err">La Gestion de classe n\'a pas pu se charger. Recharge la page.</p>'; }
  /* ---------- Classe et atelier : RETIRÉE le 30 nov. (Jeremy). Liens → Gestion de classe (ménage, formations du registre, inventaires), Signalements et état (horaires, pages d'essai), Magasin (comptoir), rail (Labo). ---------- */
  /* 25 nov. (Jeremy : « cette page devrait être en plein écran, dans le panneau c'est comme une page coupée ») :
     l'outil s'ouvre par-dessus tout l'écran, avec une barre « ‹ Retour »; le panneau reste ouvert derrière */
  /* 25 nov. (Jeremy : « une statistique des raccords sortis ») : raccords remis aux élèves, par période et par groupe (données anonymes) */
  /* 25 nov. (Jeremy : « le magasinier déclare les pièces à commander; une feuille prête à soumissionner ») */
  async function aCommanderMg(c){ if (!c) return;
    const rq = (f, a) => fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" }).then(r => { if (!r.ok) throw new Error("Supabase ne répond pas"); return r.json(); });
    /* 26 nov. : écrire passe par la clé (enseignant : « prof:<compte>:<jeton d'approbation> »); avant l'installation, anciennes fonctions */
    const idP = localStorage.getItem("dernierId") || "", jP = (() => { try { return JSON.parse(localStorage.getItem("magJeton|" + idP) || "\"\""); } catch(e){ return ""; } })(), cleP = "prof:" + idP + ":" + jP;
    const rqC = async (f, a) => { try { return await rq(f + "_c", Object.assign({ p_cle:cleP }, a)); } catch(e){ return rq(f, a); } };
    let L; try { L = await rqC("magasin_acommander_liste"); } catch(e){ c.innerHTML = '<h3>Pièces à commander</h3><p class="sous">Liste indisponible pour l\'instant.</p>'; return; }
    const A = L.filter(x => !x.fait), F = L.filter(x => x.fait), d = t => new Date(t).toLocaleDateString("fr-CA", { day:"numeric", month:"short" });
    /* 26 nov. (Jeremy : « le même look » que le comptoir : photos, étapes simples) */
    const acPh = x => { const r = MG && x.n ? MG.raccords.find(a => a.n === x.n) : null, u = r ? mgPhoto(r) : ""; return u ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=ap-ci-v></span>\'">' : '<span class="ap-ci-v"></span>'; };
    const ligne = x => '<label class="ac2-l">' + acPh(x) + '<span class="t"><b>' + esc(x.nom) + '</b><small>' + esc([x.n, x.note, "demandé le " + d(x.fait ? x.t_fait : x.t)].filter(Boolean).join(" · ")) + '</small></span><span class="ac2-q">' + x.q + '</span><span class="ac2-c"><input type="checkbox" data-acf="' + x.id + '"' + (x.fait ? " checked" : "") + '> Commandé</span></label>';
    c.innerHTML = '<div class="as-th"><h3>Pièces à commander · ' + A.length + '</h3></div><p class="sous">Le magasinier les ajoute au comptoir (« Pièces à commander »). Coche une pièce quand elle est commandée.</p><div class="ac2"><b>1. Quelle pièce ?</b><input id="acNom" type="search" autocomplete="off" placeholder="Cherche : coude 90 ABS 2, té cuivre 3/4…" maxlength="120"><div class="ac2-s" id="acSug"></div><div class="ac2-ch" id="acCh" hidden></div>'
      + '<b>2. Combien ?</b><div class="ac2-n"><button class="abtn" data-dq="-1">−</button><b id="acQte">1</b><button class="abtn" data-dq="1">+</button>' + [5, 10, 25, 50].map(n => '<button class="abtn" data-nq="' + n + '">' + n + '</button>').join("") + '</div><button class="abtn prim" id="acPlus" style="width:100%;min-height:46px;margin-top:8px">Ajouter à la liste</button></div>'
      + (A.length ? '<div class="acces-per"><button class="abtn prim" id="acMel">Envoyer par courriel</button><button class="abtn" id="acImp">PDF à remplir (fournisseur)</button><button class="abtn" id="acCsv">Exporter (CSV)</button></div><p class="sous" id="acMsg" style="margin:4px 0"></p><details id="acSigD" style="margin:4px 0 8px"><summary class="sous">Ma signature (en bas de la feuille)</summary><textarea id="acSig" rows="5" style="width:100%;max-width:520px;margin-top:6px;font:inherit"></textarea><br><button class="abtn" id="acSigOk">Enregistrer</button></details>'
        + '<div class="ac2-liste">' + A.map(ligne).join("") + '</div>' : '<p class="sous">Rien à commander pour l\'instant.</p>')
      + (F.length ? '<details style="margin-top:10px"><summary>Déjà commandées (60 jours) · ' + F.length + '</summary><div class="ac2-liste">' + F.map(ligne).join("") + '</div></details>' : "");
    c.querySelectorAll("[data-acf]").forEach(b => b.onchange = async () => { try { await rqC("magasin_acommander_maj", { p_id:+b.dataset.acf, p_fait:b.checked }); } catch(e){} aCommanderMg(c); });
    const csv = c.querySelector("#acCsv"); if (csv) csv.onclick = () => { const t = "Description;Quantité;Prix unitaire;Total\n" + A.map(x => [x.nom, x.q, "", ""].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t], { type:"text/csv" })); a.download = "pieces-a-commander-" + new Date().toLocaleDateString("en-CA") + ".csv"; a.click(); };
    /* 25 nov. (Jeremy : « plus beau, et on les envoie par courriel ») : styles en ligne (Outlook les garde quand on colle) */
    const feuille = courriel => { const bleu = "#1F5F8B", date = new Date().toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }), no = "DS-" + new Date().toLocaleDateString("en-CA").replace(/-/g, "");
      const td = "padding:8px 10px;border-bottom:1px solid #DDE3EA;font:14px Segoe UI,Arial,sans-serif;color:#1E2A44", tdv = td + ";border-left:1px solid #DDE3EA;width:90px";
      const champ = t => '<td style="padding:14px 16px 2px 0;font:11px Segoe UI,Arial,sans-serif;color:#6B7280;border-bottom:1px solid #9AA5B5;width:50%">' + t + '</td>';
      return '<div style="max-width:720px;font:14px Segoe UI,Arial,sans-serif;color:#1E2A44">'
        + '<table style="width:100%;border-collapse:collapse"><tr><td style="vertical-align:middle"><img src="' + location.origin + '/img/pavillon-avenir.png" alt="Pavillon de l\'Avenir" style="height:60px"></td>'
        + '<td style="text-align:right;vertical-align:middle"><div style="font:700 22px Segoe UI,Arial,sans-serif;color:' + bleu + '">Demande de soumission</div><div style="font:13px Segoe UI,Arial,sans-serif;color:#6B7280">' + no + ' · ' + date + '</div></td></tr></table>'
        + '<div style="height:4px;background:' + bleu + ';border-radius:2px;margin:12px 0 4px"></div>'
        + '<p style="margin:10px 0 4px;font:14px Segoe UI,Arial,sans-serif">Bonjour,<br>Pourriez-vous nous faire parvenir vos prix et votre délai de livraison pour les pièces suivantes ? Merci !</p>'
        + '<p style="margin:0 0 6px;font:12px Segoe UI,Arial,sans-serif;color:#6B7280">Atelier de plomberie-chauffage · Pavillon de l\'Avenir, Centre de formation professionnelle</p>'
        + '<table style="width:100%;border-collapse:collapse;margin:6px 0 14px"><tr>' + champ("Fournisseur") + champ("N° de soumission") + '</tr><tr>' + champ("Représentant") + champ("Date de livraison prévue") + '</tr></table>'
        + '<table style="width:100%;border-collapse:collapse;border:1px solid #DDE3EA"><tr style="background:' + bleu + '"><th style="' + td + ';color:#fff;text-align:left;width:30px">#</th><th style="' + td + ';color:#fff;text-align:left">Description</th><th style="' + td + ';color:#fff;text-align:right;width:60px">Qté</th><th style="' + tdv + ';color:#fff;text-align:right">Prix unitaire</th><th style="' + tdv + ';color:#fff;text-align:right">Total</th></tr>'
        + A.map((x, i) => '<tr style="background:' + (i % 2 ? "#F4F7FA" : "#fff") + '"><td style="' + td + ';color:#6B7280">' + (i + 1) + '</td><td style="' + td + '">' + esc(x.nom) + '</td><td style="' + td + ';text-align:right;font-weight:700">' + x.q + '</td><td style="' + tdv + '"></td><td style="' + tdv + '"></td></tr>').join("")
        + ['Sous-total', 'TPS (5 %)', 'TVQ (9,975 %)', 'Total'].map((t, k) => '<tr><td colspan="4" style="' + td + ';text-align:right;' + (k === 3 ? 'font-weight:700;background:#F4F7FA' : '') + '">' + t + '</td><td style="' + tdv + (k === 3 ? ';background:#F4F7FA' : '') + '"></td></tr>').join("")
        + '</table><p style="margin:14px 0 0;font:12px Segoe UI,Arial,sans-serif;color:#6B7280">' + A.length + ' article' + (A.length > 1 ? 's' : '') + ' · ' + A.reduce((n, x) => n + +x.q, 0) + ' pièces au total</p>'
        + (courriel ? "" : (() => { const L = signature().split("\n").filter(x => x.trim()); const ph = (localStorage.getItem("dernierId") || "") === "jeremy.raymond" ? location.origin + "/img/signature-jeremy.jpg" : "";
          return L.length ? '<table style="margin-top:26px;border-collapse:collapse"><tr>' + (ph ? '<td style="vertical-align:middle;padding:0 14px 0 0"><img src="' + ph + '" alt="" width="84" height="84" style="width:84px;height:84px;border-radius:50%;display:block"></td>' : '') + '<td style="vertical-align:middle"><div style="padding-left:12px;border-left:4px solid ' + bleu + ';font:13px/1.45 Segoe UI,Arial,sans-serif;color:#1E2A44"><div style="font:700 15px Segoe UI,Arial,sans-serif;color:' + bleu + '">' + esc(L[0]) + '</div>' + L.slice(1).map(x => '<div' + (/^«/.test(x.trim()) ? ' style="margin-top:4px;font-style:italic;color:#6B7280"' : '') + '>' + (/@/.test(x) ? '<a href="mailto:' + esc(x.trim()) + '" style="color:' + bleu + '">' + esc(x.trim()) + '</a>' : esc(x)) + '</div>').join("") + '</div></td></tr></table>' : ""; })())
        + '</div>'; };
    /* 25 nov. (Jeremy : « mets ma signature courriel en bas ») : signature gardée sur cet appareil, modifiable */
    function signature(){ const m = (() => { try { return localStorage.getItem("sigSoumission"); } catch(e){ return null; } })(); if (m != null) return m;
      const id = localStorage.getItem("dernierId") || "", nom = localStorage.getItem("dernierNom") || "";
      return id === "jeremy.raymond" ? "Jérémy Raymond\nEnseignant en plomberie et chauffage\nDEP Plomberie et chauffage\nPavillon de l'Avenir\nCentre de services scolaire de Kamouraska–Rivière-du-Loup\nraymjere@csskamloup.gouv.qc.ca\n« La meilleure façon de prédire l'avenir, c'est de le créer. »" : (nom ? nom + "\nPavillon de l'Avenir, Centre de formation professionnelle" : ""); }
    { let choix = null, qte = 1; const inp = c.querySelector("#acNom"), sug = c.querySelector("#acSug"), ch = c.querySelector("#acCh"), qv = c.querySelector("#acQte");
      if (window.RechercheMag && MG && !aCommanderMg.prep) { RechercheMag.preparer(MG.raccords.map(a => Object.assign({}, a))); aCommanderMg.prep = true; }   /* copies : le catalogue reste propre */
      const carte = a => { const u = a.n ? mgPhoto(MG.raccords.find(r => r.n === a.n) || a) : ""; return (u ? '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=ap-ci-v></span>\'">' : '<span class="ap-ci-v"></span>') + '<span class="t"><b>' + esc(a.nom) + '</b><small>' + esc([a.n, [a.r, ...(a.r2 || [])].filter(Boolean).join(", ")].filter(Boolean).join(" · ")) + '</small></span>'; };
      const montrer = () => { ch.hidden = !choix; if (choix) { ch.innerHTML = carte(choix) + '<button class="abtn" id="acChX">Changer</button>'; ch.querySelector("#acChX").onclick = () => { choix = null; montrer(); inp.focus(); }; } };
      inp.oninput = () => { const t = inp.value.trim(); if (!t) { sug.innerHTML = ""; return; } const L = window.RechercheMag ? RechercheMag.chercher(t).L.slice(0, 6) : [];
        sug.innerHTML = L.map((a, k) => '<button class="ac2-p" data-k="' + k + '">' + carte(a) + '</button>').join("") + '<button class="ac2-p libre" data-k="-1"><span class="t"><b>« ' + esc(t) + ' »</b><small>Pas dans la liste ? Ajouter ce nom tel quel</small></span></button>';
        sug.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const k = +b.dataset.k; choix = k < 0 ? { n:"", nom:t } : L[k]; sug.innerHTML = ""; inp.value = ""; montrer(); }); };
      c.querySelectorAll("[data-dq]").forEach(b => b.onclick = () => { qte = Math.max(1, Math.min(9999, qte + +b.dataset.dq)); qv.textContent = qte; });
      c.querySelectorAll("[data-nq]").forEach(b => b.onclick = () => { qte = +b.dataset.nq; qv.textContent = qte; });
      const plus = c.querySelector("#acPlus"); plus.onclick = async () => { const t = inp.value.trim(); if (!choix && t.length >= 2) choix = { n:"", nom:t }; if (!choix) { inp.focus(); return; }   /* 26 nov. : ajout par l'enseignant */
        plus.disabled = true; try { await rqC("magasin_acommander_ajouter", { p_n:choix.n || null, p_nom:choix.nom, p_q:qte, p_note:null }); } catch(e){} aCommanderMg(c); }; }
    const sg = c.querySelector("#acSig"); if (sg) { sg.value = signature(); c.querySelector("#acSigOk").onclick = () => { try { localStorage.setItem("sigSoumission", sg.value); } catch(e){} c.querySelector("#acSigD").open = false; const z = c.querySelector("#acMsg"); if (z) z.textContent = "Signature enregistrée sur cet appareil."; }; }
    /* 26 nov. (Jeremy : « le PDF est modifiable et tout s'additionne pour le fournisseur ? ») : PDF à remplir, totaux et taxes calculés */
    const imp = c.querySelector("#acImp"); if (imp) imp.onclick = async () => { const z = c.querySelector("#acMsg"); imp.disabled = true; if (z) z.textContent = "Préparation du PDF…";
      try { if (!window.SoumissionPDF) await new Promise((ok, non) => { const s = document.createElement("script"); s.src = "js/soumission-pdf.js?v=2"; s.onload = ok; s.onerror = () => non(new Error("fichier introuvable")); document.head.appendChild(s); });
        const no = "DS-" + new Date().toLocaleDateString("en-CA").replace(/-/g, ""), id = localStorage.getItem("dernierId") || "";
        const b = await SoumissionPDF.creer(A, { no, date:new Date().toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }), signature:signature().split("\n"), photo:id === "jeremy.raymond" ? "img/signature-jeremy.jpg" : null, logo:"img/pavillon-avenir.png" });
        const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "Demande-de-soumission-" + no + ".pdf"; a.click();
        if (z) z.textContent = "PDF téléchargé : joins-le à ton courriel. Le fournisseur inscrit ses prix, les totaux se calculent seuls."; }
      catch(e){ if (z) z.textContent = "PDF impossible : " + e.message; }
      imp.disabled = false; };
    /* courriel : la feuille est copiée (tableau mis en forme, sans signature : Outlook ajoute la sienne) et le courriel s'ouvre; il reste à coller (Ctrl+V) */
    const mel = c.querySelector("#acMel"); if (mel) mel.onclick = async () => { const h = feuille(true), t = "Demande de soumission\n\n" + A.map((x, i) => (i + 1) + ". " + x.nom + " : " + x.q).join("\n");
      let ok = false; try { await navigator.clipboard.write([new ClipboardItem({ "text/html":new Blob([h], { type:"text/html" }), "text/plain":new Blob([t], { type:"text/plain" }) })]); ok = true; } catch(e){}
      location.href = "mailto:?subject=" + encodeURIComponent("Demande de soumission - Pavillon de l'Avenir (plomberie-chauffage)") + (ok ? "" : "&body=" + encodeURIComponent("Bonjour,\n\nPourriez-vous nous faire parvenir vos prix et votre délai de livraison pour les pièces suivantes ?\n\n" + t.split("\n\n")[1] + "\n\nMerci !"));
      const z = c.querySelector("#acMsg"); if (z) z.textContent = ok ? "Feuille copiée. Dans le courriel qui s'ouvre, colle-la (Ctrl+V) dans le message, puis ajoute l'adresse du fournisseur." : "Le courriel s'ouvre avec la liste en texte. Pour la version mise en forme, utilise « Feuille de soumission » et enregistre-la en PDF."; };
  }
  let ST_P = "30", ST_G = "";
  /* 25 nov. (Jeremy : « de beaux graphiques pour l'achalandage ») : barres SVG simples, une seule couleur, valeur au survol (title) */
  function barres(D, o){ o = o || {}; const W = 360, H = o.h || 160, g = 24, b = 18, max = Math.max(1, ...D.map(d => d.v)), pas = (W - g) / Math.max(1, D.length), lb = Math.max(2, Math.min(pas - 3, 30));
    const y = v => H - b - (H - b - 8) * v / max, tick = Math.max(1, Math.ceil(D.length / 12));
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ap-gr" role="img" aria-label="' + esc(o.titre || "") + '"><line x1="' + g + '" x2="' + W + '" y1="' + (H - b) + '" y2="' + (H - b) + '" class="ax"/>'
      + '<text x="' + (g - 6) + '" y="' + (y(max) + 4) + '" text-anchor="end" class="tk">' + max + '</text><line x1="' + g + '" x2="' + W + '" y1="' + y(max) + '" y2="' + y(max) + '" class="gr"/>'
      + D.map((d, i) => { const x = g + i * pas + (pas - lb) / 2, h = Math.max(d.v ? 3 : 0, H - b - y(d.v));
        return '<g><title>' + esc(d.tip || (d.l + " : " + d.v)) + '</title><rect x="' + (g + i * pas) + '" y="0" width="' + pas + '" height="' + (H - b) + '" fill="transparent"/>'
          + (d.v ? '<path d="M' + x + ' ' + (H - b) + 'v-' + Math.max(0, h - 3) + 'q0-3 3-3h' + (lb - 6) + 'q3 0 3 3v' + Math.max(0, h - 3) + 'z" class="br"/>' : "")
          + (i % tick === 0 ? '<text x="' + (x + lb / 2) + '" y="' + (H - 4) + '" text-anchor="middle" class="tk">' + esc(d.l) + '</text>' : "") + '</g>'; }).join("") + '</svg>'; }
  function achalandage(A, L, depuis){ if (!A || !A.envoyes) return "";
    const tuile = (n, t) => '<div class="ap-tu"><b>' + n + '</b><span>' + t + '</span></div>';
    const jours = [], m = new Map((A.jours || []).map(x => [x.j, x.n])), d0 = new Date(depuis + "T12:00:00"), d1 = new Date(), J = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
    const premier = A.jours.length ? new Date(A.jours[0].j + "T12:00:00") : d1; for (let d = new Date(Math.max(d0, premier)); d <= d1; d = new Date(+d + 864e5)) { if (d.getDay() % 6 === 0) continue; const k = d.toISOString().slice(0, 10);
      jours.push({ l:d.getDate() + "/" + (d.getMonth() + 1), v:+(m.get(k) || 0), tip:J[d.getDay()] + " " + d.getDate() + "/" + (d.getMonth() + 1) + " : " + (m.get(k) || 0) + " panier(s)" }); }
    const hm = new Map((A.heures || []).map(x => [x.h, x.n])), heures = []; for (let h = 7; h <= 17; h++) heures.push({ l:h + " h", v:+(hm.get(h) || 0), tip:h + " h à " + (h + 1) + " h : " + (hm.get(h) || 0) + " passage(s) au comptoir" });
    const sm = new Map((A.semaine || []).map(x => [x.d, x.n])), sem = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"].map((t, i) => ({ l:t, v:+(sm.get(i + 1) || 0), tip:t + " : " + (sm.get(i + 1) || 0) + " passage(s)" }));
    const top = L.slice(0, 8), mx = Math.max(1, ...top.map(r => +r.q));
    return '<div class="ap-tus">' + tuile(A.envoyes, "paniers envoyés") + tuile(A.remis, "remis au comptoir") + tuile(A.refuses, "refusés") + tuile(L.reduce((x, r) => x + +r.q, 0), "raccords sortis") + '</div>'
      + '<div class="ap-grs"><div><h4>Paniers par jour</h4>' + barres(jours.slice(-60), { titre:"Paniers par jour" }) + '</div>'
      + '<div><h4>Heures de pointe au comptoir</h4>' + barres(heures, { titre:"Heures de pointe" }) + '</div>'
      + '<div><h4>Jours les plus achalandés</h4>' + barres(sem, { titre:"Jours de la semaine" }) + '</div>'
      + (top.length ? '<div><h4>Raccords les plus demandés</h4><div class="ap-top">' + top.map(r => '<div title="' + esc(r.nom + " : " + r.q) + '"><span>' + esc(r.nom) + '</span><i style="width:' + Math.max(2, 100 * r.q / mx) + '%"></i><b>' + r.q + '</b></div>').join("") + '</div></div>' : "")
      + '</div>'; }
  let ST_TOUT = false;
  async function statsMg(c){ if (!c) return;
    const jour = d => d.toISOString().slice(0, 10), auj = new Date(), an = auj.getMonth() >= 7 ? auj.getFullYear() : auj.getFullYear() - 1;
    const P = { "7":["7 jours", jour(new Date(Date.now() - 6 * 864e5))], "30":["30 jours", jour(new Date(Date.now() - 29 * 864e5))], "an":["Depuis le 1er août", an + "-08-01"], "tout":["Tout", "2026-01-01"] };
    const rq = (f, a) => fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" }).then(r => { if (!r.ok) throw new Error("Supabase ne répond pas"); return r.json(); });
    let L, G, A = null; try { [L, G, A] = await Promise.all([rq("panier_stats", { p_depuis:P[ST_P][1], p_groupe:ST_G || null }), rq("panier_stats_groupes"), rq("panier_achalandage", { p_depuis:P[ST_P][1], p_groupe:ST_G || null }).catch(() => null)]); } catch(e){ c.innerHTML = '<h3>Raccords sortis</h3><p class="acces-err">' + esc(e.message) + '</p>'; return; }
    const tot = L.reduce((x, r) => x + +r.q, 0);
    c.innerHTML = '<div class="as-th"><h3>Raccords sortis · ' + tot + ' pièce' + (tot > 1 ? 's' : '') + '</h3></div>'
      + '<div class="acces-per">' + Object.entries(P).map(([k, [t]]) => '<button class="abtn' + (k === ST_P ? ' prim' : '') + '" data-stp="' + k + '">' + t + '</button>').join("")
      + '<select id="stG" style="margin-left:8px"><option value="">Tous les groupes</option>' + G.map(g => '<option' + (g.groupe === ST_G ? ' selected' : '') + '>' + esc(g.groupe) + '</option>').join("") + '</select>'
      + (L.length ? '<button class="abtn" id="stCsv" style="margin-left:auto">Exporter (CSV)</button>' : '') + '</div>'
      + achalandage(A, L, P[ST_P][1])
      + (L.length ? '<table class="ap-st"><thead><tr><th>Raccord</th><th>N° d\'article</th><th>Quantité</th><th>Commandes</th></tr></thead><tbody>'
        + L.map((r, k) => '<tr' + (k >= 5 && !ST_TOUT ? ' hidden' : '') + '><td>' + esc(r.nom) + '</td><td>' + esc(r.n) + '</td><td><b>' + r.q + '</b></td><td>' + r.fois + '</td></tr>').join("") + '</tbody></table>'
        /* 26 nov. (Jeremy : « pas besoin de voir toute la liste par défaut ») : les 5 plus sortis, puis « Voir les N » */
        + (L.length > 5 ? '<button class="abtn" id="stTout" style="margin-top:6px">' + (ST_TOUT ? 'Voir seulement les 5 plus sortis' : 'Voir les ' + L.length + ' raccords') + '</button>' : '')
        : '<p class="sous">Aucun raccord remis pour cette période. Les raccords comptent quand le magasinier touche « Remis à l\'élève ».</p>');
    c.querySelectorAll("[data-stp]").forEach(b => b.onclick = () => { ST_P = b.dataset.stp; statsMg(c); });
    c.querySelector("#stG").onchange = e => { ST_G = e.target.value; statsMg(c); };
    const vt = c.querySelector("#stTout"); if (vt) vt.onclick = () => { ST_TOUT = !ST_TOUT; c.querySelectorAll(".ap-st tbody tr").forEach((tr, k) => tr.hidden = k >= 5 && !ST_TOUT); vt.textContent = ST_TOUT ? "Voir seulement les 5 plus sortis" : "Voir les " + L.length + " raccords"; };
    const x = c.querySelector("#stCsv"); if (x) x.onclick = () => { const csv = "Raccord;N° d'article;Quantité;Commandes\n" + L.map(r => [r.nom, r.n, r.q, r.fois].map(v => '"' + String(v ?? "").replace(/"/g, '""') + '"').join(";")).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type:"text/csv" })); a.download = "raccords-sortis-" + P[ST_P][1] + (ST_G ? "-" + ST_G : "") + ".csv"; a.click(); };
  }
  /* 28 nov. (Jeremy : « on ne devrait JAMAIS quitter le panneau ») : l'outil s'ouvre dans un cadre posé sur la scène du panneau;
     le rail d'icônes et la barre du haut restent visibles (toucher une section ou un onglet ferme le cadre). Ailleurs qu'au panneau : plein écran. */
  function ouvrirIci(z, url, titre, retour, nomRetour, isole, gc){   /* isole (29 nov.) : contenu venu d'ailleurs (proposition) → cadre sans script ni accès au site */
    /* 29 nov. (Jeremy : « il ne doit rester qu'une entrée ») : anciennes adresses (Gestion d'atelier de l'administration, Coffres) → Gestion de classe, bon onglet */
    const mC = /^coffres\.html\?gestion=1&admin=1(?:&ong=(\w+))?$/.exec(url), mG = /^outils-atelier\.html\?gestion=1(#[\w=-]*)?$/.exec(url);
    if ((mC || mG) && window.ACCES_ADMIN && ACCES_ADMIN.aller){ GC_HASH = mC ? "#coffre" + (mC[1] ? "=" + mC[1] : "") : (mG[1] || ""); ACCES_ADMIN.aller("groupes"); return; }   /* 30 nov. : jamais dans un cadre */
    const vieux = document.querySelector(".ap-plein"); if (vieux && vieux.__fermer) vieux.__fermer(true); else if (vieux) vieux.remove();
    const ov = document.getElementById("accesOv"), sc0 = document.querySelector("#accesBox .ad-scene");
    const o = document.createElement("div"); o.className = "ap-plein" + (sc0 ? " ap-ici" : "");
    o.innerHTML = '<div class="ap-plein-t"><button type="button" class="abtn" id="apRet">‹ Retour' + (nomRetour ? ' à ' + esc(nomRetour) : '') + '</button><b>' + esc(titre) + '</b></div><iframe title="' + esc(titre) + '"' + (isole ? ' sandbox=""' : '') + ' src="' + esc(url) + '"></iframe>';
    const place = () => { const s = document.querySelector("#accesBox .ad-scene"); if (!s){ if (o.classList.contains("ap-ici")) fermer(true); return; } const r = s.getBoundingClientRect();
      Object.assign(o.style, { left:(r.left + 6) + "px", top:(r.top + 14) + "px", width:Math.max(0, r.width - 12) + "px", height:Math.max(0, r.height - 20) + "px" }); };
    const avant = document.documentElement.style.overflow;
    if (sc0){ ov.appendChild(o); place(); setTimeout(place, 260); setTimeout(place, 700); }
    else { document.body.appendChild(o); document.documentElement.style.overflow = "hidden"; }
    const esc2 = e => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) fermer(); };
    /* rail, onglets, fermeture du panneau : le cadre part sans rien redessiner */
    const ailleurs = e => { if (e.target.closest && e.target.closest(".ad-nav [data-sec], .ad-onglets [data-ong], #adFerme, #gNon, #adPrim")) fermer(true); };
    function fermer(seul){ o.remove(); if (!sc0) document.documentElement.style.overflow = avant; removeEventListener("keydown", esc2); removeEventListener("resize", place); document.removeEventListener("click", ailleurs, true); if (retour && !seul && z && z.isConnected) retour(z); }
    o.__fermer = fermer;
    addEventListener("keydown", esc2); addEventListener("resize", place); document.addEventListener("click", ailleurs, true);
    o.querySelector("#apRet").onclick = () => fermer();
    const f = o.querySelector("iframe");
    f.onload = () => { let d; try { d = f.contentDocument; } catch(e){ return; } if (!d || !d.head) return;
      const st = d.createElement("style"); st.textContent = ".mp-tete,.mp-pied,footer.mp-pied{display:none!important}"; d.head.appendChild(st); };
  }
  /* Tiroir de détail générique (à droite, dans le panneau) */
  function tiroirOuvrir(titre, remplir, large){
    const B = document.getElementById("accesBox"); B.querySelectorAll(".ad-voile,.ad-tiroir").forEach(e => e.remove());
    B.insertAdjacentHTML("beforeend", '<div class="ad-voile"></div><aside class="ad-tiroir' + (large ? ' large' : '') + '" role="dialog" aria-label="' + esc(titre) + '"><div class="ad-th"><h2>' + esc(titre) + '</h2><button type="button" class="ad-tf" aria-label="Fermer">' + SVG('<path d="M6 6l12 12M18 6 6 18"/>') + '</button></div><div class="ad-tl"></div></aside>');
    const v = B.querySelector(".ad-voile"), t = B.querySelector(".ad-tiroir"), fermerT = () => { v.classList.remove("on"); t.classList.remove("on"); setTimeout(() => { v.remove(); t.remove(); }, 450); };
    v.onclick = fermerT; t.querySelector(".ad-tf").onclick = fermerT;
    remplir(t.querySelector(".ad-tl"), fermerT);
    requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add("on"); t.classList.add("on"); }));
    return fermerT;
  }



  /* ---------- Magasin de raccords (25 nov.) ---------- */
  let MG = null, MG_TXT = "", MG_Q = "", MG_MSG = "", MG_MOD = -1;
  async function chargerMg(){ const t = await (await fetch("magasin-catalogue.json?t=" + Date.now(), { cache:"no-store" })).text(); MG = JSON.parse(t); MG_TXT = JSON.stringify(MG); }
  const mgChange = () => MG && JSON.stringify(MG) !== MG_TXT;
  /* contenu d'une case : articles dont la case principale ou une autre case est celle-là (« F-27 » trouve aussi « F-27-A ») */
  /* 26 nov. (Jeremy : « J5 est vraiment vide ? ») : « J-05 » = « J-5 » (zéros devant ignorés) */
  const mgN = x => { const m = String(x || "").toUpperCase().replace(/\s+/g, "").match(/^([A-Z]+)-?0*(\d+)(.*)$/); return m ? m[1] + "-" + (+m[2]) + m[3] : String(x || "").toUpperCase(); };
  const mgMax = () => { const M = {}; MG.raccords.forEach(a => [a.r, ...(a.r2 || [])].forEach(c => { const m = String(c || "").toUpperCase().match(/^([A-Z])-?0*(\d+)/); if (m && +m[2] < 1000) M[m[1]] = Math.max(M[m[1]] || 0, +m[2]); })); return M; };
  const mgMeme = (x, c) => { const a = mgN(x), b = mgN(c); return a === b || a.startsWith(b + "-") || (a.startsWith(b) && /^[A-Z]/.test(a.slice(b.length))); };   /* « E-15B » est dans la case 15 */
  const mgDans = c => MG.raccords.filter(a => [a.r, ...(a.r2 || [])].some(x => x && mgMeme(x, c)));
  const mgHaut = l => { const n = mgDans(l + "-00").length; return n ? '<button class="abtn" data-c="' + l + '-00" style="margin-top:8px">Tablette du haut · ' + n + ' article' + (n > 1 ? 's' : '') + '</button>' : ''; };
  function mgCase(z, c){ const L = mgDans(c), t = /-0+$/.test(c) ? c.replace(/-0+$/, "") + " · tablette du haut" : "Case " + c;
    z.innerHTML = '<h4 style="margin:12px 0 6px">' + esc(t) + ' · ' + (L.length ? L.length + ' article' + (L.length > 1 ? 's' : '') : 'vide dans le catalogue') + '</h4>'
      + L.map(a => { const A = [a.r, ...(a.r2 || [])].filter(x => x && !mgMeme(x, c)); const u = mgPhoto(a); return '<div class="ap-ci">' + (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" title="Toucher pour agrandir" onerror="this.outerHTML=\'<span class=ap-ci-v></span>\'">' : '<span class="ap-ci-v"></span>') + '<div style="flex:1;min-width:0"><b>' + esc(a.nom) + '</b><small>' + esc(a.n || "") + (A.length ? ' · aussi ' + esc(A.join(", ")) : '') + '</small></div><button class="abtn rouge" data-ret="' + MG.raccords.indexOf(a) + '" title="Retirer ce raccord de la case">Retirer</button></div>'; }).join("")
      + '<div class="ap-ajc"><input type="text" class="ap-aj" placeholder="Ajouter un raccord à cette case : chercher par nom ou numéro…"><div class="ap-ajl"></div></div>'
      + (mgChange() ? '<p class="sous" style="margin-top:8px">N\'oublie pas « Publier le catalogue » plus bas pour que le comptoir voie les changements.</p>' : '');
    const q = z.querySelector(".ap-aj"), ql = z.querySelector(".ap-ajl");
    q.oninput = () => { const m = mgNorm(q.value).split(/\s+/).filter(Boolean); if (!m.length) { ql.innerHTML = ""; return; }
      const R = MG.raccords.map((a, i) => [a, i]).filter(([a]) => { const t = mgNorm(a.nom + " " + (a.n || "") + " " + (a.mat || "")); return m.every(w => t.includes(w)) && !mgDans(c).includes(a); }).slice(0, 8);
      ql.innerHTML = R.length ? R.map(([a, i]) => '<button class="ap-ajb" data-aj="' + i + '"><b>' + esc(a.nom) + '</b><small>' + esc(a.n || "") + (a.r ? ' · ' + esc(a.r) : ' · sans case') + '</small></button>').join("") : '<p class="sous">Aucun raccord trouvé.</p>'; };
    z.onclick = e => { const b = e.target.closest("[data-ret],[data-aj]"); if (!b) return; e.stopPropagation(); const a = MG.raccords[+(b.dataset.ret || b.dataset.aj)]; if (!a) return;
      const L0 = [a.r, ...(a.r2 || [])].filter(Boolean), L1 = b.dataset.ret != null ? L0.filter(x => !mgMeme(x, c)) : L0.concat(c);
      a.r = L1[0] || ""; if (L1.length > 1) a.r2 = L1.slice(1); else delete a.r2; mgEtat(); mgCase(z, c); }; }
  /* 26 nov. (Jeremy : « je veux toucher et pouvoir administrer la case ») : retirer / ajouter un raccord dans la case touchée, puis Publier le catalogue */
  /* 26 nov. (Jeremy) : 5 raccords par défaut, 60 quand on cherche */
  let MG_GRAND = false;   /* 28 nov. : plan agrandi (Catalogue et plan) */
  const MG_LIM = () => MG_Q.trim() ? 60 : 5;
  let mgEtat = () => {};
  function mgSituer(z, a){ const P = window.PlanMagasin; if (!P || !a) return; P.cases = (MG.plan || {}).parties || {}; P.tailles = (MG.plan || {}).tailles || {}; P.maxCases = mgMax();
    const C = [a.r, ...(a.r2 || [])].filter(Boolean), c = C.find(x => P.place(x)) || C[0] || "", l = P.lettre(c), num = +((String(c).match(/(\d+)/) || [])[1] || 0);
    let seg = 0; if (P.place(c)) { const L = P.parties().filter(p => p.l === l); L.forEach((p, k) => P.lireCases(P.cases[p.n], p.l).forEach(([ll, x, y]) => { if (ll === l && num >= x && num <= y) seg = Math.floor(k / 4); })); }
    const zs = z.querySelector(".ap-plan-svg"); if (!zs || !l) return;
    zs.innerHTML = P.svg(new Set([l]), new Set(), [{ r:c }]).replace("<svg ", '<svg style="width:100%;max-width:640px;height:auto;display:block;margin:0 auto" ');
    const face = z.querySelector(".ap-face"); face.innerHTML = P.vueFace(l, num ? [num] : [], seg) + mgHaut(l) + '<div class="ap-case"></div>';
    const cel = face.querySelector('[data-c="' + l + "-" + num + '"]'); if (cel) cel.classList.add("ap-sel");
    mgCase(face.querySelector(".ap-case"), num ? l + "-" + num : c); z.querySelector("#mgPlan").scrollIntoView({ block:"start", behavior:"smooth" }); }
  const mgNorm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /* 26 nov. (Jeremy : « j'aimerais voir les photos ») : même photo que l'élève */
  const mgPhoto = a => !a || a.img === "-" ? "" : (a.img || (MG.photos || {})[String(a.type || "").toLowerCase() + "|" + (a.mat || "")] || "");
  /* ---------- Magasin : vue d'ensemble, Comptoir, Approbation (28 nov., Jeremy : « l'onglet Magasin n'est pas beau ») ----------
     Vue d'ensemble = 1 grand chiffre, paniers par jour (barres animées), anneau des paniers remis, cartes qui ouvrent leur détail dans le panneau. */
  const MG_SUPA = (f, a) => fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" }).then(r => { if (!r.ok) throw new Error("Supabase ne répond pas"); return r.json(); });
  const mgCleP = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\""); } catch(e){} return "prof:" + id + ":" + j; };
  const MGI = {   /* icônes au trait, même dessin que le rail */
    cpt:'<rect x="3" y="10" width="18" height="10" rx="2"/><path d="M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M8 15h3"/><circle cx="16" cy="15" r="1.3"/>',
    plan:'<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    cat:'<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    cmd:'<path d="M3 4h2.2l2.3 11h10.3L20 7.5H6.3"/><circle cx="9.5" cy="19.3" r="1.4"/><circle cx="16.5" cy="19.3" r="1.4"/><path d="M13 8.5v4M11 10.5h4"/>',
    sort:'<path d="M5 20v-7M11 20V5M17 20v-10M3 20h18"/>',
    app:'<path d="M9 11.5l2.2 2.2L16 9"/><rect x="4" y="4" width="16" height="16" rx="4"/>',
    carte:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    ipad:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
    dos:'<path d="M4 6.5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>' };
  const mgIco = k => '<span class="mg-ic">' + SVG(MGI[k]) + '</span>';
  const mgQr = (u, t) => { if (!window.QRLib) return ""; const M = QRLib.matrice(u), k = M.length;
    return '<svg class="mg-qr" viewBox="0 0 ' + (k + 8) + ' ' + (k + 8) + '" role="img" aria-label="' + esc(t || "Code QR") + '"><rect width="' + (k + 8) + '" height="' + (k + 8) + '" fill="#fff"/><g fill="#000">' + M.map((r, y) => r.map((v, x) => v ? '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="1.02" height="1.02"/>' : "").join("")).join("") + '</g></svg>'; };
  const mgBase = () => location.origin + location.pathname.replace(/[^/]*$/, "");
  function mgBarres(D){   /* paniers par jour : barres arrondies qui montent, aujourd'hui en orange */
    const W = 520, H = 230, max = Math.max(1, ...D.map(d => d.v)), pas = W / D.length, lb = Math.min(34, pas * .62);
    return '<svg viewBox="0 0 ' + W + ' ' + (H + 26) + '" class="mg-bars" role="img" aria-label="Paniers par jour"><line x1="0" x2="' + W + '" y1="' + (H * .5) + '" y2="' + (H * .5) + '" class="ad-gl"/><line x1="0" x2="' + W + '" y1="1" y2="1" class="ad-gl"/>'
      + D.map((d, i) => { const x = i * pas + (pas - lb) / 2, h = Math.max(lb, (H - 6) * d.v / max), y = H - h;
        return '<g><title>' + esc(d.tip) + '</title><rect class="mg-fond" x="' + x + '" y="0" width="' + lb + '" height="' + H + '" rx="' + (lb / 2) + '"/>'
          + '<rect class="mg-b' + (d.auj ? ' auj' : '') + '" style="--i:' + i + '" x="' + x + '" y="' + y + '" width="' + lb + '" height="' + h + '" rx="' + (lb / 2) + '"/>'
          + '<text x="' + (x + lb / 2) + '" y="' + (H + 20) + '" text-anchor="middle" class="mg-t">' + esc(d.l) + '</text></g>'; }).join("") + '</svg>'; }
  /* 30 nov. (Jeremy : « un switch dans l'onglet Magasin qui permet de le fermer manuellement ») : fermeture du magasin en ligne pour les élèves.
     Serveur d'abord (outils/magasin-fermeture.sql : magasin_fermeture_etat / _regler, admin_ok + audit, instantané) ET reglages.json
     (magasinFerme, magasinFermeMsg) préparé pour « Publier » = repli tant que le SQL n'est pas exécuté. magasin.html lit le serveur, sinon reglages.json. */
  const MG_FERME_DEF = "Utilise les ordinateurs et fais signer les feuilles par ton enseignant.", MGF = { srv:null };
  const mgfCle = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(e){} return { p_ens:id, p_jeton:j }; };
  const mgfRpc = (f, a) => fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" })
    .then(r => r.status === 404 ? { absent:true } : r.ok ? r.json() : Promise.reject(new Error("Supabase ne répond pas")));
  function mgFermeEtat(){ const R = A().regl ? A().regl() || {} : {}, S = MGF.srv;
    return S && typeof S.ferme === "boolean" ? { ferme:!!S.ferme, message:S.message || "", srv:true } : { ferme:!!R.magasinFerme, message:R.magasinFermeMsg || "", srv:false }; }
  function mgFermeCarte(){ const E = mgFermeEtat(), inst = !!(MGF.srv && typeof MGF.srv.ferme === "boolean");
    return '<div class="ad-carte ssm-fm' + (E.ferme ? ' ferme' : '') + '" id="mgFm"><div class="ssm-fm-h"><div><h3>Magasin en ligne</h3><p class="sous" id="mgFmS">' + (E.ferme ? 'Fermé : les élèves voient « Magasin fermé » et ne peuvent rien envoyer.' : 'Ouvert : les élèves font leur panier et l\'envoient.') + '</p></div>'
      + '<div class="as-seg ssm-fm-seg" role="group" aria-label="Magasin en ligne"><button type="button" class="abtn' + (E.ferme ? '' : ' prim') + '" data-mgf="0" aria-pressed="' + !E.ferme + '">Ouvert</button><button type="button" class="abtn' + (E.ferme ? ' prim rouge' : '') + '" data-mgf="1" aria-pressed="' + E.ferme + '">Fermé</button></div></div>'
      + (inst && !E.ferme ? '<div class="ssm-fm-h ssm-fo"><div><b>Ouvert hors des heures</b><p class="sous" id="mgFoS">' + (MGF.srv.force ? 'Actif' + (MGF.srv.force_jusqu ? ' (jusqu\'à ' + new Date(MGF.srv.force_jusqu).toLocaleTimeString("fr-CA", { hour:"numeric", minute:"2-digit" }) + ')' : '') + ' : les élèves peuvent envoyer leur panier même en dehors de l\'horaire.' : 'Le magasinier est là en dehors de l\'horaire ? Ouvre le magasin en ligne jusqu\'au retour à l\'horaire (midi ou 16 h 20).') + '</p></div>'
        + '<button type="button" class="abtn' + (MGF.srv.force ? ' prim' : '') + '" id="mgFo" aria-pressed="' + !!MGF.srv.force + '">' + (MGF.srv.force ? 'Revenir à l\'horaire' : 'Ouvrir maintenant') + '</button></div>' : '')
      + '<label for="mgFmT">Message affiché aux élèves quand c\'est fermé</label><textarea id="mgFmT" class="ap-txt" maxlength="300" rows="2" placeholder="' + esc(MG_FERME_DEF) + '">' + esc(E.message) + '</textarea>'
      + '<div class="ap-btns"><button type="button" class="abtn" id="mgFmOk">Enregistrer le message</button></div>'
      + '<p class="sous ssm-fm-n" id="mgFmN">' + (MGF.srv === null || MGF.srv.attente ? 'Vérification du serveur…' : inst ? 'Effet immédiat (serveur). Le Portail des profs et le comptoir restent utilisables.' : 'Effet après « Publier » (le fichier outils/magasin-fermeture.sql n\'est pas encore exécuté dans Supabase).') + '</p></div>'; }
  function mgFermeBrancher(z){ const C = z.querySelector("#mgFm"); if (!C) return;
    const redess = () => { const n = document.createElement("div"); n.innerHTML = mgFermeCarte(); const c = z.querySelector("#mgFm"); if (c) { c.replaceWith(n.firstChild); mgFermeBrancher(z); } };
    if (MGF.srv === null) { MGF.srv = { attente:true }; mgfRpc("magasin_fermeture_etat").then(o => { MGF.srv = o && (o.absent || typeof o.ferme === "boolean") ? o : { absent:true }; if (z.isConnected) redess(); }).catch(() => { MGF.srv = { absent:true }; if (z.isConnected) redess(); }); }
    const regler = async (ferme, msg) => { const R = A().regl ? A().regl() : null, note = z.querySelector("#mgFmN");
      if (R) { if (ferme) R.magasinFerme = true; else delete R.magasinFerme; if (msg && msg !== MG_FERME_DEF) R.magasinFermeMsg = msg; else delete R.magasinFermeMsg; }   /* repli : reglages.json au prochain « Publier » */
      if (MGF.srv && typeof MGF.srv.ferme === "boolean") { const c = mgfCle(); let ok = false; try { ok = c.p_jeton && (await mgfRpc("magasin_fermeture_regler", Object.assign(c, { p_ferme:ferme, p_message:msg || null }))) === true; } catch(e){}
        if (ok) { MGF.srv = { ferme, message:msg || "" }; A().redessiner({ ok:ferme ? "Magasin en ligne fermé pour les élèves (tout de suite)." : "Magasin en ligne rouvert (tout de suite)." }); return; }
        A().redessiner({ err:c.p_jeton ? "Pas enregistré sur le serveur (réservé à un administrateur). Touche « Publier » pour l'appliquer par les réglages." : "Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), ou touche « Publier »." }); return; }
      A().redessiner({ ok:(ferme ? "Fermeture prête" : "Réouverture prête") + " : touche « Publier » pour l'appliquer." }); };
    C.querySelectorAll("[data-mgf]").forEach(b => b.onclick = () => { const f = b.dataset.mgf === "1"; if (f === mgFermeEtat().ferme) return; regler(f, (z.querySelector("#mgFmT").value || "").trim()); });
    /* 4 déc. (Jeremy : « un switch pour bypasser le magasin quand il est fermé, des fois le magasinier est là ») : outils/magasin-force.sql */
    const fo = z.querySelector("#mgFo"); if (fo) fo.onclick = async () => { const v = !MGF.srv.force, c = mgfCle(); fo.disabled = true; let ok = false;
      try { const r = await mgfRpc("magasin_force_regler", Object.assign(c, { p_force:v })); ok = r === true; if (r && r.absent) { A().redessiner({ err:"Le fichier outils/magasin-force.sql n'est pas encore exécuté dans Supabase." }); return; } } catch(e){}
      if (ok) { MGF.srv.force = v; MGF.srv.force_jusqu = v ? (() => { const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m >= 980) d.setDate(d.getDate() + 1); d.setHours(m < 720 || m >= 980 ? 12 : 16, m < 720 || m >= 980 ? 0 : 20, 0, 0); return d.toISOString(); })() : null; A().redessiner({ ok:v ? "Magasin en ligne ouvert hors des heures, jusqu'à midi ou 16 h 20." : "Retour à l'horaire du magasin." }); }
      else A().redessiner({ err:c.p_jeton ? "Pas enregistré sur le serveur (réservé à un administrateur)." : "Ouvre d'abord « Portail » sur cet appareil (clé d'approbation)." }); };
    z.querySelector("#mgFmOk").onclick = () => regler(mgFermeEtat().ferme, (z.querySelector("#mgFmT").value || "").trim()); }
  async function mgVue(z){
    if (!MG) { try { await chargerMg(); } catch(e){} }
    const anime = true, aller = k => A().aller(k), nCat = MG ? MG.raccords.length : 0;
    const carte = (go, ic, t, s, id) => '<button type="button" class="ad-carte mg-carte ap-c" data-mgo="' + go + '"' + (id ? ' id="' + id + '"' : '') + '>' + mgIco(ic) + '<span class="tx"><b>' + t + '</b><span>' + s + '</span></span></button>';
    z.innerHTML = '<div class="mg-vue">' + mgFermeCarte()
      + (mgChange() ? '<div class="mg-avis"><i></i>Le catalogue a des changements pas encore publiés.<button type="button" class="abtn" data-mgo="mgcat">Voir le catalogue</button></div>' : '')
      + '<div class="mg-grille"><div class="ad-carte mg-hero ap-c" style="--i:1"><div class="mg-g"><div class="ad-surt">30 derniers jours</div><div class="ad-gros"><b id="mgN">…</b><small id="mgNs">paniers en cours</small></div>'
      + '<p class="ad-phrase" id="mgPh">Chargement des paniers…</p><div class="ad-actions"><button type="button" class="ad-prim" data-mgo="mgapp">Approuver' + SVG(FLE) + '</button></div></div>'
      + '<div class="mg-d"><div class="ad-gt">Paniers par jour <span>2 dernières semaines</span></div><div class="mg-gz" id="mgBars"></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Paniers des 30 jours</h3><div class="ad-ss">Remis au comptoir et refusés</div>'
      + '<div class="mg-anneau"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="78" fill="none" class="ad-jfond" stroke-width="16"/><circle id="mgArcR" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 100 100)"/><circle id="mgArc" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 100 100)"/></svg><div class="val"><b id="mgPct">…</b><span>remis</span></div></div>'
      + '<div class="mg-leg"><span><i></i><em id="mgLr">…</em> remis</span><span class="r"><i></i><em id="mgLf">…</em> refusés</span></div>'
      + '<div class="ad-trois"><div><b id="mgT1">…</b><span>en cours</span></div><div><b id="mgT2">…</b><span>à racheter</span></div><div><b>' + nCat + '</b><span>raccords</span></div></div></div></div>'
      + '<div class="mg-cartes">'
      + carte("mgcpt", "cpt", "Comptoir", "NIP, iPad, carte de l'élève")
      + carte("plan", "plan", "Plan du magasin", "Étagères et cases")
      + carte("cat", "cat", "Catalogue", nCat + " raccord" + (nCat > 1 ? "s" : "") + (mgChange() ? " · à publier" : ""))
      + carte("cmd", "cmd", "Pièces à commander", "Chargement…", "mgCmd")
      + carte("sort", "sort", "Raccords sortis", "Chargement…", "mgSort")
      + '</div></div>';
    z.querySelectorAll(".mg-cartes .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    const ouvrirDet = go => {
      if (go === "plan" || go === "cat"){ aller("mgcat"); const id = go === "plan" ? "mgPlan" : "mgQ"; let n = 0; const t = setInterval(() => { const e = document.getElementById(id); if (e || ++n > 30){ clearInterval(t); if (e) e.scrollIntoView({ block:"start", behavior:"smooth" }); } }, 100); return; }
      if (go === "cmd") return tiroirOuvrir("Pièces à commander", el => { el.innerHTML = '<div class="as-carte" id="mgAc"><p class="sous">Chargement…</p></div>'; aCommanderMg(el.querySelector("#mgAc")); }, true);
      /* 29 nov. : « Raccords sortis » = onglet du Magasin (tableau de bord + rapport imprimé, js/admin-sec-sorties.js); l'ancien tiroir reste en secours */
      if (go === "sort") return window.ADMIN_SORTIES ? aller("mgsort") : tiroirOuvrir("Raccords sortis", el => { el.innerHTML = '<div class="as-carte" id="mgSt"><p class="sous">Chargement…</p></div>'; statsMg(el.querySelector("#mgSt")); }, true);
      aller(go); };
    z.querySelectorAll("[data-mgo]").forEach(b => b.onclick = () => ouvrirDet(b.dataset.mgo));
    mgFermeBrancher(z);
    const jour = d => d.toLocaleDateString("en-CA"), depuis = jour(new Date(Date.now() - 29 * 864e5));
    const pose = (id, t) => { const e = z.querySelector("#" + id); if (e) e.textContent = t; };
    memo("mgAch", 60000, () => MG_SUPA("panier_achalandage", { p_depuis:depuis, p_groupe:null })).then(Ach => { if (!z.isConnected) return;
      const env = +Ach.envoyes || 0, rem = +Ach.remis || 0, ref = +Ach.refuses || 0, cours = Math.max(0, env - rem - ref);
      const b = z.querySelector("#mgN"); if (window.mpPremium) mpPremium.rouler(b, cours, { de:0 }); else b.textContent = cours;
      pose("mgNs", cours > 1 ? "paniers en cours" : "panier en cours"); pose("mgT1", cours); pose("mgLr", rem); pose("mgLf", ref);
      pose("mgPh", env ? env + " panier" + (env > 1 ? "s" : "") + " envoyé" + (env > 1 ? "s" : "") + " en 30 jours : " + rem + " remis au comptoir, " + ref + " refusé" + (ref > 1 ? "s" : "") + ". En cours = envoyés, pas encore remis ni refusés." : "Aucun panier envoyé dans les 30 derniers jours.");
      const pct = env ? Math.round(rem / env * 100) : 0, pr = env ? Math.round(ref / env * 100) : 0;
      if (window.mpPremium) mpPremium.rouler(z.querySelector("#mgPct"), pct, { de:0, apres:" %" }); else pose("mgPct", pct + " %");
      requestAnimationFrame(() => requestAnimationFrame(() => { const a = z.querySelector("#mgArc"), r = z.querySelector("#mgArcR"); if (!a) return;
        a.setAttribute("stroke-dasharray", pct + " 100"); r.setAttribute("stroke-dasharray", pr + " 100"); r.setAttribute("stroke-dashoffset", -pct); }));
      /* 10 derniers jours de classe */
      const m = new Map((Ach.jours || []).map(x => [x.j, +x.n])), D = [], J = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
      for (let d = new Date(), k = 0; D.length < 10 && k < 30; k++, d = new Date(+d - 864e5)) { if (d.getDay() % 6 === 0) continue; const c = jour(d), v = m.get(c) || 0;
        D.unshift({ l:k === 0 ? "auj." : J[d.getDay()], v, auj:!D.length, tip:J[d.getDay()] + ". " + d.getDate() + "/" + (d.getMonth() + 1) + " : " + v + " panier" + (v > 1 ? "s" : "") }); }
      const zb = z.querySelector("#mgBars"); zb.innerHTML = D.some(x => x.v) ? mgBarres(D) : '<p class="ad-phrase">Les paniers des élèves apparaîtront ici.</p>'; zb.classList.add("ad-anime");
      const s = z.querySelector("#mgSort span span"); if (s) s.textContent = "Tableau de bord et rapport"; })
      .catch(() => { if (!z.isConnected) return; pose("mgN", "?"); pose("mgPh", "Les paniers ne sont pas disponibles pour l'instant (Supabase ne répond pas)."); pose("mgPct", "?");
        const zb = z.querySelector("#mgBars"); if (zb) zb.innerHTML = '<p class="ad-phrase">Statistiques non disponibles pour l\'instant.</p>'; const s = z.querySelector("#mgSort span span"); if (s) s.textContent = "Par période et par groupe"; });
    memo("mgCmd", 60000, () => MG_SUPA("magasin_acommander_liste_c", { p_cle:mgCleP() }).catch(() => MG_SUPA("magasin_acommander_liste"))).then(L => { if (!z.isConnected) return;
      const n = (L || []).filter(x => !x.fait).length; pose("mgT2", n); const s = z.querySelector("#mgCmd span span"); if (s) s.textContent = n ? n + " pièce" + (n > 1 ? "s" : "") + " en attente" : "Rien à commander";
      z.querySelector("#mgCmd").classList.toggle("chaud", n > 0); })
      .catch(() => { pose("mgT2", "?"); const s = z.querySelector("#mgCmd span span"); if (s) s.textContent = "Liste du magasinier"; });
  }
  /* Comptoir : NIP, écran du magasinier, iPad des élèves, carte de l'élève (tout s'ouvre dans le panneau) */
  function mgComptoir(z){
    const base = mgBase(), lien = (u, t, prim) => '<button type="button" class="abtn' + (prim ? ' prim' : '') + '" data-ici="' + esc(u) + '" data-t="' + esc(t) + '">Ouvrir ici</button><button type="button" class="abtn" data-copie="' + esc(base + u) + '">Copier le lien</button>';
    z.innerHTML = '<div class="as-grille ap-g3">'
      + '<div class="as-carte mg-c"><h3 class="mg-h">' + mgIco("cpt") + 'Comptoir du magasinier</h3><p class="sous">Sur l\'iPad du magasinier, ouvert toute la journée (Partager → « Sur l\'écran d\'accueil », puis « Recevoir les avis »). Le lecteur de codes-barres lit la carte de l\'élève.</p><div class="mg-qrb">' + mgQr(base + "magasin.html?mode=magasin", "Code QR du comptoir") + '</div><div class="ap-btns">' + lien("magasin.html?mode=magasin", "Comptoir du magasinier", true) + '</div></div>'
      + '<div class="as-carte mg-c"><h3 class="mg-h">' + mgIco("ipad") + 'iPad des élèves (coffres)</h3><p class="sous">iPad partagé par l\'équipe : l\'élève scanne sa carte et fait son panier; l\'écran se vide après 2 minutes sans toucher. Sur l\'iPad : ouvre ce lien, puis Partager → « Sur l\'écran d\'accueil ».</p><div class="mg-qrb">' + mgQr(base + "magasin.html?poste=1", "Code QR de l'iPad des élèves") + '</div><div class="ap-btns">' + lien("magasin.html?poste=1", "iPad des élèves") + '</div></div>'
      + '<div class="as-carte mg-c"><h3 class="mg-h">' + mgIco("carte") + 'Carte de l\'élève</h3><p class="sous">L\'élève entre son code à 5 chiffres, garde sa carte sur son écran d\'accueil et y trouve le magasin (et sa facture en DEP 2). À ouvrir sur son cellulaire, ou ce code QR affiché à l\'atelier.</p><div class="mg-qrb">' + mgQr(base + "carte.html", "Code QR de la carte de l'élève") + '</div><div class="ap-btns">' + lien("carte.html", "Carte de l'élève") + '</div></div>'
      + '</div>'
      + '<div class="as-carte" id="mgNip"><h3>Compte du magasinier (NIP du comptoir)</h3><p class="sous">Le comptoir demande ce NIP une fois par appareil. Change-le si quelqu\'un d\'autre l\'a vu : les appareils devront l\'entrer de nouveau.</p><div class="acces-per"><input id="nipV" class="cache-code" maxlength="40" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Nouveau NIP (8 caractères ou plus)" style="width:260px;-webkit-text-security:disc"><button class="abtn prim" id="nipOk">Définir</button></div><p class="sous" id="nipM"></p></div>'
      + '<div class="as-carte"><h3 class="mg-h">' + mgIco("qr") + 'Collants pour la carte étudiante</h3><p class="sous">Choisis le groupe, puis « Codes des élèves ».</p><div class="ap-btns"><button type="button" class="abtn" data-ici="passeport.html" data-t="Collants pour la carte étudiante">Ouvrir ici</button></div></div>';
    z.querySelectorAll("[data-copie]").forEach(b => b.onclick = () => { try { navigator.clipboard.writeText(b.dataset.copie); b.textContent = "Lien copié"; } catch(e){} });
    z.querySelectorAll("[data-ici]").forEach(b => b.onclick = () => ouvrirIci(z, b.dataset.ici, b.dataset.t, null, "Comptoir"));
    /* 28 nov. (Jeremy : « un mot de passe sur le comptoir » au lieu d'un compte) : avec le NIP, une paire de clés (ECDH P-256).
       La publique chiffre le prénom en approuvant; la privée est chiffrée avec le NIP (PBKDF2 200 000 + AES-256-GCM) avant d'être envoyée. */
    const clesComptoir = async nip => { const S = crypto.subtle, b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
      const kp = await S.generateKey({ name:"ECDH", namedCurve:"P-256" }, true, ["deriveBits"]), pub = await S.exportKey("jwk", kp.publicKey), p8 = await S.exportKey("pkcs8", kp.privateKey);
      const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const k = await S.deriveKey({ name:"PBKDF2", salt:sel, iterations:200000, hash:"SHA-256" }, await S.importKey("raw", new TextEncoder().encode("metier+|comptoir|" + nip), "PBKDF2", false, ["deriveKey"]), { name:"AES-GCM", length:256 }, false, ["encrypt"]);
      return { p_pub:{ kty:"EC", crv:"P-256", x:pub.x, y:pub.y }, p_priv:JSON.stringify({ s:b64(sel), i:b64(iv), c:b64(await S.encrypt({ name:"AES-GCM", iv }, k, p8)) }) }; };
    { const b = z.querySelector("#nipOk"); if (b) b.onclick = async () => { const v = z.querySelector("#nipV").value.trim(), m = z.querySelector("#nipM");
        if (!/^[A-Za-z0-9]{8,40}$/.test(v)) { m.textContent = "Le NIP doit avoir au moins 8 caractères (lettres et chiffres, sans espace ni accent)."; return; }   /* 28 nov. : 8 caractères au moins (avant : 6 chiffres) */
        const id = localStorage.getItem("dernierId") || "", j = (() => { try { return JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\""); } catch(e){ return ""; } })(); if (!j) { m.textContent = "Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), puis reviens."; return; }
        /* 28 nov. : la clé suit le compte (coffre); si le serveur n'en a aucune (remise à zéro), on enregistre celle de cet appareil */
        try { await fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/panier_prof_regler", { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify({ p_ens:id, p_jeton:j, p_sujet:null }) }); } catch(x){}
        const e = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|magasin|" + v)))].map(x => x.toString(16).padStart(2, "0")).join("");
        try { const r = await fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/magasin_cle_definir", { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify(Object.assign({ p_ens:id, p_jeton:j, p_empreinte:e }, await clesComptoir(v))) });
          if (r.status === 404) { m.textContent = "La mise à jour du magasin n'est pas encore installée dans Supabase."; return; } m.textContent = (await r.json()) === true ? "NIP défini. Donne-le au magasinier." : "Ta clé d'approbation n'est pas encore sur cet appareil. Ouvre Métier+ une fois ici avec ton compte; elle arrivera toute seule."; z.querySelector("#nipV").value = ""; }
        catch(err){ m.textContent = "Internet ne répond pas."; } }; }
  }
  /* Approbation : l'écran des commandes à approuver, intégré au panneau */
  function mgApprob(z){
    z.innerHTML = '<div class="mg-app-t"><p class="sous">Approuve ou refuse les paniers de tes élèves. Les avis arrivent aussi sur ton cellulaire.</p><div class="ap-btns"><button type="button" class="abtn" data-ici="outils-atelier.html" data-t="Dossiers des élèves">' + SVG(MGI.dos) + 'Dossiers des élèves</button><button type="button" class="abtn" id="mgAppRe">Recharger</button></div></div>'
      + '<div class="mg-app"><iframe title="Portail" src="magasin.html?mode=prof"></iframe></div>';
    const f = z.querySelector("iframe");
    f.onload = () => { let d; try { d = f.contentDocument; } catch(e){ return; } if (!d || !d.head) return; const st = d.createElement("style"); st.textContent = ".mp-tete,.mp-pied,footer.mp-pied{display:none!important}"; d.head.appendChild(st); };
    z.querySelector("#mgAppRe").onclick = () => { f.src = "magasin.html?mode=prof&t=" + Date.now(); };
    z.querySelectorAll("[data-ici]").forEach(b => b.onclick = () => ouvrirIci(z, b.dataset.ici, b.dataset.t, null, "Approbation"));
  }
  async function magasin(z){
    if (!MG) { try { await chargerMg(); } catch(e){ z.innerHTML = '<p class="acces-err">Catalogue illisible.</p>'; return; } }
    const base = location.origin + location.pathname.replace(/[^/]*$/, ""), lienE = base + "magasin.html", lienM = base + "magasin.html?mode=magasin";
    const qr = u => { if (!window.QRLib) return ""; const M = QRLib.matrice(u), k = M.length; return '<svg viewBox="0 0 ' + (k + 8) + ' ' + (k + 8) + '" width="150" height="150"><rect width="' + (k + 8) + '" height="' + (k + 8) + '" fill="#fff"/>' + M.map((r, y) => r.map((v, x) => v ? '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="1.02" height="1.02"/>' : "").join("")).join("") + '</svg>'; };
    const mots = MG_Q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).filter(Boolean);
    const R = MG.raccords.map((a, i) => [a, i]).filter(([a]) => mots.every(m => (a.nom + " " + a.n + " " + a.mat + " " + a.type + " " + a.d).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(m)));
    const an = SS_ANIM; SS_ANIM = 0;
    const CS = new Set(), sansC = MG.raccords.filter(x => { const C = [x.r, ...(x.r2 || [])].filter(Boolean); C.forEach(c => CS.add(String(c).toUpperCase())); return !C.length; }).length;
    z.innerHTML = '<div class="ss-page ssm-page' + (an ? ' ss-anim' : '') + '">' + ssTete("cat", "Catalogue et plan", "Où se trouve chaque raccord, et ce que l'élève voit quand il fait son panier.", [[MG.raccords.length.toLocaleString("fr-CA").replace(/\s/g, " "), "raccords"], [CS.size.toLocaleString("fr-CA").replace(/\s/g, " "), "cases utilisées"], [sansC, "sans case", sansC > 0]])
      + '<div class="ap-pub ss-pub ss-c" style="--i:1"><span class="acces-etat' + (mgChange() ? ' pub' : '') + '">' + (mgChange() ? 'Des changements attendent d\'être publiés' : 'Tout est publié') + '</span>' + (MG_MSG ? '<span class="acces-ok">' + esc(MG_MSG) + '</span>' : '') + '<span class="acces-err" id="mgErr" hidden></span>'
      + '<button class="abtn" id="mgAnn"' + (mgChange() ? '' : ' disabled') + '>Annuler</button><button class="abtn prim" id="mgPub"' + (mgChange() ? '' : ' disabled') + '>Publier le catalogue</button></div>'
      /* 26 nov. (Jeremy : « je veux voir la même chose que le magasinier; je clique sur la case et je vois ce qu'elle a dedans; enlève la vieille, on décide tout par ici ») */
      /* 28 nov. (Jeremy : « le plan reste très grand ») : plan à hauteur maîtrisée, l'étagère de face à côté; « Agrandir » au besoin */
      + (window.PlanMagasin && ((PlanMagasin.tailles = (MG.plan || {}).tailles), (PlanMagasin.cases = (MG.plan || {}).parties || {}), 1) ? '<div class="as-carte ssm-plan ss-c' + (MG_GRAND ? ' ssm-grand' : '') + '" id="mgPlan" style="--i:2"><div class="ssm-pt"><div><h3>Plan du magasin</h3><p class="sous">Touche une lettre pour voir l\'étagère de face, puis une case pour voir ce qu\'elle contient.</p></div>'
        + '<button type="button" class="abtn ssm-agr" id="ssmAgr" aria-pressed="' + MG_GRAND + '">' + SVG(MG_GRAND ? SS_IC.red : SS_IC.agr) + (MG_GRAND ? 'Réduire' : 'Agrandir') + '</button></div>'
        + '<div class="ssm-pg"><div class="ap-plan-svg">' + PlanMagasin.svg(new Set(), new Set(), []).replace("<svg ", '<svg style="width:100%;max-width:640px;height:auto;display:block;margin:0 auto" ') + '</div>'
        + '<div class="ap-face">' + ssVide("main", "Choisis une étagère", "Touche une lettre sur le plan : son étagère s'affiche ici, de face. Touche ensuite une case pour voir et modifier son contenu.") + '</div></div></div>' : '')
      + '<div class="as-carte ssm-cat ss-c" style="--i:3"><div class="ssm-ct"><h3>Catalogue des raccords <span>' + MG.raccords.length + '</span></h3>'
      + '<label class="abtn" for="mgCsv" style="margin:0;cursor:pointer">Remplacer par un fichier CSV</label><input type="file" id="mgCsv" accept=".csv,text/csv,.txt" hidden><button class="abtn prim" id="mgAj">+ Raccord</button></div>'
      + (MG.essai ? '<p class="acces-err ssm-essai">Liste d\'essai : remplace-la par la vraie liste du magasin (fichier CSV, un raccord par ligne).</p>' : '')
      + '<div class="ssm-q">' + SVG(SS_IC.loupe) + '<input type="text" id="mgQ" placeholder="Chercher un raccord : nom, numéro, matériau, diamètre…" value="' + esc(MG_Q) + '"></div>'
      /* 26 nov. (Jeremy : « simplifie le catalogue; on devrait avoir le bouton Situer sur le plan ») : une ligne lisible par raccord, Modifier ouvre les champs */
      + '<div class="ap-mg ssm-l">' + (R.length ? '' : ssVide("loupe", "Aucun raccord trouvé", "Essaie un autre mot : nom, numéro d'article, matériau ou diamètre.")) + R.slice(0, MG_LIM()).map(([a, i]) => { const u = mgPhoto(a), C = [a.r, ...(a.r2 || [])].filter(Boolean);
          return '<div class="ap-mg-r' + (MG_MOD === i ? ' ouv' : '') + '" data-i="' + i + '">' + (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=ap-ci-v></span>\'">' : '<span class="ap-ci-v"></span>')
            + '<div class="t"><b>' + esc(a.nom) + '</b><small>' + esc([a.n, a.mat, a.d].filter(Boolean).join(" · ")) + '</small></div>'
            + '<span class="ssm-case' + (C.length ? '' : ' non') + '">' + esc(C.length ? C.join(", ") : "sans case") + '</span>'
            + (C.length ? '<button class="abtn" data-sit>Situer</button>' : '') + '<button class="abtn" data-mod>' + (MG_MOD === i ? 'Fermer' : 'Modifier') + '</button></div>'
            + (MG_MOD === i ? '<div class="ap-mg-ed" data-i="' + i + '">' + [["n", "N° d'article"], ["nom", "Nom affiché à l'élève"], ["mat", "Matériau"], ["type", "Type"], ["d", "Diamètre"], ["r", "Case principale"]].map(([k, t]) => '<label>' + t + '<input type="text" data-k="' + k + '" value="' + esc(a[k]) + '"></label>').join("") + '<button class="abtn rouge" data-sup>Retirer du catalogue</button></div>' : ''); }).join("")
      + (R.length > MG_LIM() ? '<p class="ssm-plus">' + (R.length - MG_LIM()) + ' autres raccords : cherche un raccord pour les voir.</p>' : '') + '</div>'
      + '<p class="sous ssm-csv">CSV : colonnes <b>numéro; nom; matériau; type; diamètre; rangée</b> (première ligne = titres). Dans Excel : Fichier → Enregistrer sous → CSV.</p></div></div>';
    const re = () => magasin(z), etat = mgEtat = () => { const c = mgChange(), e = z.querySelector(".ap-pub .acces-etat"); e.classList.toggle("pub", c); e.textContent = c ? "Des changements attendent d'être publiés" : "Tout est publié"; z.querySelector("#mgPub").disabled = !c; z.querySelector("#mgAnn").disabled = !c; };
    { const zs = z.querySelector(".ap-plan-svg"); if (zs) { let face = z.querySelector(".ap-face"); if (!face) { face = document.createElement("div"); face.className = "ap-face"; zs.after(face); }
        zs.onclick = e => { const g = e.target.closest("[data-l]"); if (!g) return; PlanMagasin.cases = (MG.plan || {}).parties || {}; PlanMagasin.tailles = (MG.plan || {}).tailles || {}; face.innerHTML = PlanMagasin.vueFace(g.dataset.l, [], g.dataset.s) + mgHaut(g.dataset.l) + '<div class="ap-case"></div>'; face.scrollIntoView({ block:"nearest" }); };
        face.onclick = e => { const im = e.target.closest(".ap-ci img"); if (im) { im.classList.toggle("gros"); return; } const c = e.target.closest("[data-c]"); if (!c) return; face.querySelectorAll(".ap-sel").forEach(x => x.classList.remove("ap-sel")); c.classList.add("ap-sel"); mgCase(face.querySelector(".ap-case"), c.dataset.c); }; } }
    z.querySelectorAll("[data-copie]").forEach(b => b.onclick = () => { try { navigator.clipboard.writeText(b.dataset.copie); b.textContent = "Lien copié"; } catch(e){} });
    { const g = z.querySelector("#ssmAgr"); if (g) g.onclick = () => { MG_GRAND = !MG_GRAND; const P = z.querySelector("#mgPlan"); P.classList.toggle("ssm-grand", MG_GRAND); g.setAttribute("aria-pressed", MG_GRAND); g.innerHTML = SVG(MG_GRAND ? SS_IC.red : SS_IC.agr) + (MG_GRAND ? "Réduire" : "Agrandir"); P.scrollIntoView({ block:"start", behavior:"smooth" }); }; }
    z.querySelectorAll("[data-ici]").forEach(b => b.onclick = () => ouvrirIci(z, b.dataset.ici, b.dataset.t, magasin, "Magasin"));
    z.querySelector("#mgQ").oninput = e => { MG_Q = e.target.value; const p = e.target.selectionStart; re(); const n = z.querySelector("#mgQ"); n.focus(); n.setSelectionRange(p, p); };
    z.querySelectorAll(".ap-mg-ed[data-i] input").forEach(inp => inp.oninput = () => { const a = MG.raccords[+inp.closest("[data-i]").dataset.i]; a[inp.dataset.k] = inp.value; if (inp.dataset.k !== "n" && !a.nom) a.nom = ""; etat(); });
    z.querySelectorAll("[data-sup]").forEach(b => b.onclick = () => { const i = +b.closest("[data-i]").dataset.i; if (!confirm("Retirer « " + MG.raccords[i].nom + " » du catalogue ?")) return; MG.raccords.splice(i, 1); re(); });
    z.querySelectorAll("[data-mod]").forEach(b => b.onclick = () => { const i = +b.closest("[data-i]").dataset.i; MG_MOD = MG_MOD === i ? -1 : i; re(); });
    z.querySelectorAll("[data-sit]").forEach(b => b.onclick = () => mgSituer(z, MG.raccords[+b.closest("[data-i]").dataset.i]));
    z.querySelector("#mgAj").onclick = () => { const id = "r" + Date.now().toString(36); MG.raccords.unshift({ id, n:"", nom:"Nouveau raccord", mat:"", type:"", d:"", r:"" }); MG_Q = ""; MG_MOD = 0; re(); };
    z.querySelector("#mgAnn").onclick = async () => { await chargerMg(); MG_MSG = ""; re(); };
    z.querySelector("#mgCsv").onchange = async e => { const f = e.target.files[0]; if (!f) return; const t = (await f.text()).replace(/^﻿/, ""), sep = (t.split("\n")[0].match(/;/g) || []).length >= (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
      const L = t.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, "")));
      const corps = /num|nom|n°|no\b/i.test(L[0].join(" ")) ? L.slice(1) : L;
      const N = corps.filter(c => c[1]).map((c, k) => ({ id:"r" + (k + 1).toString(36) + Date.now().toString(36).slice(-3), n:c[0] || "", nom:c[1], mat:c[2] || "", type:c[3] || "", d:c[4] || "", r:c[5] || "" }));
      if (!N.length) { const er = z.querySelector("#mgErr"); er.textContent = "Aucun raccord trouvé dans ce fichier."; er.hidden = false; return; }
      if (!confirm("Remplacer les " + MG.raccords.length + " raccords du catalogue par les " + N.length + " de ce fichier ?")) return;
      MG.raccords = N; delete MG.essai; delete MG.note; MG.maj = new Date().toLocaleDateString("en-CA"); MG_MSG = ""; re(); };
    z.querySelector("#mgPub").onclick = async () => { const b = z.querySelector("#mgPub"), er = z.querySelector("#mgErr"); er.hidden = true;
      if (MG.raccords.some(a => !String(a.nom || "").trim())) { er.textContent = "Chaque raccord doit avoir un nom."; er.hidden = false; return; }
      b.disabled = true; b.textContent = "Publication…";
      try { MG.maj = new Date().toLocaleDateString("en-CA"); const t = JSON.stringify(MG, null, 1) + "\n"; await A().publier({ "magasin-catalogue.json":t }, "Magasin : catalogue des raccords (Administration)"); MG_TXT = JSON.stringify(MG); MG_MSG = "Publié : en ligne d'ici une ou deux minutes."; re(); }
      catch(e){ er.textContent = e.message; er.hidden = false; b.disabled = false; b.textContent = "Publier le catalogue"; } };
  }

  /* 28 nov. : sous-pages Livres et Magasin (style des vues d'ensemble) : en-tête (icône, titre, une ligne, 1 à 3 chiffres), états vides.
     La cascade d'entrée joue seulement en arrivant par l'onglet (SS_ANIM, posé par dessiner), jamais à un redessin (frappe, clic). CSS : css/admin-sec-livres.css (ss-), css/admin-sec-magasin.css (ssm-). */
  let SS_ANIM = 0;
  const SS_IC = { neuf:'<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>', defi:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    aj:'<path d="M4 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4z"/><path d="M17 8v6M14 11h6"/>', cat:'<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>',
    fic:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 15l3-3 3 3"/>', img:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    loupe:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', agr:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', red:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', main:'<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L3 14a1.5 1.5 0 0 1 2.5-1.6L8 15"/>' };
  const ssTete = (ic, t, s, ch) => '<div class="ss-tete ss-c" style="--i:0"><span class="mg-ic ss-ic">' + SVG(SS_IC[ic]) + '</span><div class="ss-tt"><h2>' + t + '</h2><p>' + s + '</p></div>'
    + (ch && ch.length ? '<div class="ss-ch">' + ch.map(([n, l, acc]) => '<div' + (acc ? ' class="acc"' : '') + '><b>' + n + '</b><span>' + l + '</span></div>').join("") + '</div>' : '') + '</div>';
  /* zones de texte à la hauteur de leur contenu : jamais de zone qui défile dans la scène qui défile (règle 8) */
  const ssAuto = z => z.querySelectorAll(".ss-page textarea").forEach(t => { const f = () => { if (!t.offsetParent) return; t.style.height = "auto"; t.style.height = (t.scrollHeight + 2) + "px"; }; f(); t.addEventListener("input", f); });
  const ssVide = (ic, t, s) => '<div class="ss-vide"><span class="mg-ic">' + SVG(SS_IC[ic]) + '</span><b>' + t + '</b><p>' + s + '</p></div>';

  /* ---------- Quoi de neuf ---------- */
  let NV = null, NV_SHA = "", NV_IMG = {}, NV_SEL = -1, NV_MSG = "";
  const TYPES = [["ajout", "Nouveau"], ["maj", "Amélioré"], ["outil", "Outil"]];
  async function chargerNv(){ const r = await fetch("nouveautes.json?t=" + Date.now(), { cache:"no-store" }); const t = await r.text(); NV = JSON.parse(t); NV_SHA = t; NV_IMG = {}; }
  const nvChange = () => JSON.stringify(NV, null, 1) !== JSON.stringify(JSON.parse(NV_SHA), null, 1) || Object.keys(NV_IMG).length;
  const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "nouveaute";
  async function reduire(file){
    const im = await createImageBitmap(file), k = Math.min(1, 960 / im.width), c = document.createElement("canvas");
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", .82)); return new Uint8Array(await b.arrayBuffer());
  }
  async function nouv(z){
    const an = SS_ANIM; SS_ANIM = 0;
    if (!NV) { try { await chargerNv(); } catch(e){ z.innerHTML = '<p class="acces-err">Impossible de lire nouveautes.json.</p>'; return; } }
    const tp = t => (TYPES.find(x => x[0] === t) || [, "Nouveau"])[1], dC = d => d ? new Date(d + "T12:00").toLocaleDateString("fr-CA", { day:"numeric", month:"short", year:"numeric" }).replace(".", "") : "";
    const vis = NV.filter(n => !n.cache).length, der = NV.map(n => n.date).filter(Boolean).sort().pop();
    const liste = NV.map((n, i) => '<button class="ap-nv ss-it' + (i === NV_SEL ? ' on' : '') + (n.cache ? ' est-cache' : '') + '" data-i="' + i + '" style="--i:' + Math.min(i, 14) + '"><span class="ss-type ss-' + esc(n.type || "ajout") + '">' + tp(n.type) + '</span><span class="ap-nv-t">' + esc(n.titre || "(sans titre)") + '</span><small>' + esc(dC(n.date)) + (n.cache ? ' · cachée' : '') + '</small></button>').join("");
    let edit = ssVide("neuf", "Choisis une nouveauté", "À gauche, pour la modifier, ou ajoutes-en une. Règle : une nouveauté par sujet; quand un sujet change, réécris-la au lieu d'en ajouter une.");
    if (NV_SEL >= 0 && NV[NV_SEL]) { const n = NV[NV_SEL], et = (n.formation || []).map(f => typeof f === "string" ? f : f.t).join("\n"), img = (n.formation || []).find(f => f && f.img);
      edit = '<div class="ss-edt"><span class="ss-type ss-' + esc(n.type || "ajout") + '">' + tp(n.type) + '</span><span>Nouveauté ' + (NV_SEL + 1) + ' sur ' + NV.length + '</span></div>'
        + '<div class="ss-f"><label for="nvT">Titre</label><input type="text" id="nvT" class="ss-gros" value="' + esc(n.titre) + '" maxlength="120"></div>'
        + '<div class="ap-2"><div class="ss-f"><label for="nvD">Date</label><input type="date" id="nvD" value="' + esc(n.date) + '"></div><div class="ss-f"><label for="nvY">Sorte</label><select id="nvY">' + TYPES.map(t => '<option value="' + t[0] + '"' + ((n.type || "ajout") === t[0] ? " selected" : "") + '>' + t[1] + '</option>').join("") + '</select></div></div>'
        + '<div class="ss-f"><label for="nvX">Texte <em>court : ce qui change pour l\'enseignant</em></label><textarea id="nvX" class="ap-txt" maxlength="900">' + esc(n.texte) + '</textarea></div>'
        + '<div class="ss-f"><label for="nvF">Mini-formation <em>une étape par ligne, facultatif</em></label><textarea id="nvF" class="ap-txt">' + esc(et) + '</textarea></div>'
        + '<div class="ss-f"><label>Capture <em>JPEG, réduite à 960 px</em></label><div class="ap-img ss-img">' + (img ? '<img src="' + esc(img.img) + '" alt="">' : '<span class="ss-img-v">' + SVG(SS_IC.img) + '</span>') + '<label class="abtn" for="nvI" style="margin:0;cursor:pointer">' + (img ? "Remplacer" : "Ajouter") + ' la capture</label><input type="file" id="nvI" accept="image/*" hidden></div></div>'
        + '<label class="as-cb ss-cb"><input type="checkbox" id="nvC"' + (n.cache ? " checked" : "") + '> Cachée <em>gardée, mais pas montrée aux enseignants</em></label>'
        + '<div class="ap-btns ss-btns"><button class="abtn" id="nvHaut"' + (NV_SEL === 0 ? " disabled" : "") + '>Monter</button><button class="abtn" id="nvBas"' + (NV_SEL === NV.length - 1 ? " disabled" : "") + '>Descendre</button><button class="abtn rouge" id="nvSup">Retirer</button></div>'; }
    z.innerHTML = '<div class="ss-page' + (an ? ' ss-anim' : '') + '">' + ssTete("neuf", "Quoi de neuf", "Ce que les enseignants voient dans « Quoi de neuf ». Une nouveauté par sujet : quand un sujet change, réécris-la.", [[vis, "visible" + (vis > 1 ? "s" : "")], [NV.length - vis, "cachée" + (NV.length - vis > 1 ? "s" : "")], [der ? dC(der).replace(/ \d{4}$/, "") : "–", "dernière"]])
      + '<div class="ap-pub ss-pub ss-c" style="--i:1"><span class="acces-etat' + (nvChange() ? ' pub' : '') + '">' + (nvChange() ? 'Des changements attendent d\'être publiés' : 'Tout est publié') + '</span>'
      + (NV_MSG ? '<span class="acces-ok">' + esc(NV_MSG) + '</span>' : '') + '<span class="acces-err" id="nvErr" hidden></span>'
      + '<button class="abtn" id="nvAnn"' + (nvChange() ? '' : ' disabled') + '>Annuler les changements</button><button class="abtn prim" id="nvPub"' + (nvChange() ? '' : ' disabled') + '>Publier les nouveautés</button></div>'
      + '<div class="ap-nvg ss-g"><div class="as-carte ap-nvl ss-l ss-c" style="--i:2"><button class="abtn prim ss-plus" id="nvAj">+ Nouvelle</button>' + liste + '</div><div class="as-carte ss-ed ss-c" style="--i:3">' + edit + '</div></div></div>';
    ssAuto(z);
    const n = NV[NV_SEL], maj = (k, v) => { if (!n) return; if (v === "" || v === false) delete n[k]; else n[k] = v; };
    const re = () => nouv(z);
    z.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { NV_SEL = +b.dataset.i; NV_MSG = ""; re(); });
    z.querySelector("#nvAj").onclick = () => { NV.unshift({ date:new Date().toLocaleDateString("en-CA"), type:"ajout", titre:"Nouvelle fonction", texte:"" }); NV_SEL = 0; NV_MSG = ""; re(); };
    if (n) {
      const lie = (id, k, f) => { const e = z.querySelector(id); e.oninput = e.onchange = () => { maj(k, f ? f(e) : e.value); const t = z.querySelector(".ap-nv.on .ap-nv-t"); if (k === "titre" && t) t.textContent = e.value; majPub(); }; };
      lie("#nvT", "titre"); lie("#nvD", "date"); lie("#nvY", "type"); lie("#nvX", "texte"); lie("#nvC", "cache", e => e.checked);
      z.querySelector("#nvF").onchange = e => { const vieux = n.formation || [], img = vieux.find(f => f && f.img), L = e.target.value.split("\n").map(s => s.trim()).filter(Boolean);
        const F = L.map((t, i) => { const o = vieux.find(f => typeof f === "object" && f.t === t); return o ? o : t; }); if (img && F.length && !F.some(f => f && f.img)) F[0] = Object.assign({}, typeof F[0] === "string" ? { t:F[0] } : F[0], { img:img.img });
        if (F.length) n.formation = F; else delete n.formation; majPub(); };
      z.querySelector("#nvI").onchange = async e => { const f = e.target.files[0]; if (!f) return; try {
        const b = await reduire(f), chemin = "nouveautes/" + slug(n.titre) + "-" + Date.now().toString(36) + ".jpg"; NV_IMG[chemin] = b;
        const F = (n.formation || []).map(x => typeof x === "string" ? { t:x } : Object.assign({}, x)); F.forEach(x => delete x.img); if (!F.length) F.push({ t:n.titre }); F[0].img = chemin; n.formation = F;
        re(); const im = z.querySelector(".ap-img img"); if (im) im.src = URL.createObjectURL(new Blob([b], { type:"image/jpeg" })); } catch(x){ alert("Image illisible."); } };
      z.querySelector("#nvHaut").onclick = () => { [NV[NV_SEL - 1], NV[NV_SEL]] = [NV[NV_SEL], NV[NV_SEL - 1]]; NV_SEL--; re(); };
      z.querySelector("#nvBas").onclick = () => { [NV[NV_SEL + 1], NV[NV_SEL]] = [NV[NV_SEL], NV[NV_SEL + 1]]; NV_SEL++; re(); };
      z.querySelector("#nvSup").onclick = () => { if (!confirm("Retirer « " + (n.titre || "") + " » de Quoi de neuf ? (Pour la garder sans la montrer, coche plutôt « Cachée ».)")) return; NV.splice(NV_SEL, 1); NV_SEL = -1; re(); };
    }
    function majPub(){ const c = nvChange(), e = z.querySelector(".ap-pub .acces-etat"); e.classList.toggle("pub", !!c); e.textContent = c ? "Des changements attendent d'être publiés" : "Tout est publié"; z.querySelector("#nvPub").disabled = !c; z.querySelector("#nvAnn").disabled = !c; }
    z.querySelector("#nvAnn").onclick = async () => { await chargerNv(); NV_SEL = -1; NV_MSG = ""; re(); };
    z.querySelector("#nvPub").onclick = async () => { const b = z.querySelector("#nvPub"), er = z.querySelector("#nvErr"); er.hidden = true;
      if (NV.some(x => !String(x.titre || "").trim() || !String(x.texte || "").trim())) { er.textContent = "Chaque nouveauté doit avoir un titre et un texte."; er.hidden = false; return; }
      b.disabled = true; b.textContent = "Publication…";
      try { const F = Object.assign({ "nouveautes.json":JSON.stringify(NV, null, 1) + "\n" }, NV_IMG); await A().publier(F, "Quoi de neuf (Administration)"); NV_SHA = F["nouveautes.json"]; NV_IMG = {}; NV_MSG = "Publié : en ligne d'ici une ou deux minutes."; re(); }
      catch(e){ er.textContent = e.message; er.hidden = false; b.disabled = false; b.textContent = "Publier les nouveautés"; } };
  }


  /* ---------- Message à tous + forcer la mise à jour ---------- */
  function diff(z){
    const R = A().regl ? A().regl() : null; if (!R) { z.innerHTML = '<p class="acces-err">Réglages non chargés.</p>'; return; }
    const a = R.annonce || {}, actif = !!(a.texte && (!a.jusqu || a.jusqu >= new Date().toLocaleDateString("en-CA")));
    const dans7 = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-CA");
    z.innerHTML = '<div class="ap-tete"><h3>Message et mise à jour</h3><p class="sous">Les deux partent en ligne avec le bouton « Publier » en bas.</p></div><div class="as-grille">'
      + '<div class="as-carte"><h3>Message à tous les enseignants</h3><p class="sous">Affiché en bas de l\'écran à l\'ouverture de Métier+ (pas sur les écrans projetés aux élèves), jusqu\'à ce que l\'enseignant touche « Compris » ou jusqu\'à la date choisie.</p>'
      + ligne(actif, "En ce moment", actif ? "affiché" + (a.jusqu ? " jusqu'au " + esc(a.jusqu) : "") : "aucun message")
      + '<label>Message</label><textarea id="anT" class="ap-txt" maxlength="400" placeholder="Ex. : Le livre C7 Évacuation est maintenant disponible.">' + esc(a.texte || "") + '</textarea>'
      + '<label>Affiché jusqu\'au</label><input type="date" id="anD" value="' + esc(a.jusqu || dans7) + '">'
      + '<div class="ap-btns"><button class="abtn prim" id="anOk">Préparer le message</button>' + (a.texte ? '<button class="abtn rouge" id="anNon">Retirer le message</button>' : '') + '</div></div>'
      + '<div class="as-carte"><h3>Forcer la mise à jour</h3><p class="sous">Tous les appareils (TNI, portables, cellulaires) oublient leur copie hors ligne et rechargent la dernière version à leur prochaine ouverture de Métier+. À utiliser si un appareil garde une vieille version.</p>'
      + ligne(null, "Dernière fois", R.forcer ? dateH(R.forcer) : "jamais")
      + '<div class="ap-btns"><button class="abtn prim" id="fmOk">Forcer la mise à jour</button></div></div></div>';
    z.querySelector("#anOk").onclick = () => { const t = z.querySelector("#anT").value.trim(); if (!t) return;
      R.annonce = { id:Date.now().toString(36), texte:t, jusqu:z.querySelector("#anD").value || dans7 }; A().redessiner({ ok:"Message prêt : touche « Publier » pour l'envoyer." }); };
    const non = z.querySelector("#anNon"); if (non) non.onclick = () => { delete R.annonce; A().redessiner({ ok:"Message retiré : touche « Publier »." }); };
    z.querySelector("#fmOk").onclick = () => { R.forcer = new Date().toISOString(); A().redessiner({ ok:"Mise à jour forcée prête : touche « Publier »." }); };
  }

  /* ---------- Voir comme un collègue ---------- */
  function voir(z){
    const C = (A().comptes ? A().comptes() : []).filter(c => !c.admin).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    z.innerHTML = '<div class="ap-tete"><h3>Voir comme un collègue</h3><p class="sous">La bibliothèque montre les livres ouverts et fermés de ce compte, pour l\'aider ou vérifier ses accès. Rien n\'est changé; un bandeau en haut te ramène à ton compte.</p></div>'
      + '<div class="as-carte">' + (C.length ? C.map(c => '<div class="ap-wf"><div><b>' + esc(c.nom) + '</b><small>' + esc(c.id) + (c.eleve ? ' · groupe d\'élèves' : '') + (c.prog.length ? ' · ' + esc(c.prog.map(p => /plomberie/i.test(p) ? "Plomberie" : /entretien/i.test(p) ? "EGI" : p).join(", ")) : '') + '</small></div><div class="ap-btns" style="margin:0;align-items:center;justify-content:flex-end"><button class="abtn" data-voir="' + esc(c.id) + '">Voir comme</button></div></div>').join("") : '<p class="sous">Aucun autre compte.</p>') + '</div>';
    z.querySelectorAll("[data-voir]").forEach(b => b.onclick = () => A().voirComme(b.dataset.voir));
  }

  /* ---------- Rapport imprimable ---------- */
  async function rapport(){
    const S = (A().stats && A().stats()) || await COFFRE.statsLire(), C = A().comptes ? A().comptes() : [];
    const mois = new Date().toISOString().slice(0, 7), an = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 7);
    const L = window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : []), nom = c => { const [k, v] = c.split(":"); const l = L.find(x => x.fichier === v); return (l ? l.titre : v.replace(/[-_]/g, " ")) + ({ livre:"", quiz:" (Défi+)", outil:" (outil)" }[k] || ""); };
    const tot = per => { const o = {}; (S || []).filter(r => per(r.mois) && !/^test:/.test(r.cle)).forEach(r => o[r.cle] = (o[r.cle] || 0) + r.n); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    const m = tot(x => x === mois), a = tot(x => x >= an), som = t => t.reduce((s, x) => s + x[1], 0);
    const tab = (t, titre) => '<h2>' + titre + '</h2><table><tr><th>Livre, Défi+ ou outil</th><th>Ouvertures</th></tr>' + (t.length ? t.slice(0, 25).map(r => '<tr><td>' + esc(nom(r[0])) + '</td><td>' + r[1] + '</td></tr>').join("") : '<tr><td colspan="2">Aucune donnée</td></tr>') + '</table>';
    const html = '<!DOCTYPE html><html lang="fr-CA"><head><meta charset="utf-8"><title>Rapport d\'utilisation Métier+</title><style>body{font:12pt/1.4 system-ui,sans-serif;color:#1E2A44;margin:18mm}h1{margin:0;font-size:20pt}h2{font-size:13pt;margin:18pt 0 6pt;color:#EB6A22}.s{color:#5f6068;margin:2pt 0 14pt}.k{display:flex;gap:10pt}.k div{flex:1;border:1px solid #E5DAC6;border-radius:8pt;padding:8pt;text-align:center}.k b{display:block;font-size:18pt}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:4pt 6pt;border-bottom:1px solid #e3e6ee}td:last-child,th:last-child{text-align:right}.p{margin-top:18pt;font-size:9pt;color:#5f6068}</style></head><body>'
      + '<h1>Métier+ · Rapport d\'utilisation</h1><p class="s">Pavillon de l\'Avenir · imprimé le ' + new Date().toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }) + '</p>'
      + '<div class="k"><div><b>' + C.filter(c => !c.eleve).length + '</b>enseignants</div><div><b>' + C.filter(c => c.eleve).length + '</b>groupes d\'élèves</div><div><b>' + L.filter(l => l.fichier && !l.user).length + '</b>livres</div><div><b>' + som(m) + '</b>ouvertures ce mois-ci</div><div><b>' + som(a) + '</b>ouvertures en 12 mois</div></div>'
      + tab(m, "Ce mois-ci") + tab(a, "12 derniers mois")
      + '<p class="p">Statistiques anonymes : Métier+ compte seulement combien de fois chaque livre, Défi+ ou outil est ouvert, jamais par qui (Loi 25).</p></body></html>';
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;left:-10px"; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch(e){} setTimeout(() => f.remove(), 60000); }, 300);
  }

  /* ---------- Défi+ des livres (quiz-livres.js) ---------- */
  let QL = null, QL_TXT = "", QL_SEL = -1, QL_Q = -1, QL_MSG = "";
  const TQ = { choix:"Choix de réponses", multi:"Plusieurs bonnes réponses", ordre:"Remettre en ordre", paires:"Associer", nombre:"Calcul", estim:"Estimation", diapo:"Diapo", erreur:"Trouve l'erreur", nuage:"Nuage de mots", sondage:"Sondage", echelle:"Échelle", connexion:"Connexion" };
  async function chargerQL(){ const t = await (await fetch("quiz-livres.js?t=" + Date.now(), { cache:"no-store" })).text(); const i = t.indexOf("window.QUIZ_LIVRES = ") + 21, j = t.lastIndexOf("];") + 1; QL = JSON.parse(t.slice(i, j)); QL_TXT = t; }
  const qlTexte = () => { const i = QL_TXT.indexOf("window.QUIZ_LIVRES = ") + 21, j = QL_TXT.lastIndexOf("];") + 1; return QL_TXT.slice(0, i) + JSON.stringify(QL, null, 1).replace(/\n +/g, "\n") + QL_TXT.slice(j); };
  const qlChange = () => QL && qlTexte() !== QL_TXT;
  async function defi(z){
    const an = SS_ANIM; SS_ANIM = 0;
    if (!QL) { try { await chargerQL(); } catch(e){ z.innerHTML = '<p class="acces-err">Impossible de lire les Défi+.</p>'; return; } }
    const L = window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : []), tl = f => (L.find(x => x.fichier === f) || {}).titre || f || "Autres";
    /* 28 nov. : les Défi+ d'un livre (« Titre · Défi+ 2 de 6 ») sont regroupés sous le livre, avec sa couverture; les autres en tête */
    const nrm = t => String(t || "").toLowerCase().replace(/[’']/g, "'").trim(), GEN = "Défi+ généraux";
    const grp = {}; QL.forEach((x, i) => { const m = String(x.titre || "").split(" · Défi+"), k = typeof x.livre === "string" ? tl(x.livre) : m.length > 1 ? m[0] : GEN; (grp[k] = grp[k] || []).push(i); });
    const cvL = k => { const l = L.concat(typeof LIVRES_CACHES !== "undefined" ? LIVRES_CACHES : []).find(x => nrm(x.titre) === nrm(k)); if (!l) return ""; let c = ""; try { c = typeof couv === "function" ? couv(l) : ((window.COUVERTURES || {})[l.fichier] || ""); } catch(e){} return c; };
    const nq = QL.reduce((s, x) => s + x.qs.length, 0), nLiv = Object.keys(grp).filter(k => k !== GEN).length;
    const liste = Object.keys(grp).sort((a, b) => a === GEN ? -1 : b === GEN ? 1 : a.localeCompare(b, "fr")).map((k, gi) => { const I = grp[k], cv = cvL(k);
      if (k === GEN) return '<div class="ss-gr" style="--i:' + Math.min(gi, 12) + '"><div class="ap-ql-g ss-grt">' + esc(k) + '</div>' + I.map(i => '<button class="ap-nv ss-it' + (i === QL_SEL ? ' on' : '') + '" data-ql="' + i + '"><span class="ap-nv-t">' + esc(QL[i].titre) + '</span><small>' + QL[i].qs.length + ' questions</small></button>').join("") + '</div>';
      return '<div class="ss-gr ss-liv' + (I.includes(QL_SEL) ? ' on' : '') + '" style="--i:' + Math.min(gi, 12) + '"><div class="ss-grh">' + (cv ? '<span class="ss-cv" style="background-image:url(\'' + esc(cv) + '\')"></span>' : '<span class="ss-cv ss-cv0">' + SVG(SS_IC.defi) + '</span>')
        + '<div><b>' + esc(k) + '</b><small>' + I.length + ' Défi+ · ' + I.reduce((s, i) => s + QL[i].qs.length, 0) + ' questions</small></div></div><div class="ss-pas">'
        + I.map(i => { const m = String(QL[i].titre).match(/Défi\+\s*(\d+)/); return '<button class="ss-pa' + (i === QL_SEL ? ' on' : '') + '" data-ql="' + i + '" title="' + esc(QL[i].titre) + '"><b>' + (m ? m[1] : "·") + '</b><small>' + QL[i].qs.length + ' q.</small></button>'; }).join("") + '</div></div>'; }).join("");
    let ed = ssVide("defi", "Choisis un Défi+", "À gauche : un Défi+ général, ou le numéro d'un Défi+ sous son livre. Tu pourras corriger chaque question et ses réponses.");
    if (QL_SEL >= 0) { const X = QL[QL_SEL];
      let qed = "";
      if (QL_Q >= 0 && X.qs[QL_Q]) { const q = X.qs[QL_Q], t = q.t || "choix", simple = t === "choix" || t === "multi", bons = Array.isArray(q.bon) ? q.bon : [q.bon];
        qed = '<div class="ap-qed ss-qed"><div class="ss-f"><label for="qQ">Question ' + (QL_Q + 1) + '</label><textarea id="qQ" class="ap-txt">' + esc(q.q || "") + '</textarea></div>'
          + (simple ? '<div class="ss-f"><label>Réponses <em>coche la ou les bonnes</em></label>' + (q.ch || []).map((c, k) => '<div class="ap-ch ss-ch1' + (bons.includes(k) ? ' bon' : '') + '"><input type="checkbox" data-bon="' + k + '"' + (bons.includes(k) ? " checked" : "") + ' title="Bonne réponse"><input type="text" data-ch="' + k + '" value="' + esc(c) + '"><button class="abtn rouge" data-chx="' + k + '" title="Retirer cette réponse">×</button></div>').join("")
            + ((q.ch || []).length < 6 ? '<button class="abtn ss-mini" id="qChAj">+ Réponse</button>' : '') + '</div>'
            : '<p class="sous">Pour ce type, seuls la question et le temps se modifient ici. Pour le reste, demande à Claude.</p>')
          + '<div class="ss-qbas"><div class="ss-f ss-tps"><label for="qS">Temps <em>secondes</em></label><input type="text" id="qS" inputmode="numeric" value="' + esc(q.s == null ? "" : q.s) + '"></div>'
          + '<div class="ap-btns ss-btns"><button class="abtn" id="qHaut"' + (QL_Q === 0 ? " disabled" : "") + '>Monter</button><button class="abtn" id="qBas"' + (QL_Q === X.qs.length - 1 ? " disabled" : "") + '>Descendre</button><button class="abtn" id="qDup">Dupliquer</button><button class="abtn rouge" id="qSup">Retirer</button></div></div></div>'; }
      ed = '<div class="ss-f"><label for="qlT">Titre du Défi+</label><input type="text" id="qlT" class="ss-gros" value="' + esc(X.titre) + '"></div>'
        + '<div class="ss-edt"><span>' + X.qs.length + ' question' + (X.qs.length > 1 ? 's' : '') + '</span><span>Touche une question pour la corriger</span></div>'
        + '<div class="ap-qs ss-qs">' + X.qs.map((q, i) => '<button class="ap-q' + (i === QL_Q ? ' on' : '') + '" data-q="' + i + '"><b>' + (i + 1) + '</b><span class="ss-qt">' + esc((q.q || "(image)").slice(0, 90)) + '</span><small>' + esc(TQ[q.t || "choix"] || q.t) + '</small></button>' + (i === QL_Q ? qed : '')).join("") + '</div>'
        + '<div class="ap-btns"><button class="abtn ss-plus2" id="qlAj">+ Question (choix de réponses)</button></div>'; }
    z.innerHTML = '<div class="ss-page' + (an ? ' ss-anim' : '') + '">' + ssTete("defi", "Défi+ des livres", "Corrige une question, une réponse, ou ajoutes-en. En ligne quelques minutes après « Publier les Défi+ ».", [[QL.length, "Défi+"], [nq.toLocaleString("fr-CA").replace(/\s/g, " "), "questions"], [nLiv, "livre" + (nLiv > 1 ? "s" : "")]])
      + '<div class="ap-pub ss-pub ss-c" style="--i:1"><span class="acces-etat' + (qlChange() ? ' pub' : '') + '">' + (qlChange() ? 'Des changements attendent d\'être publiés' : 'Tout est publié') + '</span>' + (QL_MSG ? '<span class="acces-ok">' + esc(QL_MSG) + '</span>' : '') + '<span class="acces-err" id="qlErr" hidden></span>'
      + '<button class="abtn" id="qlAnn"' + (qlChange() ? '' : ' disabled') + '>Annuler les changements</button><button class="abtn prim" id="qlPub"' + (qlChange() ? '' : ' disabled') + '>Publier les Défi+</button></div>'
      + '<div class="ap-nvg ss-g"><div class="as-carte ap-nvl ss-l ss-c" style="--i:2">' + liste + '</div><div class="as-carte ss-ed ss-c" style="--i:3">' + ed + '</div></div></div>';
    ssAuto(z);
    const re = () => defi(z), etat = () => { const c = qlChange(), e = z.querySelector(".ap-pub .acces-etat"); e.classList.toggle("pub", c); e.textContent = c ? "Des changements attendent d'être publiés" : "Tout est publié"; z.querySelector("#qlPub").disabled = !c; z.querySelector("#qlAnn").disabled = !c; };
    z.querySelectorAll("[data-ql]").forEach(b => b.onclick = () => { QL_SEL = +b.dataset.ql; QL_Q = -1; QL_MSG = ""; re(); });
    if (QL_SEL >= 0) { const X = QL[QL_SEL];
      z.querySelector("#qlT").oninput = e => { X.titre = e.target.value; etat(); };
      z.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { QL_Q = +b.dataset.q; re(); });
      z.querySelector("#qlAj").onclick = () => { X.qs.push({ q:"Nouvelle question", ch:["Réponse A", "Réponse B", "Réponse C", "Réponse D"], bon:0, s:20 }); QL_Q = X.qs.length - 1; re(); };
      const q = X.qs[QL_Q];
      if (q) {
        z.querySelector("#qQ").oninput = e => { q.q = e.target.value; etat(); };
        z.querySelector("#qS").oninput = e => { const v = parseInt(e.target.value, 10); if (v > 0) q.s = v; etat(); };
        z.querySelectorAll("[data-ch]").forEach(i => i.oninput = () => { q.ch[+i.dataset.ch] = i.value; etat(); });
        z.querySelectorAll("[data-bon]").forEach(c => c.onchange = () => { const B = [...z.querySelectorAll("[data-bon]")].filter(x => x.checked).map(x => +x.dataset.bon);
          if (!B.length) { c.checked = true; return; } if ((q.t || "choix") === "choix" && B.length > 1) { q.t = "multi"; } if (q.t === "multi" && B.length === 1) delete q.t; q.bon = B.length === 1 ? B[0] : B; re(); });
        z.querySelectorAll("[data-chx]").forEach(b => b.onclick = () => { const k = +b.dataset.chx; if (q.ch.length <= 2) return; q.ch.splice(k, 1); const B = (Array.isArray(q.bon) ? q.bon : [q.bon]).filter(x => x !== k).map(x => x > k ? x - 1 : x); q.bon = B.length > 1 ? B : (B[0] || 0); if (!Array.isArray(q.bon) && q.t === "multi") delete q.t; re(); });
        const aj = z.querySelector("#qChAj"); if (aj) aj.onclick = () => { q.ch.push("Nouvelle réponse"); re(); };
        z.querySelector("#qHaut").onclick = () => { [X.qs[QL_Q - 1], X.qs[QL_Q]] = [X.qs[QL_Q], X.qs[QL_Q - 1]]; QL_Q--; re(); };
        z.querySelector("#qBas").onclick = () => { [X.qs[QL_Q + 1], X.qs[QL_Q]] = [X.qs[QL_Q], X.qs[QL_Q + 1]]; QL_Q++; re(); };
        z.querySelector("#qDup").onclick = () => { X.qs.splice(QL_Q + 1, 0, JSON.parse(JSON.stringify(q))); QL_Q++; re(); };
        z.querySelector("#qSup").onclick = () => { if (!confirm("Retirer la question " + (QL_Q + 1) + " de ce Défi+ ?")) return; X.qs.splice(QL_Q, 1); QL_Q = -1; re(); };
      } }
    z.querySelector("#qlAnn").onclick = async () => { await chargerQL(); QL_Q = -1; QL_MSG = ""; re(); };
    z.querySelector("#qlPub").onclick = async () => { const b = z.querySelector("#qlPub"), er = z.querySelector("#qlErr"); er.hidden = true; b.disabled = true; b.textContent = "Publication…";
      try { const t = qlTexte(); await A().publier({ "quiz-livres.js":t }, "Défi+ des livres (Administration)"); QL_TXT = t; QL_MSG = "Publié : en ligne d'ici quelques minutes."; re(); }
      catch(e){ er.textContent = e.message; er.hidden = false; b.disabled = false; b.textContent = "Publier les Défi+"; } };
  }

  /* ---------- Ajouter ou remplacer un livre ---------- */
  async function ajliv(z){
    const an = SS_ANIM; SS_ANIM = 0;
    const L = window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : []), prot = A().livresProteges ? A().livresProteges() : [], progs = A().progs ? A().progs() : [];
    const enAttente = (A().extra ? A().extra() : []).filter(k => /^livres\//.test(k)).map(k => k.slice(7).replace(/\.chiffre$/, ""));
    const nLiv = L.filter(l => l.fichier && !l.user && l.fichier !== "tableau-blanc").length + (typeof LIVRES_CACHES !== "undefined" ? LIVRES_CACHES.length : 0);
    const zone = (id, ic, t, s, acc) => '<div class="ss-drop" data-ssd="' + id + '"><input type="file" id="' + id + '" accept="' + acc + '"><span class="mg-ic">' + SVG(SS_IC[ic]) + '</span><span class="ss-dt"><b>' + t + '</b><small>' + s + '</small></span></div>';
    const etape = (n, t, s) => '<div class="ss-et"><span class="ss-n">' + n + '</span><div><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</div></div>';
    z.innerHTML = '<div class="ss-page' + (an ? ' ss-anim' : '') + '">' + ssTete("aj", "Ajouter ou remplacer un livre", "Le livre est chiffré ici, sur ton appareil, puis part en ligne avec « Publier » en bas.", [[nLiv, "livres"], [prot.length, "protégés"], [enAttente.length, "prêt" + (enAttente.length > 1 ? "s" : "") + " à publier", enAttente.length > 0]])
      + (enAttente.length ? '<p class="acces-ok ss-pret ss-c" style="--i:1">Prêt à publier : ' + enAttente.map(esc).join(", ") + '</p>' : '')
      + '<div class="ss-aj"><div class="as-carte ss-ed ss-c" style="--i:2">'
      + etape(1, "Le livre", "Nouveau, ou nouvelle version d'un livre protégé")
      + '<div class="ss-f"><label for="lvM">Que veux-tu faire ?</label><select id="lvM"><option value="">Ajouter un nouveau livre</option>' + prot.map(f => '<option value="' + esc(f) + '">Remplacer : ' + esc((L.find(l => l.fichier === f) || {}).titre || f) + '</option>').join("") + '</select></div>'
      + zone("lvF", "fic", "Fichier du livre", "HTML, aux normes des livres Métier+. Glisse-le ici ou touche pour le choisir.", ".html,text/html")
      + '<div id="lvNeuf">' + etape(2, "Renseignements", "Ce que les enseignants voient dans la bibliothèque")
      + '<div class="ap-2"><div class="ss-f"><label for="lvT">Titre</label><input type="text" id="lvT" class="ss-gros" placeholder="Ex. : Réseaux d\'évacuation"></div><div class="ss-f"><label for="lvC">Programme</label><select id="lvC">' + progs.map(p => '<option>' + esc(p) + '</option>').join("") + '</select></div></div>'
      + '<div class="ap-2"><div class="ss-f"><label for="lvN">Niveau</label><input type="text" id="lvN" placeholder="DEP 5333 · Compétence 7 · 307-..."></div><div class="ss-f"><label for="lvK">Compétence <em>numéro</em></label><input type="text" id="lvK" inputmode="numeric"></div></div>'
      + '<div class="ss-f"><label for="lvD">Description</label><textarea id="lvD" class="ap-txt" maxlength="600"></textarea></div>'
      + '<div class="ss-coul"><label class="ss-cl"><input type="color" id="lvC1" value="#c4622d"><span>Couleur principale</span></label><label class="ss-cl"><input type="color" id="lvC2" value="#24282c"><span>Couleur foncée</span></label>'
      + '<label class="as-cb ss-cb"><input type="checkbox" id="lvE" checked> En construction</label></div></div>'
      + etape(3, "Couverture", "Facultatif : mise au format 1020 × 1320")
      + zone("lvV", "img", "Image de couverture", "JPEG ou PNG. Glisse-la ici ou touche pour la choisir.", "image/*")
      + '<div class="ss-fin"><p class="sous">Accès : un nouveau livre est donné à l\'administrateur et aux enseignants du programme choisi; un livre remplacé garde les mêmes accès (nouvelle clé). Le PDF n\'est pas refait ici : demande-le à Claude.</p>'
      + '<div class="ap-btns"><button class="abtn prim ss-go" id="lvOk">Préparer le livre</button></div><p class="acces-err" id="lvErr" hidden></p></div></div>'
      + '<div class="as-carte ss-apc ss-c" style="--i:3"><div class="ss-apt">Aperçu dans la bibliothèque</div><div class="ss-couv" id="ssCv"><div class="ss-cvt"><small id="ssCvN"></small><b id="ssCvT"></b></div></div><div class="ss-apn"><b id="ssApT">Nouveau livre</b><small id="ssApS"></small></div></div></div></div>';
    ssAuto(z);
    const M = z.querySelector("#lvM"), neuf = z.querySelector("#lvNeuf");
    /* aperçu de la couverture : image choisie, sinon couverture actuelle (remplacement), sinon les deux couleurs et le titre */
    let cvU = "";
    const apercu = () => { const cv = z.querySelector("#ssCv"), l = M.value ? L.find(x => x.fichier === M.value) : null, t = l ? l.titre : (z.querySelector("#lvT").value.trim() || "Titre du livre");
      let u = cvU; if (!u && l) { try { u = typeof couv === "function" ? couv(l) : ((window.COUVERTURES || {})[l.fichier] || ""); } catch(e){} }
      cv.style.background = u ? "center top/cover url('" + u.replace(/'/g, "%27") + "')" : "linear-gradient(160deg," + z.querySelector("#lvC1").value + " 0 46%," + z.querySelector("#lvC2").value + " 46%)";
      cv.classList.toggle("img", !!u); z.querySelector("#ssCvT").textContent = u ? "" : t; z.querySelector("#ssCvN").textContent = u ? "" : (z.querySelector("#lvN").value.trim() || z.querySelector("#lvC").value || "");
      z.querySelector("#ssApT").textContent = t; z.querySelector("#ssApS").textContent = l ? "Remplacement · mêmes accès" : (z.querySelector("#lvC").value || "") + (z.querySelector("#lvE").checked ? " · en construction" : ""); };
    ["#lvT", "#lvN", "#lvC", "#lvC1", "#lvC2", "#lvE"].forEach(s => { const e = z.querySelector(s); e.addEventListener("input", apercu); e.addEventListener("change", apercu); });
    z.querySelectorAll("[data-ssd]").forEach(d => { const inp = d.querySelector("input"), b0 = d.querySelector("b").textContent;
      inp.addEventListener("change", () => { const f = inp.files[0]; d.classList.toggle("plein", !!f); d.querySelector("b").textContent = f ? f.name : b0;
        if (inp.id === "lvV") { if (cvU) URL.revokeObjectURL(cvU); cvU = f ? URL.createObjectURL(f) : ""; apercu(); } });
      ["dragenter", "dragover"].forEach(t => d.addEventListener(t, () => d.classList.add("sur"))); ["dragleave", "drop"].forEach(t => d.addEventListener(t, () => d.classList.remove("sur"))); });
    M.onchange = () => { neuf.hidden = !!M.value; apercu(); }; apercu();
    z.querySelector("#lvOk").onclick = async () => { const er = z.querySelector("#lvErr"), b = z.querySelector("#lvOk"); er.hidden = true;
      const fic = z.querySelector("#lvF").files[0], rem = M.value; const err = m => { er.textContent = m; er.hidden = false; b.disabled = false; b.textContent = "Préparer le livre"; };
      if (!fic) return err("Choisis le fichier HTML du livre.");
      const titre = z.querySelector("#lvT").value.trim(); if (!rem && !titre) return err("Donne un titre au livre.");
      b.disabled = true; b.textContent = "Chiffrement…";
      try {
        const html = await fic.text(); if (!/<html|<body|class="page/i.test(html)) return err("Ce fichier ne ressemble pas à un livre HTML.");
        const f = rem || slug(titre).slice(0, 40), autres = {};
        const txt = async u => (await fetch(u + "?t=" + Date.now(), { cache:"no-store" })).text();
        let livres = await txt("js/livres.js"), couv = await txt("js/couvertures.js");
        if (!rem) { if (L.some(l => l.fichier === f)) return err("Un livre porte déjà ce nom de fichier (" + f + ").");
          const J = v => JSON.stringify(v), cat = z.querySelector("#lvC").value, k = z.querySelector("#lvK").value.trim();
          const ent = '  { titre:' + J(titre) + ', auteur:"Jérémy Raymond", categorie:' + J(cat) + ', niveau:' + J(z.querySelector("#lvN").value.trim()) + (k ? ', competence:' + J(k) : '')
            + ',\n    pages:PAGES, annee:' + new Date().getFullYear() + ', nouveau:true, couverture:"", couleurs:[' + J(z.querySelector("#lvC1").value) + ',' + J(z.querySelector("#lvC2").value) + '], lien:"", fichier:' + J(f) + ', version:"1"' + (z.querySelector("#lvE").checked ? ', enConstruction:true' : '')
            + ',\n    description:' + J(z.querySelector("#lvD").value.trim()) + ' },\n';
          const fin = livres.indexOf("\n];"); if (fin < 0) return err("js/livres.js : fin de liste introuvable.");
          livres = livres.slice(0, fin + 1) + ent + livres.slice(fin + 1);
        } else { const re = new RegExp('(fichier:"' + f.replace(/[-]/g, "\\-") + '", version:")(\\d+)(")'); if (!re.test(livres)) return err("Version du livre introuvable dans js/livres.js.");
          livres = livres.replace(re, (m, a, v, c) => a + (+v + 1) + c); }
        const cv = z.querySelector("#lvV").files[0];
        if (cv) { const im = await createImageBitmap(cv), c = document.createElement("canvas"); c.width = 1020; c.height = 1320; const g = c.getContext("2d"), k = Math.max(1020 / im.width, 1320 / im.height);
          g.drawImage(im, (1020 - im.width * k) / 2, (1320 - im.height * k) / 2, im.width * k, im.height * k);
          autres["img/couvertures/" + f + ".jpg"] = new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/jpeg", .85))).arrayBuffer());
          const v = Date.now().toString(36), lig = '  "' + f + '": "img/couvertures/' + f + '.jpg?v=' + v + '",';
          const reC = new RegExp('^\\s*"' + f.replace(/[-]/g, "\\-") + '":.*$', "m"); couv = reC.test(couv) ? couv.replace(reC, lig) : couv.replace("window.COUVERTURES = {", "window.COUVERTURES = {\n" + lig);
          autres["js/couvertures.js"] = couv; }
        b.textContent = "Chiffrement du livre…";
        const nPages = [...new DOMParser().parseFromString(html.replace(/data:[^"')\s]+/g, ""), "text/html").querySelectorAll(".page")].filter(p => !p.parentElement.closest(".page")).length;
        if (!nPages && !confirm("Aucune page « .page » trouvée dans ce fichier : la recherche dans le livre ne marchera pas. Continuer quand même ?")) return err("Préparation annulée.");
        autres["js/livres.js"] = livres.replace("pages:PAGES", "pages:" + nPages);
        const r = await A().preparerLivre({ f, html, categorie:rem ? "" : z.querySelector("#lvC").value, autres });
        A().redessiner({ ok:"« " + (titre || f) + " » est prêt (" + r.pages + " pages, " + r.comptes + " accès). Touche « Publier » pour le mettre en ligne." });
      } catch(e){ err(e.message); } };
  }

  function dessiner(k, z){
    if (!z) return;
    SS_ANIM = 1;   /* cascade des sous-pages : seulement à l'arrivée par l'onglet */
    try { ({ loi25:z => window.ADMIN_LOI25 ? ADMIN_LOI25.vue(z) : (z.innerHTML = '<p class="sous">Chargement…</p>'), accueil, auto, journaux:z => window.ADMIN_SUIVI ? ADMIN_SUIVI.fluidite(z) : fluidite(z), classe:groupes, groupes, horaire:z => window.ADMIN_HORAIRE ? ADMIN_HORAIRE.vue(z) : (z.innerHTML = '<p class="acces-err">L\'horaire n\'a pas pu se charger. Recharge la page.</p>'), nouv, diff, voir:(window.ADMIN_COMPTES && ADMIN_COMPTES.voir) || voir, defi, ajliv, magasin:mgVue, mgcpt:mgComptoir, mgapp:mgApprob, mgcat:magasin, mgsort:z => window.ADMIN_SORTIES ? ADMIN_SORTIES.vue(z) : statsMg(z) })[k](z); } catch(e){ z.innerHTML = '<p class="acces-err">' + esc(e.message) + '</p>'; }
  }
  return { dessiner, rapport, ici:ouvrirIci, tiroir:tiroirOuvrir, journaux };   /* journaux : lu par js/admin-sec-suivi.js (Fluidité) */
})();
