/* 22 déc. 2026 (Jeremy : « j'aime vraiment pas l'interface, c'est pas fluide, on devrait pouvoir slider dans la semaine… refais-le au complet »;
   maquette choisie : en-tête bleu marine (Moi / groupes, jours Lun–Ven), un jour = une grande carte qu'on glisse, cours en blocs de couleur
   qui remplissent toute la hauteur). Vue du Portail (magasin.html?mode=prof) au cellulaire seulement (≤ 760 px); ailleurs, l'horaire habituel.
   Les données viennent de js/horaire-groupe.js (mpHoraire.mob()); garder le doigt sur un cours ou une période libre → window.mpHoraireModifier. */
(function(){
  const MQ = matchMedia("(max-width:760px), (pointer:coarse) and (max-height:520px)");   /* 22 déc. : aussi le cellulaire couché */
  const PAL = ["#14A38B", "#2F72D6", "#7B5CD6", "#E0852B", "#D6457A", "#0E94B8", "#4B5BD6", "#C2852B", "#3A9A4A"];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const hh = t => String(t || "").replace(/^0?(\d+):(\d\d)$/, (m, h, mi) => h + " h " + mi);
  const coul = s => { let h = 0; for (const c of String(s || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
  const JN = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"], JC = ["LUN", "MAR", "MER", "JEU", "VEN"];
  const LS = { get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : v; } catch(e){ return d; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };
  /* 22 déc. (Jeremy : « la roue de paramètres devrait devenir des paramètres intéressants pour l'horaire ») : réglages de cet appareil */
  const PD = { jours:2, couleur:"prof", local:true, prec:true, soir:true, ouvrir:"moi" };
  let P = PD; try { P = Object.assign({}, PD, JSON.parse(LS.get("hmP", "{}"))); } catch(e){}
  const garderP = () => LS.set("hmP", JSON.stringify(P));
  let PC = null, ZN = 0, LPT = 0, Z = null, M = null, SEL = P.ouvrir === "moi" ? "moi" : LS.get("hmSel", "moi"), BASE = null, IDX = 0, RO = null;

  function entrees(d){   /* [{g, e}] du jour pour la sélection */
    const { H, ST, duJour } = M; const out = [];
    if (SEL === "moi") { const moi = ST.moi; if (!moi) return out; for (const g in H.groupes) duJour(g, d).forEach(e => { if (e.prof === moi || e.type === "conge" || e.type === "pedago" || e.type === "plage") out.push({ g, e }); }); }
    else if (H.groupes[SEL]) duJour(SEL, d).forEach(e => out.push({ g:SEL, e }));
    /* 22 déc. (Jeremy : « les plages vertes ne devraient jamais apparaître en double ») : une seule plage verte par jour, de la première heure à la dernière */
    const pl = out.filter(x => x.e.type === "plage").sort((x, y) => x.e.de.localeCompare(y.e.de));   /* la première garde son heure de début (appui long = cette plage-là) */
    if (pl.length > 1) { const de = pl.map(x => x.e.de).sort()[0], a = pl.map(x => x.e.a).sort().pop(), gs = [...new Set(pl.map(x => x.g))];
      const un = { g:pl[0].g, gs, e:Object.assign({}, pl[0].e, { de, a }) }; out.splice(0, out.length, ...out.filter(x => x.e.type !== "plage"), un); }
    const vu = new Set(); return out.filter(({ e }) => { if (e.type !== "conge" && e.type !== "pedago" && !(SEL === "moi" && e.type === "plage")) return true; const k = e.type + e.module + e.d + e.de; if (vu.has(k)) return false; vu.add(k); return true; })
      .sort((a, b) => a.e.de.localeCompare(b.e.de)); }

  function bloc(g, e, cls, gs){ const { H, nomG, etqVis, etxH, annule } = M, plage = e.type === "plage", pc = (H.profs[e.prof] || {}).c, c = plage ? "#1E9A55" : (P.couleur === "prof" && /^#[0-9a-f]{6}$/i.test(pc || "") ? pc : coul(e.module))   /* 22 déc. (Jeremy : « les couleurs ne suivent pas celles de l'horaire ») : couleur de l'enseignant, comme l'horaire */, et = etqVis(e);
    const qui = gs && gs.length > 1 ? gs.map(nomG).join(" · ") : SEL === "moi" ? nomG(g) : ((H.profs[e.prof] || {}).nom || (e.type === "cours" ? "Non assigné" : ""));
    return '<div class="hm-b ' + cls + (annule(e) ? ' hm-ann' : '') + '" style="--c:' + c + '" data-g="' + esc(g) + '" data-d="' + esc(e.d) + '" data-de="' + esc(e.de) + '"' + (e.rdvProf ? ' data-rdv="1"' : '') + (e.prof && e.prof === M.ST.moi && e.type === "cours" && !e.rdvProf ? ' data-mien="1"' : '') + (e.a ? ' data-a="' + esc(e.a) + '"' : '') + '>'
      + '<small>' + (cls === "z-jour" ? "JOURNÉE" : cls === "z-pm" ? "PM" : cls === "z-soir" ? "SOIR" : "AM") + ' · ' + (plage ? '14 h 00 – 16 h 20' : hh(e.de) + ' – ' + hh(e.a)) + '</small>'   /* 22 déc. (Jeremy : « les plages vertes c'est de 14 h à 16 h 20 ») */
      + (et.length ? '<span class="hm-ets">' + et.map(x => '<span class="hm-et" style="--e:' + (/^#[0-9a-f]{6}$/i.test(x.c || "") ? x.c : "#5b6b7f") + '">' + esc(x.nom) + '</span>').join("") + '</span>' : '')   /* 22 déc. (Jeremy : « la pastille Examen n'est pas censée être mauve ? ») : couleur de l'étiquette, comme l'horaire */
      + '<div class="hm-t"><b>' + esc(e.module || (plage ? "Plage" : "Cours")) + '</b>' + (e.etx && P.prec ? '<em>' + etxH(e.etx) + '</em>' : '') + '<span>' + esc(qui) + '</span></div>'
      + (e.local && P.local ? '<i class="hm-l">' + esc(e.local) + '</i>' : '') + '</div>'; }

  function carte(d0){ const { iso, plageDe, feteDe } = M, d = iso(d0), i = (d0.getDay() + 6) % 7, auj = iso(M.aujourdhui()), L = entrees(d);
    const off = L.find(x => x.e.type === "conge" || x.e.type === "pedago"), fete = feteDe(d), dd = M.dt(d);
    let h = '<section class="hm-j' + (d === auj ? ' auj' : '') + (i === 0 ? ' hm-lun' : '') + '" data-i="' + i + '" data-d="' + d + '"' + (i === 0 ? ' data-sem="Sem. du ' + dd.getDate() + ' ' + dd.toLocaleDateString("fr-CA", { month:"short" }).replace(".", "") + '"' : '') + '><header><b>' + JN[i] + '</b><span>' + dd.getDate() + ' ' + dd.toLocaleDateString("fr-CA", { month:"short" }) + '</span></header><div class="hm-z">';
    const noel = fete && fete.f && fete.f.id === "noel";
    if (off && !noel) h += '<div class="hm-off" data-g="' + esc(off.g) + '" data-d="' + esc(off.e.d) + '" data-de="' + esc(off.e.de) + '"><b>' + esc(off.e.module) + '</b><span>' + (off.e.type === "pedago" ? "Journée pédagogique" : "Pas de cours") + '</span></div>';   /* 22 déc. : appui long = Modifier / Supprimer */
    else if (noel) h += '<div class="hm-fete" data-d="' + d + '" data-p="am"><b>' + esc(fete.f.msg) + '</b><span>Bon congé!</span></div>';
    else {
      const C = L.filter(x => x.e.type !== "conge" && x.e.type !== "pedago" && x.e.type !== "libre"), par = { am:[], pm:[], soir:[], jour:[] };   /* 22 déc. : une période « Libre » inscrite = case libre (pointillé), pas un cours */
      C.forEach(x => par[plageDe(x.e)].push(x));
      if (fete && fete.f && !C.length) h += '<div class="hm-fete" data-d="' + d + '" data-p="am"><b>' + esc(fete.f.msg) + '</b></div>';
      else {
        if (par.jour.length) h += '<div class="hm-p hm-p2" style="--n:' + (2 * par.jour.length) + '">' + par.jour.map(x => bloc(x.g, x.e, "z-jour", x.gs)).join("") + '</div>';
        else ["am", "pm"].forEach(p => { h += '<div class="hm-p" style="--n:' + Math.max(1, par[p].length) + '">' + (par[p].length ? par[p].map(x => bloc(x.g, x.e, "z-" + p, x.gs)).join("") : '<div class="hm-lib" data-d="' + d + '" data-p="' + p + '">' + p.toUpperCase() + ' · Libre</div>') + '</div>'; });
        if (par.soir.length && P.soir) h += '<div class="hm-p hm-ps" style="--n:' + par.soir.length + '">' + par.soir.map(x => bloc(x.g, x.e, "z-soir", x.gs)).join("") + '</div>';
      }
    }
    return h + '</div></section>'; }

  function rendre(garder){ if (!Z || !actif()) return; M = window.mpHoraire && mpHoraire.mob && mpHoraire.mob(); if (!M) return;
    const { H, ST, iso, plus, lundi } = M, auj = M.aujourdhui();
    if (!BASE) { const w = auj.getDay(); BASE = lundi(w === 0 || w === 6 ? plus(auj, 7) : auj); IDX = w >= 1 && w <= 5 ? w - 1 : 0; }
    if (SEL !== "moi" && !H.groupes[SEL]) SEL = "moi"; if (SEL === "moi" && !ST.moi) SEL = Object.keys(H.groupes)[0] || "moi";
    const G = Object.keys(H.groupes), y0 = null;   /* on revient toujours au jour affiché (BASE + IDX) */
    const fmt = x => x.getDate() + " " + x.toLocaleDateString("fr-CA", { month:"short" });
    /* 22 déc. (Jeremy : « la transition entre les semaines est lente et pas belle ») : une seule bande continue (semaine d'avant, cette semaine,
       semaine d'après); on glisse d'une semaine à l'autre sans rien recharger; la bande s'allonge toute seule aux deux bouts. */
    const semaine = l => [0, 1, 2, 3, 4].map(k => carte(plus(l, k))).join("");
    Z.innerHTML = '<div class="hm-h"><div class="hm-r1"><h2>Horaire<small class="hm-mois"></small></h2><button type="button" class="hm-mod hm-ex" aria-label="Échanges avec mes collègues" title="Échanges"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg><i hidden></i></button><button type="button" class="hm-mod hm-cal" aria-label="Aller à une date" title="Aller à une date"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button><button type="button" class="hm-mod" aria-label="Modifier l\'horaire" title="Modifier l\'horaire"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>'
      + '<div class="hm-seg" role="tablist">' + (ST.moi ? '<button type="button" data-s="moi"' + (SEL === "moi" ? ' class="on"' : '') + '>Moi</button>' : '') + G.map(g => '<button type="button" data-s="' + esc(g) + '"' + (SEL === g ? ' class="on"' : '') + '>' + esc(M.nomG(g)) + '</button>').join("") + '</div>'
      + '<div class="hm-wk"></div></div>'
      + '<div class="hm-car">' + [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => semaine(plus(BASE, 7 * k))).join("") + '</div>';   /* 22 déc. : 9 semaines prêtes à l'ouverture (glisser sans attente) */
    const car = Z.querySelector(".hm-car"), WK = Z.querySelector(".hm-wk"); let PREM = plus(BASE, -28), DERN = plus(BASE, 28); hauteur();
    const bandeau = () => { WK.innerHTML = JC.map((j, i) => { const d = plus(BASE, i); return '<button type="button" data-d="' + iso(d) + '" class="' + (iso(d) === iso(auj) ? 'auj ' : '') + (i === IDX ? 'on' : '') + '">' + j + '<b>' + d.getDate() + '</b></button>'; }).join("");
      /* 23 déc. (Jeremy : « c'est dur de dire on est dans quel mois ») : le mois de la semaine affichée, sous le titre */
      { const a = BASE, b = plus(BASE, 4), mo = (d, o) => d.toLocaleDateString("fr-CA", o), z = Z.querySelector(".hm-mois");
        if (z) z.textContent = a.getMonth() === b.getMonth() ? mo(a, { month:"long", year:"numeric" }) : mo(a, { month:"short" }).replace(".", "") + " – " + mo(b, { month:"short", year:"numeric" }).replace(".", ""); } };
    const posD = d => { const c = car.querySelector('.hm-j[data-d="' + d + '"]'); return c ? c.offsetLeft - parseFloat(getComputedStyle(car).scrollPaddingLeft || 0) : null; };   /* 22 déc. : deux jours à l'écran, le jour choisi à gauche */
    bandeau();
    largeurs(car);
    { const p0 = posD(iso(plus(BASE, (ZN || P.jours) === 5 ? 0 : IDX))); if (p0 != null) { car.style.scrollSnapType = "none"; car.scrollLeft = p0; requestAnimationFrame(() => { car.style.scrollSnapType = ""; }); } }   /* 22 déc. : sans saut ni flash */
    const centre = () => { const mid = car.scrollLeft + parseFloat(getComputedStyle(car).scrollPaddingLeft || 0) + 20; return [...car.querySelectorAll(".hm-j")].find(c => mid >= c.offsetLeft - 6 && mid <= c.offsetLeft + c.offsetWidth + 6); };
    let t = 0, arr = 0;
    car.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { const c = centre(); if (!c) return; const d = M.dt(c.dataset.d), l = lundi(d), i = +c.dataset.i;
        if (iso(l) !== iso(BASE)) { BASE = l; IDX = i; bandeau(); WK.classList.remove("hm-wk-a"); void WK.offsetWidth; WK.classList.add("hm-wk-a"); }
        else if (i !== IDX) { IDX = i; WK.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.d === c.dataset.d)); } });
      clearTimeout(arr); arr = setTimeout(() => {   /* au repos : on allonge la bande si on approche d'un bout */
        const c = centre(); if (!c) return; const l = lundi(M.dt(c.dataset.d));
        if (iso(l) >= iso(plus(DERN, -7))) { let h2 = ""; for (let k = 0; k < 3; k++) { DERN = plus(DERN, 7); h2 += semaine(DERN); } car.insertAdjacentHTML("beforeend", h2); }
        if (iso(l) <= iso(plus(PREM, 7))) { const w0 = car.scrollWidth, x0 = car.scrollLeft; let h2 = ""; for (let k = 0; k < 3; k++) { PREM = plus(PREM, -7); h2 = semaine(PREM) + h2; } car.style.scrollSnapType = "none"; car.insertAdjacentHTML("afterbegin", h2); car.scrollLeft = x0 + car.scrollWidth - w0; requestAnimationFrame(() => { car.style.scrollSnapType = ""; }); } }, 140); }, { passive:true });
    WK.addEventListener("click", ev => { const b = ev.target.closest("button[data-d]"); if (!b) return; const p1 = posD(b.dataset.d); if (p1 != null) car.scrollTo({ left:p1, behavior:"smooth" }); });
    Z.querySelectorAll(".hm-seg button").forEach(b => b.onclick = () => { SEL = b.dataset.s; LS.set("hmSel", SEL); Z.classList.add("hm-chg"); rendre(true); setTimeout(() => Z.classList.remove("hm-chg"), 260); });
    largeurs(car);
    if (PC && !Z.querySelector(".hm-x")) { const r1 = Z.querySelector(".hm-r1"); if (r1) { r1.insertAdjacentHTML("beforeend", '<button type="button" class="hm-mod hm-x" aria-label="Fermer l\'horaire" title="Fermer (Échap)">✕</button>'); r1.querySelector(".hm-x").onclick = () => window.mpHoraire && mpHoraire.fermer(); } }
    pincer(car);
    Z.querySelector(".hm-cal").onclick = allerA;
    { const ex = Z.querySelector(".hm-ex"), n = mpHoraire.echAtt ? mpHoraire.echAtt() : 0; ex.querySelector("i").hidden = !n; ex.querySelector("i").textContent = n; ex.onclick = () => mpHoraire.mobEch && mpHoraire.mobEch(); }
    const md = Z.querySelector(".hm-mod:not(.hm-cal):not(.hm-ex)"); md.setAttribute("aria-label", "Réglages de l'horaire"); md.title = "Réglages"; md.onclick = reglages;
    appuiLong(car); }
    /* 22 déc. (Jeremy : « un bouton pour changer de place dans l'horaire rapidement ») : petit calendrier du mois; toucher un jour = y aller */
  /* 23 déc. (Jeremy : « pincer pour dézoomer et voir la semaine au complet ») : pincer = 1, 2, 3 jours ou la semaine (5) */
  function pincer(car){ let d0 = 0, r = 1, mx = 0, jour = null; const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), NIV = [1, 2, 3, 5];
    /* 23 déc. (Jeremy : « ça doit être smooth ») : l'horaire suit les doigts (transform seulement), puis glisse en douceur vers 1, 2, 3 jours ou la semaine */
    car.addEventListener("touchstart", ev => { if (ev.touches.length !== 2) return; d0 = dist(ev.touches); r = 1; const b = car.getBoundingClientRect(); mx = (ev.touches[0].clientX + ev.touches[1].clientX) / 2;
      const el = document.elementFromPoint(mx, (ev.touches[0].clientY + ev.touches[1].clientY) / 2), j = el && el.closest(".hm-j"); jour = j ? j.dataset.d : null;
      car.style.transition = "none"; car.style.transformOrigin = (mx - b.left) + "px 40%"; car.style.willChange = "transform"; }, { passive:true });
    car.addEventListener("touchmove", ev => { if (ev.touches.length !== 2 || !d0) return; ev.preventDefault(); r = Math.max(.45, Math.min(1.8, dist(ev.touches) / d0)); car.style.transform = "scale(" + r + ")"; }, { passive:false });
    const fin = () => { if (!d0) return; d0 = 0; const n = ZN || P.jours, i = NIV.indexOf(n) < 0 ? 1 : NIV.indexOf(n); let n2 = n;
      if (r < .82) n2 = NIV[Math.min(NIV.length - 1, i + (r < .6 ? 2 : 1))]; else if (r > 1.22) n2 = NIV[Math.max(0, i - (r > 1.55 ? 2 : 1))];
      const doux = (c, de) => { c.style.transition = "none"; c.style.transform = "scale(" + de + ")"; c.style.willChange = "transform"; void c.offsetWidth;
        c.style.transition = "transform .34s cubic-bezier(.2,.8,.2,1)"; c.style.transform = "scale(1)"; setTimeout(() => { c.style.transition = c.style.transform = c.style.willChange = ""; }, 380); };
      if (n2 === n) { doux(car, r); return; }
      if (jour) { const x = M.dt(jour), w = x.getDay(); BASE = M.lundi(x); IDX = w >= 1 && w <= 5 ? w - 1 : 0; }
      const o = car.style.transformOrigin; ZN = n2; rendre(); const c2 = Z.querySelector(".hm-car"); if (!c2) return; c2.style.transformOrigin = o;
      doux(c2, Math.max(.5, Math.min(2.2, r * n2 / n))); };
    car.addEventListener("touchend", ev => { if (ev.touches.length < 2) fin(); }, { passive:true }); car.addEventListener("touchcancel", fin, { passive:true });
    /* 23 déc. (Jeremy : « la roulette de la souris pour zoomer / dézoomer, à la façon pincer ») : roulette vers le haut = moins de jours, vers le bas = plus de jours;
       le glissement horizontal (pavé tactile) continue de changer de semaine */
    let wt = 0; car.addEventListener("wheel", ev => { if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return; ev.preventDefault(); const t = Date.now(); if (t - wt < 380 || Math.abs(ev.deltaY) < 4) return;
      const n = ZN || P.jours, i = NIV.indexOf(n) < 0 ? 1 : NIV.indexOf(n), n2 = NIV[Math.max(0, Math.min(NIV.length - 1, i + (ev.deltaY > 0 ? 1 : -1)))]; if (n2 === n) return; wt = t;
      const el = document.elementFromPoint(ev.clientX, ev.clientY), j = el && el.closest(".hm-j"), ox = ev.clientX - car.getBoundingClientRect().left;
      if (j) { const x = M.dt(j.dataset.d), w = x.getDay(); BASE = M.lundi(x); IDX = w >= 1 && w <= 5 ? w - 1 : 0; }
      ZN = n2; rendre(); const c = Z.querySelector(".hm-car"); if (!c) return;
      c.style.transformOrigin = ox + "px 40%"; c.style.transition = "none"; c.style.transform = "scale(" + Math.max(.6, Math.min(1.7, n2 / n)) + ")"; void c.offsetWidth;
      c.style.transition = "transform .3s cubic-bezier(.2,.8,.2,1)"; c.style.transform = "scale(1)"; setTimeout(() => { c.style.transition = c.style.transform = ""; }, 340); }, { passive:false });
    car.addEventListener("gesturestart", ev => ev.preventDefault()); }
  function allerA(){ document.querySelectorAll(".hm-set").forEach(x => x.remove()); const { iso, plus, lundi } = M, auj = M.aujourdhui(); let mo = new Date(plus(BASE, IDX)); mo.setDate(1);
    const d = document.createElement("div"); d.className = "hm-set"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Aller à une date");
    const dessin = () => { const an = mo.getFullYear(), m = mo.getMonth(), p1 = (new Date(an, m, 1).getDay() + 6) % 7, nb = new Date(an, m + 1, 0).getDate(), vu = iso(plus(BASE, IDX));
      let g = ""; for (let k = 0; k < p1; k++) g += "<i></i>";
      for (let j = 1; j <= nb; j++) { const x = new Date(an, m, j, 12), di = iso(x), we = x.getDay() === 0 || x.getDay() === 6; let pts = ""; if (!we) try { const fe = M.feteDe && M.feteDe(x), L = fe && fe.id === "noel" ? [] : entrees(di).filter(y => y.e.type !== "libre");
          pts = L.slice(0, 4).map(y => '<u style="background:' + (y.e.type === "conge" || y.e.type === "pedago" ? "#c3c9d6" : y.e.type === "plage" ? "#1f9d58" : P.couleur === "prof" && /^#[0-9a-f]{6}$/i.test((M.H.profs[y.e.prof] || {}).c || "") ? M.H.profs[y.e.prof].c : coul(y.e.module)) + '"></u>').join(""); } catch(e){}
        g += '<button type="button" data-d="' + di + '"' + (we ? ' class="we"' : '') + '><b class="' + (di === iso(auj) ? 'auj ' : '') + (di === vu ? 'vu' : '') + '">' + j + '</b><span class="hm-pts">' + pts + '</span></button>'; }
      d.querySelector(".hm-cm").innerHTML = '<div class="hm-cmh"><button type="button" data-m="-1" aria-label="Mois précédent">‹</button><b>' + mo.toLocaleDateString("fr-CA", { month:"long", year:"numeric" }) + '</b><button type="button" data-m="1" aria-label="Mois suivant">›</button></div>'
        + '<div class="hm-cmg"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>' + g + '</div>';
      d.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mo = new Date(an, m + +b.dataset.m, 1); dessin(); });
      d.querySelectorAll(".hm-cmg [data-d]").forEach(b => b.onclick = () => aller(M.dt(b.dataset.d))); };
    const aller = x => { const w = x.getDay(); BASE = lundi(w === 0 || w === 6 ? plus(x, w === 6 ? 2 : 1) : x); IDX = w >= 1 && w <= 5 ? w - 1 : 0; fermer(); setTimeout(() => { Z.classList.add("hm-chg"); rendre(); setTimeout(() => Z.classList.remove("hm-chg"), 260); }, 120); };
    d.innerHTML = '<div class="hm-sv"></div><div class="hm-sp"><div class="hm-sg"></div><h3>Mois</h3><div class="hm-qk"><button type="button" data-q="0">Aujourd\'hui</button><button type="button" data-q="7">Semaine prochaine</button><button type="button" data-q="-7">Semaine passée</button></div><div class="hm-cm"></div><button type="button" class="hm-sok">Fermer</button></div>';
    document.body.appendChild(d); dessin(); requestAnimationFrame(() => d.classList.add("on"));
    const fermer = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 280); };
    d.querySelector(".hm-sv").onclick = fermer; d.querySelector(".hm-sok").onclick = fermer;
    d.querySelectorAll("[data-q]").forEach(b => b.onclick = () => aller(+b.dataset.q ? plus(plus(BASE, IDX), +b.dataset.q) : auj)); }
  function reglages(){ document.querySelectorAll(".hm-set").forEach(x => x.remove());
    const ad = typeof window.mpHoraireModifier === "function", seg = (k, L) => '<div class="hm-sseg" data-k="' + k + '">' + L.map(([v, t]) => '<button type="button" data-v="' + v + '"' + (String(P[k]) === String(v) ? ' class="on"' : '') + '>' + t + '</button>').join("") + '</div>';
    const sw = (k, t, st) => '<label class="hm-sw"><span><b>' + t + '</b>' + (st ? '<small>' + st + '</small>' : '') + '</span><input type="checkbox" data-k="' + k + '"' + (P[k] ? ' checked' : '') + '><i></i></label>';
    const d = document.createElement("div"); d.className = "hm-set"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Réglages de l'horaire");
    d.innerHTML = '<div class="hm-sv"></div><div class="hm-sp"><div class="hm-sg"></div><h3>Réglages de l\'horaire</h3>'
      + '<h4>Jours à l\'écran</h4>' + seg("jours", [[1, "1 jour"], [2, "2 jours"], [3, "3 jours"]])
      + '<h4>Couleur des cours</h4>' + seg("couleur", [["prof", "Par enseignant"], ["matiere", "Par matière"]])
      + '<h4>Afficher</h4><div class="hm-sl">' + sw("local", "Locaux") + sw("prec", "Précisions", "Le texte sous le nom du cours (groupes, consignes…)") + sw("soir", "Cours du soir") + '</div>'
      + '<h4>À l\'ouverture</h4>' + seg("ouvrir", [["moi", "Mon horaire"], ["dernier", "Dernier groupe vu"]])
      + '<h4>Envoyer en PDF</h4><div class="hm-2b"><button type="button" class="hm-sb" data-pdf="0">Cette semaine</button><button type="button" class="hm-sb" data-pdf="1">Ce mois</button></div>'
      + (ad ? '<h4>Modifier</h4><button type="button" class="hm-sb" data-rp>Remplacer un enseignant…</button>' : '')
      + '<button type="button" class="hm-sok">Terminé</button></div>';
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add("on"));
    const fermer = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 280); };
    d.querySelector(".hm-sv").onclick = fermer; d.querySelector(".hm-sok").onclick = fermer;

    d.querySelectorAll(".hm-sseg button").forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k; P[k] = k === "jours" ? +b.dataset.v : b.dataset.v; garderP();
      b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); rendre(true); });
    d.querySelectorAll(".hm-sw input").forEach(i => i.onchange = () => { P[i.dataset.k] = i.checked; garderP(); rendre(true); });
    const rp = d.querySelector("[data-rp]"); if (rp) rp.onclick = () => { fermer(); setTimeout(() => window.mpHoraireModifier && mpHoraireModifier({ remplacer:true }), 200); };   /* 22 déc. (Jeremy : « les remplacements, on y a accès comment ») */
    d.querySelectorAll("[data-pdf]").forEach(b => b.onclick = () => { if (!(window.mpHoraire && mpHoraire.pdf)) return; b.disabled = true; const t = b.textContent; b.textContent = "Préparation…";
      mpHoraire.pdf(b.dataset.pdf === "1", M.iso(M.plus(BASE, IDX))).catch(e => alert("PDF impossible : " + ((e && e.message) || "erreur"))).finally(() => { b.disabled = false; b.textContent = t; }); }); }
  function hauteur(){ const car = Z && Z.querySelector(".hm-car"); if (!car) return;
    if (PC) { car.style.height = Math.max(320, innerHeight - car.getBoundingClientRect().top - 18) + "px"; return; } const nav = document.querySelector(".tabbar, .cc-nav, nav.bas, #ccNav") ; const nb = nav ? nav.getBoundingClientRect().height : 84;
    const top = car.getBoundingClientRect().top + scrollY - (document.querySelector(".top") ? 0 : 0); car.style.height = Math.max(innerHeight < 520 ? 220 : 340, Math.min(innerHeight < 520 ? 9999 : 540, Math.round((innerHeight - car.getBoundingClientRect().top - nb - 14) * .8))) + "px";   /* 22 déc. (Jeremy : « un peu trop étiré vers le bas ») */ }

  /* 23 déc. (Jeremy : « long press, on pourrait ajouter un rendez-vous… ça le met dans notre horaire et dans celui de l'élève ») */
  function appui(c, el){ const ad = typeof window.mpHoraireModifier === "function";
    if (el.dataset.rdv && mpHoraire.mobFiche) { mpHoraire.mobFiche(c.g, c.d, c.de); return; }   /* un rendez-vous : sa fiche (déplacer, annuler) */
    if (!c.de && !c.vide) return;
    c.a = el.dataset.a || ""; c.p = c.p || (c.de && c.de >= "16:30" ? "soir" : c.de && c.de >= "12:00" ? "pm" : "am");
    if (ad) { mpHoraireModifier(c, el); return; }
    feuille("Que veux-tu faire?", [["rdv", "Rendez-vous avec un élève"]].concat(el.dataset.mien && mpHoraire.mobFiche ? [["ens", "Changer l'enseignant"]] : []), a => {
      if (a === "rdv") rdvFeuille(c); else if (mpHoraire.mobFiche(c.g, c.d, c.de)) setTimeout(() => { const x = document.querySelector("#hgOv .hg-bulle:not([hidden]) [data-echp]"); if (x) x.click(); }, 60); }); }
  function feuille(titre, L, fn){ document.querySelectorAll(".hm-set").forEach(x => x.remove()); const d = document.createElement("div"); d.className = "hm-set"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", titre);
    d.innerHTML = '<div class="hm-sv"></div><div class="hm-sp"><div class="hm-sg"></div><h3>' + esc(titre) + '</h3>' + L.map(([k, t]) => '<button type="button" class="hm-sb" data-k="' + k + '">' + esc(t) + '</button>').join("") + '<button type="button" class="hm-sok hm-sx">Annuler</button></div>';
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add("on")); const fermer = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 280); };
    d.querySelector(".hm-sv").onclick = fermer; d.querySelector(".hm-sx").onclick = fermer; d.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { fermer(); setTimeout(() => fn(b.dataset.k), 220); }); }
  const RDV_T = ["Récupération", "Rencontre", "Reprise d'examen", "Rattrapage", "Suivi"], HP = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
  async function rdvFeuille(c){ document.querySelectorAll(".hm-set").forEach(x => x.remove()); c = c || {};
    if (!M) try { M = window.mpHoraire && mpHoraire.mob && mpHoraire.mob() || null; } catch(e){}   /* 23 déc. : aussi depuis la page Dossiers, sans avoir ouvert l'horaire */
    const AUJ = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const per = { am:["08:30", "09:30"], pm:["13:00", "14:00"], soir:["17:00", "18:00"] }[c.p || "pm"] || ["13:00", "14:00"], de0 = c.de && !c.vide ? c.de : per[0], a0 = c.de && !c.vide && c.a ? c.a : per[1];
    const d = document.createElement("div"); d.className = "hm-set hm-rdv"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Rendez-vous avec un élève");
    d.innerHTML = '<div class="hm-sv"></div><div class="hm-sp"><div class="hm-sg"></div><h3>Rendez-vous avec un élève</h3>'
      + '<h4>Groupe</h4><div class="hm-chips" data-gr><span class="hm-sn">Chargement de tes groupes…</span></div>'
      + '<h4>Élève</h4><div class="hm-chips" data-el><span class="hm-sn">Choisis un groupe.</span></div>'
      + '<h4>Pour</h4><div class="hm-chips" data-ty>' + RDV_T.map((t, i) => '<button type="button" data-v="' + esc(t) + '"' + (i ? '' : ' class="on"') + '>' + esc(t) + '</button>').join("") + '</div>'
      + '<h4>Quand</h4><div class="hm-rq"><input type="date" data-d value="' + esc(c.d || AUJ) + '" min="' + AUJ + '"><input type="time" data-de value="' + de0 + '" step="300" aria-label="De"><span>à</span><input type="time" data-a value="' + a0 + '" step="300" aria-label="À"></div>'
      + '<h4>Précision <small>(facultatif)</small></h4><input type="text" class="hm-rx" data-x maxlength="60" placeholder="ex. Local de plomberie">'
      + '<p class="hm-rr" data-r></p><button type="button" class="hm-sok" data-env disabled>Envoyer le rendez-vous</button><button type="button" class="hm-sb hm-sx">Annuler</button></div>';
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add("on"));
    const fermer = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 280); }, $ = q => d.querySelector(q), R = $("[data-r]");
    $(".hm-sv").onclick = fermer; $(".hm-sx").onclick = fermer;
    $("[data-ty]").querySelectorAll("button").forEach(b => b.onclick = () => { $("[data-ty]").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
    let G = "", EL = [];
    const choisis = () => [...$("[data-el]").querySelectorAll("button.on[data-c]")].map(b => b.dataset.c);
    const maj = () => { const n = choisis().length, b = $("[data-env]"); b.disabled = !n; b.textContent = n > 1 ? "Envoyer à " + n + " élèves" : "Envoyer le rendez-vous"; };
    const eleves = async g => { G = g; $("[data-gr]").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.g === g)); const Z = $("[data-el]");
      try { EL = (await CLASSE.eleves(g)).filter(e => e.c).sort((a, b) => String(a.p).localeCompare(String(b.p), "fr")); } catch(e){ EL = []; }
      Z.innerHTML = EL.length ? EL.map(e => '<button type="button" data-c="' + esc(String(e.c)) + '">' + esc(e.p || ("No " + e.c)) + '</button>').join("") + (EL.length > 1 ? '<button type="button" class="hm-tous" data-tous>Tout le groupe</button>' : '') : '<span class="hm-sn">Aucun élève dans ce groupe.</span>';
      Z.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { b.classList.toggle("on"); maj(); });
      const t = Z.querySelector("[data-tous]"); if (t) t.onclick = () => { const tous = choisis().length === EL.length; Z.querySelectorAll("[data-c]").forEach(b => b.classList.toggle("on", !tous)); maj(); };
      maj(); };
    try { if (!window.CLASSE && window.mpClasseIci) await mpClasseIci(); if (!window.CLASSE) throw 0; await CLASSE.pret();
      const GR = (await CLASSE.groupes()).map(x => x.g).filter(Boolean); if (!d.isConnected) return;
      if (!GR.length) { $("[data-gr]").innerHTML = '<span class="hm-sn">Aucun groupe dans ta Gestion de classe.</span>'; return; }
      $("[data-gr]").innerHTML = GR.map(g => '<button type="button" data-g="' + esc(g) + '">' + esc(M && M.nomG ? M.nomG(g) : g) + '</button>').join("");
      $("[data-gr]").querySelectorAll("button").forEach(b => b.onclick = () => eleves(b.dataset.g));
      eleves(GR.find(g => c.g && (g === c.g || HP(g) === HP(c.g))) || (SEL !== "moi" && GR.find(g => HP(g) === HP(SEL))) || GR[0]);
    } catch(e){ $("[data-gr]").innerHTML = '<span class="hm-sn">Tes groupes n\'ont pas pu être chargés. Vérifie la connexion.</span>'; }
    $("[data-env]").onclick = async ev => { const b = ev.currentTarget, codes = choisis(), q = k => $(k).value.trim();
      const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || '""') || ""; } catch(x){}
      if (!j) { R.textContent = "Ouvre « Portail » une fois sur cet appareil (clé d'approbation)."; return; }
      const r0 = { d:q("[data-d]"), de:q("[data-de]"), a:q("[data-a]"), type:($("[data-ty] .on") || {}).dataset ? $("[data-ty] .on").dataset.v : "Rendez-vous", etx:q("[data-x]") }; if (!r0.etx) delete r0.etx;
      if (!r0.d || !r0.de || !r0.a || r0.a <= r0.de) { R.textContent = "Choisis la date et une heure de fin après le début."; return; }
      const jl = new Date(r0.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }), h = v => v.replace(":", " h ").replace(/ h 00$/, " h");
      const texte = r0.type + ", " + jl + ", " + h(r0.de) + " à " + h(r0.a) + (r0.etx ? " (" + r0.etx + ")" : "");
      b.disabled = true; b.textContent = "Envoi…"; R.textContent = ""; let ok = 0, err = "";
      const k = "mpRdvProf|" + id; let L0 = []; try { L0 = (JSON.parse(localStorage.getItem(k) || "[]") || []).filter(y => y && y.rdv && y.rdv.d >= new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)); } catch(x){}
      for (const cd of codes) { const r = Object.assign({}, r0, { c:cd });
        try { const y = await fetch("https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/rdv_envoyer_eleve", { method:"POST", headers:{ apikey:"sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh", "Content-Type":"application/json" }, body:JSON.stringify({ p_ens:id, p_jeton:j, p_groupe:G, p_code:cd, p_rdv:r, p_texte:texte }) }).then(x => x.ok ? x.json() : null);
          if (y && y.ok) { ok++; L0.push({ id:y.id, groupe:G, rdv:r }); } else { err = y && y.err === "cle" ? "clé d'approbation manquante (ouvre « Portail »)" : y && y.err === "date" ? "date passée ou trop loin" : "refusé par le serveur"; if (y && y.err === "cle") break; } }
        catch(x){ err = "serveur injoignable"; break; } }
      try { localStorage.setItem(k, JSON.stringify(L0.slice(-60))); } catch(x){}
      if (ok) { R.textContent = ok > 1 ? "Envoyé à " + ok + " élèves." : "Envoyé."; try { await (mpHoraire.rdvRecharger && mpHoraire.rdvRecharger()); } catch(x){} rendre(true); setTimeout(fermer, err ? 2200 : 700); }
      if (err) R.textContent = (ok ? ok + " envoyé(s). " : "Pas envoyé : ") + err + ".";
      b.disabled = false; maj(); }; }
  window.mpHoraireRdv = rdvFeuille;
  function appuiLong(car){ let lp = null; const fin = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
    const cible = el => { const b = el.closest(".hm-b, .hm-off[data-de]"); if (b) return [{ g:b.dataset.g, d:b.dataset.d, de:b.dataset.de }, b];
      const f = el.closest(".hm-fete[data-d]"); if (f) { const off = f.closest(".hm-j") && null; return [{ g:SEL === "moi" ? null : SEL, d:f.dataset.d, p:"am", vide:true }, f]; }
      const l = el.closest(".hm-lib"); if (l) return [{ g:SEL === "moi" ? null : SEL, d:l.dataset.d, p:l.dataset.p, vide:true }, l]; return null; };
    car.addEventListener("pointerdown", ev => { const c = cible(ev.target); if (!c) return; fin();
      c[1].classList.add("hm-press"); lp = { x:ev.clientX, y:ev.clientY, el:c[1], t:setTimeout(() => { c[1].classList.remove("hm-press"); lp = null; LPT = Date.now(); try { navigator.vibrate && navigator.vibrate(15); } catch(x){} appui(c[0], c[1]); }, 500) }; });
    const annuler = () => { if (lp) lp.el.classList.remove("hm-press"); fin(); };
    car.addEventListener("contextmenu", ev => { const c = cible(ev.target); if (!c) return; ev.preventDefault(); fin(); c[1].classList.remove("hm-press"); LPT = Date.now(); appui(c[0], c[1]); });   /* 23 déc. : à l'ordinateur, clic droit */
    car.addEventListener("pointermove", ev => { if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) annuler(); }, { passive:true });
    ["pointerup", "pointercancel", "scroll"].forEach(t => car.addEventListener(t, annuler, true));
    car.addEventListener("contextmenu", ev => { if (cible(ev.target)) ev.preventDefault(); });
    car.addEventListener("click", ev => { /* 23 déc. (Jeremy) : le toucher court n'ouvre plus la fiche; « Changer l'enseignant » est dans l'appui long */
      const l = ev.target.closest(".hm-lib"); if (!l || typeof window.mpHoraireColler !== "function") return;   /* 22 déc. : cours copié → toucher une case libre le colle */
      if (mpHoraireColler({ g:SEL === "moi" ? null : SEL, d:l.dataset.d, p:l.dataset.p })) { l.classList.add("hm-press"); l.textContent = "Collage…"; } }); }

  const actif = () => MQ.matches || !!(PC && Z && PC.contains(Z));
  /* largeur exacte des colonnes en mode semaine (Safari calcule les % autrement) */
  function largeurs(car){ const n = ZN || P.jours; Z.className = "hm hm-n" + n + (PC ? " hm-pc" : ""); Z.style.setProperty("--hm-n", n);
    if (!car.clientWidth) return; const cs = getComputedStyle(car), g = parseFloat(cs.columnGap) || 4; Z.style.setProperty("--hm-cw", ((car.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4 * g) / 5) + "px"); }
  /* 23 déc. (Jeremy : « la même horaire sur le site, section Mon horaire ») : plein écran à l'ordinateur, appelé par horaire-groupe.js (Mon horaire, enseignant) */
  function monterPC(){ try { if (localStorage.getItem("hmPC") === "0") return false; } catch(e){} demonterPC(); PC = document.createElement("div"); PC.className = "hm-pcw"; Z = document.createElement("div"); Z.className = "hm"; PC.appendChild(Z); document.body.appendChild(PC);
    document.documentElement.classList.add("hm-on", "hm-pcon"); BASE = null; ZN = MQ.matches ? 0 : 5; rendre();
    { const p0 = PC, att = n => { if (PC !== p0) return; if (getComputedStyle(p0).position === "fixed") { rendre(); setTimeout(() => { if (PC === p0) { hauteur(); const c = Z && Z.querySelector(".hm-car"); if (c) largeurs(c); } }, 350); } else if (n < 80) setTimeout(() => att(n + 1), 50); };
      if (getComputedStyle(p0).position !== "fixed") att(0); else setTimeout(() => { if (PC === p0) hauteur(); }, 350); }   /* la feuille de style arrive parfois après le script */
    return true; }
  function demonterPC(){ if (!PC) return; const p = PC; PC = null; if (Z && p.contains(Z)) Z = null; p.remove(); document.querySelectorAll(".hm-set").forEach(x => x.remove());
    document.documentElement.classList.remove("hm-pcon"); if (!MQ.matches || !document.getElementById("ccHor")) document.documentElement.classList.remove("hm-on"); }
  /* branchement : #ccHor (onglet Horaire du Portail) */
  function monter(){ const h = document.getElementById("ccHor"); if (!h) return; if (PC) demonterPC(); h.querySelectorAll(".hm-sq").forEach(x => x.remove()); if (!Z || !h.contains(Z)) { Z = document.createElement("div"); Z.className = "hm"; h.appendChild(Z); }
    document.documentElement.classList.toggle("hm-on", MQ.matches); BASE = null; ZN = 0; rendre();
    /* 23 déc. (Jeremy) : l'horaire s'ouvre toujours à la date d'aujourd'hui (onglet réaffiché ou retour dans l'appli après 10 min) */
    if (!h._hmObs) { h._hmObs = new MutationObserver(() => { if (!h.hidden && Z && h.contains(Z) && MQ.matches) { BASE = null; rendre(); } }); h._hmObs.observe(h, { attributes:true, attributeFilter:["hidden"] }); } }
  { let caché = 0; document.addEventListener("visibilitychange", () => { if (document.hidden) caché = Date.now(); else if (caché && Date.now() - caché > 6e5 && Z && MQ.matches) { const h = document.getElementById("ccHor"); if (h && !h.hidden && h.contains(Z)) { BASE = null; rendre(); } } }); }
  MQ.addEventListener && MQ.addEventListener("change", () => { document.documentElement.classList.toggle("hm-on", actif()); if (actif()) rendre(true); });
  addEventListener("resize", () => { hauteur(); const c = Z && Z.querySelector(".hm-car"); if (c) largeurs(c); }, { passive:true });
  /* 22 déc. (Jeremy : « la page devient blanche et écrit Chargement… pas dans la nouvelle interface ») : chargement dessiné comme l'horaire */
  function squelette(z){ if (!MQ.matches || !z) return false; document.documentElement.classList.add("hm-on");
    z.insertAdjacentHTML("afterbegin", '<div class="hm hm-sq" aria-label="Chargement de l\'horaire"><div class="hm-h"><div class="hm-r1"><h2>Horaire</h2></div><div class="hm-seg"><i></i><i></i><i></i></div><div class="hm-wk">' + JC.map(j => '<button type="button">' + j + '<b>·</b></button>').join("") + '</div></div><div class="hm-car"><section class="hm-j"><i></i><i></i></section><section class="hm-j"><i></i><i></i></section></div></div>'); return true; }
  window.mpHoraireMobile = { monter, monterPC, demonterPC, squelette, rendre:() => rendre(true) };
})();
