/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — atelier-mc.js (28 nov.)
   Refonte du site, étape 4b : Gestion d'atelier (outils-atelier.html), Registre de formation (passeport.html) et Coffres (coffres.html)
   dans la nouvelle coquille. Styles : css/atelier-mc.css. Ce fichier ne fait qu'ajouter de la présentation :
   - en-tête : grande icône, ligne de description, chiffres réels (nombres seulement, jamais de nom d'élève);
   - groupes en sélecteur segmenté (Gestion d'atelier; le menu déroulant d'origine reste la source et revient au cellulaire);
   - pastille qui glisse sous l'onglet choisi (Élèves / Formations / Coffres);
   - Registre et Coffres ouverts dans les onglets de la Gestion d'atelier : html.mcc (même style, même thème que la page parente).
   Rien ne change sans html.mc (élève ?o= / ?c=, mpCoquille = "0", cadre de l'Administration ?gestion=1). */
(function(){
  "use strict";
  const H = document.documentElement, P = location.pathname;
  const PAGE = /outils-atelier/.test(P) ? "ga" : /passeport/.test(P) ? "pa" : /coffres/.test(P) ? "co" : "";
  if (!PAGE) return;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const leger = () => document.body.classList.contains("leger");

  /* ----- onglets du Registre et des Coffres dans une Gestion d'atelier « coquille » : même style, même thème ----- */
  if (window !== window.top){
    let PH = null; try { if (/outils-atelier/.test(parent.location.pathname)) PH = parent.document.documentElement; } catch(e){}
    if (!PH) return;
    const sync = () => { const on = PH.classList.contains("mc"); H.classList.toggle("mcc", on); if (on) H.classList.toggle("clair", PH.classList.contains("clair")); };
    sync(); new MutationObserver(sync).observe(PH, { attributes:true, attributeFilter:["class"] });
    return;
  }

  /* ----- pastille d'un sélecteur segmenté : suit le bouton choisi (classe on) ----- */
  function pilule(cont, choisi){
    if (cont.querySelector(":scope>.am-sp")) return;
    const sp = document.createElement("i"); sp.className = "am-sp"; sp.setAttribute("aria-hidden", "true"); cont.prepend(sp);
    let premier = true;
    const placer = () => { const b = cont.querySelector(choisi); if (!b || !b.offsetParent){ sp.style.opacity = "0"; return; }
      if (window.mpPremium && mpPremium.pilule){ sp.style.opacity = ""; mpPremium.pilule(sp, b.offsetLeft, b.offsetWidth, premier); premier = false; return; }   /* 29 nov. : transform seulement */
      if (premier || leger()) sp.style.transition = "none";
      sp.style.opacity = ""; sp.style.width = b.offsetWidth + "px"; sp.style.transform = `translateX(${b.offsetLeft}px)`;
      if (sp.style.transition){ sp.offsetWidth; sp.style.transition = ""; } premier = false; };
    new MutationObserver(() => requestAnimationFrame(placer)).observe(cont, { attributes:true, subtree:true, childList:true, characterData:true, attributeFilter:["class", "hidden"] });
    addEventListener("resize", placer); requestAnimationFrame(placer); setTimeout(placer, 400);
    return placer;
  }

  /* ----- chiffres de l'en-tête ----- */
  function chiffres(hote, L){
    let z = hote.querySelector(".am-chifs");
    if (!z){ z = document.createElement("div"); z.className = "am-chifs"; z.setAttribute("aria-live", "polite"); hote.append(z); }
    const html = L.map(([n, t]) => `<div class="am-chif"><b>${esc(n)}</b><small>${esc(t)}</small></div>`).join("");
    if (z.innerHTML !== html) z.innerHTML = html;
  }
  const lireJ = k => { try { return JSON.parse(localStorage.getItem(k) || "null") || {}; } catch(e){ return {}; } };
  const pl = (n, s, p) => n + " " + (n > 1 ? p || s + "s" : s);
  let NB_OUTILS = null;
  fetch("protocoles.json").then(r => r.json()).then(j => { NB_OUTILS = (j.outils || []).length; maj(); }).catch(() => {});

  const ICO = {
    pa:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 11l2 2 4-4M9 17h6"/>',
    co:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M11 12v2h2v-2"/>' };

  let fait = false, attente = 0;
  function preparer(){
    if (fait || !H.classList.contains("mc") || !document.body) return; fait = true;
    document.body.classList.add("am-page");
    if (PAGE === "ga"){
      const hero = $(".ga-hero"); if (hero && !$(".am-txt", hero)){
        const h1 = $("h1", hero), t = document.createElement("div"); t.className = "am-txt";
        hero.insertBefore(t, h1); t.append(h1); t.insertAdjacentHTML("beforeend", `<p>Tes groupes, leurs formations et leurs coffres d'outils.</p>`); }
      const ong = $(".ga-ong"); if (ong) pilule(ong, "button.on");
      /* 29 nov. : le panneau de l'onglet choisi arrive en fondu (les onglets cachés restent dessinés hors de l'écran : pas d'animation CSS possible) */
      document.querySelectorAll(".ga-t").forEach(t => new MutationObserver(() => { if (!t.hidden && t.animate) t.animate([{ opacity:0, transform:"translateY(8px)" }, { opacity:1, transform:"none" }], { duration:leger() ? 180 : 300, easing:"cubic-bezier(.16,1,.3,1)" }); })
        .observe(t, { attributes:true, attributeFilter:["hidden"] }));
      const sel = $("#peG"); if (sel){
        const seg = document.createElement("div"); seg.className = "am-seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Groupe"); seg.hidden = true;
        sel.after(seg);
        const dessinerSeg = () => {
          const O = [...sel.options].filter(o => o.value), ok = O.length >= 1 && O.length <= 6 && !H.classList.contains("admin-gr");
          seg.hidden = !ok; sel.closest(".ga-bar").classList.toggle("am-avecSeg", ok); if (!ok) return;
          const cle = O.map(o => o.value).join("|"), deja = seg.dataset.cle === cle;
          if (!deja){ seg.dataset.cle = cle; $$(":scope>button", seg).forEach(b => b.remove());
            seg.insertAdjacentHTML("beforeend", O.map(o => `<button type="button" data-g="${esc(o.value)}">${esc(o.value)}</button>`).join("")); }
          $$(":scope>button", seg).forEach(b => { const on = b.dataset.g === sel.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
        };
        seg.addEventListener("click", e => { const b = e.target.closest("button[data-g]"); if (!b || b.dataset.g === sel.value) return;
          sel.value = b.dataset.g; if (typeof sel.onchange === "function") sel.onchange(); else sel.dispatchEvent(new Event("change")); dessinerSeg(); maj(); });
        new MutationObserver(() => { dessinerSeg(); maj(); }).observe(sel, { childList:true, subtree:true, attributes:true });
        sel.addEventListener("change", () => { dessinerSeg(); maj(); });
        dessinerSeg(); pilule(seg, "button.on");
      }
    } else {
      const hero = $(".hero"); if (hero && !$(".am-ico", hero)){
        hero.insertAdjacentHTML("afterbegin", `<div class="am-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${ICO[PAGE]}</svg></div>`);
        const t = hero.querySelector(":scope>div:not(.am-ico)"); if (t) t.classList.add("am-txt"); }
    }
    const m = $("main"); if (m) new MutationObserver(() => { clearTimeout(attente); attente = setTimeout(maj, 150); }).observe(m, { childList:true, subtree:true });
    addEventListener("storage", () => { clearTimeout(attente); attente = setTimeout(maj, 300); });
    maj();
  }

  function maj(){
    if (!fait) return;
    if (PAGE === "ga"){
      const hero = $(".ga-hero"); if (!hero) return;
      const D = lireJ("passeportOutils"); let vis = null; try { vis = JSON.parse(localStorage.getItem("passVisibles") || "null"); } catch(e){}
      const G = [...$("#peG").options].filter(o => o.value).length;
      const E = Object.values(D.el || {}).filter(e => e && !e.x && (!vis || vis.includes(e.g))).length;
      chiffres(hero, [[G, G > 1 ? "groupes" : "groupe"], [E, E > 1 ? "élèves" : "élève"]].concat(NB_OUTILS ? [[NB_OUTILS, "outils"]] : []));
    } else if (PAGE === "pa"){
      const hero = $(".hero"); if (!hero) return;
      const nbO = $$(".g thead th").filter(t => !t.classList.contains("nom")).length || NB_OUTILS || 0;
      const nbE = $$(".g tbody tr").length || $$(".cartes .ce").length;
      const nbF = $$(".g .ok").filter(x => !x.classList.contains("dem")).length;
      chiffres(hero, [[nbO, "outils"], [nbE, nbE > 1 ? "élèves du groupe" : "élève du groupe"], [nbF, nbF > 1 ? "formations signées" : "formation signée"]]);
    } else {
      const hero = $(".hero"); if (!hero) return;
      const C = $$("#cfs .cf"), v = C.filter(c => c.classList.contains("v")).length, r = C.filter(c => c.classList.contains("r")).length;
      chiffres(hero, [[C.length, C.length > 1 ? "coffres" : "coffre"], [v, v > 1 ? "complets" : "complet"], [r, r > 1 ? "incomplets" : "incomplet"]]);
    }
  }

  /* html.mc arrive avec garde-nav.js; la page élève (passeport ?o=, coffres ?c=) ne l'a jamais */
  const essayer = () => { if (!fait && H.classList.contains("mc") && document.body) preparer(); };
  new MutationObserver(essayer).observe(H, { attributes:true, attributeFilter:["class"] });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", essayer); else essayer();
  window.mpAtelierMc = { maj, get pret(){ return fait; } };
})();
