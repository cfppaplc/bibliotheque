/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — « Tirer pour actualiser » (29 nov.)
   Jeremy : « le drag vers le haut and reload » : au cellulaire, à la tablette et au TNI, le geste natif du navigateur rechargeait toute la page
   d'un coup (et parfois par accident). Ici : le rechargement natif est coupé (overscroll-behavior), et un geste animé le remplace.
   Inclusion : <script src="js/tirer.js?v=1" defer></script>
     data-tirer="non"            → pages projetées / parties en cours (accueil, quiz, simulateur, télécommande…) : rechargement natif bloqué, pas de geste.
     data-actualiser="biblio"    → bibliothèque : relit reglages.json et redessine les rangées (pas de rechargement).
     data-actualiser="magasin"   → magasin : panier/commandes (élève), paniers (?mode=prof), comptoir (?mode=magasin).
     (rien)                      → la page se recharge APRÈS l'animation, avec un fondu (pas de flash blanc).
   Le geste n'agit que si la page est tout en haut, qu'aucune fenêtre n'est ouverte (élément fixe sous le doigt) et que le doigt n'est pas
   dans une zone qui défile. Écouteurs passifs, sauf touchmove pendant un tirage possible (pour empêcher le rebond natif). transform/opacity seulement. */
(() => {
  const S = document.currentScript, H = document.documentElement;
  const NON = S && S.dataset.tirer === "non", MODE = (S && S.dataset.actualiser) || "";
  H.style.overscrollBehaviorY = NON ? "none" : "contain";   /* coupe le tirer-pour-recharger natif (Chrome Android, Safari) */
  if (NON) H.style.overscrollBehaviorX = "none";
  const corps = () => { if (document.body) { document.body.style.overscrollBehaviorY = H.style.overscrollBehaviorY; if (NON) document.body.style.overscrollBehaviorX = "none"; } };
  corps(); if (!document.body) document.addEventListener("DOMContentLoaded", corps);
  if (NON) return;

  const v = (S && (S.src.match(/[?&]v=(\d+)/) || [])[1]) || "1";
  const lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "css/tirer.css?v=" + v; document.head.appendChild(lk);

  const SEUIL = 70, TENIR = 58, MAXV = 200, RES = .8;   /* distance visible = MAXV·(1 − 1/(1 + brut·RES/MAXV)) : résistance élastique */
  const EASE = "cubic-bezier(.16,1,.3,1)";
  const doux = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const elast = d => MAXV * (1 - 1 / (1 + Math.max(0, d) * RES / MAXV));
  const haut = () => (window.scrollY || (document.scrollingElement || H).scrollTop || 0) <= 0;

  /* indicateur : disque, arc orange qui se remplit, flèche → crochet de réussite */
  let ind = null;
  function creer(){ if (ind) return ind;
    ind = document.createElement("div"); ind.className = "mp-tirer"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<svg viewBox="0 0 40 40" width="40" height="40"><circle class="mt-fond" cx="20" cy="20" r="12"/><circle class="mt-arc" cx="20" cy="20" r="12" pathLength="100"/>'
      + '<path class="mt-fl" d="M20 14.5v10.5M15.8 21l4.2 4.2 4.2-4.2"/><path class="mt-ok" pathLength="100" d="M14.5 20.5l3.8 3.8 7.4-8"/></svg>';
    document.body.appendChild(ind); return ind; }
  const sombre = () => { for (const el of [document.body, H]) { const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g); if (m && (m[3] === undefined || +m[3] > .1)) return (.299 * m[0] + .587 * m[1] + .114 * m[2]) < 128; } return false; };

  /* zone sous le doigt : fenêtre (fixe), zone qui défile, champ, toile → pas de geste */
  function bloque(t){
    if (document.querySelector("#reader.open, dialog[open]")) return true;
    const bs = getComputedStyle(document.body), hs = getComputedStyle(H);
    if (bs.overflowY === "hidden" || hs.overflowY === "hidden" || bs.position === "fixed") return true;   /* défilement verrouillé : une fenêtre est ouverte */
    for (let e = t; e && e !== document.body && e !== H; e = e.parentElement) {
      if (e.nodeType !== 1) continue;
      if (e.matches("input,textarea,select,canvas,iframe,video,[contenteditable],[data-sans-tirer],.leaflet-container")) return true;
      const cs = getComputedStyle(e);
      if (cs.position === "fixed") return true;   /* fenêtre, feuille, visionneuse, barre fixe */
      if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) return true;   /* liste qui défile : elle garde son geste */
      if (cs.touchAction === "none" || cs.touchAction === "pan-x") return true;
    }
    return false;
  }
  /* rechargement : ne jamais perdre ce qu'on tapait */
  const sale = () => [...document.querySelectorAll("textarea, input:not([type]), input[type=text], input[type=number], input[type=email], input[type=tel]")]
    .some(i => i.value !== i.defaultValue && i.offsetParent !== null);

  /* ce qui suit le doigt : enfants du corps qui ne sont ni fixes ni collants (les barres du haut restent en place) */
  let cibles = [], decal = 0, zInd = 2147483000;
  function preparer(){
    cibles = []; decal = 0; let z = 0;
    for (const e of document.body.children) {
      if (e === ind || /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) continue;
      const cs = getComputedStyle(e); if (cs.display === "none") continue;
      if (cs.position === "fixed" || cs.position === "sticky") { const r = e.getBoundingClientRect();
        if (r.top <= 24 && r.bottom > 0 && r.bottom < 160 && r.width > innerWidth * .5) { decal = Math.max(decal, r.bottom); z = Math.max(z, +cs.zIndex || 1); }
        if (cs.position === "fixed") continue; }
      if (cs.position === "sticky") continue;
      cibles.push(e);
    }
    zInd = z ? Math.max(1, z - 1) : 2147483000;
  }
  function poser(y, ms){
    const tr = ms ? `transform ${ms}ms ${EASE}` : "none";
    cibles.forEach(e => { e.style.transition = tr; e.style.transform = y ? `translate3d(0,${y}px,0)` : ""; e.style.willChange = y || ms ? "transform" : ""; });
    const p = Math.min(1, y / SEUIL), i = creer();
    i.style.zIndex = zInd; i.style.top = decal + "px";
    i.style.transition = ms ? `transform ${ms}ms ${EASE}, opacity ${ms}ms ${EASE}` : "none";
    i.style.transform = `translate3d(-50%,${Math.round(y - 46)}px,0) scale(${(.55 + .45 * p).toFixed(3)})`;
    i.style.opacity = y ? Math.min(1, .15 + p) : 0;
    i.style.setProperty("--mt-p", (p * 100).toFixed(1));
    i.style.setProperty("--mt-r", Math.round(p * 270) + "deg");
  }
  function nettoyer(){ cibles.forEach(e => { e.style.transition = ""; e.style.transform = ""; e.style.willChange = ""; }); cibles = [];
    if (ind) { ind.className = "mp-tirer"; ind.style.opacity = 0; } }

  /* actualisations intelligentes (pas de rechargement) */
  const appel = n => typeof window[n] === "function" ? window[n] : null;
  async function actualiser(){
    if (typeof window.mpTirerActualiser === "function") return window.mpTirerActualiser();
    if (MODE === "biblio" && appel("appliquerReglages") && appel("render")) {
      const R = await (await fetch("reglages.json", { cache:"no-cache" })).json(); window.appliquerReglages(R);
      window.render(); if (appel("renderHero")) window.renderHero(); return; }
    if (MODE === "magasin") { const m = (location.search.match(/[?&]mode=([a-z]+)/) || [])[1] || "";
      if (m === "prof" && appel("dessinerProf") && document.getElementById("app") && (() => { try { return !!localStorage.getItem("dernierId"); } catch(e){ return false; } })()) return window.dessinerProf(true);
      if (m === "magasin" && appel("charger") && document.getElementById("mL")) return window.charger();
      if (!m) { if (appel("chargerHeures")) await window.chargerHeures(); if (appel("majEtat")) window.majEtat();
        if (appel("suivi") && document.getElementById("mesEnvois")) await window.suivi(); return; } }
    return "recharger";
  }

  let etat = "", y0 = 0, x0 = 0, yv = 0, pret = false, occupe = false;
  function sur(e){
    if (etat !== "possible" && etat !== "tire") return;
    const t = e.touches[0]; if (!t || e.touches.length > 1) return fin();
    const dy = t.clientY - y0, dx = t.clientX - x0;
    if (etat === "possible") {
      if (dy < -4 || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy))) return fin(true);   /* on défile vers le bas ou on glisse de côté */
      if (dy < 6) return;
      if (!haut()) return fin(true);
      etat = "tire"; preparer(); creer().classList.toggle("sombre", sombre()); y0 = t.clientY - 6;
    }
    if (e.cancelable) e.preventDefault();   /* le seul endroit non passif : empêche le rebond natif pendant qu'on tire */
    yv = elast(t.clientY - y0); poser(yv, 0);
    const p2 = yv >= SEUIL;
    if (p2 !== pret) { pret = p2; ind.classList.toggle("pret", pret); if (pret && navigator.vibrate) try { navigator.vibrate(8); } catch(_){} }
  }
  function fin(abandon){
    removeEventListener("touchmove", sur, { passive:false });
    const avant = etat; etat = "";
    if (avant !== "tire") return;
    if (abandon === true || !pret) { poser(0, doux() ? 180 : 360); setTimeout(() => { if (!occupe) nettoyer(); }, 380); pret = false; return; }
    pret = false; lancer();
  }
  async function lancer(){
    occupe = true; const i = creer(); i.classList.remove("pret"); i.classList.add("tourne");
    poser(TENIR, 300); i.style.setProperty("--mt-p", "28");
    const t0 = Date.now();
    let r; try { r = await Promise.race([actualiser(), new Promise((_, n) => setTimeout(() => n(new Error("délai")), 12000))]); } catch(e){ r = "erreur"; }
    if (r !== "recharger") { preparer(); poser(TENIR, 0); i.style.setProperty("--mt-p", "28"); }   /* la page a pu remplacer des blocs en se redessinant : ils restent à leur place */
    if (r === "recharger") {
      if (sale()) { r = "erreur"; }
      else { await new Promise(ok => setTimeout(ok, Math.max(0, 450 - (Date.now() - t0))));
        /* fondu de sortie : le fond de la page reste (pas de flash blanc), puis rechargement */
        const fond = getComputedStyle(document.body).backgroundColor; if (fond && !/rgba\(0, 0, 0, 0\)|transparent/.test(fond)) H.style.backgroundColor = fond;
        cibles.forEach(e => { e.style.transition = `opacity 220ms ${EASE}, transform 220ms ${EASE}`; e.style.opacity = "0"; });
        setTimeout(() => location.reload(), 230); return; }
    }
    await new Promise(ok => setTimeout(ok, Math.max(0, 600 - (Date.now() - t0))));   /* assez long pour qu'on voie qu'il s'est passé quelque chose */
    i.classList.remove("tourne"); if (r !== "erreur") { i.style.setProperty("--mt-p", "100"); i.classList.add("ok"); await new Promise(ok => setTimeout(ok, doux() ? 200 : 420)); }
    poser(0, doux() ? 180 : 420); i.style.opacity = 0;
    setTimeout(() => { occupe = false; nettoyer(); }, 440);
  }

  addEventListener("touchstart", e => {
    if (occupe || etat || e.touches.length !== 1 || !haut() || bloque(e.target)) return;
    if (MODE !== "biblio" && MODE !== "magasin" && sale()) return;   /* rechargement : on ne perdrait pas un texte en cours */
    const t = e.touches[0]; y0 = t.clientY; x0 = t.clientX; etat = "possible"; pret = false;
    addEventListener("touchmove", sur, { passive:false });
  }, { passive:true });
  addEventListener("touchend", () => fin(), { passive:true });
  addEventListener("touchcancel", () => fin(true), { passive:true });

  window.mpTirer = { actif:true, seuil:SEUIL, occupe:() => occupe, etat:() => etat };
})();
