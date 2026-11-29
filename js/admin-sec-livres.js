/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-livres.js (28 nov.)
   Panneau d'administration, section Livres : vue d'ensemble (onglet « livvue »), au niveau de la vue d'ensemble du Magasin.
   Données réelles seulement : LIVRES / LIVRES_CACHES (biblio.js), réglages en cours (ACCES_ADMIN.regl), couvertures (js/couvertures.js),
   ouvertures (COFFRE.statsLire, même cache que Statistiques), Défi+ (quiz-livres.js), Quoi de neuf (nouveautes.json), propositions (MESDOCS.props).
   Le détail (bascules, menu ⋯, ajout, Défi+, Quoi de neuf, propositions) reste dans ses onglets : les cartes y mènent.
   Ne touche jamais aux livres eux-mêmes ni au lecteur. */
window.ADMIN_SEC_LIVRES = (() => {
  const A = () => window.ACCES_ADMIN || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const nf = n => Number(n).toLocaleString("fr-CA").replace(/\s/g, " ");
  const MEM = {};
  const memo = (k, ttl, f) => { const c = MEM[k]; if (c && Date.now() - c.t < ttl) return c.p; const e = { t:Date.now() }; e.p = Promise.resolve().then(f); MEM[k] = e;
    e.p.catch(() => { if (MEM[k] === e) delete MEM[k]; }); return e.p; };
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24">' + d + '</svg>';
  const FLE = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const IC = {
    neuf:'<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
    defi:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    prop:'<path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    aj:'<path d="M4 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4z"/><path d="M17 8v6M14 11h6"/>',
    tous:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    etoile:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' };
  const ic = k => '<span class="mg-ic">' + SVG(IC[k]) + '</span>';
  const L0 = () => typeof LIVRES !== "undefined" ? LIVRES : (window.LIVRES || []);
  const pool = () => [...L0().filter(l => l.fichier && !l.user && l.fichier !== "tableau-blanc"), ...(typeof LIVRES_CACHES !== "undefined" ? LIVRES_CACHES : [])];
  const cvDe = l => { try { return typeof couv === "function" ? couv(l) : ((window.COUVERTURES || {})[l.fichier] || ""); } catch(e){ return ""; } };
  const fdDe = l => { try { return typeof fond === "function" ? fond(l) : "#3a3f47"; } catch(e){ return "#3a3f47"; } };
  const img = (l, cls) => { const c = l && cvDe(l); return '<span class="' + cls + '" style="' + (c ? "background-image:url('" + esc(c) + "')" : "background:" + (l ? fdDe(l) : "var(--ad-fort)")) + '"></span>'; };
  const titre = f => { const l = pool().find(x => x.fichier === f); return l ? l.titre : String(f).replace(/[-_]/g, " "); };
  /* même règle que le panneau (acces.js) : réglage en cours, sinon l'état d'origine du livre */
  const constr = (R, l) => R.construction && R.construction[l.fichier] !== undefined ? !!R.construction[l.fichier] : !!(l._c0 !== undefined ? l._c0 : l.enConstruction);
  const nouveau = (R, l) => { try { return typeof estNouveau === "function" ? !!estNouveau(l, R) : false; } catch(e){ return false; } };
  /* sources (gardées en mémoire : un redessin du panneau ne refait pas les appels) */
  const statsP = () => memo("stats", 600000, () => (A().stats && A().stats()) || COFFRE.statsLire());
  const defiP = () => memo("defi", 300000, async () => { const t = await (await fetch("quiz-livres.js?t=" + Date.now(), { cache:"no-store" })).text();
    const i = t.indexOf("window.QUIZ_LIVRES = ") + 21, j = t.lastIndexOf("];") + 1; return JSON.parse(t.slice(i, j)); });
  const nouvP = () => memo("nouv", 300000, async () => (await fetch("nouveautes.json?t=" + Date.now(), { cache:"no-store" })).json());
  const propsP = () => memo("props", 120000, () => window.MESDOCS && MESDOCS.props ? MESDOCS.props() : Promise.reject(new Error("indisponible")));
  let DERNIER = 0;

  function vue(z){
    if (!z) return;
    const R = A().regl ? A().regl() : null, P = pool();
    if (!R){ z.innerHTML = '<p class="acces-err">Réglages non chargés.</p>'; return; }
    const anime = Date.now() - DERNIER > 4000; DERNIER = Date.now();
    const caches = P.filter(l => (R.caches || []).includes(l.fichier)), vis = P.length - caches.length;
    const nNouv = P.filter(l => nouveau(R, l)).length, nCons = P.filter(l => constr(R, l)).length;
    const PR = new Set(A().livresProteges ? A().livresProteges() : []), prot = P.filter(l => PR.has(l.fichier)).length, pub = P.length - prot;
    const ved = (R.vedette || []).map(f => P.find(l => l.fichier === f)).filter(Boolean), auto = !ved.length;
    const vedV = auto ? P.filter(l => cvDe(l) && !(R.caches || []).includes(l.fichier)).slice(0, 3) : ved;
    const pVis = P.length ? Math.round(vis / P.length * 100) : 0;
    const carte = (go, k, t, s, id) => '<button type="button" class="ad-carte ap-c sl-carte" data-slgo="' + go + '"' + (id ? ' id="' + id + '"' : '') + '>' + ic(k) + '<span class="tx"><b>' + t + '</b><span>' + s + '</span></span></button>';
    z.innerHTML = '<div class="mg-vue sl-vue' + (anime ? '' : ' sl-calme') + '">'
      + '<div class="mg-grille"><div class="ad-carte mg-hero sl-hero ap-c" style="--i:1"><div class="mg-g"><div class="ad-surt">Bibliothèque</div><div class="ad-gros"><b id="slN">' + P.length + '</b><small>livre' + (P.length > 1 ? 's' : '') + '</small></div>'
      + '<p class="ad-phrase">' + vis + ' visible' + (vis > 1 ? 's' : '') + ', ' + caches.length + ' caché' + (caches.length > 1 ? 's' : '') + '. ' + prot + ' protégé' + (prot > 1 ? 's' : '') + ' par une clé, ' + pub + ' public' + (pub > 1 ? 's' : '') + '.</p>'
      + '<div class="sl-ved"><div class="sl-vt">En vedette sur l\'accueil' + (auto ? ' <em>· choix automatique</em>' : '') + '</div><div class="sl-vc">'
      + vedV.map((l, i) => '<span class="sl-vi" style="--k:' + i + '" title="' + esc(l.titre) + '">' + img(l, "sl-cv") + '</span>').join("") + (vedV.length ? '' : '<span class="sous">Aucun</span>') + '</div></div>'
      + '<div class="ad-actions"><button type="button" class="ad-prim" id="slVed">Choisir la vedette' + SVG(FLE) + '</button></div></div>'
      + '<div class="mg-d"><div class="ad-gt">Les plus ouverts <span id="slPer">…</span></div><div class="sl-top" id="slTop"><p class="ad-phrase">Chargement des statistiques…</p></div></div></div>'
      + '<div class="ad-carte ad-cote ap-c" style="--i:2"><h3>Ce que voient les enseignants</h3><div class="ad-ss">Livres visibles dans la bibliothèque</div>'
      + '<div class="mg-anneau sl-anneau"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="78" fill="none" class="ad-jfond" stroke-width="16"/><circle id="slArc" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="' + (anime ? 0 : pVis) + ' 100" transform="rotate(-90 100 100)"/></svg><div class="val"><b>' + vis + '<i>/' + P.length + '</i></b><span>visibles</span></div></div>'
      + '<div class="ad-trois"><div class="' + (nNouv ? 'acc' : '') + '"><b id="slT1">' + nNouv + '</b><span>nouveau' + (nNouv > 1 ? 'x' : '') + '</span></div><div><b id="slT2">' + caches.length + '</b><span>caché' + (caches.length > 1 ? 's' : '') + '</span></div><div><b id="slT3">' + nCons + '</b><span>en chantier</span></div></div></div></div>'
      + '<div class="mg-cartes">'
      + carte("nouv", "neuf", "Quoi de neuf", "Chargement…", "slNv")
      + carte("defi", "defi", "Défi+ des livres", "Chargement…", "slDf")
      + carte("props", "prop", "Propositions", "Chargement…", "slPr")
      + carte("ajliv", "aj", "Ajouter un livre", "Nouveau ou remplacer")
      + carte("livres", "tous", "Tous les livres", "Visible, nouveau, vedette")
      + '</div></div>';
    z.querySelectorAll(".mg-cartes .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    z.querySelectorAll("[data-slgo]").forEach(b => b.onclick = () => A().aller(b.dataset.slgo));
    z.querySelector("#slVed").onclick = () => choisirVedette();
    const pose = (id, t, chaud) => { const e = z.querySelector("#" + id + " .tx>span"); if (e) e.textContent = t; if (chaud) z.querySelector("#" + id).classList.add("chaud"); };
    if (anime && window.mpPremium){ mpPremium.rouler(z.querySelector("#slN"), P.length, { de:0 }); }
    if (anime) requestAnimationFrame(() => requestAnimationFrame(() => { const a = z.querySelector("#slArc"); if (a) a.setAttribute("stroke-dasharray", pVis + " 100"); }));
    /* livres les plus ouverts : ce mois-ci, sinon les 12 derniers mois */
    statsP().then(S => { if (!z.isConnected) return; const rows = (S || []).filter(r => /^livre:/.test(r.cle));
      const mois = new Date().toLocaleDateString("en-CA").slice(0, 7), an = new Date(Date.now() - 365 * 864e5).toLocaleDateString("en-CA").slice(0, 7);
      const top = per => { const s = {}; rows.filter(r => per(r.mois)).forEach(r => s[r.cle.slice(6)] = (s[r.cle.slice(6)] || 0) + r.n); return Object.entries(s).sort((a, b) => b[1] - a[1]); };
      let T = top(m => m === mois), ceMois = true; if (T.length < 3){ T = top(m => m >= an); ceMois = false; }
      z.querySelector("#slPer").textContent = ceMois ? "ce mois-ci" : "12 derniers mois";
      const el = z.querySelector("#slTop"); T = T.slice(0, 5);
      if (!T.length){ el.innerHTML = '<p class="ad-phrase">Les ouvertures de livres apparaîtront ici dès les premières statistiques.</p>'; return; }
      const max = Math.max(1, ...T.map(t => t[1]));
      el.innerHTML = T.map(([f, n], i) => { const l = P.find(x => x.fichier === f);
        return '<div class="sl-l' + (i ? '' : ' un') + '" style="--i:' + i + '" title="' + esc(titre(f)) + ' : ' + nf(n) + ' ouverture' + (n > 1 ? 's' : '') + '">' + img(l, "sl-cv") + '<div class="sl-lt"><div class="sl-lh"><b>' + esc(titre(f)) + '</b><em>' + nf(n) + '</em></div><span class="sl-b"><i style="--w:' + Math.max(3, n / max * 100).toFixed(1) + '%"></i></span></div></div>'; }).join("");
      if (anime) el.classList.add("ad-anime"); })
      .catch(() => { if (!z.isConnected) return; z.querySelector("#slPer").textContent = ""; z.querySelector("#slTop").innerHTML = '<p class="ad-phrase">Statistiques non disponibles pour l\'instant.</p>'; });
    nouvP().then(N => { if (!z.isConnected) return; const V = (N || []).filter(n => !n.cache), d = V.map(n => n.date).filter(Boolean).sort().pop();
      pose("slNv", V.length + " nouveauté" + (V.length > 1 ? "s" : "") + (d ? " · dernière : " + new Date(d + "T12:00").toLocaleDateString("fr-CA", { day:"numeric", month:"short" }).replace(".", "") : "")); })
      .catch(() => pose("slNv", "Ce que les enseignants voient"));
    defiP().then(Q => { if (!z.isConnected) return; const nq = (Q || []).reduce((s, x) => s + ((x.qs || []).length), 0);
      pose("slDf", (Q || []).length + " Défi+ · " + nf(nq) + " questions"); })
      .catch(() => pose("slDf", "Questions des livres"));
    propsP().then(L => { if (!z.isConnected) return; const n = (L || []).length; pose("slPr", n ? n + " en attente" : "Aucune en attente", n > 0); })
      .catch(() => pose("slPr", "Livres, formatifs et plans proposés"));
  }

  /* Tiroir « Choisir la vedette » : 3 livres au plus, le dernier touché passe devant (même règle que la bascule « En vedette ») */
  function choisirVedette(){
    const R = A().regl ? A().regl() : null; if (!R || !window.ADMIN_PLUS || !ADMIN_PLUS.tiroir) return A().aller("livres");
    let change = false;
    ADMIN_PLUS.tiroir("Livres en vedette", el => {
      const dessiner = () => { const P = pool().filter(l => !(R.caches || []).includes(l.fichier)), V = R.vedette || [];
        el.innerHTML = '<p class="sous sl-ts">Les livres du haut de l\'accueil (3 au plus). Touche une couverture pour l\'ajouter ou la retirer. ' + (V.length ? '' : 'Aucun choisi : l\'accueil prend les premiers livres. ') + 'Les changements partent en ligne avec « Publier ».</p>'
          + '<div class="sl-grille">' + P.map(l => { const k = V.indexOf(l.fichier);
            return '<button type="button" class="sl-g' + (k >= 0 ? ' on' : '') + '" data-ved="' + esc(l.fichier) + '" aria-pressed="' + (k >= 0) + '">' + img(l, "sl-gc") + (k >= 0 ? '<span class="sl-n">' + SVG(IC.etoile) + (k + 1) + '</span>' : '') + '<b>' + esc(l.titre) + '</b></button>'; }).join("") + '</div>';
        el.querySelectorAll("[data-ved]").forEach(b => b.onclick = () => { const f = b.dataset.ved; R.vedette = (R.vedette || []).includes(f) ? R.vedette.filter(x => x !== f) : [f].concat(R.vedette || []).slice(0, 3); change = true; dessiner(); }); };
      dessiner();
    }, true);
    /* à la fermeture : redessiner le panneau (barre « à publier », vue d'ensemble) */
    const B = document.getElementById("accesBox"), fin = () => setTimeout(() => { if (change && A().redessiner) A().redessiner(); }, 470);
    [B.querySelector(".ad-voile"), B.querySelector(".ad-tiroir .ad-tf")].forEach(e => e && e.addEventListener("click", fin));
  }
  return { vue, choisirVedette };
})();
