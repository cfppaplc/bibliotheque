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
    etoile:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    sauve:'<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    dl:'<path d="M12 4v10M8 10l4 4 4-4M5 19h14"/>' };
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
      + '</div>' + (adminOk() ? '<div id="slSv"></div>' : '') + '</div>';
    z.querySelectorAll(".mg-cartes .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    z.querySelectorAll("[data-slgo]").forEach(b => b.onclick = () => A().aller(b.dataset.slgo));
    z.querySelector("#slVed").onclick = () => choisirVedette();
    const sv = z.querySelector("#slSv"); if (sv) carteSauve(sv);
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

  /* ================= Sauvegarde complète (29 nov., Jeremy : « un one package deal », « tout, tout, tout », « ne mets pas de données »,
     « ne pas laisser une faille pour déchiffrer ») =================
     Un seul .zip fait DANS CE NAVIGATEUR (rien n'est envoyé; lectures existantes seulement) :
       originaux/livres (livres déchiffrés), originaux/horaire, originaux/pdf, originaux/quiz (format d'import de quiz.html),
       originaux/plans et originaux/mes-documents, originaux/compte (réglages du compte, liste blanche), site/ (copie du site publié), LISEZMOI.txt.
     Jamais : données d'élèves ou d'utilisation, clés, jetons, mots de passe, session. Rien n'est mis en cache : les originaux vont
     seulement dans le .zip (Blob libéré après le téléchargement). Admin connecté seulement (ACCES.original / pdfLire vérifient aussi). */
  const MO = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " ko" : (n / 1048576).toLocaleString("fr-CA", { maximumFractionDigits:n < 10485760 ? 1 : 0 }) + " Mo";
  const pause = () => new Promise(r => setTimeout(r, 0));
  const te = new TextEncoder();
  const GH = "https://api.github.com/repos/cfppaplc/bibliotheque/git/trees/main?recursive=1";
  const MEDIA = /\.(mp4|webm|mov|m4v|avi|mkv|mp3|m4a|wav|ogg|aac|flac)$/i;
  const GROS = p => MEDIA.test(p) || /^pdf\/[^/]+\.chiffre$/.test(p);   /* vidéos, sons, et copies chiffrées des PDF (déjà en clair dans originaux/pdf) */
  const SEUIL = 150 * 1048576;
  const adminOk = () => { const s = window.ACCES && ACCES.session; return !!(s && s.admin && !s.voir && ACCES.original); };
  const nomF = s => String(s || "").normalize("NFC").replace(/[\\/:*?"<>|#\u0000-\u001f]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "sans-titre";
  const urlDe = p => p.split("/").map(encodeURIComponent).join("/");
  const jour = () => new Date().toLocaleDateString("en-CA");

  /* --- ZIP « store » (sans compression), construit en Blob par morceaux : les gros fichiers ne passent pas en mémoire JS d'un bloc --- */
  const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  async function crc32(bl){ let c = 0xFFFFFFFF; const T = CRCT, M = 2 << 20;
    for (let o = 0; o < bl.size; o += M){ const u = new Uint8Array(await bl.slice(o, o + M).arrayBuffer()); for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); await pause(); }
    return (c ^ 0xFFFFFFFF) >>> 0; }
  function Zip(){
    const parts = [], cd = [], noms = new Set(), d = new Date(); let off = 0, n = 0;
    const dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    return {
      get taille(){ return off; }, get n(){ return n; }, a: nom => noms.has(nom),
      async ajouter(nom, x){
        if (noms.has(nom)) return false; noms.add(nom);
        const bl = x instanceof Blob ? x : new Blob([x]), c = await crc32(bl), nm = te.encode(nom), sz = bl.size;
        if (off + sz + 30 + nm.length > 0xFFFFFFF0 || n >= 65530) throw new Error("sauvegarde trop grosse pour un .zip (4 Go)");
        const h = new DataView(new ArrayBuffer(30)), e = new DataView(new ArrayBuffer(46));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
        h.setUint32(14, c, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true);
        e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(12, dt, true); e.setUint16(14, dd, true);
        e.setUint32(16, c, true); e.setUint32(20, sz, true); e.setUint32(24, sz, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
        parts.push(h.buffer, nm, bl); cd.push(e.buffer, nm); off += 30 + nm.length + sz; n++; return true; },
      fin(){ let t = 0; cd.forEach(p => t += p.byteLength); const f = new DataView(new ArrayBuffer(22));
        f.setUint32(0, 0x06054b50, true); f.setUint16(8, n, true); f.setUint16(10, n, true); f.setUint32(12, t, true); f.setUint32(16, off, true);
        const z = new Blob(parts.concat(cd, [f.buffer]), { type:"application/zip" }); parts.length = cd.length = 0; return z; } };
  }
  const telecharger = (bl, nom) => { const a = document.createElement("a"), u = URL.createObjectURL(bl); a.href = u; a.download = nom; a.hidden = true;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 60000); };

  /* --- lectures (existantes seulement) --- */
  const lireTexte = async (p, signal) => { const r = await fetch(urlDe(p) + "?t=" + Date.now(), { cache:"no-store", signal }); if (!r.ok) throw new Error("introuvable (" + r.status + ")"); return r; };
  async function originalDe(f, signal){   /* livre protégé : déchiffré par ACCES.original (admin seulement); public : tel quel */
    if (ACCES.protege(f)) return ACCES.original(f);
    return (await lireTexte("livres/" + f + ".html", signal)).text(); }
  const arbreP = () => memo("arbre", 600000, async () => {
    const r = await fetch(GH, { cache:"no-store", headers:{ Accept:"application/vnd.github+json" } }); if (!r.ok) throw new Error("GitHub " + r.status);
    const j = await r.json(); if (!j || !Array.isArray(j.tree)) throw new Error("réponse inattendue");
    return { liste:j.tree.filter(x => x.type === "blob" && x.path).map(x => ({ p:x.path, t:+x.size || 0 })), tronque:!!j.truncated, source:"GitHub" }; });
  function arbreRepli(){   /* GitHub ne répond pas : fichiers connus (pages, données, scripts chargés, livres, couvertures) */
    const S = new Set(["index.html", "accueil.html", "labo.html", "quiz.html", "simulateur.html", "telecommande.html", "outils-atelier.html", "passeport.html", "coffres.html",
      "presentation.html", "confidentialite.html", "magasin.html", "horaire.html", "facture.html", "sons.html", "tests.html", "comptes.json", "reglages.json", "locaux.json",
      "protocoles.json", "magasin-catalogue.json", "nouveautes.json", "version.json", "recherche.json", "sw.js", "quiz-livres.js", "format/livre-mp.css", "pdf/cles.json",
      "horaires/groupes.chiffre.json", "CLAUDE.md", "NORMES_LIVRES.md", "robots.txt", "sitemap.xml", ".nojekyll"]);
    const ici = location.origin + location.pathname.replace(/[^/]*$/, "");
    const ajout = u => { try { const x = new URL(u, ici); if (x.origin === location.origin && x.href.startsWith(ici)) S.add(decodeURIComponent(x.pathname.slice(new URL(ici).pathname.length))); } catch(e){} };
    document.querySelectorAll("script[src],link[href]").forEach(e => ajout(e.getAttribute("src") || e.getAttribute("href")));
    try { performance.getEntriesByType("resource").forEach(e => ajout(e.name)); } catch(e){}
    pool().forEach(l => { const f = l.fichier; S.add(ACCES.protege(f) ? "livres/" + f + ".chiffre" : "livres/" + f + ".html"); S.add("recherche/" + f + ".chiffre"); S.add("pdf/" + f + ".chiffre"); const c = cvDe(l); if (c && !/^(data:|https?:)/.test(c)) ajout(c); });
    for (let n = 1; n <= 5; n++) ["pdf", "png", "jpg"].forEach(x => S.add("plans/dossier-" + n + "." + x));
    return { liste:[...S].filter(Boolean).map(p => ({ p:p.split("?")[0], t:0 })), tronque:false, source:"repli" }; }
  const arbre = () => arbreP().catch(e => Object.assign(arbreRepli(), { err:e.message }));

  /* --- liste blanche des réglages du compte (coffre) : JAMAIS de jeton, clé, NIP, session, signalements ni données d'élèves --- */
  const BLANCHE = { biblio:k => /^(favs|pos|marks|rangsReduits|filtreProg|nouvVu|prefs:.+|penPerso|penLargeur|gommeTaille|objCats|dernierTableau|mesDocs)$/.test(k),
    tableaux:k => k === "tableauxSauves" || k === "mesSchemas", horaire:k => k === "horairesMetier2" || k === "horaireCalendriers" };
  const json = s => { try { return JSON.parse(s); } catch(e){ return s; } };
  const coffreLire = async so => { try { return window.COFFRE && COFFRE.recevoir ? await COFFRE.recevoir(so) : null; } catch(e){ return { err:e.message }; } };
  const idbTout = (nom, store) => new Promise(ok => { try { const r = indexedDB.open(nom, 1);
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch(e){} ok([]); };   /* base absente : on ne la crée pas */
    r.onerror = () => ok([]); r.onsuccess = () => { try { const d = r.result; if (!d.objectStoreNames.contains(store)) { d.close(); return ok([]); }
      const t = d.transaction(store).objectStore(store), q = t.getAll(), k = t.getAllKeys(); t.transaction.oncomplete = () => { d.close(); ok(q.result.map((v, i) => [k.result[i], v])); }; } catch(e){ ok([]); } }; } catch(e){ ok([]); } });
  const dataUrlBlob = d => { const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(d || "")); if (!m) return null;
    if (!m[2]) return new Blob([decodeURIComponent(m[3])], { type:m[1] }); const b = atob(m[3]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type:m[1] }); };
  const extDe = t => ({ "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/gif":"gif", "application/pdf":"pdf", "image/svg+xml":"svg" }[t] || "bin");

  /* --- état de la tâche (une seule à la fois; survit à un redessin du panneau) --- */
  let JOB = null;
  const ETAPES = ["Livres", "Horaire", "PDF", "Quiz, plans et documents", "Site complet", "Fichier .zip"];
  const journal = () => { try { return JSON.parse(localStorage.getItem("mpSauvegardes") || "[]"); } catch(e){ return []; } };
  function noter(o){ try { localStorage.setItem("mpSauvegardes", JSON.stringify([o].concat(journal()).slice(0, 10))); } catch(e){} }   /* date, compte, nombre, taille : jamais de contenu */
  function peindre(){
    const $ = id => document.getElementById(id), P = $("slSvP"); if (!P) return; const J = JOB;
    $("slSvGo").disabled = !!(J && J.encours); P.hidden = !J;
    if (!J) return;
    $("slSvE").textContent = J.fini ? J.fini : "Étape " + (J.etape + 1) + " de " + ETAPES.length + " · " + ETAPES[J.etape] + (J.quoi ? " · " + J.quoi : "");
    $("slSvN").textContent = J.n + " / " + J.total;
    $("slSvBar").style.setProperty("--w", (J.total ? Math.min(100, J.n / J.total * 100) : 0).toFixed(1) + "%");
    $("slSvEr").innerHTML = J.echecs.length ? '<b>' + J.echecs.length + ' élément' + (J.echecs.length > 1 ? 's' : '') + ' non inclus</b> (le reste est sauvegardé) :<ul>' + J.echecs.slice(0, 40).map(e => '<li>' + esc(e[0]) + ' : ' + esc(e[1]) + '</li>').join("") + (J.echecs.length > 40 ? '<li>… et ' + (J.echecs.length - 40) + ' autres (voir LISEZMOI.txt)</li>' : '') + '</ul>' : '';
    $("slSvAnn").hidden = !J.encours; P.classList.toggle("fini", !J.encours); }
  async function estimer(){
    const A = await arbre(); let site = 0, gros = 0, liv = 0, pdf = 0;
    A.liste.forEach(x => { site += x.t; if (GROS(x.p)) gros += x.t; if (/^livres\/[^/]+\.(chiffre|html)$/.test(x.p)) liv += x.t; if (/^pdf\/[^/]+\.chiffre$/.test(x.p)) pdf += x.t; });
    return { A, inconnu:!site, gros, avec:site + liv * 1.1 + pdf, sans:site - gros + liv * 1.1 + pdf }; }
  function carteSauve(el){
    const D = journal()[0];
    el.innerHTML = '<div class="ad-carte sl-sv ap-c" style="--i:9"><div class="sl-svt">' + ic("sauve") + '<div><h3>Sauvegarde complète</h3>'
      + '<p class="ad-phrase">Un seul fichier .zip avec tout ce qu\'il faut pour refaire Métier+ : les livres en clair, l\'horaire, les PDF, tes quiz, les plans, tes documents et une copie complète du site. Tout se fait dans ce navigateur : rien n\'est envoyé.</p></div></div>'
      + '<p class="sl-svav" id="slSvAv"><b>Ce fichier contient les livres en clair : garde-le seulement dans le cloud de l\'école.</b> Il ne contient aucune donnée d\'élève, aucun mot de passe ni aucune clé.</p>'
      + '<p class="sl-sves" id="slEst">Taille estimée : calcul…</p><label class="sl-svgm" id="slGrosL" hidden><input type="checkbox" id="slGros"><span>Inclure les vidéos et gros médias</span></label>'
      + '<div class="ad-actions"><button type="button" class="ad-prim sl-svb" id="slSvGo">' + SVG(IC.sauve) + 'Télécharger tout (sauvegarde complète)</button></div>'
      + '<div class="sl-svp" id="slSvP" hidden><div class="sl-svl"><span id="slSvE"></span><em id="slSvN"></em></div><span class="sl-b"><i id="slSvBar" style="--w:0%"></i></span>'
      + '<div class="sl-sver" id="slSvEr"></div><button type="button" class="abtn" id="slSvAnn">Annuler</button></div>'
      + '<p class="sous sl-svd" id="slSvDer">' + (D ? 'Dernière sauvegarde sur cet appareil : ' + esc(new Date(D.d).toLocaleString("fr-CA", { dateStyle:"long", timeStyle:"short" })) + ' (' + MO(D.taille) + ')' : 'Aucune sauvegarde faite sur cet appareil.') + '</p></div>';
    const go = el.querySelector("#slSvGo"), gr = el.querySelector("#slGros");
    estimer().then(E => { if (!el.isConnected) return; const t = el.querySelector("#slEst");
      if (E.inconnu){ t.textContent = "Taille estimée : inconnue (GitHub ne répond pas; la copie du site prendra les fichiers connus)."; return; }
      const maj = () => { t.textContent = "Taille estimée : environ " + MO(gr.checked ? E.avec : E.sans) + (E.A.err ? " (liste des fichiers connus seulement)" : ""); };
      if (E.gros > 0){ el.querySelector("#slGrosL").hidden = false; el.querySelector("#slGrosL span").textContent = "Inclure les vidéos et gros médias (" + MO(E.gros) + ")"; gr.checked = E.avec <= SEUIL; }
      gr.onchange = maj; maj(); }).catch(() => {});
    go.onclick = () => {
      if (!adminOk()) return;
      if (!go.dataset.sur){ go.dataset.sur = "1"; el.querySelector("#slSvAv").classList.add("on"); go.lastChild.textContent = "J'ai compris : lancer la sauvegarde"; return; }
      delete go.dataset.sur; el.querySelector("#slSvAv").classList.remove("on"); go.lastChild.textContent = "Télécharger tout (sauvegarde complète)";
      lancer({ gros:gr.checked }); };
    el.querySelector("#slSvAnn").onclick = () => { if (JOB && JOB.encours){ JOB.stop = true; try { JOB.ac.abort(); } catch(e){} JOB.quoi = "annulation…"; peindre(); } };
    peindre(); }

  async function lancer(opt){
    if (!adminOk() || (JOB && JOB.encours)) return;
    const s = ACCES.session, J = JOB = { encours:true, etape:0, n:0, total:0, quoi:"", echecs:[], stop:false, ac:new AbortController() }, Z = Zip();
    const C = { livres:[], horaire:0, pdf:0, quiz:0, plans:0, docs:0, compte:0, site:0, liens:new Set() }, pas = q => { J.quoi = q; peindre(); };
    const plus = () => { J.n++; peindre(); }, echec = (q, e) => J.echecs.push([q, String(e && e.message || e).slice(0, 160)]);
    const verif = () => { if (J.stop) throw new Error("annulé"); };
    peindre();
    try {
      const L = pool(), A = await arbre(), SITE = A.liste.filter(x => opt.gros || !GROS(x.p));
      let PDF = []; try { PDF = await ACCES.pdfListe(); } catch(e){ echec("PDF", e); }
      J.total = L.length + 1 + PDF.length + 6 + SITE.length; peindre();
      /* 1. livres */
      for (const l of L){ verif(); const f = l.fichier; pas(l.titre);
        try { let h = await originalDe(f, J.ac.signal);
          for (const m of h.matchAll(/(?:\ssrc|\shref)\s*=\s*["']([^"'#][^"']*)["']|url\(\s*["']?([^"')]+)["']?\s*\)/g)){ const u = (m[1] || m[2] || "").trim();
            if (u && !/^(data:|blob:|https?:|\/\/|mailto:|javascript:|about:|#)/i.test(u)) C.liens.add(u); }
          await Z.ajouter("originaux/livres/" + f + ".html", new Blob([h], { type:"text/html" })); h = null;
          C.livres.push({ f, titre:l.titre, v:l.version || "", prot:ACCES.protege(f) }); }
        catch(e){ if (J.stop) throw e; echec("Livre « " + l.titre + " » (" + f + ")", e); }
        plus(); }
      try { await Z.ajouter("originaux/format/livre-mp.css", await (await lireTexte("format/livre-mp.css", J.ac.signal)).blob()); } catch(e){ if (J.stop) throw e; echec("format/livre-mp.css", e); }
      /* 2. horaire */
      J.etape = 1; verif(); pas("horaires/groupes.chiffre.json");
      try { const o = await ACCES.lireProtege("horaires/groupes.chiffre.json"); await Z.ajouter("originaux/horaire/groupes.json", JSON.stringify(o, null, 2)); C.horaire = 1; }
      catch(e){ echec("Horaire des groupes", e); } plus();
      /* 3. PDF */
      J.etape = 2;
      for (const f of PDF){ verif(); pas(titre(f));
        try { await Z.ajouter("originaux/pdf/" + f + ".pdf", new Blob([await ACCES.pdfLire(f)], { type:"application/pdf" })); C.pdf++; } catch(e){ if (J.stop) throw e; echec("PDF « " + titre(f) + " »", e); }
        plus(); }
      /* 4. quiz, plans, documents, réglages du compte */
      J.etape = 3; verif(); pas("quiz");
      const Q = await coffreLire("quiz"), loc = json(localStorage.getItem("quizMaison") || "[]"), qv = Q && Q.v ? json(Q.v.quizMaison || "[]") : [];
      if (Q && Q.err) echec("Coffre du compte (quiz)", Q.err);
      const parId = {}; [].concat(Array.isArray(loc) ? loc : [], Array.isArray(qv) ? qv : []).forEach(q => { if (q && q.id && q.titre && Array.isArray(q.qs) && (!parId[q.id] || (q.maj || 0) > (parId[q.id].maj || 0))) parId[q.id] = q; });
      const MQ = Object.values(parId), idx = [], DIA = await idbTout("quizDiapos", "d"), diaLoc = new Map(DIA);
      for (const q of MQ){ verif(); const fq = nomF(q.titre) + " (" + q.id + ").quiz.json", dias = [];
        for (const x of q.qs) if (x && x.ref){ let d = diaLoc.get(x.ref); if (!d){ const o = await coffreLire("diapo:" + x.ref); d = o && o.d; }
          const b = d && dataUrlBlob(d); if (b){ const n = "originaux/quiz/diapos/" + nomF(x.ref) + "." + extDe(b.type); await Z.ajouter(n, b); dias.push(n.slice(15)); } else echec("Diapo de « " + q.titre + " »", "image pleine grandeur absente (la vignette est dans le quiz)"); }
        await Z.ajouter("originaux/quiz/" + fq, JSON.stringify({ type:"quiz-pavillon", quiz:q }, null, 1)); idx.push({ id:q.id, titre:q.titre, sujet:q.sujet || "", questions:q.qs.length, fichier:fq, diapos:dias }); C.quiz++; }
      const regQ = json((Q && Q.v && Q.v.quizReglages) || localStorage.getItem("quizReglages") || "{}");
      await Z.ajouter("originaux/quiz/tous-mes-quiz.quiz.json", JSON.stringify({ type:"quiz-pavillon-lot", date:new Date().toISOString(), quiz:MQ, reglages:regQ && typeof regQ === "object" ? regQ : {} }));
      await Z.ajouter("originaux/quiz/index.json", JSON.stringify(idx, null, 1));
      try { await Z.ajouter("originaux/quiz/defi-des-livres.json", JSON.stringify(await defiP(), null, 1)); } catch(e){ echec("Défi+ des livres", e); }
      plus(); pas("réglages du compte");
      for (const so of ["biblio", "tableaux", "horaire"]){ verif(); const o = await coffreLire(so); if (o && o.err){ echec("Coffre du compte (" + so + ")", o.err); continue; }
        const v = {}; Object.keys((o && o.v) || {}).filter(BLANCHE[so]).forEach(k => v[k] = json(o.v[k]));
        if (Object.keys(v).length){ await Z.ajouter("originaux/compte/" + so + ".json", JSON.stringify({ sorte:so, date:o.t ? new Date(o.t).toISOString() : "", v }, null, 1)); C.compte++; } }
      { const o = await coffreLire("coffres"), K = o && o.v ? json(o.v.coffresAtelier || "null") : json(localStorage.getItem("coffresAtelier") || "null");   /* contenu des coffres d'outils seulement (pas les attributions ni les inventaires d'élèves) */
        if (K && K.cf){ const cf = {}; Object.keys(K.cf).forEach(id => { const c = K.cf[id]; if (c && !c.x) cf[id] = { nom:c.nom || "", atelier:c.at || "", liste:Array.isArray(c.liste) ? c.liste : [] }; });
          await Z.ajouter("originaux/compte/coffres-outils.json", JSON.stringify({ coffres:cf, reglages:K.reg || {} }, null, 1)); C.compte++; } }
      plus(); pas("mes documents");
      try { const MD = (window.MESDOCS && MESDOCS.liste) ? MESDOCS.liste() : [];
        for (const d of MD){ verif(); try { const b = await MESDOCS.blob(d.id), nom = nomF(d.titre || d.nom) + " (" + d.id + ")." + nomF(d.ext || extDe(b.type));
            await Z.ajouter(d.k === "plan" ? "originaux/plans/mes-plans/" + nom : "originaux/mes-documents/" + nomF(d.k || "autre") + "/" + nom, b); d.k === "plan" ? C.plans++ : C.docs++; }
          catch(e){ if (J.stop) throw e; echec("Document « " + (d.titre || d.id) + " »", e); } }
        if (MD.length) await Z.ajouter("originaux/mes-documents/liste.json", JSON.stringify(MD.map(d => ({ id:d.id, type:d.k, titre:d.titre, programme:d.prog || "", competence:d.comp || "", description:d.desc || "", fichier:d.nom || "", ajoute:d.added ? new Date(d.added).toISOString() : "" })), null, 1)); }
      catch(e){ if (J.stop) throw e; echec("Mes documents", e); }
      plus(); pas("plans de cet appareil");
      { const F = await idbTout("plans-atelier", "files"), N = await idbTout("plans-atelier", "notes");
        for (const [, x] of F){ verif(); if (!x || !(x.blob instanceof Blob) || /^(md_|prop_)/.test(String(x.id))) continue;
          await Z.ajouter("originaux/plans/sur-cet-appareil/" + nomF(x.name || x.id) + (/\.[a-z0-9]{2,4}$/i.test(x.name || "") ? "" : "." + extDe(x.blob.type)), x.blob); C.plans++; }
        if (N.length) await Z.ajouter("originaux/plans/notes-sur-les-plans.json", JSON.stringify(Object.fromEntries(N), null, 1)); }
      plus(); plus();
      /* 5. site complet */
      J.etape = 4; if (A.err) echec("Liste des fichiers du site", "GitHub ne répond pas (" + A.err + ") : fichiers connus seulement");
      if (A.tronque) echec("Liste des fichiers du site", "liste incomplète (GitHub l'a coupée)");
      for (const x of SITE){ verif(); pas(x.p);
        try { await Z.ajouter("site/" + x.p, await (await lireTexte(x.p, J.ac.signal)).blob()); C.site++; } catch(e){ if (J.stop) throw e; echec("site/" + x.p, e); }
        plus(); }
      /* 6. LISEZMOI + .zip */
      J.etape = 5; verif(); pas("LISEZMOI.txt");
      try { const V = await (await lireTexte("version.json", J.ac.signal)).json(); C.version = String(V.v || V.version || V.heure || V.date || ""); } catch(e){ C.version = ""; }
      await Z.ajouter("LISEZMOI.txt", lisezmoi({ s, C, A, SITE, opt, J }).replace(/\n/g, "\r\n"));
      const nom = "metierplus-originaux-" + jour() + ".zip", bl = Z.fin();
      noter({ d:Date.now(), id:s.id, n:Z.n, taille:bl.size }); telecharger(bl, nom);
      J.fini = "Terminé : " + nom + " (" + MO(bl.size) + ", " + Z.n + " fichiers)" + (J.echecs.length ? "" : ". Tout est inclus."); }
    catch(e){ J.fini = J.stop ? "Annulé : aucun fichier n'a été téléchargé." : "Arrêt : " + (e.message || e); }
    J.encours = false; J.ac = null; J.n = J.stop ? J.n : J.total; peindre();
    const d = document.getElementById("slSvDer"), D = journal()[0]; if (d && D && !J.stop) d.textContent = "Dernière sauvegarde sur cet appareil : " + new Date(D.d).toLocaleString("fr-CA", { dateStyle:"long", timeStyle:"short" }) + " (" + MO(D.taille) + ")";
  }

  function lisezmoi({ s, C, A, SITE, opt, J }){
    const v = C.version || "", L = [], ok = C.livres.length, nl = pool().length;
    const ech = re => { const n = J.echecs.filter(e => re.test(e[0])).length; return n ? n + " non inclus (voir NON INCLUS plus bas)" : "-"; };
    L.push("MÉTIER+ — SAUVEGARDE COMPLÈTE (originaux et copie du site)", "Date : " + new Date().toLocaleString("fr-CA") + " · fait par le compte " + s.id + (v ? " · version du site " + v : ""), "",
      "IMPORTANT : CE FICHIER CONTIENT LES LIVRES EN CLAIR. Garde-le seulement dans le cloud de l'école.",
      "Ce fichier ne contient aucune donnée d'élève; les donnees du serveur sont dans la sauvegarde chiffrée hebdomadaire.",
      "Il ne contient aucun secret : ni mot de passe, ni clé de livre, ni jeton, ni la clé de la sauvegarde hebdomadaire.", "",
      "CONTENU", "Catégorie                     | Fichiers | Non lu (pourquoi)",
      "originaux/livres              | " + String(ok).padEnd(8) + " | " + ech(/^Livre|livre-mp/),
      "originaux/horaire             | " + String(C.horaire).padEnd(8) + " | " + ech(/^Horaire/),
      "originaux/pdf                 | " + String(C.pdf).padEnd(8) + " | " + ech(/^PDF/),
      "originaux/quiz                | " + String(C.quiz).padEnd(8) + " | " + ech(/^Diapo|\(quiz\)|Défi/),
      "originaux/plans               | " + String(C.plans).padEnd(8) + " | " + "plans publiés : voir site/plans/",
      "originaux/mes-documents       | " + String(C.docs).padEnd(8) + " | " + ech(/^Document|Mes documents/),
      "originaux/compte              | " + String(C.compte).padEnd(8) + " | " + ech(/^Coffre/),
      "site/                         | " + String(C.site).padEnd(8) + " | " + ech(/^site\/|Liste des fichiers/), "",
      "LIVRES (" + ok + " sur " + nl + ")");
    C.livres.forEach(l => L.push("  - " + l.titre + "  [" + l.f + ".html]" + (l.v ? "  version " + l.v : "") + (l.prot ? "  (protégé)" : "  (public)")));
    L.push("", "Les livres n'ont pas besoin d'autres fichiers pour s'ouvrir : leurs images sont dans le .html. La bibliothèque leur ajoute la feuille commune",
      "format/livre-mp.css (copie dans originaux/format/ et site/format/).");
    if (C.liens.size) L.push("Liens relatifs trouvés dans les livres (fichiers a chercher dans site/) : " + [...C.liens].slice(0, 60).join(", "));
    L.push("", "PLANS", "  - Plans publiés (visionneuse Plans) : site/plans/ (dossier-N.pdf/png, -elevation, -corrige, -exercices, -montage; ens-* = plans proposés par des enseignants).",
      "  - Liste des dossiers : site/js/plans.js (DOSSIERS). Sources pour les refaire : site/outils/plans/ (python3 outils/plans/generer.py).",
      "  - Plans ajoutés par toi : originaux/plans/mes-plans/ (Mes documents) et originaux/plans/sur-cet-appareil/ (visionneuse, cet appareil seulement).", "",
      "QUIZ", "  - Un fichier .quiz.json par quiz (Quiz maison / Labo) : quiz.html > Importer le reprend tel quel.",
      "  - tous-mes-quiz.quiz.json : tous les quiz d'un coup (quiz.html > Importer, sans doublon). Diapos pleine grandeur : originaux/quiz/diapos/ (le quiz garde sa vignette).",
      "  - defi-des-livres.json : les Défi+ des livres (source : site/quiz-livres.js).", "",
      "REMETTRE LE SITE EN LIGNE (GitHub Pages)", "  1. Créer un dépôt GitHub, y copier le contenu de site/ (garder le fichier .nojekyll).",
      "  2. Settings > Pages > Deploy from a branch > main, dossier / (racine). Le nom de domaine (metierplus.app) se règle au même endroit.",
      "  3. Les comptes, clés des livres et réglages sont dans site/comptes.json et site/reglages.json (publics, déjà chiffrés).", "",
      "RECHIFFRER UN LIVRE (après une correction)", "  python3 outils/chiffrer.py originaux/livres/<f>.html <f> --comptes <comptes du programme, séparés par des virgules>",
      "  Puis monter « version » du livre dans js/livres.js et publier (GARDER_COMPTES=1 bash outils/publier.sh \"message\").", "",
      "PAS DANS CE FICHIER (voulu)", "  - Données d'élèves et d'utilisation (comptes élèves, magasin, absences, SST, registres, inventaires, boîte, journal, statistiques) : sauvegarde chiffrée hebdomadaire de Supabase.",
      "  - Secrets : mots de passe, clés, jetons (GitHub, approbation du magasin), mot de passe de la sauvegarde hebdomadaire.",
      "  - Réglages de l'accueil de classe, registres de formation et attributions des coffres (contiennent des prénoms d'élèves).");
    if (!opt.gros){ const g = A.liste.filter(x => GROS(x.p)); if (g.length) L.push("  - Gros médias non inclus (case décochée) : " + g.map(x => x.p).join(", ")); }
    if (A.err) L.push("", "Liste du site : GitHub ne répondait pas (" + A.err + "); fichiers connus seulement (" + SITE.length + ").");
    if (J.echecs.length){ L.push("", "NON INCLUS (" + J.echecs.length + ")"); J.echecs.forEach(e => L.push("  - " + e[0] + " : " + e[1])); }
    return "\ufeff" + L.join("\n") + "\n"; }

  /* --- liste « Livres » : petit bouton « Original » par livre (un seul .html) --- */
  function liste(pane){
    if (!pane || !adminOk()) return;
    pane.querySelectorAll(".acces-liv").forEach(r => { const t = r.querySelector('[data-rl="vis"]'), g = r.querySelector(".tgs"); if (!t || !g || g.querySelector("[data-orig]")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "tg sl-orig"; b.dataset.orig = t.dataset.f; b.title = "Télécharger l'original en clair (.html). À garder dans le cloud de l'école seulement.";
      b.innerHTML = SVG(IC.dl) + "Original"; g.appendChild(b);
      b.onclick = async () => { if (b.disabled || !adminOk()) return; const f = b.dataset.orig; b.disabled = true; b.lastChild.textContent = "…";
        try { telecharger(new Blob([await originalDe(f)], { type:"text/html" }), f + ".html"); b.lastChild.textContent = "Original"; }
        catch(e){ b.lastChild.textContent = "Échec"; b.title = "Pas pu : " + e.message; setTimeout(() => { b.lastChild.textContent = "Original"; }, 4000); }
        b.disabled = false; }; }); }

  return { vue, choisirVedette, liste };
})();
