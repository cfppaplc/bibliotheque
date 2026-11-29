/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — premium.js (28 nov.)
   Petites animations communes (avec css/premium.css). Sans dépendance.
   window.mpPremium = {
     succes(el)        : crochet dessiné au début de l'élément (ex. un toast)
     succes({...})     : grand crochet au centre de l'écran, disparaît seul ({ duree: ms })
     rouler(el, v, o)  : nombre qui roule de l'ancienne valeur à v (o.de, o.avant, o.apres)
     ouvrir(el)        : animation d'ouverture d'un volet (rapide puis lent)
     29 nov. : entrer(el), sortir(el) → promesse, flip(cont, sel, cle, faire), fermer(el, fin), bascule(el, on), pilule(sp, x, w, saut)
     + automatiques : enfoncement tenu / soulèvement, <details> qui se referme, grand titre qui rétrécit, compteurs suivis qui roulent
   }
   Jamais utilisé dans les livres ni dans leur lecteur. */
(function(){
  "use strict";
  if (window.mpPremium) return;
  const calme = () => false;   /* 28 nov. (Jeremy) : animations gardées même si « effets d'animation » est coupé dans Windows (petites et courtes) */
  /* iPhone / iPad : :active ne s'applique au toucher que s'il y a un écouteur touchstart */
  try { document.addEventListener("touchstart", () => {}, { passive:true }); } catch(e){}

  const NS = "http://www.w3.org/2000/svg";
  function crochet(){
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 52 52"); s.setAttribute("class", "mp-ok"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<path class="mp-c" pathLength="1" d="M26 4a22 22 0 1 1 0 44a22 22 0 1 1 0-44"/><path class="mp-k" pathLength="1" d="M15.5 27l7 7 14-15"/>';
    return s; }

  function succes(x){
    if (x && x.nodeType === 1) { const v = x.querySelector(":scope > .mp-ok"); if (v) v.remove(); const s = crochet(); x.insertBefore(s, x.firstChild); return s; }
    const o = x || {}, d = document.createElement("div"); d.className = "mp-succes"; d.setAttribute("aria-hidden", "true"); d.appendChild(crochet());
    document.querySelectorAll(".mp-succes").forEach(y => y.remove()); document.body.appendChild(d);
    const t = o.duree || 1000; setTimeout(() => { d.classList.add("fin"); setTimeout(() => d.remove(), 320); }, calme() ? t + 300 : t);
    return d; }

  const num = t => { const m = String(t == null ? "" : t).replace(/\s/g, "").match(/-?\d+/); return m ? +m[0] : null; };
  function rouler(el, v, o){
    if (!el) return; o = o || {};
    const av = o.avant || "", ap = o.apres || "", neuf = String(v);
    let de = o.de != null ? o.de : el.dataset.mpV != null ? el.dataset.mpV : num(el.textContent);
    de = de == null ? "" : String(de); el.dataset.mpV = neuf;
    clearTimeout(el._mpT);
    if (de === neuf || calme() || !/^-?\d+$/.test(neuf)) { el.textContent = av + neuf + ap; return; }
    /* chiffres alignés à droite : unités avec unités; décalage de 100 ms de gauche à droite */
    const n = Math.max(de.length, neuf.length), A = de.padStart(n, " "), B = neuf.padStart(n, " ");
    const bas = +neuf < +de; let k = 0, h = "";
    for (let i = 0; i < n; i++) {
      const a = A[i], b = B[i];
      if (a === b) { h += b === " " ? "" : `<span class="mp-rc"><i class="mp-rn">${b}</i></span>`; continue; }
      if (b === " ") continue;
      h += `<span class="mp-rc"><i class="mp-rn" style="animation-delay:${k * 100}ms">${b}</i>${a !== " " ? `<i class="mp-rv" aria-hidden="true" data-c="${a}" style="animation-delay:${k * 100}ms"></i>` : ""}</span>`; k++; }
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
    el.innerHTML = esc(av) + `<span class="mp-roule${bas ? " bas" : ""}" aria-label="${neuf}">${h}</span>` + esc(ap);
    const r = el.querySelector(".mp-roule"); void r.offsetWidth; r.classList.add("go");
    el._mpT = setTimeout(() => { if (el.dataset.mpV === neuf) el.textContent = av + neuf + ap; }, 400 + k * 100); }

  function ouvrir(el){
    if (!el || calme()) return; el.classList.remove("mp-ouvre"); void el.offsetWidth; el.classList.add("mp-ouvre");
    clearTimeout(el._mpO); el._mpO = setTimeout(() => el.classList.remove("mp-ouvre"), 420); }

  /* <details> : animation seulement quand la personne l'ouvre (pas à chaque mise à jour de la page) */
  document.addEventListener("toggle", e => { const d = e.target; if (d && d.tagName === "DETAILS" && d.open && !d.closest("#reader")) ouvrir(d); }, true);

  /* 28 nov. (Jeremy : « regarde à nouveau la vidéo » : « Sink, then spring ») — 29 nov. : enfoncement tenu, soulèvement au relâchement.
     Au toucher, le bouton (92 %) ou la carte (96 %) s'enfonce et RESTE enfoncé tant que le doigt est posé (appui long);
     au relâchement il remonte avec un petit dépassement (105 % / 103 %). Un clic très court montre quand même l'enfoncement (110 ms au moins).
     Glisser pour défiler (pointercancel) : retour simple, sans rebond. Propriété « scale » : ne brise pas les transform existants. */
  const PRESSE = "button,.btn,.primary,.sbtn,.adm-btn,[role=button],a.btn";
  const CARTE = ".mcg-cv,.mch-t,.mc-carte:is(a,button,[role=button]),.lb-c,.lb-t,.am-carte,.ss-c[data-ouvre],[data-ouvre].mc-carte";
  const H = document.documentElement;
  const leger = () => !!(document.body && document.body.classList.contains("leger")) || H.classList.contains("leger");
  function relacher(b, rebond){
    const a = b._mpA; if (!a) return; b._mpA = null;
    let de = "1"; try { de = getComputedStyle(b).scale; if (!de || de === "none") de = "1"; } catch(e){}
    const carte = b._mpC, haut = rebond ? (carte ? 1.03 : 1.05) : 1;
    try { b.animate(rebond ? [{ scale:de }, { scale:String(haut), offset:.45 }, { scale:carte ? "1" : ".99", offset:.78 }, { scale:"1" }] : [{ scale:de }, { scale:"1" }],
      { duration:rebond ? 420 : 200, easing:"ease-out" }); } catch(e){}
    a.cancel(); }
  document.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    const t = e.target.closest && e.target, b = t && (t.closest(CARTE) || t.closest(PRESSE));
    if (!b || b.disabled || b.closest("#reader,#tb,.livre,.pl-bar,#planOv .pl-tools") || !b.animate) return;
    if (b._mpA) b._mpA.cancel();
    const carte = b.matches(CARTE), t0 = performance.now();
    b._mpC = carte;
    try { b._mpA = b.animate([{ scale:"1" }, { scale:carte ? ".96" : ".92" }], { duration:carte ? 240 : 110, easing:"cubic-bezier(.3,0,.5,1)", fill:"forwards" }); } catch(err){ return; }
    const fin = ev => { removeEventListener("pointerup", fin, true); removeEventListener("pointercancel", fin, true);
      const rebond = ev.type === "pointerup", reste = Math.max(0, 110 - (performance.now() - t0));
      setTimeout(() => relacher(b, rebond), reste); };
    addEventListener("pointerup", fin, true); addEventListener("pointercancel", fin, true);
  }, { passive:true, capture:true });

  /* 28 nov. : une image (ou un point) vole d'un élément vers une cible (ex. la photo du raccord → la barre du panier), puis la cible rebondit */
  function voler(de, vers){
    if (!de || !vers || !document.body.animate) return;
    const a = de.getBoundingClientRect(), c = vers.getBoundingClientRect(); if (!a.width || !c.width) return;
    const t = Math.min(a.width, a.height, 90), d = document.createElement("div");
    d.className = "mp-vole"; d.style.cssText = `left:${a.left + a.width / 2 - t / 2}px;top:${a.top + a.height / 2 - t / 2}px;width:${t}px;height:${t}px`;
    const img = de.tagName === "IMG" ? de : de.querySelector && de.querySelector("img"); if (img && img.src) d.style.backgroundImage = `url("${img.src.replace(/"/g, "%22")}")`;
    document.body.appendChild(d);
    const dx = c.left + Math.min(c.width / 2, 60) - (a.left + a.width / 2), dy = c.top + c.height / 2 - (a.top + a.height / 2);
    const an = d.animate([
      { transform:"translate(0,0) scale(1)", opacity:1 },
      { transform:`translate(${dx * .45}px,${dy * .45 - 70}px) scale(.75)`, opacity:1, offset:.45 },
      { transform:`translate(${dx}px,${dy}px) scale(.22)`, opacity:.2 }], { duration:620, easing:"cubic-bezier(.5,0,.25,1)" });
    an.onfinish = () => { d.remove(); try { vers.animate([{ scale:"1" }, { scale:"1.06", offset:.4 }, { scale:".98", offset:.75 }, { scale:"1" }], { duration:380, easing:"ease-out" }); } catch(e){} };
  }


  /* ===== 29 nov. (Jeremy : « toute action et son inverse doivent être animées », vidéo iOS) =====
     Tout en transform / opacity, jamais dans les livres ni dans le lecteur. Version allégée (TNI) : plus court. */
  const SORTIE = "cubic-bezier(.16,1,.3,1)", RESSORT = "cubic-bezier(.34,1.56,.64,1)";
  const dur = ms => leger() ? Math.round(ms * .6) : ms;

  /* entrée en ressort (un élément qui arrive) */
  function entrer(el, delai){
    if (!el || !el.animate) return;
    try { el.animate([{ opacity:0, transform:"scale(.92)" }, { opacity:1, transform:"scale(1.02)", offset:.6 }, { opacity:1, transform:"none" }],
      { duration:dur(380), delay:delai || 0, easing:"ease-out", fill:"backwards" }); } catch(e){} }
  /* sortie : fondu + rétrécissement; la promesse se résout à la fin (l'appelant retire l'élément ou change l'état) */
  function sortir(el){
    return new Promise(ok => { if (!el || !el.animate || !el.isConnected){ ok(); return; }
      try { const a = el.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"scale(.94)" }], { duration:dur(200), easing:"ease-in", fill:"forwards" });
        a.onfinish = () => ok(); a.oncancel = () => ok(); setTimeout(ok, 400); } catch(e){ ok(); } }); }
  /* copie fantôme d'un élément disparu d'une liste redessinée : il s'efface sur place */
  function fantome(el, r, cont){
    const g = el.cloneNode(true); g.removeAttribute("id"); g.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    g.setAttribute("aria-hidden", "true"); g.inert = true; g.classList.add("mp-fantome");
    Object.assign(g.style, { position:"fixed", left:r.left + "px", top:r.top + "px", width:r.width + "px", height:r.height + "px", margin:"0", zIndex:"40", pointerEvents:"none", boxSizing:"border-box", animation:"none" });
    (cont || document.body).appendChild(g);
    try { const a = g.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"scale(.9)" }], { duration:dur(240), easing:"ease-in", fill:"forwards" }); a.onfinish = () => g.remove(); } catch(e){ g.remove(); }
    setTimeout(() => g.remove(), 600); }
  /* liste redessinée (innerHTML) : ceux qui restent glissent à leur nouvelle place, les nouveaux entrent en ressort, les partis s'effacent.
     cont : conteneur qui reste; sel : éléments de la liste; cle(el) : identifiant stable; faire() : le redessin. Au-delà de 80 éléments : redessin simple. */
  function flip(cont, sel, cle, faire){ const f = avant(cont, sel, cle); faire(); f(); }
  /* même chose en deux temps : const f = avant(...); …redessin…; f(); */
  function avant(cont, sel, cle){
    if (!cont) return () => {};
    const av = new Map(); cont.querySelectorAll(sel).forEach(el => { const k = cle(el); if (k) av.set(k, { r:el.getBoundingClientRect(), el }); });
    return () => apres(cont, sel, cle, av); }
  function apres(cont, sel, cle, av){
    if (av.size > 80 || !document.body.animate) return;
    const vus = new Set(), L = [...cont.querySelectorAll(sel)]; if (L.length > 80) return;
    let n = 0;
    L.forEach(el => { const k = cle(el); if (!k) return; vus.add(k); const a = av.get(k);
      if (!a){ if (av.size) entrer(el, Math.min(n++, 6) * 40); return; }
      const r = el.getBoundingClientRect(), dx = a.r.left - r.left, dy = a.r.top - r.top;
      if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && Math.abs(dy) < innerHeight && r.width)
        try { el.animate([{ transform:`translate(${dx}px,${dy}px)` }, { transform:"none" }], { duration:dur(420), easing:SORTIE }); } catch(e){} });
    av.forEach((a, k) => { if (!vus.has(k) && a.r.width && a.r.bottom > 0 && a.r.top < innerHeight) fantome(a.el, a.r, cont); }); }
  /* un volet se referme (inverse de ouvrir) : le contenu remonte en fondu, puis fin() change l'état */
  function fermer(el, fin, sel){
    const K = el ? [...el.querySelectorAll(sel || ":scope>:not(summary):not(.h)")] : [];
    if (!K.length || !document.body.animate){ fin && fin(); return; }
    let fait = false; const go = () => { if (fait) return; fait = true; fin && fin(); };
    K.forEach((k, i) => { try { const a = k.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"translateY(-8px)" }], { duration:dur(180), easing:"ease-in", fill:"forwards" });
      if (!i) a.onfinish = () => { go(); K.forEach(x => x.getAnimations().forEach(y => y.cancel())); }; } catch(e){} });
    setTimeout(go, 320); }
  /* bouton qui bascule (Ma liste, cocher) : l'icône entre en tournant (on) ou se rétracte (off) */
  function bascule(el, on){
    if (!el || !el.animate) return; const ic = el.querySelector("svg,i,.ic") || el;
    try { ic.animate(on ? [{ transform:"scale(.3) rotate(-35deg)", opacity:0 }, { transform:"scale(1.25) rotate(6deg)", opacity:1, offset:.55 }, { transform:"none", opacity:1 }]
      : [{ transform:"scale(.55)", opacity:.3 }, { transform:"scale(1.08)", opacity:1, offset:.6 }, { transform:"none", opacity:1 }], { duration:dur(on ? 460 : 340), easing:"ease-out" }); } catch(e){} }

  /* pastille d'un sélecteur segmenté, en transform seulement (29 nov.) : deux bouts ronds + une barre étirée (scaleX).
     Plus de « width » animée : rien à recalculer pendant le glissement (TNI). sp : l'élément pastille (position absolue, left:0). */
  function pilule(sp, x, w, saut){
    if (!sp) return;
    if (!sp.classList.contains("mp-pl")){
      sp.classList.add("mp-pl"); sp.innerHTML = "<b></b>"; saut = true; }   /* couleur : --pl-c (premium.css), qui suit le thème */
    const h = sp.offsetHeight || 36;
    if (saut){ sp.classList.add("mp-pl-saut"); }
    sp.style.width = ""; sp.style.setProperty("--pl-h", h + "px");
    sp.style.setProperty("--pl-x", x + "px"); sp.style.setProperty("--pl-d", Math.max(0, w - h) + "px"); sp.style.setProperty("--pl-n", Math.max(0, w - h));
    if (saut){ void sp.offsetWidth; sp.classList.remove("mp-pl-saut"); } }

  /* <details> qui se referme : animation avant de fermer (l'ouverture est animée plus haut) */
  document.addEventListener("click", e => {
    const s = e.target.closest && e.target.closest("summary"); if (!s) return;
    const d = s.parentElement; if (!d || d.tagName !== "DETAILS" || !d.open || d.closest("#reader,#tb,.livre") || d._mpF || e.defaultPrevented) return;
    e.preventDefault(); d._mpF = true; fermer(d, () => { d.open = false; d._mpF = false; }); }, true);

  /* ===== Grand titre qui rétrécit dans la barre du haut au défilement (vidéo iOS, 29 nov.) =====
     Pages de la coquille (html.mc) : bibliothèque, Labo, Gestion d'atelier, Registre, Coffres. Le grand titre rapetisse (88 %) et s'efface
     en passant sous la barre; si la barre répète le même nom (fil d'Ariane « Métier+ › Labo »), ce nom n'y paraît qu'une fois le grand titre parti. */
  function grandTitre(){
    if (!H.classList.contains("mc")) return false;
    const barre = document.querySelector("#topbar .mc-ariane, .mp-tete .mc-ariane"); if (!barre) return false;
    const h1 = [...document.querySelectorAll("#hero.mch h1, .am-txt h1, main h1, body > h1, .lb-tete h1, h1")].find(h => !h.closest("#topbar,.mp-tete,#reader,#accesOv,.modal,[hidden]") && h.offsetHeight && parseFloat(getComputedStyle(h).fontSize) >= 28);
    if (!h1 || h1._mpT) return !!h1; h1._mpT = true;
    const nom = barre.querySelector("b"), meme = nom && nom.textContent.trim() === h1.textContent.trim();
    h1.classList.add("mp-gt"); if (meme) barre.classList.add("mp-gt-bar");
    let haut = 0, bas = 80, rq = 0, repos = 0, avant = -1;
    const mesurer = () => { const r = h1.getBoundingClientRect(), b = barre.closest("#topbar,.mp-tete").getBoundingClientRect(); haut = r.top + scrollY; bas = b.bottom; };
    const poser = () => { rq = 0; if (!h1.isConnected) return;
      const p = Math.min(1, Math.max(0, (scrollY - (haut - bas - 40)) / Math.max(40, h1.offsetHeight + 40)));
      if (p === avant) return; avant = p;
      h1.style.transform = p ? `scale(${1 - .12 * p})` : ""; h1.style.opacity = p ? String(1 - Math.max(0, (p - .3) / .7)) : "";
      if (meme) barre.classList.toggle("mp-gt-vu", p > .85); };
    mesurer(); poser();
    addEventListener("scroll", () => { if (!rq) rq = requestAnimationFrame(poser);
      if (!repos) h1.style.willChange = "transform,opacity"; clearTimeout(repos); repos = setTimeout(() => { repos = 0; h1.style.willChange = ""; }, 250); }, { passive:true });
    addEventListener("resize", () => { mesurer(); avant = -1; poser(); });
    return true; }
  /* le titre arrive après le dessin de la page (bibliothèque, Labo) : on réessaie quelques fois */
  { let k = 0; const essai = () => { if (grandTitre() || ++k > 12) return; setTimeout(essai, 400); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(essai, 300)); else setTimeout(essai, 300); }

  /* ===== Nombres qui roulent sans toucher aux pages : compteurs suivis (29 nov.) =====
     Quand le texte d'un de ces éléments change (même si la page le redessine en entier), il roule de l'ancienne valeur à la nouvelle.
     clé : identifiant stable de l'élément (il peut être remplacé par un redessin). */
  const SUIVIS = [
    ["#filtres [data-seg] em", el => "seg:" + el.parentElement.dataset.seg],   /* bibliothèque : nombres des filtres (Ma liste…) */
    [".lb-ong [data-ong] em", el => "ong:" + el.parentElement.dataset.ong],    /* Labo : nombres des onglets */
    ["#adPubN", () => "pub"],                                                  /* panneau d'administration : changements à publier */
    ["#mnCompte", () => "menage"],                                             /* accueil de classe : ménage */
    [".am-chif b", el => "am:" + [...el.closest(".am-chifs").children].indexOf(el.parentElement)] ];
  const VALS = new Map(); let suiviOcc = false;
  const lireSuivis = (racine, roule) => { for (const [sel, cle] of SUIVIS) {
      const L = racine.matches && racine.matches(sel) ? [racine] : racine.querySelectorAll ? racine.querySelectorAll(sel) : [];
      L.forEach(el => { if (el.closest(".mp-roule") || el.querySelector(".mp-roule")) return; let k; try { k = cle(el); } catch(e){ return; }
        const t = el.textContent, m = t.match(/-?\d+/); if (!m) return; const v = m[0], a = VALS.get(k); VALS.set(k, v);
        if (roule && a != null && a !== v && el.isConnected && el.offsetParent){ const i = t.indexOf(v);
          suiviOcc = true; rouler(el, v, { de:a, avant:t.slice(0, i), apres:t.slice(i + v.length) }); suiviOcc = false; } }); } };
  const suivre = () => { if (!document.body) return; lireSuivis(document.body, false);
    new MutationObserver(R => { if (suiviOcc) return; const vus = new Set();
      R.forEach(r => { const n = r.type === "characterData" ? r.target.parentElement : r.target; if (n && !vus.has(n)){ vus.add(n); lireSuivis(n, true); }
        if (r.type === "childList") r.addedNodes.forEach(a => { if (a.nodeType === 1 && !vus.has(a)){ vus.add(a); lireSuivis(a, true); } }); }); })
      .observe(document.body, { childList:true, subtree:true, characterData:true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", suivre); else suivre();

  /* ===== Onglets dont la pastille n'existait pas : elle glisse d'un onglet à l'autre (29 nov.) =====
     Sous-onglets de la barre du haut du panneau d'administration (.ad-onglets). La page n'a rien à faire : on suit la classe « on ». */
  const SEGS = [[".ad-onglets", "button.on"]];
  function segAuto(cont, actif){
    if (cont._mpSeg) return; cont._mpSeg = 1; cont.classList.add("mp-seg-auto");
    let prem = true;
    const placer = () => { if (!cont.isConnected) return;
      let sp = cont.querySelector(":scope>.mp-seg-sp");
      if (!sp){ sp = document.createElement("i"); sp.className = "mp-seg-sp"; sp.setAttribute("aria-hidden", "true"); cont.prepend(sp); prem = true; }
      const b = cont.querySelector(actif);
      if (!b || !b.offsetParent || cont.classList.contains("change")){ sp.style.opacity = "0"; prem = true; return; }
      sp.style.opacity = ""; sp.style.top = b.offsetTop + "px"; sp.style.height = b.offsetHeight + "px";
      pilule(sp, b.offsetLeft, b.offsetWidth, prem); prem = false; };
    new MutationObserver(() => requestAnimationFrame(placer)).observe(cont, { childList:true, subtree:true, attributes:true, attributeFilter:["class"] });
    addEventListener("resize", placer); requestAnimationFrame(placer); }
  const chercherSegs = r => SEGS.forEach(([sel, actif]) => { if (r.matches && r.matches(sel)) segAuto(r, actif); if (r.querySelectorAll) r.querySelectorAll(sel).forEach(c => segAuto(c, actif)); });
  const segs = () => { if (!document.body) return; chercherSegs(document.body);
    new MutationObserver(R => R.forEach(r => r.addedNodes.forEach(a => { if (a.nodeType === 1 && a.childElementCount) chercherSegs(a); }))).observe(document.body, { childList:true, subtree:true }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", segs); else segs();

  window.mpPremium = { succes, rouler, ouvrir, voler, entrer, sortir, flip, avant, fermer, bascule, pilule };
})();

/* 29 nov. (test « Codes des élèves » : « Transition was aborted because of invalid state ») : une transition entre pages
   interrompue (toucher rapide, page cachée) rejette ses promesses; c'est normal, on les attrape pour ne rien signaler. */
(function(){
  const calme = vt => { if (!vt) return; ["ready", "finished", "updateCallbackDone"].forEach(k => { try { vt[k] && vt[k].catch(() => {}); } catch(e){} }); };
  addEventListener("pagereveal", e => calme(e.viewTransition));
  addEventListener("pageswap", e => calme(e.viewTransition));
})();
