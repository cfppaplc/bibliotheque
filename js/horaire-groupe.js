/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — horaire-groupe.js (29 nov.)
   « Horaire du groupe » : fenêtre ouverte depuis le menu du compte de la bibliothèque (acces.js, chargée à la demande).
   ENSEIGNANTS CONNECTÉS SEULEMENT (Jeremy, 29 nov. : « pour protéger l'horaire ») : données chiffrées horaires/groupes.chiffre.json
   (outils/horaire-outlook.py, même protection que les livres), ouvertes par ACCES.lireProtege avec la clé du compte.
   Couleurs des enseignants remplacées par reglages.json → horaireCouleurs (Administration → Site).
   Choix du groupe + filtre « Mon horaire » (garde la couleur du prof choisi, pâlit les autres, ajoute ses cours de l'autre groupe).
   Notes entre parenthèses des calendriers affichées (enseignants).
   Vue Semaine (lun–ven, AM / PM / Soir) et vue Mois. Date du jour simulable : ?jour=AAAA-MM-JJ (tests).
   window.mpHoraire = { ouvrir({ enseignant:true }), fermer() }
   29 nov. : ouvrir({ enseignant:true, dans:élément }) = horaire intégré dans une page (onglet Horaire du Centre de contrôle, magasin.html?mode=prof) :
   pas de fenêtre, pas de bouton Fermer ni de poignée; au cellulaire la page défile (aucune zone qui défile dans une autre). */
(function(){
  "use strict";
  if (window.mpHoraire) return;
  const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"], JC = ["Lun", "Mar", "Mer", "Jeu", "Ven"];
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const dt = s => new Date(s + "T12:00");
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const lundi = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); const j = (x.getDay() + 6) % 7; return plus(x, -j); };
  const heure = h => { const [a, b] = h.split(":"); return (+a) + " h" + (b !== "00" ? " " + b : ""); };
  function aujourdhui(){ const m = /[?&]jour=(\d{4}-\d{2}-\d{2})/.exec(location.search); return m ? dt(m[1]) : window.mpHoraireJour ? dt(window.mpHoraireJour) : new Date(); }

  let H = null, ST = null, OV = null, AC = null;   /* AC = lecteur des données protégées (ACCES, ou celui donné par la page : o.acces) */
  async function donnees(){
    if (!H) H = await AC.lireProtege("horaires/groupes.chiffre.json");
    let R = (typeof REGLAGES !== "undefined" && REGLAGES) || null;
    if (!R || !R.horaireCouleurs) { try { R = await (await fetch("reglages.json", { cache:"no-cache" })).json(); } catch(e){ R = null; } }
    const C = (R && R.horaireCouleurs) || {};
    for (const k in H.profs) H.profs[k].c = /^#[0-9a-f]{6}$/i.test(C[k] || "") ? C[k] : H.profs[k].couleur;
    return H; }

  const lire = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };

  function plageDe(e){ return e.de < "12:00" ? (e.a >= "15:00" ? "jour" : "am") : e.de < "17:00" ? "pm" : "soir"; }
  function duJour(g, d){ return (H.horaire[g] || []).filter(e => e.d === d); }

  /* ---------- une case ---------- */
  function cas(e, g, opt){
    const p = e.prof && H.profs[e.prof], ens = ST.ens, f = ST.prof;
    let cl = "hg-c t-" + e.type, st = "";
    if (e.type === "cours" && !p) cl += " na";
    if (p) st = ' style="--p:' + p.c + ';--pa:' + p.c + '2e"';
    if (f && f !== "tout" && e.prof !== f) cl += " pale";
    const autre = opt && opt.autre;
    const l2 = [e.code, e.local].filter(Boolean).join(" · ");
    const qui = e.type === "cours" ? (p ? esc(p.nom) : "Non assigné") : "";
    return '<div class="' + cl + '"' + st + '>'
      + (autre ? '<span class="hg-g">' + esc(H.groupes[g].nom) + '</span>' : '')
      + '<b>' + esc(e.module) + '</b>'
      + (e.examen ? '<span class="hg-ex">Examen</span>' : '')
      + (l2 ? '<span class="hg-l">' + esc(l2) + '</span>' : '')
      + '<span class="hg-h">' + heure(e.de) + ' – ' + heure(e.a) + (qui ? ' · <i class="hg-p">' + qui + '</i>' : '') + '</span>'
      + (ens && e.note ? '<span class="hg-n">' + esc(e.note) + '</span>' : '')
      + '</div>'; }

  /* ---------- vue Semaine ---------- */
  function semaine(){
    const L = lundi(ST.base), d0 = plus(L, 7 * ST.dec), auj = iso(aujourdhui()), g = ST.groupe;
    const autreG = ST.ens && ST.prof !== "tout" ? Object.keys(H.groupes).filter(x => x !== g) : [];
    const jours = [0, 1, 2, 3, 4].map(i => iso(plus(d0, i)));
    const soir = jours.some(d => duJour(g, d).concat(...autreG.map(x => duJour(x, d).filter(e => e.prof === ST.prof))).some(e => plageDe(e) === "soir"));
    const R = soir ? ["am", "pm", "soir"] : ["am", "pm"], NOM = { am:"AM", pm:"PM", soir:"Soir" };
    let h = '<div class="hg-sem' + (soir ? ' a-soir' : '') + '"><div class="hg-coin"></div>' + R.map((r, i) => '<div class="hg-rl" style="--r:' + (i + 2) + '">' + NOM[r] + '</div>').join("");
    jours.forEach((d, i) => {
      const x = dt(d), L1 = duJour(g, d), jr = L1.find(e => plageDe(e) === "jour");
      h += '<div class="hg-jt' + (d === auj ? ' auj' : '') + '" style="--c:' + (i + 2) + '"><b>' + JOURS[i] + '</b><span>' + x.getDate() + ' ' + MC[x.getMonth()] + '</span></div>';
      if (jr && (jr.type === "conge" || jr.type === "pedago")) {
        h += '<div class="hg-cel hg-off' + (d === auj ? ' auj' : '') + '" style="--c:' + (i + 2) + ';--r:2;--rs:' + R.length + '"><span class="hg-rm">Journée</span><b>' + esc(jr.module) + '</b>' + (ST.ens && jr.note ? '<span class="hg-n">' + esc(jr.note) + '</span>' : '') + '</div>'; return; }
      R.forEach((r, k) => {
        if (jr && r === "pm") return;   /* journée « autre » (Mathématiques) : une seule case sur AM et PM */
        const E = L1.filter(e => plageDe(e) === r || (plageDe(e) === "jour" && r === "am"));
        const A = autreG.flatMap(x => duJour(x, d).filter(e => e.prof === ST.prof && plageDe(e) === r).map(e => [x, e]));
        h += '<div class="hg-cel' + (d === auj ? ' auj' : '') + (jr && r !== "soir" ? ' hg-jour' : '') + (r === "soir" && !E.length && !A.length ? ' hg-sv' : '') + '" style="--c:' + (i + 2) + ';--r:' + (k + 2) + (jr && r === "am" ? ';--rs:2' : '') + '"><span class="hg-rm">' + (jr && r === "am" ? "Journée" : NOM[r]) + '</span>'
          + (E.length || A.length ? E.map(e => cas(e, g)).join("") + A.map(([x, e]) => cas(e, x, { autre:true })).join("") : '<span class="hg-vide">—</span>') + '</div>';
      });
    });
    return h + '</div>'; }

  /* ---------- vue Mois (ordinateur : bandes AM/PM; cellulaire : points de couleur) ---------- */
  function mois(){
    const a = aujourdhui(), m0 = new Date(a.getFullYear(), a.getMonth() + ST.mdec, 1, 12), g = ST.groupe, auj = iso(a), M = mobile();
    let d = lundi(m0), h = '<div class="hg-mois' + (M ? ' hg-mm' : '') + '">' + JC.map(j => '<div class="hg-mj">' + j + '</div>').join("");
    const fin = new Date(m0.getFullYear(), m0.getMonth() + 1, 0, 12);
    const attr = e => { const p = e.prof && H.profs[e.prof], pale = ST.prof !== "tout" && e.prof !== ST.prof;
      return ' class="X t-' + e.type + (e.type === "cours" && !p ? ' na' : '') + (pale ? ' pale' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : ''); };
    while (d <= fin) {
      for (let i = 0; i < 5; i++) {
        const x = plus(d, i), k = iso(x), hors = x.getMonth() !== m0.getMonth(), L1 = duJour(g, k), jr = L1.find(e => plageDe(e) === "jour");
        const off = jr && (jr.type === "conge" || jr.type === "pedago");
        const bande = r => { const e = L1.find(y => plageDe(y) === r) || (jr && !off ? jr : null); if (!e) return '<i class="hg-b vide"></i>';
          return '<i' + attr(e).replace("X", "hg-b") + '>' + esc(court(e.module)) + '</i>'; };
        let corps;
        if (M) corps = off ? '<span class="hg-mo">' + esc(jr.module.slice(0, 5)) + '.</span>'
          : '<span class="hg-dots">' + L1.filter(e => e.type !== "libre").map(e => '<i' + attr(e).replace("X", "hg-dot" + (e.soir ? " soir" : "")) + '></i>').join("") + '</span>';
        else corps = off ? '<span class="hg-mo">' + esc(jr.module) + '</span>' : bande("am") + bande("pm");
        h += '<button class="hg-md' + (hors ? ' hors' : '') + (k === auj ? ' auj' : '') + (M && k === ST.jour ? ' on' : '') + (off ? ' off' : '') + '" data-jour="' + k + '"><span class="hg-mn">' + x.getDate() + (!M && L1.some(e => plageDe(e) === "soir") ? '<i class="hg-pt" title="Cours du soir"></i>' : '') + '</span>' + corps + '</button>'; }
      d = plus(d, 7); }
    return h + '</div><p class="hg-leg">' + (M ? 'Un point par période, à la couleur de l\'enseignant (contour = cours du soir). Touche un jour pour l\'ouvrir.' : '<i class="hg-pt"></i> Cours du soir · Touche un jour pour voir sa semaine.') + '</p>'; }
  const court = t => { const m = String(t).split(/\s+/); return m[0].length > 11 ? m[0].slice(0, 10) + "." : m[0]; };

  /* ---------- cellulaire (≤ 760 px) : vue Jour (bandeau des 5 jours + cartes), glisser = jour suivant / précédent ---------- */
  const mobile = () => matchMedia("(max-width:760px)").matches;
  const NOMP = { am:"Avant-midi", pm:"Après-midi", soir:"Soir", jour:"Journée" };
  function jourInit(){ const a = aujourdhui(), j = a.getDay(); return iso(j === 6 ? plus(a, 2) : j === 0 ? plus(a, 1) : a); }
  function carteM(e, g, autre){
    const p = e.prof && H.profs[e.prof], f = ST.prof, l2 = [e.code, e.local && "Local " + e.local].filter(Boolean).join(" · ");
    let cl = "hg-k t-" + e.type + (e.type === "cours" && !p ? " na" : "") + (f !== "tout" && e.prof !== f ? " pale" : "");
    return '<div class="' + cl + '"' + (p ? ' style="--p:' + p.c + ';--pa:' + p.c + '24"' : '') + '>'
      + '<div class="hg-kh"><b>' + heure(e.de) + ' – ' + heure(e.a) + '</b><span>' + NOMP[plageDe(e)] + '</span>' + (autre ? '<span class="hg-g">' + esc(H.groupes[g].nom) + '</span>' : '') + '</div>'
      + '<div class="hg-km">' + esc(e.module) + (e.examen ? ' <span class="hg-ex">Examen</span>' : '') + '</div>'
      + (l2 ? '<div class="hg-kl">' + esc(l2) + '</div>' : '')
      + (e.type === "cours" ? '<div class="hg-kq"><i></i>' + (p ? esc(p.nom) : 'Non assigné') + '</div>' : '')
      + (e.note ? '<div class="hg-n">' + esc(e.note) + '</div>' : '') + '</div>'; }
  function jourM(){
    const d = ST.jour, x = dt(d), g = ST.groupe, L1 = duJour(g, d), jr = L1.find(e => plageDe(e) === "jour");
    const A = ST.prof !== "tout" ? Object.keys(H.groupes).filter(k => k !== g).flatMap(k => duJour(k, d).filter(e => e.prof === ST.prof).map(e => [k, e])) : [];
    let h = '<div class="hg-jour"><h3>' + JOURS[(x.getDay() + 6) % 7] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()] + (d === iso(aujourdhui()) ? ' <span class="hg-tag">Aujourd\'hui</span>' : '') + '</h3>';
    if (jr && (jr.type === "conge" || jr.type === "pedago")) h += '<div class="hg-k hg-koff"><div class="hg-km">' + esc(jr.module) + '</div><div class="hg-kl">Aucun cours cette journée.</div>' + (jr.note ? '<div class="hg-n">' + esc(jr.note) + '</div>' : '') + '</div>';
    else { const T = L1.map(e => [g, e]).concat(A).sort((a, b) => a[1].de.localeCompare(b[1].de));
      h += T.length ? T.map(([k, e]) => carteM(e, k, k !== g)).join("") : '<p class="hg-rien">Aucun cours ce jour-là.</p>'; }
    return h + '</div>'; }
  function bandeM(){
    const L = lundi(dt(ST.jour)), auj = iso(aujourdhui());
    return [0, 1, 2, 3, 4].map(i => { const x = plus(L, i), k = iso(x), E = duJour(ST.groupe, k), off = E.some(e => e.type === "conge" || e.type === "pedago");
      return '<button data-mj="' + k + '" class="' + (k === ST.jour ? 'on' : '') + (k === auj ? ' auj' : '') + (off ? ' off' : '') + '" aria-label="' + JOURS[i] + ' ' + x.getDate() + '"><span>' + JC[i] + '</span><b>' + x.getDate() + '</b><em>'
        + (off ? '' : E.filter(e => e.type !== "libre").slice(0, 4).map(e => { const p = e.prof && H.profs[e.prof]; return '<i class="t-' + e.type + (e.type === "cours" && !p ? ' na' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : '') + '></i>'; }).join("")) + '</em></button>'; }).join(""); }
  function bougerJour(s){   /* glisser : jour suivant / précédent; aux bouts, semaine suivante / précédente */
    const x = dt(ST.jour), j = (x.getDay() + 6) % 7;
    ST.jour = iso(j + s > 4 ? plus(x, 7 - j) : j + s < 0 ? plus(x, -j - 3) : plus(x, s)); dessiner(s, (j + s > 4 || j + s < 0)); }

  function glisser(Z, html, sens){
    if (sens && Z.firstElementChild && Z.animate) {
      const v = Z.firstElementChild;
      try { v.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"translateX(" + (-28 * sens) + "px)" }], { duration:130, easing:"ease-in", fill:"forwards" }).onfinish = () => {
        Z.innerHTML = html; const n = Z.firstElementChild; if (n && n.animate) n.animate([{ opacity:0, transform:"translateX(" + (36 * sens) + "px)" }, { opacity:1, transform:"none" }], { duration:300, easing:"cubic-bezier(.16,1,.3,1)" }); }; return; } catch(e){} }
    Z.innerHTML = html; }

  /* ---------- fenêtre ---------- */
  function titreNav(){
    if (ST.vue === "mois") { const a = aujourdhui(), m0 = new Date(a.getFullYear(), a.getMonth() + ST.mdec, 1);
      return [ST.mdec === 0 ? "Ce mois-ci" : ST.mdec === 1 ? "Mois prochain" : MOIS[m0.getMonth()].replace(/^./, c => c.toUpperCase()), MOIS[m0.getMonth()] + " " + m0.getFullYear()]; }
    const d0 = plus(lundi(ST.base), 7 * ST.dec), d4 = plus(d0, 4);
    return [ST.dec === 0 ? "Cette semaine" : ST.dec === 1 ? "Semaine prochaine" : ST.dec === -1 ? "Semaine passée" : "Semaine du " + d0.getDate() + " " + MC[d0.getMonth()],
      d0.getDate() + " " + MC[d0.getMonth()] + " – " + d4.getDate() + " " + MC[d4.getMonth()] + " " + d4.getFullYear()]; }

  function dessiner(sens, semaineChange){
    const B = OV.querySelector(".hg-box"), M = B.classList.contains("hg-m"), G = Object.keys(H.groupes);
    if (M && ST.vue === "semaine") ST.dec = Math.round((lundi(dt(ST.jour)) - ST.base) / (7 * 864e5));
    const [t1, t2] = titreNav();
    B.querySelector(".hg-sous").textContent = H.groupes[ST.groupe].nom + " · " + ST.groupe;
    B.querySelector(".hg-nt b").textContent = t1; B.querySelector(".hg-nt span").textContent = t2;
    B.querySelectorAll("[data-vue]").forEach(b => b.classList.toggle("on", b.dataset.vue === ST.vue));
    B.querySelector(".hg-grp").innerHTML = G.map(k => '<button class="' + (k === ST.groupe ? 'on' : '') + '" data-grp="' + k + '">' + esc(H.groupes[k].nom) + '</button>').join("");
    B.querySelector(".hg-flt").innerHTML = [["tout", M ? "Tous" : "Tout le groupe"]].concat(Object.entries(H.profs).map(([k, p]) => [k, p.nom])).map(([k, n]) =>
      '<button class="' + (k === ST.prof ? 'on' : '') + '" data-prof="' + k + '"' + (k !== "tout" ? ' style="--p:' + H.profs[k].c + '"' : '') + '>' + (k !== "tout" ? '<i></i>' : '') + esc(n) + '</button>').join("");
    if (M) {
      const S = B.querySelector(".hg-strip"); S.hidden = ST.vue !== "semaine";
      if (ST.vue === "semaine") { if (semaineChange && S.animate) { S.innerHTML = bandeM(); S.animate([{ opacity:0, transform:"translateX(" + (30 * sens) + "px)" }, { opacity:1, transform:"none" }], { duration:280, easing:"cubic-bezier(.16,1,.3,1)" }); } else S.innerHTML = bandeM(); }
      const Z = B.querySelector(".hg-mliste"); glisser(Z, ST.vue === "mois" ? mois() : jourM(), sens); if (!sens) Z.scrollTop = 0;
      return; }
    glisser(B.querySelector(".hg-zone"), ST.vue === "mois" ? mois() : semaine(), sens); }

  function construire(){
    const M = mobile(), pied = '<p class="hg-pied">Mis à jour le ' + dt(H.maj).getDate() + ' ' + MOIS[dt(H.maj).getMonth()] + ' ' + dt(H.maj).getFullYear() + '. Source : ' + esc(H.source) + '.</p>';
    const nav = '<div class="hg-nav"><button class="hg-fl" data-dir="-1" aria-label="Précédent">‹</button><div class="hg-nt"><b></b><span></span></div><button class="hg-fl" data-dir="1" aria-label="Suivant">›</button></div>';
    const seg = '<div class="hg-seg"><button data-vue="semaine">' + (M ? 'Jour' : 'Semaine') + '</button><button data-vue="mois">Mois</button></div>';
    OV.innerHTML = M
      ? '<div class="hg-box hg-m"><div class="hg-mh"><div class="hg-tire"><div class="hg-poi" aria-hidden="true"></div><div class="hg-tete"><div><h2>Horaire du groupe</h2><p class="hg-sous"></p></div><button class="hg-x" aria-label="Fermer">✕</button></div></div>'
        + '<div class="hg-barre">' + seg + '<button class="hg-ici">Aujourd\'hui</button></div>'
        + '<div class="hg-chips" role="group" aria-label="Groupe et enseignant"><div class="hg-seg hg-grp"></div><div class="hg-flt"></div></div>'
        + nav + '<div class="hg-strip"></div></div><div class="hg-mliste"></div></div>'
      : '<div class="hg-box"><div class="hg-tete"><div><h2>Horaire du groupe</h2><p class="hg-sous"></p></div><button class="hg-x" aria-label="Fermer">✕</button></div>'
        + '<div class="hg-barre">' + seg + nav + '<button class="hg-ici">Aujourd\'hui</button></div>'
        + '<div class="hg-ens"><div class="hg-seg hg-grp"></div><div class="hg-flt" role="group" aria-label="Mon horaire"></div></div>'
        + '<div class="hg-zone"></div>' + pied + '</div>';
    if (M) gestes(); }
  const dans = () => !!(OV && OV.classList.contains("hg-dans"));

  function gestes(){   /* cellulaire : glisser la liste (jour) et tirer la poignée vers le bas (fermer) */
    const B = OV.querySelector(".hg-box"), Z = B.querySelector(".hg-mliste"), T = B.querySelector(".hg-tire");
    let g = null;
    Z.addEventListener("pointerdown", e => { if (ST.vue !== "semaine" || e.pointerType === "mouse" && e.button) return; g = { x:e.clientX, y:e.clientY, h:false }; });
    Z.addEventListener("pointermove", e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.h) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) > 12) g.h = true; else return; }
      const c = Z.firstElementChild; if (c) { c.style.transform = "translateX(" + dx * .5 + "px)"; c.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / 400)); } });
    const fin = e => { if (!g) return; const dx = e.clientX - g.x, h = g.h; g = null; const c = Z.firstElementChild; if (!h || !c) return;
      if (Math.abs(dx) > 60) { c.style.transform = ""; c.style.opacity = ""; bougerJour(dx < 0 ? 1 : -1); }
      else if (c.animate) { const t0 = c.style.transform; c.style.transform = ""; c.style.opacity = ""; c.animate([{ transform:t0 }, { transform:"none" }], { duration:220, easing:"cubic-bezier(.16,1,.3,1)" }); } };
    Z.addEventListener("pointerup", fin); Z.addEventListener("pointercancel", () => { g = null; const c = Z.firstElementChild; if (c) { c.style.transform = ""; c.style.opacity = ""; } });
    let t = null;
    T.addEventListener("pointerdown", e => { if (e.target.closest(".hg-x") || dans()) return; t = { y:e.clientY }; try { T.setPointerCapture(e.pointerId); } catch(x){} B.style.transition = "none"; });
    T.addEventListener("pointermove", e => { if (!t) return; const dy = Math.max(0, e.clientY - t.y); B.style.transform = "translateY(" + dy + "px)"; t.dy = dy; });
    const tf = () => { if (!t) return; const dy = t.dy || 0; t = null; B.style.transition = ""; if (dy > 110) { B.dataset.tire = "1"; B.style.transform = "translateY(100%)"; fermer(); } else B.style.transform = ""; };
    T.addEventListener("pointerup", tf); T.addEventListener("pointercancel", tf); }

  async function ouvrir(o){
    o = o || {}; AC = o.acces || window.ACCES; if (!o.enseignant || !AC || !AC.session || AC.eleve) return false;
    await donnees();
    const G = Object.keys(H.groupes);
    let g = o.groupe && H.groupes[o.groupe] ? o.groupe : null;
    if (!g) g = H.groupes[lire("hgGroupe")] ? lire("hgGroupe") : G[0];
    if (!g) return false;
    const a = aujourdhui(), we = a.getDay() === 0 || a.getDay() === 6;
    ST = { groupe:g, ens:true, prof:H.profs[lire("hgProf")] ? lire("hgProf") : "tout", vue:"semaine", base:we ? plus(lundi(a), 7) : lundi(a), dec:0, mdec:0, jour:jourInit() };
    fermer(true);
    OV = document.createElement("div"); OV.id = "hgOv"; OV.setAttribute("aria-label", "Horaire du groupe");
    if (o.dans) { OV.className = "hg-dans"; o.dans.appendChild(OV); }
    else { OV.setAttribute("role", "dialog"); OV.setAttribute("aria-modal", "true"); document.body.appendChild(OV); }
    construire();
    if (!o.dans) try { document.documentElement.classList.add("hg-ouvert"); } catch(e){}
    dessiner(); requestAnimationFrame(() => requestAnimationFrame(() => OV && OV.classList.add("vu")));
    OV.addEventListener("click", e => {
      const t = e.target, M = mobile();
      if (!dans() && (t === OV || t.closest(".hg-x"))) { fermer(); return; }
      const v = t.closest("[data-vue]"); if (v && v.dataset.vue !== ST.vue) { ST.vue = v.dataset.vue; if (ST.vue === "mois" && M) { const x = dt(ST.jour), a2 = aujourdhui(); ST.mdec = (x.getFullYear() - a2.getFullYear()) * 12 + x.getMonth() - a2.getMonth(); } dessiner(ST.vue === "mois" ? 1 : -1); return; }
      const f = t.closest("[data-dir]"); if (f) { const s = +f.dataset.dir; if (ST.vue === "mois") ST.mdec += s; else if (M) ST.jour = iso(plus(dt(ST.jour), 7 * s)); else ST.dec += s; dessiner(s, true); return; }
      if (t.closest(".hg-ici")) { const s = ST.vue === "mois" ? -Math.sign(ST.mdec) : M ? (ST.jour > jourInit() ? -1 : 1) : -Math.sign(ST.dec); ST.dec = 0; ST.mdec = 0; ST.jour = jourInit(); dessiner(s || 0, true); return; }
      const mj = t.closest("[data-mj]"); if (mj) { const s = mj.dataset.mj > ST.jour ? 1 : -1; if (mj.dataset.mj !== ST.jour) { ST.jour = mj.dataset.mj; dessiner(s); } return; }
      const j = t.closest("[data-jour]"); if (j) { ST.vue = "semaine"; ST.jour = j.dataset.jour; ST.dec = Math.round((lundi(dt(j.dataset.jour)) - ST.base) / (7 * 864e5)); dessiner(-1, true); return; }
      const gr = t.closest("[data-grp]"); if (gr) { ST.groupe = gr.dataset.grp; ecrire("hgGroupe", ST.groupe); dessiner(); return; }
      const p = t.closest("[data-prof]"); if (p) { ST.prof = p.dataset.prof; ecrire("hgProf", ST.prof); dessiner(); return; }
    });
    OV._k = e => { if (dans() && (!OV.offsetParent || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || ""))) return;   /* onglet caché ou saisie en cours */
      if (e.key === "Escape") { if (!dans()) fermer(); } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const s = e.key === "ArrowRight" ? 1 : -1; if (mobile() && ST.vue === "semaine") bougerJour(s); else { const b = OV.querySelector('[data-dir="' + s + '"]'); b && b.click(); } } };
    OV._r = () => { if (!OV) return; const M = OV.querySelector(".hg-box").classList.contains("hg-m"); if (M !== mobile()) { construire(); OV.classList.add("vu"); dessiner(); } };
    document.addEventListener("keydown", OV._k); addEventListener("resize", OV._r);
    if (!o.dans) setTimeout(() => { const x = OV && OV.querySelector(".hg-x"); x && x.focus({ preventScroll:true }); }, 50);
    return true; }

  function fermer(tout){
    const o = OV; if (!o) return; OV = null; document.removeEventListener("keydown", o._k); removeEventListener("resize", o._r);
    document.documentElement.classList.remove("hg-ouvert");
    if (tout || o.classList.contains("hg-dans")) { o.remove(); return; }
    const B = o.querySelector(".hg-box"); if (B && !B.dataset.tire) B.style.transform = "";
    o.classList.remove("vu"); o.classList.add("sort"); setTimeout(() => o.remove(), 300); }

  window.mpHoraire = { ouvrir, fermer:() => fermer(), get etat(){ return ST; } };
})();
