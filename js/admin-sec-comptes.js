/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-comptes.js (28 nov.)
   Administration → Comptes : vue d'ensemble en tête de « Comptes et accès » (grand chiffre, constellation des comptes,
   anneau enseignants / groupes, tuiles, cartes qui ouvrent le détail dans le panneau) et « Voir comme un collègue » en cartes.
   Données réelles seulement : brouillon de comptes.json (ACCES_ADMIN.brouillon), dernières visites (ACCES_ADMIN.vus),
   demandes reçues (js/acces.js → ADMIN_COMPTES.demandes). Aucun nom d'élève : un groupe d'élèves = un compte partagé. */
window.ADMIN_COMPTES = (function(){
  const A = () => window.ACCES_ADMIN || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24">' + d + '</svg>';
  const FLE = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const ICO = {
    dem:'<path d="M4 6.5h16v10H9l-5 4z"/><path d="M8.5 10.5h7M8.5 13.5h4"/>',
    inv:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    vis:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    voir:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    hist:'<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7v5l3.5 2"/>',
    grp:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h4M7 13h10M7 17h7"/>' };
  const ic = k => '<span class="cp-ic">' + SVG(ICO[k]) + '</span>';
  const majus = s => String(s || "").replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const initiales = s => majus(s).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  const prenom = s => majus(String(s || "").trim().split(/\s+/)[0]);
  const court = c => /plomberie/i.test(c) ? "Plomberie" : /entretien/i.test(c) ? "EGI" : c;
  const couleurs = c => { const pr = c.prog || [], e = pr.some(x => /entretien/i.test(x)), pl = pr.some(x => /plomberie/i.test(x));   /* mêmes couleurs que les fiches (js/acces.js → avatar) */
    return c.admin ? ["#EB6A22", "#b4481a"] : c.eleve ? ["#22a35a", "#15803d"] : e && pl ? ["#14A3A3", "#3b6fd6"] : e ? ["#14A3A3", "#0d7373"] : pl ? ["#3b8be0", "#22549e"] : ["#5b6470", "#3a3f47"]; };
  const avatar = (c, cls) => { const [c1, c2] = couleurs(c); return '<span class="cp-av' + (cls ? " " + cls : "") + '" style="--c1:' + c1 + ';--c2:' + c2 + '">' + esc(c.eleve ? "G" : initiales(c.nom)) + '</span>'; };
  const ilYa = d => { if (!d) return "jamais venu"; const j = Math.floor((Date.now() - d) / 864e5); return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : j < 45 ? "il y a " + j + " jours" : "il y a " + Math.round(j / 30) + " mois"; };
  const rouler = (el, n) => { if (!el) return; if (window.mpPremium && mpPremium.rouler && !el.closest(".cp-fixe")) mpPremium.rouler(el, n, { de:0 }); else el.textContent = n; };
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);

  let DEM = null;   /* demandes en attente (lireBoite, js/acces.js) : [{ id, nom, prog, t }] */
  const donnees = () => { const B = A().brouillon ? A().brouillon() : null, VU = A().vus ? A().vus() : {};
    const C = B ? Object.entries(B.comptes || {}).map(([id, c]) => Object.assign({ id }, c)) : (A().comptes ? A().comptes() : []);
    const livres = B ? Object.keys(B.livres || {}) : [], nLiv = id => livres.filter(f => (B.livres[f].cles || {})[id]).length;
    C.forEach(c => { c.n = c.admin ? livres.length : nLiv(c.id); c.vu = VU[c.id]; });
    return { C, livres, VU }; };

  /* ---------- Vue d'ensemble (en tête de l'onglet « Comptes et accès ») ---------- */
  function vue(pane){
    if (!pane) return;
    pane.querySelectorAll(":scope>.cp-vue,:scope>.cp-sep").forEach(e => e.remove());
    const sc = pane.closest(".ad-scene"), anime = !!(sc && sc.classList.contains("ad-go")) || pane.classList.contains("anim");
    const { C, livres } = donnees(), moi = C.find(c => c.admin) || { nom:"", admin:true }, autres = C.filter(c => !c.admin);
    const nP = C.filter(c => !c.eleve).length, nG = C.length - nP, nChef = C.filter(c => c.chef).length;
    pane.insertAdjacentHTML("afterbegin", '<div class="cp-vue' + (anime ? ' ad-anime' : ' cp-fixe') + '">'
      + '<div class="cp-grille"><div class="ad-carte cp-hero ap-c" style="--i:1"><div class="cp-g"><div class="ad-surt">Personnes</div><div class="ad-gros"><b id="cpN">' + (anime ? 0 : nP) + '</b><small>' + (nP > 1 ? "enseignants" : "enseignant") + '</small></div>'
      + '<p class="ad-phrase" id="cpPh"></p>' + puces(C) + '<div class="ad-actions"><button type="button" class="ad-prim" id="cpAct">Inviter un enseignant' + SVG(FLE) + '</button><button type="button" class="cp-lien" data-cpo="tous">Tous les comptes</button></div></div>'
      + '<div class="cp-orb" id="cpOrb"></div></div>'
      + '<div class="ad-carte ad-cote cp-cote ap-c" style="--i:2"><h3>Qui utilise Métier+</h3><div class="ad-ss">Comptes par type</div>'
      + '<div class="cp-anneau"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="78" fill="none" class="ad-jfond" stroke-width="16"/>'
      + '<circle id="cpArcG" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 100 100)"/>'
      + '<circle id="cpArcP" cx="100" cy="100" r="78" fill="none" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 100 100)"/></svg>'
      + '<div class="val"><b id="cpTot">' + (anime ? 0 : C.length) + '</b><span>' + (C.length > 1 ? "comptes" : "compte") + '</span></div></div>'
      + '<div class="cp-leg"><span><i></i><em>' + nP + '</em> ' + (nP > 1 ? "enseignants" : "enseignant") + '</span><span class="g"><i></i><em>' + nG + '</em> ' + (nG > 1 ? "groupes d'élèves" : "groupe d'élèves") + '</span></div>'
      + '<div class="ad-trois"><div class="cp-t" data-cpo="dem"><b id="cpT1">…</b><span>demandes</span></div><div class="cp-t" data-cpo="vis"><b id="cpT2">…</b><span>venus (7 j)</span></div><div><b>' + livres.length + '</b><span>livres protégés</span></div></div></div></div>'
      + '<div class="cp-cartes">'
      + carte("dem", "dem", "Demandes", "Recherche…", "cpDem")
      + carte("inv", "inv", "Inviter", "Lien d'invitation à copier")
      + carte("vis", "vis", "Visites et livres", "Qui est venu, combien de livres", "cpVis")
      + carte("voir", "voir", "Voir comme", "La bibliothèque d'un collègue")
      + carte("hist", "hist", "Historique", "Revenir en arrière, sauvegarde")
      + '</div></div>'
      + '<div class="cp-sep"><h2>Tous les comptes</h2><span>' + pl(C.length, "compte") + (nChef ? " · " + pl(nChef, "chef") + " de groupe" : "") + ' · fiches, programmes, mots de passe et livres de chacun</span></div>');
    const z = pane.querySelector(".cp-vue");
    z.querySelectorAll(".cp-cartes .ap-c").forEach((v, i) => v.style.setProperty("--i", 3 + i));
    z.querySelectorAll("[data-cpo]").forEach(b => b.onclick = () => ouvrir(b.dataset.cpo, pane));
    z.querySelector("#cpAct").onclick = () => ouvrir((DEM && DEM.length) ? "dem" : "inv", pane);
    orbite(z, moi, autres, anime);
    if (anime) rouler(z.querySelector("#cpN"), nP);
    if (anime) rouler(z.querySelector("#cpTot"), C.length);
    const pp = C.length ? Math.round(nP / C.length * 100) : 0, pg = C.length ? 100 - pp : 0, gap = nG && nP ? 3 : 0;
    const arcs = () => { const a = z.querySelector("#cpArcP"), g = z.querySelector("#cpArcG"); if (!a) return;
      a.setAttribute("stroke-dasharray", Math.max(0, pp - gap) + " 100"); g.setAttribute("stroke-dasharray", Math.max(0, pg - gap) + " 100"); g.setAttribute("stroke-dashoffset", -pp); };
    if (anime) requestAnimationFrame(() => requestAnimationFrame(arcs)); else arcs();
    demandesPoser(z, anime);
    visitesPoser(z, autres.length, 0);
  }
  /* programmes et droits : combien de comptes ont chacun (mêmes couleurs que les avatars) */
  const puces = C => { const P = C.filter(c => !c.admin), n = f => P.filter(f).length;
    const L = [["#14A3A3", "EGI", n(c => (c.prog || []).some(x => /entretien/i.test(x)))], ["#3b8be0", "Plomberie", n(c => (c.prog || []).some(x => /plomberie/i.test(x)))],
      ["var(--ad-acc)", "Ajouts permis", n(c => c.ajout)], ["#c08a2e", "Chefs", n(c => c.chef)]];
    return '<div class="cp-puces">' + L.map(x => '<span><i style="background:' + x[0] + '"></i>' + x[1] + '<b>' + x[2] + '</b></span>').join("") + '</div>'; };
  const carte = (go, k, t, s, id) => '<button type="button" class="ad-carte cp-carte ap-c" data-cpo="' + go + '"' + (id ? ' id="' + id + '"' : '') + '>' + ic(k) + '<span class="tx"><b>' + esc(t) + '</b><span>' + esc(s) + '</span></span></button>';

  /* Constellation : l'administrateur au centre, les comptes autour (couleur du programme), les demandes en pointillé */
  function orbite(z, moi, autres, anime){
    const o = z.querySelector("#cpOrb"); if (!o) return;
    const dem = (DEM || []).filter(d => !autres.some(c => c.id === d.id)).map(d => ({ id:d.id, nom:d.nom, prog:d.prog || [], dem:true }));
    const L = autres.slice().sort((a, b) => (a.eleve - b.eleve) || String(a.nom).localeCompare(String(b.nom), "fr")).concat(dem), max = 12, vus = L.slice(0, L.length > max ? max - 1 : max), reste = L.length - vus.length;
    const N = vus.length + (reste ? 1 : 0), R = 41;   /* rayon en % de la boîte */
    const pos = i => { const a = -Math.PI / 2 + (i + .5) * 2 * Math.PI / Math.max(1, N) - (N % 2 ? 0 : Math.PI / N) * 0; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; };
    const recent = c => c.vu && Date.now() - c.vu < 7 * 864e5;
    o.innerHTML = '<svg class="cp-lignes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><circle cx="50" cy="50" r="' + R + '" class="cp-o1"/><circle cx="50" cy="50" r="22" class="cp-o2"/>'
      + vus.map((c, i) => { const [x, y] = pos(i); return '<line x1="50" y1="50" x2="' + x.toFixed(2) + '" y2="' + y.toFixed(2) + '" pathLength="1" class="cp-ray' + (c.dem ? ' dem' : '') + '" style="--i:' + i + '"/>'; }).join("") + '</svg>'
      + '<div class="cp-lueur"></div>'
      + '<div class="cp-centre">' + avatar(moi, "gros") + '<small>' + esc(prenom(moi.nom) || "Toi") + '</small></div>'
      + vus.map((c, i) => { const [x, y] = pos(i);
        return '<button type="button" class="cp-n' + (c.dem ? ' dem' : '') + '" style="left:' + x.toFixed(2) + '%;top:' + y.toFixed(2) + '%;--i:' + i + '" data-cid="' + esc(c.id) + '" title="' + esc(c.dem ? "Demande d'accès : " + c.nom : majus(c.nom) + (c.eleve ? " (groupe d'élèves)" : "") + " · " + c.n + " livre" + (c.n > 1 ? "s" : "") + " · " + (c.vu === undefined ? "" : "vu " + ilYa(c.vu))) + '">'
          + (c.dem ? '<span class="cp-av dem">' + esc(initiales(c.nom)) + '</span>' : avatar(c)) + (c.dem ? '<em class="pt"></em>' : recent(c) ? '<em class="vu"></em>' : '')
          + '<small>' + esc(c.eleve ? c.nom : prenom(c.nom)) + (c.dem ? ' · demande' : c.chef ? ' · chef' : '') + '</small></button>'; }).join("")
      + (reste ? (() => { const [x, y] = pos(vus.length); return '<button type="button" class="cp-n" style="left:' + x + '%;top:' + y + '%;--i:' + vus.length + '" data-cpo="tous"><span class="cp-av plus">+' + reste + '</span><small>autres</small></button>'; })() : '');
    o.classList.toggle("ad-anime", !!anime);
    o.querySelectorAll("[data-cid]").forEach(b => b.onclick = () => { const id = b.dataset.cid; if (b.classList.contains("dem")) return ouvrir("dem", z.parentNode); allerFiche(z.parentNode, id); });
    o.querySelectorAll("[data-cpo]").forEach(b => b.onclick = () => ouvrir(b.dataset.cpo, z.parentNode));
  }
  function phrase(z){ const p = z.querySelector("#cpPh"); if (!p) return; const { C, livres } = donnees(), nG = C.filter(c => c.eleve).length, n = DEM ? DEM.length : null;
    p.textContent = (nG ? "et " + pl(nG, "groupe") + " d'élèves. " : "Aucun groupe d'élèves pour l'instant. ") + pl(livres.length, "livre protégé", "livres protégés") + ". "
      + (n === null ? "" : n ? (n > 1 ? n + " demandes attendent" : "1 demande attend") + " ta réponse." : "Aucune demande en attente."); }
  function demandesPoser(z, anime){
    phrase(z); const n = DEM ? DEM.length : null, t = z.querySelector("#cpT1"), c = z.querySelector("#cpDem"), a = z.querySelector("#cpAct");
    if (n === null) return;
    const illisible = !n && window.mpBoite && mpBoite.sansCle && mpBoite.sansCle();   /* demandes réservées à la clé d'approbation de l'administrateur */
    if (illisible){ if (t) t.textContent = "?"; if (c) c.querySelector(".tx>span").textContent = "Illisibles sur cet appareil"; const p = z.querySelector("#cpPh"); if (p) p.textContent = p.textContent.replace("Aucune demande en attente.", "Demandes illisibles sur cet appareil."); return; }
    if (t){ if (anime) rouler(t, n); else t.textContent = n; t.parentNode.classList.toggle("chaud", n > 0); }
    if (c){ c.querySelector(".tx>span").textContent = n ? DEM.slice(0, 2).map(d => prenom(d.nom) + " (" + ((d.prog || []).map(court).join(", ") || "nouveau mot de passe") + ")").join(", ") + (n > 2 ? " et " + (n - 2) + " autre" + (n > 3 ? "s" : "") : "") : "Aucune demande en attente"; c.classList.toggle("chaud", n > 0); }
    if (a){ a.firstChild.textContent = n ? "Voir les demandes" : "Inviter un enseignant"; }
  }
  /* dernières visites : COFFRE.vu répond compte par compte (js/acces.js) */
  function visitesPoser(z, total, essai){
    if (!z.isConnected) return; const { C } = donnees(), A2 = C.filter(c => !c.admin), connus = A2.filter(c => c.vu !== undefined), n = A2.filter(c => c.vu && Date.now() - c.vu < 7 * 864e5).length;
    const t = z.querySelector("#cpT2"); if (t) t.textContent = connus.length < A2.length && essai < 20 ? "…" : n + "/" + A2.length;
    if (connus.length < A2.length && essai < 20) return setTimeout(() => visitesPoser(z, total, essai + 1), 400);
    const s = z.querySelector("#cpVis .tx>span"); if (s) s.textContent = n ? pl(n, "compte") + " venu" + (n > 1 ? "s" : "") + " cette semaine" : "Personne cette semaine";
    z.querySelectorAll(".cp-n[data-cid]").forEach(b => { const c = A2.find(x => x.id === b.dataset.cid); if (c && c.vu && Date.now() - c.vu < 7 * 864e5 && !b.querySelector("em")) b.querySelector(".cp-av").insertAdjacentHTML("afterend", '<em class="vu"></em>'); });
  }

  function allerFiche(pane, id){
    const s = pane.querySelector('[data-vu="' + CSS.escape(id) + '"]'), f = s && s.closest(".acces-fiche"); if (!f) return;
    const q = document.getElementById("gQ"); if (f.hidden && q){ q.value = ""; q.dispatchEvent(new Event("input")); }
    const d = f.querySelector("details[data-fiche]"); if (d && !d.open) d.open = true;
    f.scrollIntoView({ block:"center", behavior:"smooth" }); f.classList.remove("cp-flash"); void f.offsetWidth; f.classList.add("cp-flash");
  }
  const defiler = (el, bloc) => { if (!el) return; el.scrollIntoView({ block:bloc || "start", behavior:"smooth" }); el.classList.remove("cp-flash"); void el.offsetWidth; el.classList.add("cp-flash"); };
  function ouvrir(go, pane){
    const aller = k => A().aller && A().aller(k);
    if (go === "tous") return defiler(pane.querySelector(".cp-sep"));
    if (go === "dem") return defiler((document.getElementById("gBoite") || {}).parentNode, "center");
    if (go === "inv") return defiler((document.getElementById("gInv") || {}).closest && document.getElementById("gInv").closest(".acces-sec"), "center");
    if (go === "vis") return window.ADMIN_PLUS && ADMIN_PLUS.tiroir("Visites et livres", visites, true);
    aller(go);
  }
  /* Tiroir « Visites et livres » : chaque compte, sa dernière visite et ses livres (barres qui s'allongent) */
  function visites(el){
    const { C, livres } = donnees(), T = livres.length || 1, L = C.filter(c => !c.admin).sort((a, b) => (b.vu || 0) - (a.vu || 0) || String(a.nom).localeCompare(String(b.nom), "fr"));
    const cl = d => !d ? "jamais" : Date.now() - d < 8 * 864e5 ? "recent" : Date.now() - d < 31 * 864e5 ? "moyen" : "vieux";
    el.innerHTML = '<p class="sous">Dernière visite sur Métier+ et nombre de livres protégés ouverts à chaque compte (sur ' + livres.length + '). Touche un compte pour aller à sa fiche.</p>'
      + '<div class="cp-vl ad-anime">' + (L.length ? L.map((c, i) => '<button type="button" class="cp-vli" data-cid="' + esc(c.id) + '" style="--i:' + i + '">' + avatar(c) + '<span class="tx"><b>' + esc(c.eleve ? c.nom : majus(c.nom)) + (c.eleve ? ' <em class="cp-tag g">groupe</em>' : '') + (c.chef ? ' <em class="cp-tag">chef</em>' : '') + '</b>'
        + '<span class="vu ' + cl(c.vu) + '"><i></i>' + (c.vu === undefined ? "visite inconnue" : c.vu ? "vu " + ilYa(c.vu) : "jamais venu") + '</span></span>'
        + '<span class="cp-bar"><i style="--w:' + (c.n / T * 100).toFixed(1) + '%"></i></span><span class="cp-nb"><b>' + c.n + '</b>/' + livres.length + '</span></button>').join("") : '<p class="sous">Aucun autre compte.</p>') + '</div>';
    el.querySelectorAll("[data-cid]").forEach(b => b.onclick = () => { const id = b.dataset.cid, f = el.closest(".ad-tiroir"); if (f){ const x = f.querySelector(".ad-tf"); if (x) x.click(); }
      const pane = document.querySelector('.acces-pane[data-pane="profs"]'); if (pane) setTimeout(() => allerFiche(pane, id), 380); });
  }

  /* ---------- Voir comme un collègue (cartes) ---------- */
  function voir(z){
    const { C, livres } = donnees(), L = C.filter(c => !c.admin).sort((a, b) => (a.eleve - b.eleve) || String(a.nom).localeCompare(String(b.nom), "fr"));
    z.innerHTML = '<div class="ap-tete"><h3>Voir comme un collègue</h3><p class="sous">La bibliothèque montre les livres ouverts et fermés de ce compte, pour l\'aider ou vérifier ses accès. Rien n\'est changé; un bandeau en haut te ramène à ton compte.</p></div>'
      + (L.length ? '<div class="cp-voir">' + L.map((c, i) => '<div class="ad-carte cp-vc ap-c" style="--i:' + (i + 1) + '">' + avatar(c, "moy") + '<div class="tx"><b>' + esc(c.eleve ? c.nom : majus(c.nom)) + '</b><span>' + esc(c.id) + (c.eleve ? " · groupe d'élèves" : "") + '</span>'
        + '<span class="pr">' + ((c.prog || []).length ? (c.prog || []).map(p => '<em>' + esc(court(p)) + '</em>').join("") : '<em class="v">Aucun programme</em>') + '</span></div>'
        + '<div class="cp-vn"><b>' + c.n + '</b><span>sur ' + livres.length + ' livres</span></div><button type="button" class="cp-vb" data-voir="' + esc(c.id) + '">' + SVG(ICO.voir) + 'Voir comme</button></div>').join("") + '</div>'
        : '<p class="sous">Aucun autre compte.</p>');
    z.querySelectorAll("[data-voir]").forEach(b => b.onclick = () => A().voirComme(b.dataset.voir));
  }

  return {
    vue, voir,
    demandes: att => { DEM = (att || []).map(d => ({ id:d.id, nom:d.nom, prog:d.prog, t:d.t })); const p = document.querySelector('.acces-pane[data-pane="profs"] .cp-vue');
      if (p){ demandesPoser(p, false); const { C } = donnees(); if (DEM.some(d => !C.some(c => c.id === d.id))) orbite(p, C.find(c => c.admin) || { nom:"", admin:true }, C.filter(c => !c.admin), false); } }
  };
})();
