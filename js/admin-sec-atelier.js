/* © 2026 Jérémy Raymond. Tous droits réservés.
   Administration, nouveau panneau (28 nov.) : vues d'ensemble de deux sections, au même niveau que la vue Magasin.
   (30 nov. : la section « Classe et atelier » est retirée; son contenu est dans Gestion de classe, Statistiques et Signalements et état.)
   - Signalements et état (onglet « site ») : anneau « en ligne », vérifications en pastilles, surveillance aux 30 min, signalements réglés.
   - Automatisations (onglet « auto ») : pastilles de chaque exécution GitHub, pourcentage de réussite, prochaine exécution.
   Données réelles seulement (GitHub, signalements recopiés sur cet ordinateur).
   Le détail d'avant (réglages, signalements, boutons « Lancer maintenant », « Dernières exécutions ») est gardé tel quel sous la vue. */
window.SEC_ATELIER = (function(){
  const GH = "https://api.github.com/repos/cfppaplc/bibliotheque";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const SVG = (d, c) => '<svg class="' + (c || "ad-i") + '" viewBox="0 0 24 24">' + d + '</svg>';
  const FLE = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const A = () => window.ACCES_ADMIN || {}, P = () => window.ADMIN_PLUS || {};
  const nf = n => Number(n).toLocaleString("fr-CA").replace(/\s/g, " ");
  const deuxRaf = f => requestAnimationFrame(() => requestAnimationFrame(f));
  const rouler = (el, v, ap) => { if (!el) return; if (window.mpPremium) mpPremium.rouler(el, v, { de:0, apres:ap || "" }); else el.textContent = v + (ap || ""); };
  const heure = d => d.getHours() + " h " + String(d.getMinutes()).padStart(2, "0");
  const jourC = d => d.toLocaleDateString("fr-CA", { weekday:"short", day:"numeric", month:"short" }).replace(/\./g, "");
  const ilYa = d => { const m = Math.round((Date.now() - d) / 60000); return m < 1 ? "à l'instant" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.round(m / 60) + " h" : "il y a " + Math.round(m / 1440) + " j"; };
  const delai = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error("délai")), ms || 9000))]);
  const MEM = {};
  const memo = (k, ttl, f) => { const c = MEM[k]; if (c && Date.now() - c.t < ttl) return c.p; const e = { t:Date.now() }; e.p = Promise.resolve().then(f); MEM[k] = e;
    e.p.catch(() => { if (MEM[k] === e) delete MEM[k]; }); return e.p; };
  const anneau = (id, cls) => '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="78" fill="none" class="ad-jfond" stroke-width="16"/><circle id="' + id + '" class="' + (cls || "sa-arc") + '" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 100 100)"/></svg>';
  const arc = (el, pct) => { if (el) deuxRaf(() => el.setAttribute("stroke-dasharray", Math.max(0, Math.min(100, pct)) + " 100")); };

  /* Info-bulles : ordinateur seulement (souris), jamais au TNI ni au cellulaire */
  let BUL = null;
  function bulles(){
    if (bulles.fait || !window.matchMedia || !matchMedia("(hover:hover) and (pointer:fine)").matches) return; bulles.fait = true;
    document.addEventListener("mouseover", e => { const t = e.target.closest && e.target.closest(".sa-vue [data-bulle]");
      if (!t){ if (BUL) BUL.classList.remove("on"); return; }
      if (!BUL || !BUL.isConnected){ BUL = document.createElement("div"); BUL.className = "sa-bulle"; document.body.appendChild(BUL); }
      BUL.textContent = t.dataset.bulle; const r = t.getBoundingClientRect();
      BUL.style.left = Math.max(80, Math.min(innerWidth - 80, r.left + r.width / 2)) + "px"; BUL.style.top = r.top + "px"; BUL.classList.add("on"); }, true);
    document.addEventListener("scroll", () => { if (BUL) BUL.classList.remove("on"); }, true);
  }

  /* ---------- GitHub : chaque exécution des tâches automatiques (dépôt public, lecture sans clé) ---------- */
  const WFS = [
    { f:"surveillance.yml", nom:"Surveillance du site", quand:"aux 30 min", cron:"7,37 * * * *", n:40 },
    { f:"test-pages.yml", nom:"Tests après publication", court:"Tests", quand:"à chaque publication", cron:null, n:24 },
    { f:"sauvegarde-supabase.yml", nom:"Sauvegarde de Supabase", court:"Sauvegarde", quand:"le dimanche", cron:"41 7 * * 0", n:12 },
    { f:"reveil-supabase.yml", nom:"Réveil de Supabase", court:"Réveil de Supabase", quand:"aux 3 jours", cron:"17 9 */3 * *", n:12 } ];
  const runs = force => memo("runs", force ? 0 : 120000, async () => { const R = {};
    await Promise.all(WFS.map(w => delai(fetch(GH + "/actions/workflows/" + w.f + "/runs?per_page=" + w.n, { cache:"no-store" }).then(r => r.ok ? r.json() : Promise.reject(new Error("GitHub " + r.status))))
      .then(j => R[w.f] = (j.workflow_runs || []).map(r => ({ fini:r.status === "completed", ok:r.conclusion === "success", conc:r.conclusion, t:new Date(r.created_at),
        d:r.status === "completed" && r.run_started_at ? Math.round((new Date(r.updated_at) - new Date(r.run_started_at)) / 1000) : 0, ev:r.event })).reverse())
      .catch(() => R[w.f] = null)));
    if (WFS.every(w => !R[w.f])) throw new Error("GitHub ne répond pas"); return R; });
  const sorte = r => !r.fini ? "cours" : r.ok ? "ok" : /cancelled|skipped/.test(r.conc || "") ? "annule" : "ko";
  const runTxt = r => jourC(r.t) + ", " + heure(r.t) + " · " + ({ cours:"en cours", ok:"réussi", annule:"annulé", ko:"échec" }[sorte(r)])
    + (r.d ? " · " + (r.d >= 60 ? Math.round(r.d / 60) + " min" : r.d + " s") : "") + " · " + ({ push:"publication", schedule:"horaire", workflow_dispatch:"lancé à la main" }[r.ev] || r.ev);
  /* prochaine exécution d'un horaire cron de GitHub (heure UTC) */
  function prochaine(cron, de){
    if (!cron) return null; const [mi, h, dom, , dow] = cron.split(" ");
    const ok = (f, v, base) => f === "*" || f.split(",").some(p => { const m = p.match(/^\*\/(\d+)$/); return m ? (v - base) % +m[1] === 0 : +p === v; });
    const t = new Date(de || Date.now()); t.setUTCSeconds(0, 0);
    for (let i = 0; i < 8 * 1440; i++){ t.setTime(+t + 60000);
      if (ok(mi, t.getUTCMinutes(), 0) && ok(h, t.getUTCHours(), 0) && ok(dom, t.getUTCDate(), 1) && ok(dow, t.getUTCDay(), 0)) return new Date(+t); }
    return null; }
  const dans = d => { const m = Math.max(0, Math.round((d - Date.now()) / 60000)); return m < 60 ? m + " min" : m < 1440 ? Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") : Math.round(m / 1440) + " j"; };

  /* ---------- Automatisations ---------- */
  function auto(z, orig){
    const anime = !!z.closest(".ad-go");
    z.innerHTML = '<div class="sa-vue sa-auto"><div class="sa-grille"><div class="ad-carte sa-hero ap-c" style="--i:1"><div class="sa-g">'
      + '<div class="ad-surt" id="saAs">Dernières exécutions</div><div class="ad-gros"><b id="saAp">…</b><small>réussi</small></div>'
      + '<p class="ad-phrase" id="saAph">Lecture de GitHub…</p>'
      + '<div class="ad-actions"><button type="button" class="ad-prim" id="saAl">Vérifier le site maintenant' + SVG(FLE) + '</button></div><p class="sa-err" id="saAe" hidden></p></div>'
      + '<div class="sa-d"><div class="ad-gt">Chaque exécution <span>la plus récente à droite</span></div><div class="sa-pistes">'
      + WFS.map(w => '<div class="sa-piste"><b>' + esc(w.nom) + ' <em>' + esc(w.quand) + '</em><span data-r="' + w.f + '"></span></b><div class="sa-tr" data-f="' + w.f + '"></div></div>').join("")
      + '</div><div class="sa-leg"><span><i class="ok"></i>réussi</span><span><i class="ko"></i>échec</span><span><i class="cours"></i>en cours ou annulé</span></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Prochaine exécution</h3><div class="ad-ss" id="saNs">Surveillance du site</div>'
      + '<div class="sa-anneau">' + anneau("saNa") + '<div class="val"><b id="saNv">…</b><span>avant la surveillance</span></div></div>'
      + '<div class="sa-proch" id="saPr"></div></div></div>'
      + '<div class="sa-det" id="saDet"></div></div>';
    const det = z.querySelector("#saDet"); if (orig) orig("auto", det);
    const pose = (id, t) => { const e = z.querySelector("#" + id); if (e) e.textContent = t; };
    /* prochaine exécution : la surveillance (aux 30 min, minutes 7 et 37) et les autres tâches */
    const tic = () => { if (!z.isConnected){ clearInterval(z.__saT); return; }
      const nx = prochaine(WFS[0].cron), av = new Date(+nx - 30 * 60000), f = (Date.now() - av) / (nx - av) * 100;
      pose("saNv", dans(nx)); pose("saNs", "Surveillance du site vers " + heure(nx)); arc(z.querySelector("#saNa"), f); };
    tic(); clearInterval(z.__saT); z.__saT = setInterval(tic, 20000);
    const proch = R => { const el = z.querySelector("#saPr"); if (!el) return;
      el.innerHTML = WFS.slice(1).map(w => { const L = R && R[w.f], der = L && L.filter(r => r.fini).slice(-1)[0], nx = prochaine(w.cron);
        return '<div class="sa-pl"><i class="' + (der ? sorte(der) : "neutre") + '"></i><span><b title="' + esc(w.nom) + '">' + esc(w.court || w.nom) + '</b><small>' + (der ? "dernière : " + jourC(der.t) + (der.ok ? "" : " (échec)") : "aucune exécution lue") + '</small></span>'
          + '<em>' + (nx ? jourC(nx) + ", " + heure(nx) : "à la prochaine publication") + '</em></div>'; }).join(""); };
    proch(null);
    z.querySelector("#saAl").onclick = () => { const b = z.querySelector("#saAl"), x = det.querySelector('[data-lance="surveillance.yml"]'), er = z.querySelector("#saAe"); er.hidden = true;
      if (!x){ er.textContent = "Les tâches GitHub sont encore en chargement : réessaie dans un instant."; er.hidden = false; return; }
      x.click(); b.disabled = true;
      setTimeout(() => { const e2 = det.querySelector("#apWfErr"); if (e2 && !e2.hidden){ er.textContent = e2.textContent; er.hidden = false; b.disabled = false; } else b.firstChild.textContent = "Surveillance lancée"; }, 1600); };
    runs(true).then(R => { if (!z.isConnected) return;
      let tous = [];
      WFS.forEach(w => { const L = R[w.f], tr = z.querySelector('.sa-tr[data-f="' + w.f + '"]'), r0 = z.querySelector('[data-r="' + w.f + '"]');
        if (!L){ tr.innerHTML = '<span class="sa-vide">GitHub ne répond pas</span>'; return; }
        if (!L.length){ tr.innerHTML = '<span class="sa-vide">Aucune exécution</span>'; return; }
        tous = tous.concat(L.map(r => Object.assign({ w }, r)));
        tr.innerHTML = L.map((r, k) => '<i class="' + sorte(r) + '" style="--i:' + k + '" data-bulle="' + esc(runTxt(r)) + '"></i>').join("");
        const d = L[L.length - 1]; r0.textContent = (sorte(d) === "ko" ? "échec " : "") + ilYa(d.t); r0.className = sorte(d) === "ko" ? "ko" : "";
        if (anime) tr.classList.add("sa-anime"); });
      const fin = tous.filter(r => r.fini && !/cancelled|skipped/.test(r.conc || "")), ok = fin.filter(r => r.ok).length, pct = fin.length ? Math.floor(ok / fin.length * 1000) / 10 : 0;
      const pctTxt = fin.length ? (pct === Math.round(pct) ? pct : Math.floor(pct)) : 0;
      if (anime) rouler(z.querySelector("#saAp"), pctTxt, " %"); else pose("saAp", pctTxt + " %");
      pose("saAs", "Les " + fin.length + " dernières exécutions");
      const ko = fin.filter(r => !r.ok).sort((a, b) => b.t - a.t)[0], ratees = WFS.filter(w => { const L = R[w.f], d = L && L.filter(r => r.fini).slice(-1)[0]; return d && !d.ok && !/cancelled|skipped/.test(d.conc || ""); });
      pose("saAph", !fin.length ? "Aucune exécution terminée pour l'instant."
        : ratees.length ? "À vérifier : « " + ratees.map(w => w.nom).join(" », « ") + " » a échoué à sa dernière exécution. Le détail est plus bas."
        : ko ? fin.length - ok + " échec" + (fin.length - ok > 1 ? "s" : "") + " sur " + fin.length + ". Le dernier : " + ko.w.nom.charAt(0).toLowerCase() + ko.w.nom.slice(1) + ", " + jourC(ko.t) + " à " + heure(ko.t) + ", repris ensuite sans problème."
        : "Aucun échec sur les " + fin.length + " dernières exécutions. Tout roule tout seul.");
      z.querySelector(".sa-hero").classList.toggle("alerte", ratees.length > 0);
      proch(R); })
      .catch(() => { if (!z.isConnected) return; pose("saAp", "?"); pose("saAph", "GitHub ne répond pas pour l'instant (ou la limite de lectures de l'heure est atteinte). Le détail plus bas réessaie tout seul.");
        z.querySelectorAll(".sa-tr").forEach(t => t.innerHTML = '<span class="sa-vide">Non disponible</span>'); });
  }

  /* ---------- Signalements et état ---------- */
  const verifsP = force => memo("verifs", force ? 0 : 60000, () => ADMIN_SITE.verifs());
  function site(z, REGL, redessiner, orig){
    const anime = !!z.closest(".ad-go");
    const PAST = [["ver", "Version en ligne"], ["supa", "Supabase"], ["gh", "Clé GitHub"], ["test", "Tests"], ["surv", "Surveillance"], ["sauv", "Sauvegarde"]];
    z.innerHTML = '<div class="sa-vue sa-site"><div class="sa-grille"><div class="ad-carte sa-hero ap-c" style="--i:1"><div class="sa-g">'
      + '<div class="ad-surt" id="saSs">Vérification…</div><div class="ad-gros"><b id="saSn">…</b><small id="saSns">signalements à régler</small></div>'
      + '<p class="ad-phrase" id="saSph">Vérification du site…</p>'
      + '<div class="ad-actions"><button type="button" class="ad-prim" id="saSv">Voir les signalements' + SVG(FLE) + '</button></div></div>'
      + '<div class="sa-d sa-etat"><div class="sa-st"><div class="sa-rond neutre" id="saRond"><span>' + SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>', "sa-ok") + SVG('<path d="M12 7v6M12 16.5v.5"/>', "sa-ko") + '</span></div>'
      + '<div class="sa-stx"><b id="saStT">Vérification…</b><span id="saStS">Version, Supabase, clé GitHub et tâches automatiques</span></div></div>'
      + '<div class="sa-pastilles">' + PAST.map(p => '<span class="sa-pa neutre" id="saP_' + p[0] + '" data-bulle="…"><i></i>' + p[1] + '</span>').join("") + '</div>'
      + '<div class="sa-pts-t"><b>Surveillance aux 30 min</b><span id="saPtsN"></span></div><div class="sa-pts" id="saPts"></div><div class="sa-pts-l"><span id="saPtsD">…</span><span>maintenant</span></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Signalements réglés</h3><div class="ad-ss" id="saRs">…</div>'
      + '<div class="sa-anneau">' + anneau("saRa") + '<div class="val"><b id="saRv">…</b><span id="saRl">réglés</span></div></div>'
      + '<div class="ad-trois"><div><b id="saT1">…</b><span>à régler</span></div><div title="Erreurs envoyées automatiquement par les pages"><b id="saT2">…</b><span>erreurs 7 j</span></div><div><b id="saT3">…</b><span>tests</span></div></div></div></div>'
      + '<div class="sa-det" id="saDet"></div></div>';
    const det = z.querySelector("#saDet"), pose = (id, t) => { const e = z.querySelector("#" + id); if (e) e.textContent = t; };
    if (orig) orig(det, REGL, redessiner);
    /* signalements : recopiés sur cet ordinateur (ADMIN_SITE.lire) */
    const sig = premier => { const L = ADMIN_SITE.lire().L, ouv = L.filter(x => !x.ok), sem = Date.now() / 1000 - 7 * 86400, nErr = L.filter(x => ADMIN_SITE.genre(x) === "err" && x.t > sem).length, faits = L.length - ouv.length;
      const b = z.querySelector("#saSn"); if (premier && anime) rouler(b, ouv.length); else b.textContent = ouv.length;
      pose("saSns", ouv.length > 1 ? "signalements à régler" : "signalement à régler"); pose("saT1", ouv.length); pose("saT2", nErr);
      z.querySelector("#saT1").classList.toggle("ko", ouv.length > 0); z.querySelector("#saT2").classList.toggle("ko", nErr > 0);
      const pct = L.length ? Math.round(faits / L.length * 100) : 0;
      pose("saRv", L.length ? faits + "/" + L.length : "0"); pose("saRl", L.length ? "réglés" : "signalement");
      const vieux = L.length ? new Date(Math.min(...L.map(x => x.t)) * 1000) : null;
      pose("saRs", vieux ? "Depuis le " + vieux.toLocaleDateString("fr-CA", { day:"numeric", month:"long" }) : "Rien de reçu pour l'instant");
      arc(z.querySelector("#saRa"), pct); return ouv.length; };
    let nOuv = sig(true);
    det.addEventListener("click", e => { if (e.target.closest("[data-ok],#asTous")) setTimeout(() => { nOuv = sig(false); phrase(); }, 30); if (e.target.closest("#asRe")) verifier(true); });
    z.querySelector("#saSv").onclick = () => { const c = det.querySelector(".as-th"); (c ? c.closest(".as-carte") : det).scrollIntoView({ behavior:"smooth", block:"start" }); };
    let ETAT = null;
    const phrase = () => { if (!ETAT) return; const { ko, enLigne, survOk, survN } = ETAT;
      pose("saSph", (!enLigne ? "Le site ne répond pas comme il faut. " : ko ? ko + (ko > 1 ? " vérifications demandent" : " vérification demande") + " ton attention (en rouge). " : "Le site répond normalement. ")
        + (survN ? "Surveillance : " + survOk + " vérification" + (survOk > 1 ? "s" : "") + " réussie" + (survOk > 1 ? "s" : "") + " sur " + survN + ". " : "")
        + (nOuv ? "" : "Aucun signalement à régler.")); };
    const pa = (k, e, txt) => { const el = z.querySelector("#saP_" + k); if (!el) return; el.className = "sa-pa " + (e === true ? "ok" : e === false ? "ko" : "neutre"); el.dataset.bulle = txt; };
    function verifier(force){
      Promise.all([verifsP(force).catch(() => null), runs(force).catch(() => null)]).then(([R, W]) => { if (!z.isConnected) return;
        const der = f => { const L = W && W[f]; return L && L.filter(r => r.fini).slice(-1)[0]; }, t = der("test-pages.yml"), s = der("surveillance.yml"), b = der("sauvegarde-supabase.yml");
        const ver = R && R.version, d = ver && ver.ok ? new Date(String(ver.txt).replace(" ", "T")) : null;
        pa("ver", ver ? ver.ok : null, ver ? (ver.ok ? "Version en ligne : " + (d && !isNaN(d) ? d.toLocaleString("fr-CA", { day:"numeric", month:"long", hour:"2-digit", minute:"2-digit" }) : ver.txt) : "version.json introuvable") : "Non vérifié");
        pa("supa", R && R.supa ? R.supa.ok : null, R && R.supa ? "Supabase (quiz, coffre, statistiques) : " + R.supa.txt : "Non vérifié");
        pa("gh", R && R.gh ? R.gh.ok : null, R && R.gh ? "Clé GitHub (publier) : " + R.gh.txt : "Non vérifié");
        const wf = (k, r, nom) => pa(k, r ? r.ok : null, r ? nom + " : " + (r.ok ? "réussi" : "échec") + ", " + ilYa(r.t) : nom + " : GitHub ne répond pas");
        wf("test", t, "Tests après publication"); wf("surv", s, "Surveillance"); wf("sauv", b, "Sauvegarde de Supabase");
        pose("saT3", t ? (t.ok ? "OK" : "échec") : "?"); z.querySelector("#saT3").classList.toggle("ko", !!t && !t.ok);
        const L = [ver && ver.ok, R && R.supa && R.supa.ok, R && R.gh ? R.gh.ok : null, t ? t.ok : null, s ? s.ok : null, b ? b.ok : null].filter(x => x === true || x === false);
        const ko = L.filter(x => !x).length, enLigne = !!(ver && ver.ok);
        const rond = z.querySelector("#saRond"); rond.className = "sa-rond " + (!L.length ? "neutre" : !enLigne || ko ? "ko" : "ok") + (anime ? " sa-anime" : "");
        pose("saSs", enLigne ? "En ligne" : "Hors ligne"); z.querySelector("#saSs").classList.toggle("ko", !enLigne);
        pose("saStT", !L.length ? "État inconnu" : ko ? ko + (ko > 1 ? " points à vérifier" : " point à vérifier") : "Tout fonctionne");
        pose("saStS", "Vérifié à " + heure(new Date()) + (d && !isNaN(d) ? " · version du " + d.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }).replace(".", "") + ", " + heure(d) : ""));
        /* surveillance aux 30 min : une pastille par vérification */
        const SV = (W && W["surveillance.yml"]) || [], fin = SV.filter(r => r.fini), pts = z.querySelector("#saPts");
        pts.innerHTML = SV.length ? SV.map((r, k) => '<i class="' + sorte(r) + '" style="--i:' + k + '" data-bulle="' + esc(runTxt(r)) + '"></i>').join("") : '<span class="sa-vide">' + (W ? "Aucune vérification lue" : "GitHub ne répond pas") + '</span>';
        if (anime) pts.classList.add("sa-anime");
        pose("saPtsD", SV.length ? ilYa(SV[0].t) : ""); pose("saPtsN", fin.length ? fin.filter(r => r.ok).length + " sur " + fin.length + " réussies" : "");
        ETAT = { ko, enLigne, survOk:fin.filter(r => r.ok).length, survN:fin.length }; phrase(); });
    }
    verifier(false);
  }

  /* ---------- Classe et atelier : section RETIRÉE le 30 nov. (Jeremy). Ménage de la semaine, inventaires à valider, formations du registre → Gestion de classe;
     outils (Labo, Défi+, comptoir, pages d'essai, confidentialité) déjà ailleurs; ouvertures des outils → Statistiques. Reste ici : inventaires à valider (tableau de bord). ---------- */
  /* 29 nov. : inventaires des coffres à valider (copie de cet appareil, relevée à chaque ouverture de Coffres; même règle que coffres.html etat()) */
  function aValider(){ let K; try { K = JSON.parse(localStorage.getItem("coffresAtelier") || "null"); } catch(e){} if (!K || !K.cf) return { n:0, L:[] };
    const ev = K.ev || {}, dec = new Set(Object.values(ev).filter(e => e.k === "valide" && e.u && !e.x).map(e => e.u)), L = [];
    const vivant = c => c && !c.x && K.at && K.at[c.at] && !K.at[c.at].x;
    for (const u in ev){ const e = ev[u], c = K.cf[e.cf]; if (!vivant(c) || dec.has(u)) continue;
      if (e.va && (e.k === "ok" || e.k === "manque")) L.push({ d:e.d, nom:c.nom, t:(e.r ? "Remise" : "Prise") + (e.k === "ok" ? " · tout est là" : " · il manque quelque chose") });
      else if (e.k === "liste" && e.lp && (e.t || 0) > (c.tl || 0)) L.push({ d:e.d, nom:c.nom, t:"Liste proposée" }); }
    for (const id in K.cf){ const c = K.cf[id]; if (vivant(c) && c.prop && !(c.liste || []).length) L.push({ d:c.prop.t || c.t, nom:c.nom, t:"Liste écrite par un élève" }); }
    L.sort((a, b) => a.d - b.d); return { n:L.length, L }; }

  /* Branchement : ADMIN_PLUS (« auto ») et ADMIN_SITE.dessiner (« site ») sont enveloppés; le détail d'avant est dessiné sous la vue */
  function brancher(){
    bulles();
    if (window.ADMIN_SITE && !ADMIN_SITE.__sa){ const o = ADMIN_SITE.dessiner; ADMIN_SITE.__sa = true;
      ADMIN_SITE.dessiner = (z, REGL, red) => { if (!z) return; try { site(z, REGL, red, o); } catch(e){ o(z, REGL, red); } }; }
    if (window.ADMIN_PLUS && !ADMIN_PLUS.__sa){ const o = ADMIN_PLUS.dessiner; ADMIN_PLUS.__sa = true;
      ADMIN_PLUS.dessiner = (k, z) => { if (!z) return;
        if (k === "auto") { try { return auto(z, o); } catch(e){ return o(k, z); } } return o(k, z); }; }
  }
  brancher();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher); else setTimeout(brancher, 0);
  return { brancher, prochaine, aValider };
})();
