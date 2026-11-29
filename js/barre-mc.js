/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — barre-mc.js (29 nov.)
   Animations de la barre d'outils unique (avec css/barre-mc.css), inspirées des micro-interactions d'iOS (vidéo montrée par Jeremy) :
   a) la pastille orange de l'outil actif glisse d'un outil à l'autre (un seul indicateur, léger ressort);
   b) les menus (« Plus d'outils », « … », Plus du tableau blanc, gomme) se déploient depuis leur bouton, lignes en cascade (25 ms), et se replient vers lui;
   c) les couleurs du crayon sortent en éventail (en arc) depuis le bouton crayon et s'y replient;
   e) appui = léger enfoncement puis ressort; appui long = enfoncement puis soulèvement;
   (d : curseur qui grossit, f : barres qui glissent = CSS).
   Seulement transform / opacity / scale / translate. Actif seulement sous html.mc (coquille). Animations gardées même avec « réduire les animations »
   (décision de Jeremy); en mode allégé (body.leger / html.leger) : versions courtes, sans cascade ni éventail.
   Jamais dans les livres : rien ne touche aux iframes du lecteur. Les menus restent gérés par leur propre code (lecteur.js, barres.js, plans.js) :
   on observe seulement leur état (hidden / .open); la fermeture est animée sur une copie inerte (« fantôme ») retirée aussitôt après. */
(function(){
  "use strict";
  if (window.mpBarre) return;
  const H = document.documentElement;
  const mc = () => H.classList.contains("mc");
  const leger = () => H.classList.contains("leger") || (document.body && document.body.classList.contains("leger"));
  const COURBE = "cubic-bezier(.16,1,.3,1)", RESSORT = "cubic-bezier(.34,1.56,.64,1)", RENTRE = "cubic-bezier(.5,0,.75,0)";
  const anim = (el, k, o) => { try { return el && el.animate ? el.animate(k, o) : null; } catch(e){ return null; } };
  const q = s => { try { return document.querySelector(s); } catch(e){ return null; } };

  /* ---------- barres et menus concernés ---------- */
  const BARRES = ["#tb", "#penBar", "#reader .reader-bar", "#plBar", "#plPop", "#plMenu", "#planOv .pl-top"];
  const marquer = () => BARRES.forEach(s => document.querySelectorAll(s).forEach(e => e.classList.add("bm-barre")));

  /* ---------- a) pastille de l'outil actif ---------- */
  function indicateur(bar, sel){
    if (!bar || bar._bmInd) return;
    const ind = document.createElement("span"); ind.className = "bm-ind"; ind.setAttribute("aria-hidden", "true");
    bar.insertBefore(ind, bar.firstChild); bar._bmInd = ind;
    const outils = () => [...bar.querySelectorAll(sel)].filter(x => x.parentNode === bar);
    const marquerOutils = () => outils().forEach(b => b.classList.add("bm-outil"));
    marquerOutils();
    const placer = doux => {
      if (!mc()) { bar.classList.remove("bm-a-ind"); ind.classList.remove("vu"); return; }
      const b = outils().find(x => x.classList.contains("on") && x.offsetWidth > 0);
      if (!b || !bar.offsetWidth){ if (ind.classList.contains("vu")) { ind.classList.remove("vu"); } bar.classList.remove("bm-a-ind"); return; }
      let x, y;
      if (b.offsetParent === bar){ x = b.offsetLeft; y = b.offsetTop; }
      else { const R = bar.getBoundingClientRect(), r = b.getBoundingClientRect(), k = R.width / bar.offsetWidth || 1; x = (r.left - R.left) / k - bar.clientLeft; y = (r.top - R.top) / k - bar.clientTop; }
      ind.style.width = b.offsetWidth + "px"; ind.style.height = b.offsetHeight + "px";
      ind.style.borderRadius = getComputedStyle(b).borderTopLeftRadius;
      const t = "translate(" + x + "px," + y + "px)", nouveau = !ind.classList.contains("vu");
      bar.classList.add("bm-a-ind");
      if (nouveau || !doux){ ind.classList.add("sec"); ind.style.transform = t; void ind.offsetWidth; ind.classList.remove("sec");
        if (nouveau){ ind.classList.add("vu"); anim(ind, [{ opacity:0, scale:".6" }, { opacity:1, scale:"1" }], { duration:leger() ? 120 : 320, easing:RESSORT }); } }
      else ind.style.transform = t;
    };
    let rf = 0; const plus_tard = doux => { cancelAnimationFrame(rf); rf = requestAnimationFrame(() => placer(doux)); };
    new MutationObserver(l => { if (l.some(r => r.target !== ind && r.target.parentNode === bar && r.target.matches && r.target.matches(sel))) plus_tard(true); })
      .observe(bar, { attributes:true, attributeFilter:["class"], subtree:true });
    new MutationObserver(() => { marquerOutils(); plus_tard(false); }).observe(bar, { childList:true });
    new MutationObserver(() => plus_tard(false)).observe(bar, { attributes:true, attributeFilter:["hidden"] });
    if (window.ResizeObserver) new ResizeObserver(() => plus_tard(false)).observe(bar);
    window.addEventListener("resize", () => plus_tard(false));
    const rd = q("#reader"); if (rd && rd.contains(bar)) new MutationObserver(() => plus_tard(false)).observe(rd, { attributes:true, attributeFilter:["class"] });
    placer(false);
    bar._bmPlacer = placer;
  }

  /* ---------- boutons à bascule (sans pastille partagée) : petit rebond quand ils s'allument, retour doux quand ils s'éteignent ---------- */
  function bascules(bar){
    if (!bar || bar._bmBasc) return; bar._bmBasc = 1;
    new MutationObserver(l => l.forEach(r => { const b = r.target;
      if (!mc() || b.tagName !== "BUTTON" || b.classList.contains("bm-outil") || b.closest(".bm-fantome") || !b.offsetWidth) return;
      const on = b.classList.contains("on"), avant = (" " + (r.oldValue || "") + " ").indexOf(" on ") >= 0; if (on === avant) return;
      anim(b, on ? [{ scale:".84" }, { scale:"1.08", offset:.55 }, { scale:"1" }] : [{ scale:".92" }, { scale:"1" }], { duration:leger() ? 140 : on ? 380 : 240, easing:"ease-out" });
    })).observe(bar, { attributes:true, attributeFilter:["class"], attributeOldValue:true, subtree:true });
  }

  /* ---------- b) et c) menus qui se déploient depuis leur bouton ---------- */
  function bouton(P){ const l = String(P.btn).split(/\s*,\s*/); for (const s of l){ const b = q(s); if (b && b.offsetWidth) return b; } return null; }
  function origine(el, b){
    if (!b) return "50% 100%";
    const R = el.getBoundingClientRect(), r = b.getBoundingClientRect(), k = (R.width / el.offsetWidth) || 1;
    return Math.round((r.left + r.width / 2 - R.left) / k) + "px " + Math.round((r.top + r.height / 2 - R.top) / k) + "px";
  }
  function eventail(el, b, sel, ouvre){
    if (!b) return 0;
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const sw = [...el.querySelectorAll(sel)].filter(x => x.offsetWidth), k = (el.getBoundingClientRect().width / el.offsetWidth) || 1;
    sw.forEach((s, i) => {
      const p = s.getBoundingClientRect(), dx = (cx - (p.left + p.width / 2)) / k, dy = (cy - (p.top + p.height / 2)) / k;
      const lev = Math.min(46, 14 + Math.abs(dx) * .14);   /* l'arc : le point du milieu monte un peu au-dessus de la ligne droite */
      const A = { transform:"translate(" + dx + "px," + dy + "px) scale(.25)", opacity:0 },
            M = { transform:"translate(" + (dx * .42) + "px," + (dy * .42 - lev) + "px) scale(.85)", opacity:1 },
            Z = { transform:"translate(0px,0px) scale(1)", opacity:1 };
      if (ouvre) anim(s, [A, Object.assign({ offset:.55 }, M), Z], { duration:440, delay:i * 28, easing:COURBE, fill:"backwards" });
      else anim(s, [Z, Object.assign({ offset:.45 }, M), A], { duration:260, delay:(sw.length - 1 - i) * 22, easing:"cubic-bezier(.4,0,.7,.2)", fill:"forwards" });
    });
    return sw.length;
  }
  function ouvrir(P, el){
    if (el._bmF){ el._bmF.remove(); el._bmF = null; }
    const b = bouton(P), L = leger();
    el.style.transformOrigin = origine(el, b);
    anim(el, [{ opacity:0, scale:L ? ".97" : ".82" }, { opacity:1, scale:"1" }], { duration:L ? 140 : 320, easing:COURBE });
    if (L) return;
    if (P.eventail) eventail(el, b, P.eventail, true);
    if (P.items) [...el.querySelectorAll(P.items)].filter(x => x.offsetWidth).forEach((x, i) =>
      anim(x, [{ opacity:0, translate:"0 10px" }, { opacity:1, translate:"0 0" }], { duration:280, delay:30 + i * 25, easing:COURBE, fill:"backwards" }));
  }
  function fermer(P, el){
    if (el._bmF){ el._bmF.remove(); el._bmF = null; }
    if (!el.parentNode || !el.isConnected) return;
    const g = el.cloneNode(true); g.hidden = false; g.removeAttribute("hidden"); if (P.classe) g.classList.add(P.classe);
    g.classList.add("bm-fantome"); g.setAttribute("aria-hidden", "true"); try { g.inert = true; } catch(e){}
    g.style.transformOrigin = el.style.transformOrigin || "";
    el.after(g); el._bmF = g;
    const b = bouton(P), L = leger();
    if (!g.offsetWidth){ g.remove(); el._bmF = null; return; }
    if (b) g.style.transformOrigin = origine(g, b);
    let ret = 0;
    if (!L && P.eventail && eventail(g, b, P.eventail, false)) ret = 110;
    if (!L && P.items) { const it = [...g.querySelectorAll(P.items)].filter(x => x.offsetWidth); it.forEach((x, i) =>
      anim(x, [{ opacity:1, translate:"0 0" }, { opacity:0, translate:"0 8px" }], { duration:160, delay:(it.length - 1 - i) * 12, easing:RENTRE, fill:"forwards" })); }
    const a = anim(g, [{ opacity:1, scale:"1" }, { opacity:0, scale:L ? ".97" : ".84" }], { duration:L ? 110 : 220, delay:ret, easing:"cubic-bezier(.4,0,1,1)", fill:"forwards" });
    const fin = () => { if (g.parentNode) g.remove(); if (el._bmF === g) el._bmF = null; };
    if (a) a.onfinish = fin; setTimeout(fin, 900);
  }
  const POPS = [
    { el:"#tbPop", btn:"#tbMore", classe:"open", ouvert:e => e.classList.contains("open"), items:":scope>.tbph, #tbGrid>button" },
    { el:"#popPlus", btn:"#penPlus", items:":scope>.prang" },
    { el:"#popCol", btn:"#penCol", eventail:".sw, .wbq.gros>button", items:":scope>.prang:has(.plarg)" },
    { el:"#popGom", btn:"#penE", items:":scope>*" },
    { el:"#plMenu", btn:"#plMoreBtn", items:":scope>button" },
    { el:"#plPop", btn:"#plBar .pl-btn.open, #plBar [data-tool=pen]", eventail:".pl-sw" }
  ];
  function suivre(P){
    const el = q(P.el); if (!el || el._bmPop) return !!el; el._bmPop = 1;
    const ouvert = P.ouvert || (e => !e.hidden);
    el._bmO = ouvert(el);
    new MutationObserver(() => { const o = ouvert(el); if (o === el._bmO) return; el._bmO = o; if (!mc()) return; if (o) ouvrir(P, el); else fermer(P, el); })
      .observe(el, { attributes:true, attributeFilter:["hidden", "class"] });
    return true;
  }

  /* ---------- e) appui : enfoncement + ressort; appui long : soulèvement ---------- */
  const aScale = a => { try { return a.effect.getKeyframes().some(k => "scale" in k || "translate" in k); } catch(e){ return false; } };
  document.addEventListener("pointerdown", e => {
    if (!mc()) return;
    const b = e.target.closest && e.target.closest("button"); if (!b || b.disabled || !b.closest(".bm-barre") || b.closest(".bm-fantome")) return;
    if (b.closest("#tb.edit") || !b.animate) return;   /* mode Organiser : on glisse les boutons, pas d'effet */
    b.getAnimations().forEach(a => { if (aScale(a)) a.cancel(); });   /* remplace l'effet général de premium.js (plans) */
    const L = leger(), t0 = performance.now();
    const s = anim(b, [{ scale:"1" }, { scale:".92" }], { duration:110, easing:"ease-out", fill:"forwards" });
    let lev = null, fini = false;
    const tl = L ? 0 : setTimeout(() => { if (fini) return; b.classList.add("bm-souleve");
      lev = anim(b, [{ scale:".92", translate:"0 0" }, { scale:"1.07", translate:"0 -3px" }], { duration:300, easing:RESSORT, fill:"forwards" }); }, 450);
    const EV = ["pointerup", "pointercancel", "pointerleave"];
    const fin = () => { if (fini) return; fini = true; clearTimeout(tl); EV.forEach(t => b.removeEventListener(t, fin));
      const court = performance.now() - t0 < 110;
      const k = lev ? [{ scale:"1.07", translate:"0 -3px" }, { scale:".98", translate:"0 0", offset:.55 }, { scale:"1", translate:"0 0" }]
              : court ? [{ scale:"1" }, { scale:".92", offset:.25 }, { scale:"1.05", offset:.62 }, { scale:"1" }]
              : [{ scale:".92" }, { scale:"1.05", offset:.5 }, { scale:"1" }];
      anim(b, k, { duration:L ? 150 : court ? 460 : 380, easing:"ease-out" });
      if (s) s.cancel(); if (lev) lev.cancel(); b.classList.remove("bm-souleve"); };
    EV.forEach(t => b.addEventListener(t, fin));
  }, { capture:true, passive:true });

  /* ---------- passage livre → tableau blanc : le tableau se dévoile en fondu (avant : écran blanc d'un coup).
     Un voile de la couleur du lecteur, posé PAR-DESSUS la scène (jamais dans le livre), s'efface en 320 ms. Le retour au livre a déjà son fondu (.wbboard[hidden]). ---------- */
  function voileTableau(){
    const rd = q("#reader"), st = q("#rstage"); if (!rd || !st) return;
    let wb = rd.classList.contains("wbon");
    new MutationObserver(() => { const n = rd.classList.contains("wbon"); if (n === wb) return; wb = n;
      if (!mc() || !rd.classList.contains("open")) return;
      const hb = rd.querySelector(".reader-bar"); if (hb) anim(hb, [{ opacity:.15 }, { opacity:1 }], { duration:leger() ? 120 : 280, easing:COURBE });   /* le contenu de la barre du haut change : fondu dans les deux sens */
      if (!n) return;
      const v = document.createElement("div"); v.className = "bm-voile"; v.setAttribute("aria-hidden", "true"); st.appendChild(v);
      const a = anim(v, [{ opacity:1 }, { opacity:0 }], { duration:leger() ? 150 : 340, easing:COURBE, fill:"forwards" });
      const fin = () => v.remove(); if (a) a.onfinish = fin; setTimeout(fin, 800);
    }).observe(rd, { attributes:true, attributeFilter:["class"] });
  }

  /* ---------- départ (les bulles du crayon sont construites par lecteur.js, plus haut dans la page) ---------- */
  function init(){
    marquer();
    indicateur(q("#penBar"), "#penSel, #penCol, #penT, #penE, #penO");
    indicateur(q("#plBar"), ".pl-btn[data-tool]");
    bascules(q("#tb")); bascules(q("#penBar")); bascules(q("#plBar"));
    voileTableau();
    let reste = POPS.filter(P => !suivre(P));
    if (reste.length){ let n = 0; const t = setInterval(() => { reste = reste.filter(P => !suivre(P)); if (!reste.length || ++n > 20) clearInterval(t); }, 500); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.mpBarre = { indicateur, ouvrir:(s, b) => { const P = POPS.find(x => x.el === s); const el = q(s); if (P && el) ouvrir(P, el); } };
})();
