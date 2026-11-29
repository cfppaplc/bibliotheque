/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-sorties.js (29 nov.)
   Panneau d'administration → Magasin → onglet « Raccords sortis » (Jeremy : « laid et pas à jour; les beaux graphiques; imprimer un rapport »).
   Même langage que Statistiques (js/admin-sec-suivi.js, classes su-*) et les sous-pages (ss-*) : grand chiffre qui roule, barres qui montent,
   barres horizontales qui s'allongent, info-bulle au survol. Données ANONYMES seulement (Loi 25 : aucun prénom ni code d'élève).
   Données : panier_stats (par raccord) + panier_sorties_resume (outils/magasin-sorties-2026-11-29.sql : total, commandes, pièces par jour).
   Sans ce SQL : repli (pièces par jour/semaine refaites avec panier_stats, nombre de commandes non disponible).
   À jour : relu à chaque ouverture de l'onglet et toutes les 60 s tant qu'il est affiché; dates de Montréal (pas UTC).
   « Imprimer le rapport » : feuille Lettre noir et blanc (#srRapport, hors du panneau, visible seulement à l'impression); aucune requête pendant l'impression. */
window.ADMIN_SORTIES = (() => {
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const nf = n => (Number(n) || 0).toLocaleString("fr-CA").replace(/\s/g, " ");
  const pl = (n, s, p) => nf(n) + " " + (n > 1 ? (p || s + "s") : s);
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24">' + d + '</svg>';
  const ICO = { sort:'<path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/>', haut:'<path d="M12 19V5M6 11l6-6 6 6"/>', bas:'<path d="M12 5v14M6 13l6 6 6-6"/>',
    imp:'<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>',
    q:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>' };
  const rq = (f, a) => fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a || {}), cache:"no-store" })
    .then(r => { if (!r.ok) throw new Error(r.status === 404 ? "404" : "Supabase ne répond pas"); return r.json(); });
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const rouler = (el, v, ap) => { if (!el) return; v = Math.round(+v || 0); if (window.mpPremium) mpPremium.rouler(el, v, { de:0, apres:ap || "" }); else el.textContent = nf(v) + (ap || ""); };

  /* ---------- dates (heure de Montréal = heure de l'appareil, jamais toISOString qui est en UTC) ---------- */
  const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const lire = s => { const [y, m, j] = String(s).split("-").map(Number); return new Date(y, m - 1, j, 12); };
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const jours = (a, b) => Math.round((lire(ymd(b)) - lire(ymd(a))) / 864e5);
  const court = d => d.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }).replace(".", "");
  const long = d => d.toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" });
  const lundi = d => plus(d, -((d.getDay() + 6) % 7));
  let PER = "semaine", DU = "", AU = "", GRP = "", Q = "", TOUT = false;
  function periode(){
    const auj = lire(ymd(new Date())); let d, f = auj, pd, pf, nom, avant;
    if (PER === "mois") { d = new Date(auj.getFullYear(), auj.getMonth(), 1, 12); pd = new Date(auj.getFullYear(), auj.getMonth() - 1, 1, 12);
      pf = new Date(pd.getFullYear(), pd.getMonth(), Math.min(auj.getDate(), new Date(pd.getFullYear(), pd.getMonth() + 1, 0).getDate()), 12); nom = "Ce mois"; avant = "le mois précédent"; }
    else if (PER === "session") {   /* DEP : août à janvier, février à juin */
      const m = auj.getMonth(), y = auj.getFullYear(); d = m >= 7 ? new Date(y, 7, 1, 12) : m === 0 ? new Date(y - 1, 7, 1, 12) : new Date(y, 1, 1, 12);
      pd = d.getMonth() === 7 ? new Date(d.getFullYear(), 1, 1, 12) : new Date(d.getFullYear() - 1, 7, 1, 12); pf = plus(pd, jours(d, f)); nom = "Cette session"; avant = "la session précédente"; }
    else if (PER === "perso") { if (!DU) DU = ymd(plus(auj, -29)); if (!AU) AU = ymd(auj); d = lire(DU); f = lire(AU); if (f < d) { const t = d; d = f; f = t; }
      const n = jours(d, f) + 1; pf = plus(d, -1); pd = plus(pf, -(n - 1)); nom = "Période choisie"; avant = "les " + n + " jours d'avant"; }
    else { d = lundi(auj); pd = plus(d, -7); pf = plus(f, -7); nom = "Cette semaine"; avant = "la semaine précédente"; }
    const n = jours(d, f) + 1;
    return { d, f, pd, pf, nom, avant, grain:n <= 31 ? "jour" : "semaine", txt:"Du " + (d.getFullYear() === f.getFullYear() ? court(d) : long(d)) + " au " + long(f) };
  }

  /* ---------- catalogue (photos, catégories) : lu une fois ---------- */
  let CAT = null, CAT_P = null;
  const catalogue = () => CAT_P || (CAT_P = fetch("magasin-catalogue.json").then(r => r.json()).then(j => { const M = new Map(); (j.raccords || []).forEach(a => { if (a.n && !M.has(a.n)) M.set(a.n, a); }); CAT = { M, photos:j.photos || {} }; return CAT; }).catch(() => (CAT = { M:new Map(), photos:{} })));
  const article = n => CAT && CAT.M.get(n) || null;
  const photo = a => !a || a.img === "-" ? "" : (a.img || CAT.photos[String(a.type || "").toLowerCase() + "|" + (a.mat || "")] || "");

  /* ---------- lecture des données ---------- */
  async function charger(P){
    const A = (d, f) => ({ p_depuis:ymd(d), p_jusqua:ymd(f), p_groupe:GRP || null });
    const [L, R, G] = await Promise.all([rq("panier_stats", A(P.d, P.f)), rq("panier_sorties_resume", A(P.d, P.f)).catch(e => { if (e.message === "404") return null; throw e; }), rq("panier_stats_groupes").catch(() => []), catalogue()]);
    const D = new Map(); let prev, c = null, art = L.length;
    if (R) { (R.jours || []).forEach(x => D.set(x.j, { q:+x.q || 0, c:+x.c || 0 })); c = +R.c || 0; art = +R.art || L.length;
      const Rp = await rq("panier_sorties_resume", A(P.pd, P.pf)).catch(() => null); prev = Rp ? +Rp.q || 0 : null; }
    else {   /* repli sans le SQL du 29 nov. : une petite requête par jour (ou par semaine) */
      const T = tranches(P), [Lp, ...V] = await Promise.all([rq("panier_stats", A(P.pd, P.pf)).catch(() => null), ...T.map(t => rq("panier_stats", A(t.d, t.f)).catch(() => []))]);
      T.forEach((t, i) => D.set(ymd(t.d), { q:V[i].reduce((s, r) => s + +r.q, 0), c:null })); prev = Lp ? Lp.reduce((s, r) => s + +r.q, 0) : null; }
    return { L:L.map(r => ({ n:r.n || "", nom:r.nom || "", q:+r.q || 0, fois:+r.fois || 0 })), D, c, art, prev, G:G || [], sql:!!R, t:new Date() };
  }
  function tranches(P){   /* jours de classe (fin de semaine seulement s'il y a eu des sorties) ou semaines (lundi) */
    const T = [];
    if (P.grain === "jour") for (let d = new Date(P.d); d <= P.f; d = plus(d, 1)) T.push({ d, f:d });
    else for (let d = lundi(P.d); d <= P.f; d = plus(d, 7)) T.push({ d:d < P.d ? P.d : d, f:plus(d, 6) > P.f ? P.f : plus(d, 6), l:d });
    return T;
  }
  function serie(P, S){
    const auj = ymd(new Date());
    return tranches(P).map(t => { let q = 0, c = 0, sansC = false;
      for (let d = new Date(t.d); d <= t.f; d = plus(d, 1)) { const x = S.D.get(ymd(d)); if (x) { q += x.q; if (x.c == null) sansC = true; else c += x.c; } }
      const fds = P.grain === "jour" && t.d.getDay() % 6 === 0, cour = ymd(t.d) <= auj && auj <= ymd(t.f);
      const l = P.grain === "jour" ? (P.d.getMonth() === P.f.getMonth() || t.d.getDate() > 1 ? String(t.d.getDate()) : court(t.d)) : court(t.l || t.d);
      const titre = P.grain === "jour" ? t.d.toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }) : "Semaine du " + court(t.l || t.d);
      return { l, v:q, c:sansC ? null : c, cour, fds, titre }; }).filter(x => !x.fds || x.v);
  }
  const echelle = m => { m = Math.max(1, m); const p = Math.pow(10, Math.floor(Math.log10(m))); return [1, 2, 2.5, 5, 10].map(f => f * p).find(v => v >= m); };
  function enrichir(S){
    const tot = S.L.reduce((s, r) => s + r.q, 0), cats = new Map();
    S.L.forEach(r => { const a = article(r.n); r.cat = a && a.cat || "Hors catalogue"; r.img = photo(a); cats.set(r.cat, (cats.get(r.cat) || 0) + r.q); });
    S.tot = tot; S.cats = [...cats].sort((a, b) => b[1] - a[1]); return S;
  }

  /* ---------- info-bulle (même que Statistiques) ---------- */
  function bulles(zone){ if (!zone) return;
    const b = document.createElement("div"); b.className = "su-bulle"; b.setAttribute("role", "tooltip"); zone.appendChild(b);
    zone.addEventListener("mouseover", e => { const t = e.target.closest && e.target.closest("[data-tip]"); if (!t || !zone.contains(t)) return;
      const r = t.getBoundingClientRect(), z = zone.getBoundingClientRect(); zone.querySelectorAll(".su-sur").forEach(x => x.classList.remove("su-sur")); t.classList.add("su-sur");
      b.innerHTML = t.dataset.tip; b.classList.add("on"); const W = zone.clientWidth, bw = b.offsetWidth, bh = b.offsetHeight, x = r.left - z.left + r.width / 2, y = r.top - z.top;
      b.style.left = Math.max(-8, Math.min(W - bw + 8, x - bw / 2)) + "px"; b.style.top = Math.max(-zone.offsetTop + 8, y - bh - 10) + "px"; });
    zone.addEventListener("mouseleave", () => { b.classList.remove("on"); zone.querySelectorAll(".su-sur").forEach(x => x.classList.remove("su-sur")); }); }

  /* ---------- graphiques ---------- */
  function barres(D, max, imp){   /* barres arrondies qui montent en cascade; jour (ou semaine) en cours en orange. imp : version noir et gris du rapport */
    const ci = D.findIndex(d => d.cour), W = imp ? 680 : 600, H = imp ? 135 : 270, g = 40, pas = (W - g) / Math.max(1, D.length), lb = Math.min(imp ? 26 : 30, pas * .62), tick = Math.max(1, Math.ceil(D.length / (imp ? 16 : 14)));
    let s = '<svg class="' + (imp ? "sr-isvg" : "su-svg su-barres") + '" viewBox="0 0 ' + W + ' ' + (H + 28) + '" role="img" aria-label="Pièces sorties par ' + (D.grain || "jour") + '">';
    [0, .5, 1].forEach(f => { const y = H - f * (H - 8); s += '<line x1="' + g + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="su-gl"' + (imp ? ' stroke="' + (f ? "#bbb" : "#000") + '" stroke-width="' + (f ? .6 : 1) + '"' : '') + '/><text x="' + (g - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="su-ax"' + (imp ? ' font-size="10" fill="#333"' : '') + '>' + nf(Math.round(max * f)) + '</text>'; });
    D.forEach((d, i) => { const x = g + i * pas + (pas - lb) / 2, h = d.v ? Math.max(imp ? 2 : 6, (H - 8) * d.v / max) : 0, y = H - h, r = imp ? Math.min(3, h / 2) : Math.min(lb / 2, h / 2);
      const lab = (i % tick === 0 && (ci < 0 || Math.abs(i - ci) > 1 || tick === 1)) || d.cour ? '<text x="' + (x + lb / 2) + '" y="' + (H + 20) + '" text-anchor="middle" class="su-ax' + (d.cour ? ' cour' : '') + '"' + (imp ? ' font-size="10" fill="#333"' : '') + '>' + esc(d.l) + '</text>' : '';
      if (imp) { s += (h ? '<rect x="' + x + '" y="' + y + '" width="' + lb + '" height="' + h + '" rx="' + r + '" fill="' + (d.cour ? "#333" : "#9a9a9a") + '"/>' : '') + (d.v && D.length <= 16 ? '<text x="' + (x + lb / 2) + '" y="' + (y - 4) + '" text-anchor="middle" font-size="9.5" fill="#000">' + nf(d.v) + '</text>' : '') + lab; return; }
      const tip = '<b>' + esc(d.titre.replace(/^./, c => c.toUpperCase())) + '</b>' + pl(d.v, "pièce") + (d.c != null ? " · " + pl(d.c, "commande") : "") + (d.cour ? '<br><em>' + (D.grain === "semaine" ? "semaine en cours" : "aujourd'hui") + '</em>' : "");
      s += '<g class="su-bg" data-tip="' + esc(tip) + '"><rect class="su-zone" x="' + (g + i * pas) + '" y="0" width="' + pas + '" height="' + (H + 28) + '"/>'
        + '<rect class="su-piste" x="' + x + '" y="8" width="' + lb + '" height="' + (H - 8) + '" rx="' + (lb / 2) + '"/>'
        + (h ? '<rect class="su-b' + (d.cour ? ' cour' : '') + '" style="--i:' + i + '" x="' + x + '" y="' + y + '" width="' + lb + '" height="' + h + '" rx="' + r + '"/>' : '')
        + (d.cour && d.v ? '<text x="' + (x + lb / 2) + '" y="' + (y - 9) + '" text-anchor="middle" class="su-val">' + nf(d.v) + '</text>' : '') + lab + '</g>'; });
    return s + '</svg>';
  }
  const vign = r => r.img ? '<img src="' + esc(r.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement(\'i\'),{className:\'sr-pv\'}))">' : '<i class="sr-pv"></i>';
  function ligne(r, i, max, tot){
    return '<div class="su-rang sr-r" data-tip="' + esc('<b>' + esc(r.nom) + '</b>' + pl(r.q, "pièce") + " · " + pl(r.fois, "commande") + (tot ? " · " + Math.round(r.q / tot * 100) + " % des sorties" : "") + (r.n ? '<br>N° ' + esc(r.n) : "")) + '">'
      + '<span class="sr-ph">' + vign(r) + '</span><span class="n"><b>' + esc(r.nom) + '</b><small>' + esc([r.n, r.cat].filter(Boolean).join(" · ")) + '</small></span>'
      + '<span class="b"><i style="--w:' + Math.max(2, r.q / max * 100).toFixed(1) + '%;--i:' + Math.min(i, 12) + '"></i></span><b>' + nf(r.q) + '<small>' + pl(r.fois, "cmd", "cmd") + '</small></b></div>';
  }

  /* ---------- vue ---------- */
  let MINU = null, DERN = null;
  const visible = z => z && z.isConnected && !document.hidden && !(z.closest(".acces-pane") || {}).hidden;
  async function vue(z, calme){
    if (!z) return;
    if (!calme) z.innerHTML = '<div class="ss-page sr-vue"><div class="ad-carte ss-c sr-charge"><p class="ad-phrase">Chargement des raccords sortis…</p></div></div>';
    const P = periode(); let S;
    try { S = enrichir(await charger(P)); }
    catch(e){ if (calme) return; z.innerHTML = '<div class="ss-page sr-vue"><div class="ad-carte su-vide ap-c"><span class="mg-ic">' + SVG(ICO.sort) + '</span><div><b>Raccords sortis pas disponibles pour l\'instant</b><p>Supabase ne répond pas. Réessaie dans un moment : rien n\'est perdu, les remises sont comptées sur le serveur.</p></div></div></div>'; return; }
    const sig = JSON.stringify([P.nom, P.txt, GRP, S.L, [...S.D], S.c, S.prev]);
    if (calme && sig === DERN) return; DERN = sig;
    dessiner(z, P, S, calme);
    clearInterval(MINU); MINU = setInterval(() => { if (!z.isConnected) { clearInterval(MINU); document.documentElement.classList.remove("sr-rap"); return; } if (visible(z)) vue(z, true); }, 60000);
  }
  function dessiner(z, P, S, calme){
    const D = serie(P, S); D.grain = P.grain;
    const maxD = echelle(Math.max(...D.map(d => d.v)) * 1.08), ecart = S.prev ? Math.round((S.tot - S.prev) / S.prev * 100) : null;
    const fleche = ecart == null ? "" : '<span class="su-delta ' + (ecart >= 0 ? "hausse" : "baisse") + '">' + SVG(ecart >= 0 ? ICO.haut : ICO.bas) + (ecart > 0 ? "+" : "") + ecart + ' %</span>';
    const phrase = !S.tot ? "Aucun raccord remis pour cette période. Les raccords comptent quand le magasinier touche « Remis à l'élève »."
      : P.txt + " : " + pl(S.tot, "pièce sortie", "pièces sorties") + (S.c != null ? " en " + pl(S.c, "commande") : "") + (S.prev ? ", contre " + nf(S.prev) + " pour " + P.avant + "." : S.prev === 0 ? ". Rien pour " + P.avant + " : pas de comparaison possible." : ".");
    const per = [["semaine", "Cette semaine"], ["mois", "Ce mois"], ["session", "Cette session"], ["perso", "Personnalisé"]];
    const maxL = Math.max(1, ...S.L.map(r => r.q)), maxC = Math.max(1, ...S.cats.map(c => c[1]));
    const moy = S.c ? (S.tot / S.c) : null;
    z.innerHTML = '<div class="ss-page sr-vue su-vue' + (calme ? ' su-calme' : '') + '">'
      + '<div class="ss-tete ss-c ap-c" style="--i:0"><span class="mg-ic ss-ic">' + SVG(ICO.sort) + '</span><div class="ss-tt"><h2>Raccords sortis</h2><p>Pièces remises aux élèves par le magasin. Statistiques anonymes : aucun nom ni code d\'élève. Mis à jour ' + S.t.toLocaleTimeString("fr-CA", { hour:"numeric", minute:"2-digit" }).replace(":", " h ") + '.</p></div>'
      + '<select id="srG" class="sr-sel" aria-label="Groupe"><option value="">Tous les groupes</option>' + S.G.map(g => '<option' + (g.groupe === GRP ? ' selected' : '') + '>' + esc(g.groupe) + '</option>').join("") + '</select>'
      + (S.L.length ? '<button type="button" class="abtn" id="srCsv">Exporter (CSV)</button>' : '') + '<button type="button" class="abtn prim" id="srImp">' + SVG(ICO.imp) + 'Imprimer le rapport</button></div>'
      + '<div class="su-grille"><div class="ad-carte su-hero ap-c" style="--i:1"><div class="su-g"><div class="ad-surt">' + esc(P.nom) + '</div>'
      + '<div class="ad-gros"><b id="srQ">0</b><small>pièce' + (S.tot > 1 ? "s" : "") + ' sortie' + (S.tot > 1 ? "s" : "") + '</small></div>'
      + '<div class="su-comp">' + fleche + (ecart != null ? '<span>par rapport à ' + esc(P.avant) + '</span>' : '') + '</div>'
      + '<p class="ad-phrase" id="srPh">' + esc(phrase) + '</p>'
      + '<div class="su-seg" role="group" aria-label="Période">' + per.map(([k, t]) => '<button type="button" data-srp="' + k + '"' + (PER === k ? ' class="on"' : '') + '>' + t + '</button>').join("") + '</div>'
      + (PER === "perso" ? '<div class="sr-perso"><label>Du <input type="date" id="srDu" value="' + esc(ymd(P.d)) + '"></label><label>au <input type="date" id="srAu" value="' + esc(ymd(P.f)) + '" max="' + ymd(new Date()) + '"></label></div>' : '') + '</div>'
      + '<div class="su-d"><div class="ad-gt">Pièces sorties par ' + P.grain + ' <span>' + esc(P.txt) + '</span></div><div class="su-gz" id="srBars">'
      + (D.some(d => d.v) ? barres(D, maxD) : '<div class="su-vide-g">' + SVG(ICO.sort) + '<p>Aucune pièce sortie pour cette période.</p></div>') + '</div></div></div>'
      + '<div class="ad-carte ad-cote su-top ap-c sr-cats" style="--i:2"><h3>Par catégorie</h3><div class="ad-ss">Catégories du catalogue</div>'
      + (S.cats.length ? '<div class="su-rangs">' + S.cats.slice(0, 6).map(([n, v], i) => '<div class="su-rang" data-tip="' + esc('<b>' + esc(n) + '</b>' + pl(v, "pièce") + " · " + Math.round(v / S.tot * 100) + " %") + '"><span class="n">' + esc(n) + '</span><span class="b"><i style="--w:' + Math.max(2, v / maxC * 100).toFixed(1) + '%;--i:' + i + '"></i></span><b>' + Math.round(v / S.tot * 100) + ' %</b></div>').join("") + '</div>'
        : '<p class="su-rien">Les catégories apparaîtront dès les premières sorties.</p>')
      + '<div class="ad-trois"><div><b id="srC">' + (S.c == null ? "—" : "0") + '</b><span>commandes</span></div><div><b id="srA">0</b><span>articles</span></div><div><b>' + (moy == null ? "—" : nf(Math.round(moy * 10) / 10)) + '</b><span>par commande</span></div></div></div></div>'
      + '<div class="ad-carte su-cl sr-liste ap-c" style="--i:3"><div class="su-clh"><span class="mg-ic">' + SVG(ICO.sort) + '</span><div><b>Raccords les plus sortis</b><span id="srLs"></span></div>'
      + '<label class="sr-q">' + SVG(ICO.q) + '<input type="search" id="srQr" placeholder="Chercher un raccord (nom, numéro, catégorie)" value="' + esc(Q) + '" autocomplete="off"></label></div>'
      + '<div class="su-rangs" id="srL"></div><div id="srPlus"></div></div>'
      + (S.sql ? '' : '<p class="sr-note">Le nombre de commandes s\'affichera quand la mise à jour de la base (outils/magasin-sorties-2026-11-29.sql) sera faite.</p>')
      + '</div>';
    const liste = () => { const m = norm(Q).split(/\s+/).filter(Boolean), R = m.length ? S.L.filter(r => { const t = norm(r.nom + " " + r.n + " " + r.cat); return m.every(w => t.includes(w)); }) : S.L;
      const V = m.length || TOUT ? R : R.slice(0, 8);
      z.querySelector("#srL").innerHTML = V.length ? V.map((r, i) => ligne(r, i, maxL, S.tot)).join("") : '<p class="su-rien">' + (S.L.length ? "Aucun raccord sorti ne correspond à « " + esc(Q) + " »." : "Les raccords apparaîtront ici dès la première remise.") + '</p>';
      z.querySelector("#srLs").textContent = m.length ? pl(R.length, "raccord trouvé", "raccords trouvés") : S.L.length ? (V.length < R.length ? V.length + " sur " : "") + pl(R.length, "raccord différent", "raccords différents") : "Rien encore pour cette période";
      z.querySelector("#srPlus").innerHTML = !m.length && S.L.length > 8 ? '<button type="button" class="abtn sr-tout" id="srTout">' + (TOUT ? "Voir seulement les 8 plus sortis" : "Voir les " + S.L.length + " raccords") + '</button>' : "";
      const t = z.querySelector("#srTout"); if (t) t.onclick = () => { TOUT = !TOUT; liste(); }; };
    liste();
    const qi = z.querySelector("#srQr"); qi.oninput = () => { Q = qi.value; liste(); };
    z.querySelectorAll("[data-srp]").forEach(b => b.onclick = () => { if (PER === b.dataset.srp) return; PER = b.dataset.srp; TOUT = false; vue(z); });
    z.querySelector("#srG").onchange = e => { GRP = e.target.value; vue(z); };
    ["srDu", "srAu"].forEach(id => { const i = z.querySelector("#" + id); if (i) i.onchange = () => { if (!i.value) return; if (id === "srDu") DU = i.value; else AU = i.value; vue(z); }; });
    const cs = z.querySelector("#srCsv"); if (cs) cs.onclick = () => { const csv = "Raccord;N° d'article;Catégorie;Quantité;Unité;Commandes\n" + S.L.map(r => [r.nom, r.n, r.cat, r.q, "pce", r.fois].map(v => '"' + String(v ?? "").replace(/"/g, '""') + '"').join(";")).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type:"text/csv" })); a.download = "raccords-sortis-" + ymd(P.d) + "-au-" + ymd(P.f) + (GRP ? "-" + GRP : "") + ".csv"; a.click(); };
    z.querySelector("#srImp").onclick = () => { rapport(P, S, D); window.print(); };
    bulles(z.querySelector("#srBars")); z.querySelectorAll(".su-cl, .sr-cats").forEach(bulles);
    if (calme) { const s = (id, v) => { const e = z.querySelector(id); if (e) e.textContent = nf(v); }; s("#srQ", S.tot); if (S.c != null) s("#srC", S.c); s("#srA", S.art); }
    else { rouler(z.querySelector("#srQ"), S.tot); if (S.c != null) rouler(z.querySelector("#srC"), S.c); rouler(z.querySelector("#srA"), S.art);
      requestAnimationFrame(() => { const v = z.querySelector(".su-vue"); if (v) { v.classList.remove("su-anime"); void v.offsetWidth; v.classList.add("su-anime"); } }); }
    rapport(P, S, D);
  }

  /* ---------- rapport imprimé (Lettre, noir et blanc) : prêt d'avance, hors du panneau; html.sr-rap = l'impression montre seulement lui ---------- */
  function rapport(P, S, D){
    let r = document.getElementById("srRapport"); if (!r) { r = document.createElement("div"); r.id = "srRapport"; document.body.appendChild(r); }
    const maxD = echelle(Math.max(...D.map(d => d.v)) * 1.08), ecart = S.prev ? Math.round((S.tot - S.prev) / S.prev * 100) : null, maintenant = new Date();
    const ch = (v, t) => '<div><b>' + v + '</b><span>' + t + '</span></div>';
    r.innerHTML = '<div class="sr-ie"><img src="img/metier-plus.svg" alt="Métier+"><div><h1>Rapport des raccords sortis</h1><p>Magasin de raccords · Atelier de plomberie-chauffage</p></div><img src="img/pavillon-avenir.png" alt="Pavillon de l\'Avenir"></div>'
      + '<table class="sr-im"><tr><th>Période</th><td>' + esc(P.nom) + ' · ' + esc(P.txt) + '</td><th>Groupe</th><td>' + esc(GRP || "Tous les groupes") + '</td></tr>'
      + '<tr><th>Imprimé le</th><td>' + esc(long(maintenant)) + ' à ' + esc(maintenant.toLocaleTimeString("fr-CA", { hour:"numeric", minute:"2-digit" }).replace(":", " h ")) + '</td><th>Comparé à</th><td>' + esc(P.avant) + ' (' + esc(court(P.pd)) + ' au ' + esc(court(P.pf)) + ')</td></tr></table>'
      + '<div class="sr-ich">' + ch(nf(S.tot), "pièces sorties") + ch(S.c == null ? "—" : nf(S.c), "commandes remises") + ch(nf(S.art), "articles différents")
      + ch(ecart == null ? "—" : (ecart > 0 ? "+" : "") + ecart + " %", "tendance (" + (S.prev == null ? "non disponible" : nf(S.prev) + " avant") + ")") + '</div>'
      + '<h2>Pièces sorties par ' + P.grain + '</h2>' + (D.some(d => d.v) ? barres(D, maxD, true) : '<p class="sr-ivide">Aucune pièce sortie pour cette période.</p>')
      + (S.cats.length ? '<h2>Par catégorie</h2><table class="sr-it sr-icat"><thead><tr><th>Catégorie</th><th class="nb">Quantité</th><th class="nb">Part</th></tr></thead><tbody>' + S.cats.map(([n, v]) => '<tr><td>' + esc(n) + '</td><td class="nb">' + nf(v) + '</td><td class="nb">' + Math.round(v / S.tot * 100) + ' %</td></tr>').join("") + '</tbody></table>' : '')
      + '<h2>Tous les raccords sortis (' + nf(S.L.length) + ')</h2>'
      + '<table class="sr-it"><thead><tr><th class="nb">#</th><th>Description</th><th>N° du catalogue</th><th class="nb">Quantité</th><th>Unité</th><th class="nb">Commandes</th></tr></thead><tbody>'
      + (S.L.length ? [...S.L].sort((a, b) => b.q - a.q || a.nom.localeCompare(b.nom, "fr")).map((x, i) => '<tr><td class="nb">' + (i + 1) + '</td><td>' + esc(x.nom) + '</td><td>' + esc(x.n || "—") + '</td><td class="nb"><b>' + nf(x.q) + '</b></td><td>pce</td><td class="nb">' + nf(x.fois) + '</td></tr>').join("") : '<tr><td colspan="6">Aucun raccord remis pour cette période.</td></tr>')
      + '</tbody><tfoot><tr><td></td><td>Total · ' + pl(S.L.length, "article") + '</td><td></td><td class="nb">' + nf(S.tot) + '</td><td>pce</td><td class="nb">' + (S.c == null ? "—" : nf(S.c)) + '</td></tr></tfoot></table>'
      + '<p class="sr-ipied">Statistiques anonymes (Loi 25) : aucun nom ni code d\'élève. Une pièce compte quand le magasinier la remet à l\'élève. Commandes = commandes remises distinctes. Métier+ · Pavillon de l\'Avenir</p>';
    document.documentElement.classList.add("sr-rap");
  }
  /* Ctrl+P ailleurs dans le site : le rapport ne s'imprime que si l'onglet est affiché */
  addEventListener("beforeprint", () => { const z = document.getElementById("gPlus_mgsort"); if (!visible(z)) document.documentElement.classList.remove("sr-rap"); });
  return { vue };
})();
