/* 22 déc. 2026 (Jeremy : « j'aime vraiment pas l'interface, c'est pas fluide, on devrait pouvoir slider dans la semaine… refais-le au complet »;
   maquette choisie : en-tête bleu marine (Moi / groupes, jours Lun–Ven), un jour = une grande carte qu'on glisse, cours en blocs de couleur
   qui remplissent toute la hauteur). Vue du Portail (magasin.html?mode=prof) au cellulaire seulement (≤ 760 px); ailleurs, l'horaire habituel.
   Les données viennent de js/horaire-groupe.js (mpHoraire.mob()); garder le doigt sur un cours ou une période libre → window.mpHoraireModifier. */
(function(){
  const MQ = matchMedia("(max-width:760px)");
  const PAL = ["#14A38B", "#2F72D6", "#7B5CD6", "#E0852B", "#D6457A", "#0E94B8", "#4B5BD6", "#C2852B", "#3A9A4A"];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const hh = t => String(t || "").replace(/^0?(\d+):(\d\d)$/, (m, h, mi) => h + " h " + mi);
  const coul = s => { let h = 0; for (const c of String(s || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
  const JN = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"], JC = ["LUN", "MAR", "MER", "JEU", "VEN"];
  const LS = { get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : v; } catch(e){ return d; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };
  let Z = null, M = null, SEL = LS.get("hmSel", "moi"), BASE = null, IDX = 0, RO = null;

  function entrees(d){   /* [{g, e}] du jour pour la sélection */
    const { H, ST, duJour } = M; const out = [];
    if (SEL === "moi") { const moi = ST.moi; if (!moi) return out; for (const g in H.groupes) duJour(g, d).forEach(e => { if (e.prof === moi || e.type === "conge" || e.type === "pedago" || e.type === "plage") out.push({ g, e }); }); }
    else if (H.groupes[SEL]) duJour(SEL, d).forEach(e => out.push({ g:SEL, e }));
    const vu = new Set(); return out.filter(({ e }) => { if (e.type !== "conge" && e.type !== "pedago" && !(SEL === "moi" && e.type === "plage")) return true; const k = e.type + e.module + e.d + e.de; if (vu.has(k)) return false; vu.add(k); return true; })
      .sort((a, b) => a.e.de.localeCompare(b.e.de)); }

  function bloc(g, e, cls){ const { H, nomG, etqVis, etxH, annule } = M, plage = e.type === "plage", pc = (H.profs[e.prof] || {}).c, c = plage ? "#1E9A55" : (/^#[0-9a-f]{6}$/i.test(pc || "") ? pc : coul(e.module))   /* 22 déc. (Jeremy : « les couleurs ne suivent pas celles de l'horaire ») : couleur de l'enseignant, comme l'horaire */, et = etqVis(e);
    const qui = SEL === "moi" ? nomG(g) : ((H.profs[e.prof] || {}).nom || (e.type === "cours" ? "Non assigné" : ""));
    return '<div class="hm-b ' + cls + (annule(e) ? ' hm-ann' : '') + '" style="--c:' + c + '" data-g="' + esc(g) + '" data-d="' + esc(e.d) + '" data-de="' + esc(e.de) + '">'
      + '<small>' + (cls === "z-jour" ? "JOURNÉE" : cls === "z-pm" ? "PM" : cls === "z-soir" ? "SOIR" : "AM") + ' · ' + hh(e.de) + ' – ' + hh(e.a) + '</small>'
      + (et.length ? '<span class="hm-et">' + et.map(x => esc(x.nom)).join(" · ") + '</span>' : '')
      + '<div class="hm-t"><b>' + esc(e.module || (plage ? "Plage" : "Cours")) + '</b>' + (e.etx ? '<em>' + etxH(e.etx) + '</em>' : '') + '<span>' + esc(qui) + '</span></div>'
      + (e.local ? '<i class="hm-l">' + esc(e.local) + '</i>' : '') + '</div>'; }

  function carte(i){ const { iso, plus, plageDe, feteDe } = M, d = iso(plus(BASE, i)), auj = iso(M.aujourdhui()), L = entrees(d);
    const off = L.find(x => x.e.type === "conge" || x.e.type === "pedago"), fete = feteDe(d), dd = M.dt(d);
    let h = '<section class="hm-j' + (d === auj ? ' auj' : '') + '" data-i="' + i + '"><header><b>' + JN[i] + '</b><span>' + dd.getDate() + ' ' + dd.toLocaleDateString("fr-CA", { month:"short" }) + '</span></header><div class="hm-z">';
    if (off) h += '<div class="hm-off"><b>' + esc(off.e.module) + '</b><span>Pas de cours</span></div>';
    else {
      const C = L.filter(x => x.e.type !== "conge" && x.e.type !== "pedago"), par = { am:[], pm:[], soir:[], jour:[] };
      C.forEach(x => par[plageDe(x.e)].push(x));
      if (fete && fete.f && !C.length) h += '<div class="hm-fete"><b>' + esc(fete.f.msg) + '</b></div>';
      else {
        if (par.jour.length) h += '<div class="hm-p hm-p2">' + par.jour.map(x => bloc(x.g, x.e, "z-jour")).join("") + '</div>';
        else ["am", "pm"].forEach(p => { h += '<div class="hm-p">' + (par[p].length ? par[p].map(x => bloc(x.g, x.e, "z-" + p)).join("") : '<div class="hm-lib" data-d="' + d + '" data-p="' + p + '">' + p.toUpperCase() + ' · Libre</div>') + '</div>'; });
        if (par.soir.length) h += '<div class="hm-p hm-ps">' + par.soir.map(x => bloc(x.g, x.e, "z-soir")).join("") + '</div>';
      }
    }
    return h + '</div></section>'; }

  function rendre(garder){ if (!Z || !MQ.matches) return; M = window.mpHoraire && mpHoraire.mob && mpHoraire.mob(); if (!M) return;
    const { H, ST, iso, plus, lundi } = M, auj = M.aujourdhui();
    if (!BASE) { const w = auj.getDay(); BASE = lundi(w === 0 || w === 6 ? plus(auj, 7) : auj); IDX = w >= 1 && w <= 5 ? w - 1 : 0; }
    if (SEL !== "moi" && !H.groupes[SEL]) SEL = "moi"; if (SEL === "moi" && !ST.moi) SEL = Object.keys(H.groupes)[0] || "moi";
    const G = Object.keys(H.groupes), y0 = garder && Z.querySelector(".hm-car") ? Z.querySelector(".hm-car").scrollLeft : null;
    const fmt = x => x.getDate() + " " + x.toLocaleDateString("fr-CA", { month:"short" });
    const pw = plus(BASE, -7), nw = plus(BASE, 7);
    Z.innerHTML = '<div class="hm-h"><div class="hm-r1"><h2>Horaire</h2><button type="button" class="hm-mod">Modifier</button></div>'
      + '<div class="hm-seg" role="tablist">' + (ST.moi ? '<button type="button" data-s="moi"' + (SEL === "moi" ? ' class="on"' : '') + '>Moi</button>' : '') + G.map(g => '<button type="button" data-s="' + esc(g) + '"' + (SEL === g ? ' class="on"' : '') + '>' + esc(M.nomG(g)) + '</button>').join("") + '</div>'
      + '<div class="hm-wk">' + JC.map((j, i) => { const d = plus(BASE, i);
          return '<button type="button" data-j="' + i + '" class="' + (iso(d) === iso(auj) ? 'auj ' : '') + (i === IDX ? 'on' : '') + '">' + j + '<b>' + d.getDate() + '</b></button>'; }).join("") + '</div></div>'
      + '<div class="hm-car"><section class="hm-sem" data-w="-1"><span>‹</span><b>Semaine du ' + fmt(pw) + '</b><small>Glisse pour y aller</small></section>' + [0, 1, 2, 3, 4].map(carte).join("")
      + '<section class="hm-sem" data-w="1"><span>›</span><b>Semaine du ' + fmt(nw) + '</b><small>Glisse pour y aller</small></section></div>';
    const car = Z.querySelector(".hm-car"); hauteur();
    const posJ = i => { const c = car.querySelectorAll(".hm-j")[i]; return c ? c.offsetLeft - (car.clientWidth - c.offsetWidth) / 2 : 0; };
    requestAnimationFrame(() => { car.scrollLeft = y0 != null ? y0 : posJ(IDX); });
    /* jour au centre → pastille du haut; arrêt sur une carte « Semaine du… » → cette semaine-là */
    let t = 0, arr = 0; car.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { const mid = car.scrollLeft + car.clientWidth / 2;
        const J = [...car.querySelectorAll(".hm-j")], i = J.findIndex(c => mid >= c.offsetLeft - 5 && mid <= c.offsetLeft + c.offsetWidth + 5);
        if (i >= 0 && i !== IDX) { IDX = i; Z.querySelectorAll(".hm-wk button").forEach(b => b.classList.toggle("on", +b.dataset.j === i)); } });
      clearTimeout(arr); arr = setTimeout(() => { const R = car.getBoundingClientRect(), S = [...car.querySelectorAll(".hm-sem")].find(c => { const r = c.getBoundingClientRect(), v = Math.min(r.right, R.right) - Math.max(r.left, R.left); return v / r.width > .55; });   /* 22 déc. : carte « Semaine du… » visible à plus de la moitié (le bout de la bande ne peut pas la centrer) */
        if (S) { const w = +S.dataset.w; BASE = plus(BASE, 7 * w); IDX = w > 0 ? 0 : 4; Z.classList.add(w > 0 ? "hm-sv" : "hm-sp"); rendre(); setTimeout(() => Z.classList.remove("hm-sv", "hm-sp"), 400); } }, 180); }, { passive:true });
    Z.querySelectorAll(".hm-wk button").forEach(b => b.onclick = () => car.scrollTo({ left:posJ(+b.dataset.j), behavior:"smooth" }));
    Z.querySelectorAll(".hm-seg button").forEach(b => b.onclick = () => { SEL = b.dataset.s; LS.set("hmSel", SEL); Z.classList.add("hm-chg"); rendre(true); setTimeout(() => Z.classList.remove("hm-chg"), 260); });
    const md = Z.querySelector(".hm-mod"); md.hidden = typeof window.mpHoraireModifier !== "function"; md.onclick = () => window.mpHoraireModifier && mpHoraireModifier();
    appuiLong(car); }
    function hauteur(){ const car = Z && Z.querySelector(".hm-car"); if (!car) return; const nav = document.querySelector(".tabbar, .cc-nav, nav.bas, #ccNav") ; const nb = nav ? nav.getBoundingClientRect().height : 84;
    const top = car.getBoundingClientRect().top + scrollY - (document.querySelector(".top") ? 0 : 0); car.style.height = Math.max(420, innerHeight - (car.getBoundingClientRect().top) - nb - 14) + "px"; }

  function appuiLong(car){ let lp = null; const fin = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
    const cible = el => { const b = el.closest(".hm-b"); if (b) return [{ g:b.dataset.g, d:b.dataset.d, de:b.dataset.de }, b];
      const l = el.closest(".hm-lib"); if (l) return [{ g:SEL === "moi" ? null : SEL, d:l.dataset.d, p:l.dataset.p, vide:true }, l]; return null; };
    car.addEventListener("pointerdown", ev => { if (typeof window.mpHoraireModifier !== "function") return; const c = cible(ev.target); if (!c) return; fin();
      c[1].classList.add("hm-press"); lp = { x:ev.clientX, y:ev.clientY, el:c[1], t:setTimeout(() => { c[1].classList.remove("hm-press"); lp = null; try { navigator.vibrate && navigator.vibrate(15); } catch(x){} mpHoraireModifier(c[0], c[1]); }, 500) }; });
    const annuler = () => { if (lp) lp.el.classList.remove("hm-press"); fin(); };
    car.addEventListener("pointermove", ev => { if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) annuler(); }, { passive:true });
    ["pointerup", "pointercancel", "scroll"].forEach(t => car.addEventListener(t, annuler, true));
    car.addEventListener("contextmenu", ev => { if (cible(ev.target)) ev.preventDefault(); }); }

  /* branchement : #ccHor (onglet Horaire du Portail) */
  function monter(){ const h = document.getElementById("ccHor"); if (!h) return; if (!Z || !h.contains(Z)) { Z = document.createElement("div"); Z.className = "hm"; h.appendChild(Z); }
    document.documentElement.classList.toggle("hm-on", MQ.matches); rendre(); }
  MQ.addEventListener && MQ.addEventListener("change", () => { document.documentElement.classList.toggle("hm-on", MQ.matches); if (MQ.matches) rendre(true); });
  addEventListener("resize", () => hauteur(), { passive:true });
  window.mpHoraireMobile = { monter, rendre:() => rendre(true) };
})();
