/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — premium.js (28 nov.)
   Petites animations communes (avec css/premium.css). Sans dépendance.
   window.mpPremium = {
     succes(el)        : crochet dessiné au début de l'élément (ex. un toast)
     succes({...})     : grand crochet au centre de l'écran, disparaît seul ({ duree: ms })
     rouler(el, v, o)  : nombre qui roule de l'ancienne valeur à v (o.de, o.avant, o.apres)
     ouvrir(el)        : animation d'ouverture d'un volet (rapide puis lent)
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
      h += `<span class="mp-rc"><i class="mp-rn" style="animation-delay:${k * 100}ms">${b}</i>${a !== " " ? `<i class="mp-rv" aria-hidden="true" style="animation-delay:${k * 100}ms">${a}</i>` : ""}</span>`; k++; }
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
    el.innerHTML = esc(av) + `<span class="mp-roule${bas ? " bas" : ""}" aria-label="${neuf}">${h}</span>` + esc(ap);
    const r = el.querySelector(".mp-roule"); void r.offsetWidth; r.classList.add("go");
    el._mpT = setTimeout(() => { if (el.dataset.mpV === neuf) el.textContent = av + neuf + ap; }, 400 + k * 100); }

  function ouvrir(el){
    if (!el || calme()) return; el.classList.remove("mp-ouvre"); void el.offsetWidth; el.classList.add("mp-ouvre");
    clearTimeout(el._mpO); el._mpO = setTimeout(() => el.classList.remove("mp-ouvre"), 420); }

  /* <details> : animation seulement quand la personne l'ouvre (pas à chaque mise à jour de la page) */
  document.addEventListener("toggle", e => { const d = e.target; if (d && d.tagName === "DETAILS" && d.open && !d.closest("#reader")) ouvrir(d); }, true);

  window.mpPremium = { succes, rouler, ouvrir };
})();
