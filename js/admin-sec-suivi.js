/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-suivi.js (28 nov.)
   Nouveau panneau d'administration : sections Statistiques (onglet « stats », #gStats rempli par js/acces.js → dessinerStats)
   et Fluidité (onglet « journaux », appelé par js/admin-plus.js → dessiner). Même allure que la vue d'ensemble du Magasin.
   Graphiques SVG faits main et animés (barres qui montent en cascade, courbes qui se dessinent, chiffres qui roulent), info-bulle au survol.
   Données réelles seulement : si une donnée manque, état vide (jamais de chiffre inventé). */
window.ADMIN_SUIVI = (() => {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const nf = n => (Number(n) || 0).toLocaleString("fr-CA").replace(/\s/g, " ");
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24">' + d + '</svg>';
  const pl = (n, s, p) => nf(n) + " " + (n > 1 ? (p || s + "s") : s);
  const rouler = (el, v, apres) => { if (!el) return; v = Math.round(+v || 0); if (window.mpPremium) mpPremium.rouler(el, v, { de:0, apres:apres || "" }); else el.textContent = v + (apres || ""); };
  /* échelle « ronde » (1, 2, 2,5, 5 × 10^k) */
  const echelle = m => { m = Math.max(1, m); const p = Math.pow(10, Math.floor(Math.log10(m))); return [1, 2, 2.5, 5, 10].map(f => f * p).find(v => v >= m); };
  const lisse = pts => pts.map((p, i) => { if (!i) return "M" + p[0].toFixed(1) + " " + p[1].toFixed(1); const q = pts[i - 1], dx = (p[0] - q[0]) / 2;
    return "C" + (q[0] + dx).toFixed(1) + " " + q[1].toFixed(1) + " " + (p[0] - dx).toFixed(1) + " " + p[1].toFixed(1) + " " + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
  const ICO = {
    livre:'<path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    defi:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
    outil:'<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4 17l3 3 5.5-5.5a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.6-.4-.4-2.6z"/>',
    simu:'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><circle cx="9" cy="9" r="1.6"/><circle cx="15" cy="9" r="1.6"/><path d="M8 15h8"/>',
    stats:'<path d="M5 20v-7M11 20V5M17 20v-10M3 20h18"/>',
    flu:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    haut:'<path d="M12 19V5M6 11l6-6 6 6"/>', bas:'<path d="M12 5v14M6 13l6 6 6-6"/>' };

  /* Info-bulle commune : tout élément [data-tip] dans la zone (position relative) */
  function bulles(zone){
    const b = document.createElement("div"); b.className = "su-bulle"; b.setAttribute("role", "tooltip"); zone.appendChild(b);
    /* au-dessus de l'élément; cote = à côté de la ligne-guide (la carte coupe ce qui dépasse en haut) */
    const montrer = (html, x, y, cote) => { b.innerHTML = html; b.classList.add("on"); const W = zone.clientWidth, Hz = zone.clientHeight, bw = b.offsetWidth, bh = b.offsetHeight;
      if (cote) { b.style.left = (x + 16 + bw > W ? x - bw - 16 : x + 16) + "px"; b.style.top = Math.max(0, Math.min(Hz - bh, y - bh / 2)) + "px"; return; }
      b.style.left = Math.max(-8, Math.min(W - bw + 8, x - bw / 2)) + "px"; b.style.top = Math.max(-zone.offsetTop + 8, y - bh - 10) + "px"; };
    const cacher = () => b.classList.remove("on");
    zone.addEventListener("mouseover", e => { const t = e.target.closest && e.target.closest("[data-tip]"); if (!t || !zone.contains(t)) return;
      const r = t.getBoundingClientRect(), z = zone.getBoundingClientRect(); zone.querySelectorAll(".su-sur").forEach(x => x.classList.remove("su-sur")); t.classList.add("su-sur");
      montrer(t.dataset.tip, r.left - z.left + r.width / 2, r.top - z.top); });
    zone.addEventListener("mouseleave", () => { cacher(); zone.querySelectorAll(".su-sur").forEach(x => x.classList.remove("su-sur")); });
    return { montrer, cacher };
  }
  const anime = el => { if (!el) return; el.classList.remove("su-anime"); void el.offsetWidth; el.classList.add("su-anime"); };

  /* =====================================================================================
     STATISTIQUES (COFFRE.statsLire : lignes { cle:"livre:<fichier>" | "quiz:…" | "outil:…" | "simu:…", mois:"AAAA-MM", n })
     ===================================================================================== */
  let ST_PER = "mois";
  const OUT = { tableau:"Tableau blanc", plans:"Plans techniques", activites:"Formatifs", labo:"Labo", accueil:"Accueil de classe", telecommande:"Télécommande des livres" };
  const livresListe = () => window.LIVRES || (typeof LIVRES !== "undefined" ? LIVRES : []);
  const titreDe = f => { const l = livresListe().find(x => x.fichier === f); return l ? l.titre : String(f).replace(/[-_]/g, " "); };
  const nomQuiz = id => id.startsWith("livre-") ? titreDe(id.slice(6)) : id === "perso" ? "Défi+ faits par les enseignants" : id === "exemple-incendie" ? "Quiz d'exemple (protection incendie)" : id;
  const FAM = [
    { p:"livre:", t:"Livres les plus ouverts", court:"livres", ic:"livre", nom:titreDe, c:"acc" },
    { p:"quiz:", t:"Défi+ les plus joués", court:"Défi+", ic:"defi", nom:nomQuiz, c:"vio" },
    { p:"outil:", t:"Outils", court:"outils", ic:"outil", nom:k => OUT[k] || k, c:"tur" },
    { p:"simu:", t:"Simulateurs", court:"simulateurs", ic:"simu", nom:k => k === "defi" ? "Défi panneau" : "Panneau d'alarme (libre)", c:"ora" } ];
  const moisDe = (d, k) => { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"); };
  const nomMois = (m, o) => new Date(+m.slice(0, 4), +m.slice(5) - 1, 15).toLocaleDateString("fr-CA", o || { month:"long" });

  function barresMois(D, max){   /* D : [{ l, v, cour, tip }] — barres arrondies qui montent en cascade; mois en cours en orange */
    const W = 600, H = 290, g = 40, pas = (W - g) / D.length, lb = Math.min(30, pas * .58);
    let s = '<svg class="su-svg su-barres" viewBox="0 0 ' + W + ' ' + (H + 30) + '" role="img" aria-label="Ouvertures par mois">';
    [0, .5, 1].forEach(f => { const y = H - f * (H - 8); s += '<line x1="' + g + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="su-gl"/><text x="' + (g - 10) + '" y="' + (y + 4) + '" text-anchor="end" class="su-ax">' + nf(Math.round(max * f)) + '</text>'; });
    D.forEach((d, i) => { const x = g + i * pas + (pas - lb) / 2, h = d.v ? Math.max(6, (H - 8) * d.v / max) : 0, y = H - h;
      s += '<g class="su-bg" data-tip="' + esc(d.tip) + '"><rect class="su-zone" x="' + (g + i * pas) + '" y="0" width="' + pas + '" height="' + (H + 30) + '"/>'
        + '<rect class="su-piste" x="' + x + '" y="8" width="' + lb + '" height="' + (H - 8) + '" rx="' + (lb / 2) + '"/>'
        + (h ? '<rect class="su-b' + (d.cour ? ' cour' : '') + '" style="--i:' + i + '" x="' + x + '" y="' + y + '" width="' + lb + '" height="' + h + '" rx="' + Math.min(lb / 2, h / 2) + '"/>' : '')
        + (d.cour && d.v ? '<text x="' + (x + lb / 2) + '" y="' + (y - 9) + '" text-anchor="middle" class="su-val">' + nf(d.v) + '</text>' : '')
        + '<text x="' + (x + lb / 2) + '" y="' + (H + 22) + '" text-anchor="middle" class="su-ax' + (d.cour ? ' cour' : '') + '">' + esc(d.l) + '</text></g>'; });
    return s + '</svg>';
  }
  function classement(f, L, tot){   /* barres horizontales qui s'allongent en cascade */
    const max = Math.max(1, ...L.map(x => x[1]));
    return '<div class="ad-carte su-cl ap-c su-' + f.c + '"><div class="su-clh"><span class="mg-ic">' + SVG(ICO[f.ic]) + '</span><div><b>' + esc(f.t) + '</b><span>' + (tot ? pl(tot, "ouverture") : "Rien encore pour cette période") + '</span></div></div>'
      + (L.length ? '<div class="su-rangs">' + L.map(([n, v], i) => '<div class="su-rang" data-tip="' + esc('<b>' + esc(n) + '</b>' + pl(v, "ouverture") + (tot ? " · " + Math.round(v / tot * 100) + " %" : "")) + '"><span class="n">' + esc(n) + '</span><span class="b"><i style="--w:' + Math.max(2, v / max * 100).toFixed(1) + '%;--i:' + i + '"></i></span><b>' + nf(v) + '</b></div>').join("") + '</div>'
        : '<p class="su-rien">Les ouvertures apparaîtront ici dès qu\'il y en aura.</p>') + '</div>';
  }
  function stats(z, R){
    if (!z) return;
    R = (R || []).filter(r => r && r.cle && !/^test:/.test(r.cle) && /^\d{4}-\d{2}$/.test(r.mois)).map(r => ({ cle:r.cle, mois:r.mois, n:+r.n || 0 }));
    const auj = new Date(), cour = moisDe(auj, 0), prec = moisDe(auj, 1), M12 = Array.from({ length:12 }, (_, k) => moisDe(auj, 11 - k));
    const parMois = {}; M12.forEach(m => parMois[m] = { t:0 }); R.forEach(r => { const p = parMois[r.mois]; if (!p) return; p.t += r.n; const f = r.cle.split(":")[0]; p[f] = (p[f] || 0) + r.n; });
    const dansPer = r => ST_PER === "12" ? M12.includes(r.mois) : r.mois === cour;
    const somme = {}; R.filter(dansPer).forEach(r => somme[r.cle] = (somme[r.cle] || 0) + r.n);
    const total = Object.values(somme).reduce((a, b) => a + b, 0), totFam = f => Object.keys(somme).filter(k => k.startsWith(f.p)).reduce((a, k) => a + somme[k], 0);
    const vC = parMois[cour].t, vP = parMois[prec].t;
    const ecart = vP ? Math.round((vC - vP) / vP * 100) : null;
    const D = M12.map(m => { const p = parMois[m], det = FAM.map(f => [f.court, p[f.p.slice(0, -1)] || 0]).filter(x => x[1]);
      return { l:nomMois(m, { month:"short" }).replace(".", ""), v:p.t, cour:m === cour,
        tip:'<b>' + esc(nomMois(m, { month:"long", year:"numeric" })) + '</b>' + pl(p.t, "ouverture") + (det.length ? '<br>' + det.map(x => nf(x[1]) + " " + x[0]).join(" · ") : "") + (m === cour ? '<br><em>mois en cours</em>' : "") }; });
    const maxM = echelle(Math.max(...D.map(d => d.v)) * 1.08);
    /* livre le plus ouvert de la période */
    const lv = Object.keys(somme).filter(k => k.startsWith("livre:")).sort((a, b) => somme[b] - somme[a])[0], fLv = lv ? lv.slice(6) : null, totLv = totFam(FAM[0]);
    const couv = fLv && window.COUVERTURES ? COUVERTURES[fLv] : null;
    const perTxt = ST_PER === "12" ? "12 derniers mois" : nomMois(cour, { month:"long", year:"numeric" });
    const fleche = ecart == null ? "" : '<span class="su-delta ' + (ecart >= 0 ? "hausse" : "baisse") + '">' + SVG(ecart >= 0 ? ICO.haut : ICO.bas) + (ecart > 0 ? "+" : "") + ecart + ' %</span>';
    const phrase = !R.length ? "Les ouvertures de livres, de Défi+ et d'outils seront comptées ici dès les premières utilisations."
      : vP ? nomMois(cour).replace(/^./, c => c.toUpperCase()) + " : " + pl(vC, "ouverture") + ", contre " + nf(vP) + " en " + nomMois(prec) + ". Le mois en cours n'est pas terminé."
      : nomMois(cour).replace(/^./, c => c.toUpperCase()) + " : " + pl(vC, "ouverture") + ". Aucune donnée pour " + nomMois(prec) + " : pas de comparaison possible.";
    const calme = z.querySelector(".su-vue") ? " su-calme" : "";
    z.innerHTML = '<div class="su-vue' + calme + '">'
      + '<div class="su-grille"><div class="ad-carte su-hero ap-c" style="--i:1"><div class="su-g"><div class="ad-surt">' + esc(perTxt) + '</div>'
      + '<div class="ad-gros"><b id="suTot">0</b><small>ouverture' + (total > 1 ? "s" : "") + '</small></div>'
      + '<div class="su-comp">' + fleche + (ecart != null ? '<span>par rapport à ' + esc(nomMois(prec)) + '</span>' : '') + '</div>'
      + '<p class="ad-phrase">' + esc(phrase) + '</p>'
      + '<div class="su-seg" role="group" aria-label="Période"><button type="button" data-sper="mois"' + (ST_PER === "mois" ? ' class="on"' : '') + '>Ce mois-ci</button><button type="button" data-sper="12"' + (ST_PER === "12" ? ' class="on"' : '') + '>12 derniers mois</button></div></div>'
      + '<div class="su-d"><div class="ad-gt">Ouvertures par mois <span>12 derniers mois</span></div><div class="su-gz" id="suMois">'
      + (D.some(d => d.v) ? barresMois(D, maxM) : '<div class="su-vide-g">' + SVG(ICO.stats) + '<p>Aucune ouverture enregistrée dans les 12 derniers mois.</p></div>') + '</div></div></div>'
      + '<div class="ad-carte ad-cote su-top ap-c" style="--i:2"><h3>Livre le plus ouvert</h3><div class="ad-ss">' + esc(perTxt) + '</div>'
      + (fLv ? '<div class="su-livre">' + (couv ? '<img src="' + esc(couv) + '" alt="" loading="lazy">' : '<span class="su-couv">' + SVG(ICO.livre) + '</span>')
          + '<div><b class="t">' + esc(titreDe(fLv)) + '</b><div class="su-lvn"><b id="suLv">0</b><span>ouverture' + (somme[lv] > 1 ? "s" : "") + '</span></div>'
          + (totLv ? '<div class="su-part"><i style="--w:' + Math.round(somme[lv] / totLv * 100) + '%"></i></div><small>' + Math.round(somme[lv] / totLv * 100) + ' % des ouvertures de livres</small>' : '') + '</div></div>'
        : '<div class="su-vide-g">' + SVG(ICO.livre) + '<p>Aucun livre ouvert pour cette période.</p></div>')
      + '<div class="ad-trois"><div><b>' + nf(totFam(FAM[0])) + '</b><span>livres</span></div><div><b>' + nf(totFam(FAM[1])) + '</b><span>Défi+</span></div><div><b>' + nf(totFam(FAM[2]) + totFam(FAM[3])) + '</b><span>outils</span></div></div></div></div>'
      + '<div class="su-quatre">' + FAM.map(f => classement(f, Object.keys(somme).filter(k => k.startsWith(f.p)).map(k => [f.nom(k.slice(f.p.length)), somme[k]]).sort((a, b) => b[1] - a[1]).slice(0, 10), totFam(f))).join("") + '</div></div>';
    z.querySelectorAll(".su-quatre .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    z.querySelectorAll("[data-sper]").forEach(b => b.onclick = () => { if (ST_PER === b.dataset.sper) return; ST_PER = b.dataset.sper; stats(z, R); });
    bulles(z.querySelector("#suMois")); z.querySelectorAll(".su-cl").forEach(c => bulles(c));
    rouler(z.querySelector("#suTot"), total); rouler(z.querySelector("#suLv"), lv ? somme[lv] : 0);
    requestAnimationFrame(() => { anime(z.querySelector(".su-vue")); });
  }
  function statsVide(z){
    if (!z) return;
    z.innerHTML = '<div class="su-vue"><div class="ad-carte su-vide ap-c"><span class="mg-ic">' + SVG(ICO.stats) + '</span><div><b>Statistiques pas encore disponibles</b>'
      + '<p>Supabase ne répond pas pour l\'instant, ou la table <b>stats</b> n\'existe pas encore. Les ouvertures se compteront toutes seules dès qu\'elle répondra.</p></div></div></div>';
  }

  /* =====================================================================================
     FLUIDITÉ (journal_lire : { t, titre:"Journal fluidite <appareil>", texte })
     ===================================================================================== */
  let FL_H = 24, FL_APP = "tous"; const FL_MEM = {};
  const appareilDe = t => (String(t).match(/Journal fluidite (\S+)/) || [, "?"])[1];
  const pireDe = x => Math.max(0, ...[...String(x).matchAll(/pire (\d+) ms/g)].map(m => +m[1]), ...[...String(x).matchAll(/^- (\d+) ms, /gm)].map(m => +m[1]));
  const accrDe = x => +((String(x).match(/: (\d+) accrochages/) || [, 0])[1]) || 0;
  const NOM_APP = { TNI:"TNI", ordinateur:"Ordinateur", cellulaire:"Cellulaire", tablette:"iPad / tablette" };
  const COUL_APP = { TNI:"tni", ordinateur:"ord", cellulaire:"cel", tablette:"tab" };
  const ORDRE = ["TNI", "ordinateur", "cellulaire", "tablette"];
  const SEUIL = 300;
  const heureTxt = d => d.getHours() + " h" + (d.getMinutes() ? " " + String(d.getMinutes()).padStart(2, "0") : "");
  const jourTxt = d => d.toLocaleDateString("fr-CA", { weekday:"short" }).replace(".", "");
  const dateH = t => { const d = new Date(t); return d.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }) + " " + heureTxt(d); };

  async function lire(h){
    const m = FL_MEM[h]; if (m && Date.now() - m.t < 120000) return m.L;
    if (!window.ADMIN_PLUS || !ADMIN_PLUS.journaux) throw new Error("Lecture des journaux non disponible.");
    const L = (await ADMIN_PLUS.journaux(h) || []).filter(x => x && !/essai/.test(x.titre)); FL_MEM[h] = { t:Date.now(), L }; return L;
  }
  function courbes(V, h, apps){   /* pire pause par tranche de temps, une courbe par appareil; 0 = rien signalé */
    const pasH = h <= 24 ? 1 : h <= 72 ? 3 : 6, pas = pasH * 36e5, fin = Math.ceil(Date.now() / pas) * pas;
    /* l'axe commence 2 tranches avant le premier rapport (au moins 8 tranches) : les courbes ne s'entassent pas à droite */
    const n0 = Math.round(h / pasH), prem = Math.min(...V.map(x => new Date(x.t).getTime()).filter(v => v >= fin - n0 * pas)), i0 = isFinite(prem) ? Math.floor((prem - (fin - n0 * pas)) / pas) : 0;
    const n = Math.max(8, n0 - Math.max(0, i0 - 2)), debut = fin - n * pas;
    const S = {}; apps.forEach(a => S[a] = Array.from({ length:n }, () => ({ p:0, a:0 })));
    V.forEach(x => { const a = appareilDe(x.titre), i = Math.floor((new Date(x.t).getTime() - debut) / pas); if (!S[a] || i < 0 || i >= n) return; const c = S[a][i]; c.p = Math.max(c.p, pireDe(x.texte)); c.a += accrDe(x.texte); });
    const maxV = Math.max(SEUIL * 1.35, ...apps.flatMap(a => S[a].map(c => c.p))) * 1.08, max = echelle(maxV);
    const W = 600, H = 290, g = 52, X = i => g + (i + .5) * (W - g) / n, Y = v => H - v / max * (H - 10);
    let s = '<svg class="su-svg su-courbes" viewBox="0 0 ' + W + ' ' + (H + 30) + '" role="img" aria-label="Pire pause par appareil"><defs>'
      + apps.map(a => '<linearGradient id="suGr_' + COUL_APP[a] + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="su-st0 su-' + COUL_APP[a] + '"/><stop offset="1" class="su-st1 su-' + COUL_APP[a] + '"/></linearGradient>').join("") + '</defs>';
    [0, .5, 1].forEach(f => { const v = max * f, y = Y(v); s += '<line x1="' + g + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="su-gl"/><text x="' + (g - 10) + '" y="' + (y + 4) + '" text-anchor="end" class="su-ax">' + nf(Math.round(v)) + ' ms</text>'; });
    /* le pire appareil reçoit l'aire en fondu; les autres : trait seulement */
    const pireApp = apps.slice().sort((a, b) => Math.max(...S[b].map(c => c.p)) - Math.max(...S[a].map(c => c.p)))[0];
    apps.slice().reverse().forEach((a, k) => { const pts = S[a].map((c, i) => [X(i), Y(c.p)]), d = lisse(pts), cl = COUL_APP[a];
      if (a === pireApp) s += '<path class="su-aire su-fondu" fill="url(#suGr_' + cl + ')" d="' + d + ' L' + X(n - 1).toFixed(1) + ' ' + H + ' L' + X(0).toFixed(1) + ' ' + H + 'Z"/>';
      s += '<path class="su-trace su-' + cl + '" style="--i:' + k + '" pathLength="1" d="' + d + '"/>'; });
    const yS = Y(SEUIL); s += '<line class="su-seuil" x1="' + g + '" x2="' + W + '" y1="' + yS + '" y2="' + yS + '"/><text class="su-seuil-t su-fondu" x="' + (W - 2) + '" y="' + (yS - 7) + '" text-anchor="end">seuil ' + SEUIL + ' ms</text>';
    /* pic : le pire point de la période */
    let pk = null; apps.forEach(a => S[a].forEach((c, i) => { if (c.p && (!pk || c.p > pk.v)) pk = { a, i, v:c.p }; }));
    if (pk) s += '<g class="su-fondu"><circle class="su-halo su-' + COUL_APP[pk.a] + '" cx="' + X(pk.i) + '" cy="' + Y(pk.v) + '" r="11"/><circle class="su-pt su-' + COUL_APP[pk.a] + '" cx="' + X(pk.i) + '" cy="' + Y(pk.v) + '" r="5.5"/></g>';
    /* axe du temps : 5 repères */
    const lab = i => { const d = new Date(debut + i * pas); return h <= 24 ? heureTxt(d) : jourTxt(d) + " " + heureTxt(d); };
    [0, .25, .5, .75, 1].forEach(f => { const i = Math.round(f * (n - 1)); s += '<text x="' + X(i) + '" y="' + (H + 22) + '" text-anchor="' + (f === 0 ? "start" : f === 1 ? "end" : "middle") + '" class="su-ax">' + esc(lab(i)) + '</text>'; });
    s += '<line class="su-guide" x1="0" x2="0" y1="0" y2="' + H + '"/><g class="su-points">' + apps.map(a => '<circle class="su-pt su-' + COUL_APP[a] + '" r="5" cx="-20" cy="-20" data-a="' + a + '"/>').join("") + '</g>'
      + '<rect class="su-capte" x="' + g + '" y="0" width="' + (W - g) + '" height="' + H + '"/></svg>';
    const info = i => { const d0 = new Date(debut + i * pas), d1 = new Date(debut + (i + 1) * pas);
      return '<b>' + esc((h <= 24 ? "" : jourTxt(d0) + " ") + heureTxt(d0) + " à " + heureTxt(d1)) + '</b>' + apps.map(a => { const c = S[a][i];
        return '<span class="su-li"><i class="su-' + COUL_APP[a] + '"></i>' + esc(NOM_APP[a] || a) + ' : ' + (c.p ? nf(c.p) + ' ms · ' + pl(c.a, "accrochage") : 'rien signalé') + '</span>'; }).join(""); };
    return { html:s, S, n, X, Y, info, W, H };
  }
  function jauge(){   /* arc de 270° : pire pause sur 1 000 ms */
    return '<div class="su-jauge"><svg viewBox="0 0 200 200"><path class="su-jfond" pathLength="100" d="M48.7 151.3A73 73 0 1 1 151.3 151.3"/><path id="suJArc" class="su-jarc" pathLength="100" stroke-dasharray="0 100" d="M48.7 151.3A73 73 0 1 1 151.3 151.3"/></svg>'
      + '<div class="val"><b id="suJV">…</b><span>pire pause</span></div></div>';
  }
  function cadreFl(z){
    return '<div class="su-outils"><div class="su-seg" role="group" aria-label="Période">' + [[24, "24 heures"], [72, "3 jours"], [168, "7 jours"]].map(([h, l]) => '<button type="button" data-fh="' + h + '"' + (FL_H === h ? ' class="on"' : '') + '>' + l + '</button>').join("") + '</div>'
      + '<div class="su-seg su-apps" id="suApps" role="group" aria-label="Appareil"></div></div><div id="suFl"></div>';
  }
  async function fluidite(z){
    if (!z) return;
    if (!z.querySelector(".su-flu")) z.innerHTML = '<div class="su-vue su-flu">' + cadreFl(z) + '</div>';
    const zf = z.querySelector("#suFl"), vue = z.querySelector(".su-flu");
    z.querySelectorAll("[data-fh]").forEach(b => { b.classList.toggle("on", +b.dataset.fh === FL_H); b.onclick = () => { if (FL_H === +b.dataset.fh) return; FL_H = +b.dataset.fh; vue.classList.add("su-calme"); fluidite(z); }; });
    if (!zf.firstChild) zf.innerHTML = '<div class="ad-carte su-vide ap-c"><span class="mg-ic">' + SVG(ICO.flu) + '</span><div><b>Lecture des journaux…</b><p>Rapports des 30 derniers jours, gardés dans Supabase.</p></div></div>';
    let L; try { L = await lire(FL_H); } catch(e){
      if (!z.isConnected) return; z.querySelector("#suApps").innerHTML = "";
      zf.innerHTML = '<div class="ad-carte su-vide ap-c"><span class="mg-ic">' + SVG(ICO.flu) + '</span><div><b>Les journaux ne sont pas disponibles pour l\'instant</b><p>' + esc(e.message) + '</p></div></div>'; return; }
    if (!z.isConnected) return;
    const apps = [...new Set(L.map(x => appareilDe(x.titre)))].sort((a, b) => (ORDRE.indexOf(a) + 1 || 9) - (ORDRE.indexOf(b) + 1 || 9));
    if (FL_APP !== "tous" && !apps.includes(FL_APP)) FL_APP = "tous";
    const za = z.querySelector("#suApps");
    za.innerHTML = apps.length > 1 ? ["tous", ...apps].map(a => '<button type="button" data-fa="' + esc(a) + '"' + (FL_APP === a ? ' class="on"' : '') + '>' + (a === "tous" ? "Tous les appareils" : '<i class="su-' + (COUL_APP[a] || "aut") + '"></i>' + esc(NOM_APP[a] || a)) + '</button>').join("") : "";
    za.querySelectorAll("[data-fa]").forEach(b => b.onclick = () => { if (FL_APP === b.dataset.fa) return; FL_APP = b.dataset.fa; vue.classList.add("su-calme"); fluidite(z); });
    const perTxt = FL_H === 24 ? "Dernières 24 heures" : FL_H === 72 ? "3 derniers jours" : "7 derniers jours";
    if (!L.length) { zf.innerHTML = '<div class="ad-carte su-vide ap-c"><span class="mg-ic">' + SVG(ICO.flu) + '</span><div><b>Aucun rapport pour cette période</b><p>Un appareil envoie un rapport seulement quand Métier+ accroche (pause de plus de 80 ms). Choisis une période plus longue pour voir les anciens rapports.</p></div></div>'; return; }
    const V = FL_APP === "tous" ? L : L.filter(x => appareilDe(x.titre) === FL_APP), vApps = FL_APP === "tous" ? apps : [FL_APP];
    const nAcc = V.reduce((s, x) => s + accrDe(x.texte), 0), pire = V.reduce((m, x) => { const p = pireDe(x.texte); return p > m.p ? { p, x } : m; }, { p:0, x:null });
    const parApp = {}; V.forEach(x => { const a = appareilDe(x.titre), o = parApp[a] = parApp[a] || { n:0, a:0, p:0 }; o.n++; o.a += accrDe(x.texte); o.p = Math.max(o.p, pireDe(x.texte)); });
    const pages = {}; V.forEach(x => String(x.texte).split("\n").forEach(l => { const m = l.match(/^- (.+?) : (\d+) fois, pire (\d+) ms/); if (!m) return; const k = m[1].replace(/ · (geste|doigt|2 doigts)$/, ""); const p = pages[k] = pages[k] || { n:0, pire:0 }; p.n += +m[2]; p.pire = Math.max(p.pire, +m[3]); }));
    const PG = Object.entries(pages).sort((a, b) => b[1].n - a[1].n).slice(0, 12), maxPg = Math.max(1, ...PG.map(x => x[1].n));
    const ouPire = pire.x ? ((String(pire.x.texte).match(/^- \d+ ms, (.+), [\d:]+\s*$/m) || [])[1] || "") : "";
    const C = courbes(V, FL_H, vApps.length ? vApps : apps);
    const lents = V.filter(x => pireDe(x.texte) >= SEUIL).length;
    const phrase = pire.x ? pl(V.length, "rapport") + " : le pire à " + nf(pire.p) + " ms sur " + (NOM_APP[appareilDe(pire.x.titre)] || appareilDe(pire.x.titre)) + " (" + dateH(pire.x.t) + ")"
        + (ouPire ? ", " + ouPire.replace(/ · (geste|doigt|2 doigts)$/, "") : "") + ". " + (lents ? pl(lents, "rapport") + " au-dessus du seuil de " + SEUIL + " ms." : "Aucune pause au-dessus du seuil de " + SEUIL + " ms.")
      : pl(V.length, "rapport") + ".";
    const trois = (ORDRE.filter(a => parApp[a]).concat(Object.keys(parApp).filter(a => !ORDRE.includes(a)))).slice(0, 3);
    zf.innerHTML = '<div class="su-grille"><div class="ad-carte su-hero ap-c" style="--i:1"><div class="su-g"><div class="ad-surt">' + perTxt + '</div>'
      + '<div class="ad-gros"><b id="suAcc">0</b><small>accrochage' + (nAcc > 1 ? "s" : "") + '</small></div>'
      + '<p class="ad-phrase">' + esc(phrase) + '</p>'
      + '<div class="su-leg">' + (vApps.length ? vApps : apps).map(a => '<span><i class="su-' + (COUL_APP[a] || "aut") + '"></i>' + esc(NOM_APP[a] || a) + '</span>').join("") + '<span class="s"><i></i>Seuil ' + SEUIL + ' ms</span></div></div>'
      + '<div class="su-d"><div class="ad-gt">Pire pause <span>' + (FL_H <= 24 ? "par heure" : FL_H <= 72 ? "par tranche de 3 h" : "par tranche de 6 h") + ' · 0 = rien signalé</span></div><div class="su-gz" id="suCrb">' + C.html + '</div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Pire pause</h3><div class="ad-ss">Au-dessus de ' + SEUIL + ' ms, ça se voit à l\'écran</div>' + jauge()
      + '<div class="ad-trois su-n" style="--n:' + Math.max(1, trois.length) + '">' + (trois.length ? trois.map(a => '<div><b class="' + (parApp[a].p >= SEUIL ? "ko" : "") + '">' + nf(parApp[a].a) + '</b><span>' + esc((NOM_APP[a] || a).replace(" / tablette", "")) + '</span></div>').join("") : '<div><b>0</b><span>rapport</span></div>') + '</div></div></div>'
      + '<div class="su-bas"><div class="ad-carte su-cl su-ou ap-c" style="--i:3"><div class="su-clh"><span class="mg-ic">' + SVG('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>') + '</span><div><b>Où ça accroche</b><span>Nombre de pauses par écran · en orange : pire pause de ' + SEUIL + ' ms ou plus</span></div></div>'
      + (PG.length ? '<div class="su-rangs">' + PG.map(([k, p], i) => '<div class="su-rang' + (p.pire >= SEUIL ? ' chaud' : '') + '" data-tip="' + esc('<b>' + esc(k) + '</b>' + pl(p.n, "fois", "fois") + ' · pire ' + nf(p.pire) + ' ms') + '"><span class="n">' + esc(k) + '</span><span class="b"><i style="--w:' + Math.max(2, p.n / maxPg * 100).toFixed(1) + '%;--i:' + i + '"></i></span><b>' + nf(p.n) + '<small>' + nf(p.pire) + ' ms</small></b></div>').join("") + '</div>'
        : '<p class="su-rien">Les rapports de cette période ne disent pas où.</p>') + '</div>'
      + '<div class="ad-carte ad-cote su-res ap-c" style="--i:4"><h3>Résumé</h3><div class="ad-ss">' + esc(perTxt) + (FL_APP !== "tous" ? " · " + esc(NOM_APP[FL_APP] || FL_APP) : "") + '</div>'
      + '<div class="su-lignes"><div><span>Rapports</span><b>' + nf(V.length) + '</b></div><div><span>Accrochages</span><b>' + nf(nAcc) + '</b></div><div><span>Pire pause</span><b class="' + (pire.p >= SEUIL ? "ko" : "ok") + '">' + nf(pire.p) + ' ms</b></div><div><span>Au-dessus du seuil</span><b class="' + (lents ? "ko" : "ok") + '">' + nf(lents) + '</b></div></div>'
      + '<p class="su-note">La tâche de 16 h 20 (jours de semaine) lit ces rapports et corrige ce qui est clair. Aucun nom : seulement la sorte d\'appareil.</p></div></div>'
      + '<div class="ad-carte su-raps ap-c" style="--i:5"><div class="su-clh"><span class="mg-ic">' + SVG('<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M10 12h5M10 16h5"/>') + '</span><div><b>Rapports</b><span>' + pl(V.length, "rapport") + (V.length > 60 ? " · les 60 plus récents" : "") + ' · touche un rapport pour le détail</span></div></div>'
      + V.slice(0, 60).map(x => { const a = appareilDe(x.titre), p = pireDe(x.texte); return '<details class="ap-rap su-rap"><summary><i class="su-pt-l su-' + (COUL_APP[a] || "aut") + '"></i><b>' + esc(NOM_APP[a] || a) + '</b><span>' + esc(dateH(x.t)) + '</span><em><span class="su-pil' + (p >= SEUIL ? ' ko' : '') + '">pire ' + nf(p) + ' ms</span>' + pl(accrDe(x.texte), "accrochage") + '</em></summary><pre>' + esc(x.texte) + '</pre></details>'; }).join("") + '</div>';
    /* survol des courbes : ligne-guide, points et bulle */
    const zc = zf.querySelector("#suCrb"), svg = zc.querySelector("svg"), B = bulles(zc), guide = svg.querySelector(".su-guide"), pts = svg.querySelectorAll(".su-points circle");
    svg.querySelector(".su-capte").addEventListener("mousemove", e => { const r = svg.getBoundingClientRect(), k = C.W / r.width, x = (e.clientX - r.left) * k;
      let i = 0, best = 1e9; for (let j = 0; j < C.n; j++) { const d = Math.abs(C.X(j) - x); if (d < best) { best = d; i = j; } }
      guide.setAttribute("x1", C.X(i)); guide.setAttribute("x2", C.X(i)); guide.classList.add("on");
      pts.forEach(c => { const v = C.S[c.dataset.a][i].p; c.setAttribute("cx", C.X(i)); c.setAttribute("cy", C.Y(v)); });
      const top = Math.min(...[...pts].map(c => +c.getAttribute("cy")));
      B.montrer(C.info(i), C.X(i) / k, top / k, true); svg.classList.add("survol"); });
    svg.querySelector(".su-capte").addEventListener("mouseleave", () => { B.cacher(); guide.classList.remove("on"); svg.classList.remove("survol"); });
    zf.querySelectorAll(".su-cl").forEach(c => bulles(c));
    rouler(zf.querySelector("#suAcc"), nAcc);
    const jv = zf.querySelector("#suJV"); rouler(jv, pire.p, " ms");
    requestAnimationFrame(() => requestAnimationFrame(() => { const a = zf.querySelector("#suJArc"); if (!a) return; a.setAttribute("stroke-dasharray", Math.min(100, pire.p / 10).toFixed(1) + " 100");
      a.classList.add(pire.p >= 600 ? "rouge" : pire.p >= SEUIL ? "orange" : "vert"); }));
    anime(zf);
  }
  return { stats, statsVide, fluidite };
})();
