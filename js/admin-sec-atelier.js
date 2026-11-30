/* © 2026 Jérémy Raymond. Tous droits réservés.
   Administration, nouveau panneau (28 nov.) : vues d'ensemble de trois sections, au même niveau que la vue Magasin.
   - Classe et atelier (onglet « classe ») : utilisation des outils de classe ce mois-ci, rotation du ménage de la semaine, grandes cartes des outils.
   - Signalements et état (onglet « site ») : anneau « en ligne », vérifications en pastilles, surveillance aux 30 min, signalements réglés.
   - Automatisations (onglet « auto ») : pastilles de chaque exécution GitHub, pourcentage de réussite, prochaine exécution.
   Données réelles seulement (statistiques anonymes, locaux.json, protocoles.json, GitHub, signalements recopiés sur cet ordinateur).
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

  /* ---------- Classe et atelier ---------- */
  const ICO = {
    atelier:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.8 5.8a1.5 1.5 0 0 0 2.1 2.1l5.8-5.8a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-.6-.6-2.1z"/>',
    registre:'<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 12.5l2.2 2.2 4.6-4.6"/>',
    coffre:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V8M3 13h18M10 13v2.5h4V13"/>',
    menage:'<path d="M19.5 3.5l-7 7"/><path d="M11 9.5c-2.8-.6-5 .6-6.3 3L3 20.5l7.4-1.9c2.4-1.4 3.4-3.6 2.6-6.4z"/><path d="M7.5 16.5 6 18"/>',
    horaire:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17h3"/>',
    labo:'<path d="M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6.1 21h11.8a1.7 1.7 0 0 0 1.5-2.6L14 9.2V3"/><path d="M7 15.5h10"/>',
    defi:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    comptoir:'<path d="M3 10h18M4 10l1.6-5.5h12.8L20 10M5 10v10h14V10M9.5 20v-5h5v5"/>',
    essai:'<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4.2-5.2M4 18h16"/>',
    conf:'<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>' };
  const OUTILS = [
    ["Atelier", "outils-atelier.html?gestion=1", "Gestion d'atelier", "Groupes, élèves, équipes, locaux", "atelier"],
    ["Atelier", "passeport.html?formations=1&gestion=1", "Formations du registre", "Outils et machines à signer", "registre"],
    ["Atelier", "coffres.html?gestion=1&admin=1", "Coffres", "Attributions, inventaires à valider, contenu", "coffre"],
    ["Classe", "accueil.html?menage=1", "Locaux et tâches du ménage", "Accueil de classe", "menage"],
    ["Classe", "horaire.html", "Horaires des groupes", "Planification", "horaire"],
    ["Labo", "labo.html", "Labo interactif", "Simulateurs et Défi+", "labo"],
    ["Labo", "quiz.html", "Mes Défi+", "Créer et lancer un Défi+", "defi"],
    ["Vérification", "magasin.html?mode=magasin", "Comptoir du magasin", "Écran du magasinier", "comptoir"],
    ["Vérification", "tests.html", "Pages d'essai", "Navigateur, vitesse, toucher, son, écran", "essai"],
    ["Vérification", "confidentialite.html", "Confidentialité (Loi 25)", "Ce que le site recueille", "conf"] ];
  /* 29 nov. : inventaires des coffres à valider (copie de cet appareil, relevée à chaque ouverture de Coffres; même règle que coffres.html etat()) */
  function aValider(){ let K; try { K = JSON.parse(localStorage.getItem("coffresAtelier") || "null"); } catch(e){} if (!K || !K.cf) return { n:0, L:[] };
    const ev = K.ev || {}, dec = new Set(Object.values(ev).filter(e => e.k === "valide" && e.u && !e.x).map(e => e.u)), L = [];
    const vivant = c => c && !c.x && K.at && K.at[c.at] && !K.at[c.at].x;
    for (const u in ev){ const e = ev[u], c = K.cf[e.cf]; if (!vivant(c) || dec.has(u)) continue;
      if (e.va && (e.k === "ok" || e.k === "manque")) L.push({ d:e.d, nom:c.nom, t:(e.r ? "Remise" : "Prise") + (e.k === "ok" ? " · tout est là" : " · il manque quelque chose") });
      else if (e.k === "liste" && e.lp && (e.t || 0) > (c.tl || 0)) L.push({ d:e.d, nom:c.nom, t:"Liste proposée" }); }
    for (const id in K.cf){ const c = K.cf[id]; if (vivant(c) && c.prop && !(c.liste || []).length) L.push({ d:c.prop.t || c.t, nom:c.nom, t:"Liste écrite par un élève" }); }
    L.sort((a, b) => a.d - b.d); return { n:L.length, L }; }
  /* outils comptés par les statistiques anonymes (index.html : COFFRE.stat("outil:…"), quiz:… pour les Défi+) */
  const USAGE = [["outil:accueil", "Accueil de classe"], ["outil:labo", "Labo interactif"], ["quiz:", "Défi+"], ["outil:tableau", "Tableau blanc"], ["outil:plans", "Plans"], ["outil:activites", "Activités"], ["outil:telecommande", "Télécommande"]];
  const lundi = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const jsonP = (k, url) => memo(k, 300000, () => fetch(url + "?t=" + Date.now(), { cache:"no-store" }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))));
  /* même rotation que js/accueil-menage.js : chaque lundi, chaque équipe passe à la tâche suivante */
  function rotation(m){
    const eq = Math.max(0, +m.equipes || 0), n = (m.taches || []).length, slots = Math.max(eq, n);
    const w = Math.round((lundi(new Date()) - lundi(new Date((m.depart || "2026-11-09") + "T12:00"))) / 6048e5);
    return { eq, n, slots, w, equipe:s => { if (!eq) return null; const k = ((s - w) % slots + slots) % slots; return k < eq ? k + 1 : null; } };
  }
  function classe(z){
    const V = aValider(), anime = !!z.closest(".ad-go"), ouvrir = (url, t) => P().ici && P().ici(z, url, t);
    z.innerHTML = '<div class="sa-vue sa-classe"><div class="sa-grille"><div class="ad-carte sa-hero ap-c" style="--i:1"><div class="sa-g">'
      + '<div class="ad-surt" id="saCs">Ce mois-ci en classe</div><div class="ad-gros"><b id="saCn">…</b><small id="saCns">ouvertures</small></div>'
      + '<p class="ad-phrase" id="saCph">Lecture des statistiques…</p>'
      + '<div class="ad-actions"><button type="button" class="ad-prim" data-ouvre="outils-atelier.html?gestion=1" data-t="Gestion d\'atelier">Gestion d\'atelier' + SVG(FLE) + '</button></div></div>'
      + '<div class="sa-d"><div class="ad-gt">Outils de classe <span>ouvertures ce mois-ci, anonymes</span></div><div class="sa-hb" id="saHb"></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Ménage de la semaine</h3><div class="ad-ss" id="saMs">Rotation des équipes</div>'
      + '<div class="sa-anneau">' + anneau("saMa") + '<div class="val"><b id="saMv">…</b><span id="saMl">semaine</span></div></div>'
      + '<button type="button" class="sa-lien" id="saMr">Voir la rotation' + SVG(FLE) + '</button>'
      + '<div class="ad-trois"><div><b id="saM1">…</b><span>équipes</span></div><div><b id="saM2">…</b><span>tâches</span></div><div title="Outils et machines du registre de formation"><b id="saM3">…</b><span>au registre</span></div></div></div></div>'
      + (V.n ? '<button type="button" class="ad-carte sa-val ap-c" style="--i:3" data-ouvre="coffres.html?gestion=1&admin=1&ong=valider" data-t="Coffres"><span class="sa-vn">' + V.n + '</span><span class="sa-vt"><b>' + (V.n > 1 ? "Inventaires à valider" : "Inventaire à valider") + '</b><small>'
        + esc(V.L.slice(0, 3).map(x => x.nom + " : " + x.t).join(" · ")) + (V.n > 3 ? " · …" : "") + '</small></span><span class="sa-ofl">' + SVG(FLE) + '</span></button>' : '')
      + '<div class="sa-outils">' + OUTILS.map((o, i) => '<button type="button" class="ad-carte sa-outil ap-c" style="--i:' + (3 + i) + '" data-ouvre="' + esc(o[1]) + '" data-t="' + esc(o[2]) + '" data-k="' + o[4] + '">'
        + '<span class="sa-oh"><span class="sa-oi">' + SVG(ICO[o[4]], "sa-ois") + '</span><span class="sa-og">' + esc(o[0]) + '</span></span>'
        + '<span class="sa-ofond">' + SVG(ICO[o[4]], "sa-ofs") + '</span><b>' + esc(o[2]) + '</b><span class="sa-os">' + esc(o[3]) + '</span><span class="sa-od"></span><span class="sa-ofl">' + SVG(FLE) + '</span></button>').join("") + '</div></div>';
    z.querySelectorAll("[data-ouvre]").forEach(b => b.onclick = () => ouvrir(b.dataset.ouvre, b.dataset.t));
    const pose = (id, t) => { const e = z.querySelector("#" + id); if (e) e.textContent = t; };
    const donnee = (k, t) => { const e = z.querySelector('.sa-outil[data-k="' + k + '"] .sa-od'); if (e) e.textContent = t; };
    if (V.n) donnee("coffre", V.n + " à valider");
    /* utilisation ce mois-ci : barres horizontales qui s'allongent */
    const stats = () => (A().stats && A().stats()) || (window.COFFRE && COFFRE.statsLire ? COFFRE.statsLire() : Promise.reject(new Error("stats")));
    memo("stats", 600000, stats).then(S => { if (!z.isConnected) return;
      const d = new Date(), m0 = d.toLocaleDateString("en-CA").slice(0, 7), m1 = new Date(d.getFullYear(), d.getMonth() - 1, 1).toLocaleDateString("en-CA").slice(0, 7);
      const nomM1 = new Date(d.getFullYear(), d.getMonth() - 1, 1).toLocaleDateString("fr-CA", { month:"long" });
      const som = (cle, mois) => (S || []).filter(r => r.mois === mois && (cle.endsWith(":") ? r.cle.startsWith(cle) : r.cle === cle)).reduce((a, r) => a + (+r.n || 0), 0);
      const D = USAGE.map(([c, l]) => ({ c, l, v:som(c, m0), p:som(c, m1) })).filter(x => x.v || x.p).sort((a, b) => b.v - a.v || b.p - a.p);
      const tot = D.reduce((a, x) => a + x.v, 0), totP = D.reduce((a, x) => a + x.p, 0);
      const b = z.querySelector("#saCn"); if (anime) rouler(b, tot); else b.textContent = nf(tot);
      pose("saCns", tot > 1 ? "ouvertures" : "ouverture");
      pose("saCph", !D.length ? "Les ouvertures des outils de classe (accueil, labo, Défi+, tableau blanc) apparaîtront ici."
        : (D[0].v ? D[0].l + " mène ce mois-ci avec " + nf(D[0].v) + " ouverture" + (D[0].v > 1 ? "s" : "") + ". " : "")
        + (totP ? (tot >= totP ? "Déjà plus qu'en " + nomM1 + " (" + nf(totP) + ")." : nf(tot) + " pour l'instant, contre " + nf(totP) + " en " + nomM1 + ".") : ""));
      const max = Math.max(1, ...D.map(x => Math.max(x.v, x.p))), hb = z.querySelector("#saHb");
      hb.innerHTML = D.length ? D.slice(0, 6).map((x, i) => '<div class="sa-hl" data-bulle="' + esc(x.l + " : " + nf(x.v) + " ce mois-ci · " + nf(x.p) + " en " + nomM1) + '"><span>' + esc(x.l) + '</span>'
          + '<div class="sa-hbar"><i class="p" style="--w:' + (x.p / max * 100).toFixed(1) + '%;--i:' + i + '"></i><i class="v' + (i ? "" : " un") + '" style="--w:' + (x.v / max * 100).toFixed(1) + '%;--i:' + i + '"></i></div><b>' + nf(x.v) + '</b></div>').join("")
          + '<div class="sa-leg"><span><i class="ok sa-acc"></i>ce mois-ci</span><span><i class="sa-pm"></i>' + esc(nomM1) + '</span></div>'
        : '<p class="ad-phrase">Pas encore d\'ouvertures comptées pour les outils de classe.</p>';
      deuxRaf(() => hb.classList.add("sa-on"));
      const lab = som("outil:labo", m0), qz = som("quiz:", m0);
      if (lab) donnee("labo", nf(lab) + " ouverture" + (lab > 1 ? "s" : "") + " ce mois-ci");
      if (qz) donnee("defi", nf(qz) + " ouverture" + (qz > 1 ? "s" : "") + " ce mois-ci"); })
      .catch(() => { if (!z.isConnected) return; pose("saCn", "?"); pose("saCph", "Statistiques non disponibles pour l'instant."); z.querySelector("#saHb").innerHTML = '<p class="ad-phrase">Statistiques non disponibles pour l\'instant.</p>'; });
    /* ménage : locaux.json (publié), même calcul que l'accueil de classe */
    jsonP("locaux", "locaux.json").then(J => { if (!z.isConnected) return;
      const L = (J.locaux || []).filter(l => l.menage && (l.menage.taches || []).length), l = L[0];
      if (!l){ pose("saMv", "—"); pose("saMl", "aucun local"); pose("saMs", "Aucun local avec des tâches"); ["saM1", "saM2"].forEach(i => pose(i, 0)); return; }
      const R = rotation(l.menage), pos = ((R.w % R.slots) + R.slots) % R.slots + 1;
      pose("saMs", l.nom + (L.length > 1 ? " (et " + (L.length - 1) + " autre" + (L.length > 2 ? "s" : "") + ")" : "") + " · semaine du " + lundi(new Date()).toLocaleDateString("fr-CA", { day:"numeric", month:"long" }));
      pose("saMv", pos + " / " + R.slots); pose("saMl", "semaine de la rotation"); pose("saM1", R.eq); pose("saM2", R.n); arc(z.querySelector("#saMa"), pos / R.slots * 100);
      donnee("menage", R.n + " tâche" + (R.n > 1 ? "s" : "") + " · " + R.eq + " équipe" + (R.eq > 1 ? "s" : "") + " · " + l.nom);
      z.querySelector("#saMr").onclick = () => P().tiroir && P().tiroir("Ménage de la semaine", el => {
        el.innerHTML = '<p class="sous">' + esc(l.nom) + ' · semaine ' + pos + ' sur ' + R.slots + ' de la rotation. Chaque lundi, chaque équipe passe à la tâche suivante.</p><div class="sa-rot">'
          + l.menage.taches.map((t, s) => { const e = R.equipe(s); return '<div class="sa-rl"><span class="sa-eq' + (e ? "" : " vide") + '">' + (e ? "É" + e : "—") + '</span><span><b>' + esc(t.t) + '</b><small>' + (e ? "Équipe " + e : "Aucune équipe cette semaine") + '</small></span></div>'; }).join("")
          + (R.eq > R.n ? Array.from({ length:R.slots - R.n }, (_, k) => { const e = R.equipe(R.n + k); return e ? '<div class="sa-rl"><span class="sa-eq">É' + e + '</span><span><b>Renfort</b><small>Équipe ' + e + '</small></span></div>' : ""; }).join("") : "")
          + '</div><div class="ap-btns" style="margin-top:14px"><button type="button" class="abtn" id="saMrO">Modifier les tâches du ménage</button></div>';
        el.querySelector("#saMrO").onclick = () => { const f = document.querySelector(".ad-tiroir .ad-tf"); if (f) f.click(); ouvrir("accueil.html?menage=1", "Locaux et tâches du ménage"); }; }); })
      .catch(() => { pose("saMv", "?"); pose("saMl", "locaux non disponibles"); });
    jsonP("protocoles", "protocoles.json").then(J => { const n = (J.outils || []).length; pose("saM3", n); if (n) donnee("registre", n + " outil" + (n > 1 ? "s" : "") + " et machine" + (n > 1 ? "s" : "") + " au registre"); }).catch(() => pose("saM3", "?"));
  }

  /* Branchement : ADMIN_PLUS (« classe », « auto ») et ADMIN_SITE.dessiner (« site ») sont enveloppés; le détail d'avant est dessiné sous la vue */
  function brancher(){
    bulles();
    if (window.ADMIN_SITE && !ADMIN_SITE.__sa){ const o = ADMIN_SITE.dessiner; ADMIN_SITE.__sa = true;
      ADMIN_SITE.dessiner = (z, REGL, red) => { if (!z) return; try { site(z, REGL, red, o); } catch(e){ o(z, REGL, red); } }; }
    if (window.ADMIN_PLUS && !ADMIN_PLUS.__sa){ const o = ADMIN_PLUS.dessiner; ADMIN_PLUS.__sa = true;
      ADMIN_PLUS.dessiner = (k, z) => { if (!z) return; if (k === "classe") { try { return classe(z); } catch(e){ return o(k, z); } }
        if (k === "auto") { try { return auto(z, o); } catch(e){ return o(k, z); } } return o(k, z); }; }
  }
  brancher();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", brancher); else setTimeout(brancher, 0);
  return { brancher, prochaine, aValider };
})();
