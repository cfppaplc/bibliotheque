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
  /* 29 nov. (Jeremy : « sur Accès, les élèves pourraient voir leur horaire ») : ouvrir({ eleve:true, groupe, fichier }) = compte de groupe d'élèves,
     fichier horaires/groupe-<GROUPE>.chiffre.json (son groupe seulement, sans notes). Ni filtre par prof, ni « Mon horaire », ni autre groupe; clair par défaut (.hg-el). */
  async function donnees(f){
    f = f || "horaires/groupes.chiffre.json";
    if (!H || H._f !== f) { H = await AC.lireProtege(f); H._f = f; }
    let R = (typeof REGLAGES !== "undefined" && REGLAGES) || null;
    if (!R || !R.horaireCouleurs) { try { R = await (await fetch("reglages.json", { cache:"no-cache" })).json(); } catch(e){ R = null; } }
    const C = (R && R.horaireCouleurs) || {};
    for (const k in H.profs) H.profs[k].c = /^#[0-9a-f]{6}$/i.test(C[k] || "") ? C[k] : H.profs[k].couleur;
    return H; }

  const lire = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };

  function plageDe(e){ return e.de < "12:00" ? (e.a >= "15:00" ? "jour" : "am") : e.de < "17:00" ? "pm" : "soir"; }
  /* 14 déc. (Jeremy : « une option pour cacher les rendez-vous et les absences quand je regarde l'horaire avec les élèves au début de la semaine ») :
     bouton « Cacher rendez-vous et absences » (enseignant), retenu sur l'appareil (localStorage.hgDiscret). */
  const discret = () => { try { return localStorage.hgDiscret === "1"; } catch(e){ return false; } };
  const btnDisc = () => ST && !ST.el ? '<button class="hg-disc" data-disc aria-pressed="' + discret() + '">' + (discret() ? "Rendez-vous et absences cachés" : "Cacher rendez-vous et absences") + '</button>' : '';
  function duJour(g, d){ const D = discret(); return (H.horaire[g] || []).filter(e => e.d === d && !(D && e.rdvProf)); }
  /* 29 nov. (Jeremy : « on devrait pouvoir superposer plusieurs groupes ») : ST.groupes = groupes actifs (au moins un; localStorage hgGroupes;
     liste tirée des données). Journée d'un ou plusieurs groupes : [groupe, plage, index]; plage verte / congé / pédago une seule fois. */
  function entreesJour(d, gs){
    const out = [], vu = new Set();
    for (const g of gs) duJour(g, d).forEach((e, k) => { if (e.type === "plage" || e.type === "conge" || e.type === "pedago") { const c = e.type + e.de; if (vu.has(c)) return; vu.add(c); } out.push([g, e, k]); });
    return out.sort((a, b) => a[1].de.localeCompare(b[1].de)); }
  const offJour = L => !L.some(([, e]) => e.type === "cours" || e.type === "autre") && L.find(([, e]) => e.type === "conge" || e.type === "pedago");
  function conflits(L){   /* même prof dans deux groupes au même moment */
    const c = new Set();
    L.forEach(([g, e], i) => L.forEach(([g2, e2], j) => { if (i < j && g !== g2 && e.type === "cours" && e2.type === "cours" && e.prof && e.prof === e2.prof && e.de < e2.a && e2.de < e.a) { c.add(e); c.add(e2); } }));
    return c; }
  const CONF = '<p class="hg-cf">Même prof à deux endroits</p>';
  /* 29 nov. (Jeremy : « du 23 déc. au 6 janvier, mets "Joyeuses fêtes" avec une petite animation ») : dates à changer ici au besoin (MM-JJ).
     Les cours réels de la période (ex. Soudage du soir) restent affichés; la case fêtes remplace seulement AM / PM sans cours. */
  const FETES = { de:"12-23", a:"01-05" };   /* 22 déc. (Jeremy : « du 23 au 5 janvier c'est Joyeuses fêtes pour tous les horaires ») */
  const estFete = d => { const md = String(d).slice(5); return FETES.de <= FETES.a ? md >= FETES.de && md <= FETES.a : md >= FETES.de || md <= FETES.a; };
  /* 29 nov. (Jeremy : « des plus beaux flocons, et on pourrait voir passer le père Noël ») : flocons = cristaux à 6 branches en SVG (4 dessins,
     définis une fois dans #hgFlocons), chute lente avec balancement et rotation douce (CSS, transform / opacity). */
  /* 29 nov. (Jeremy : « fais les autres fêtes ») : dessins originaux simples des autres fêtes (symboles #hgFx…, même cadre 21 × 21 que les flocons;
     contour --fk-o selon le thème, couleurs en attributs ou en style en ligne car les règles CSS n'entrent pas dans les <use>) */
  const FO = 'stroke:var(--fk-o,rgba(10,20,40,.35));stroke-width:var(--fk-ow,2.4);paint-order:stroke;stroke-linejoin:round';
  const SY = (id, g) => '<symbol id="hgFx' + id + '" viewBox="-10.5 -10.5 21 21">' + g + '</symbol>';
  const PA = (d, f, st) => '<path d="' + d + '" fill="' + f + '" style="' + FO + (st || '') + '"/>';
  const D_COEUR = "M0 8.4C-6.4 3.4-9.2.2-9.2-3.2-9.2-6-7.2-7.8-4.8-7.8-2.8-7.8-1.2-6.6 0-4.8 1.2-6.6 2.8-7.8 4.8-7.8 7.2-7.8 9.2-6 9.2-3.2 9.2.2 6.4 3.4 0 8.4Z";
  const D_OEUF = "M0-8.6C3.8-8.6 6.6-2.4 6.6 2 6.6 6 3.8 8.6 0 8.6-3.8 8.6-6.6 6-6.6 2-6.6-2.4-3.8-8.6 0-8.6Z";
  const D_ERABLE = "M0-9.6L1.6-5.6L4-6.6L3.2-2.6L7.6-4L6.4-1L9-.2L4.6 3.2L5.4 5.2L1 4.4L.7 8H-.7L-1 4.4L-5.4 5.2L-4.6 3.2L-9-.2L-6.4-1L-7.6-4L-3.2-2.6L-4-6.6L-1.6-5.6Z";
  const D_LYS = "M0-10C2.8-6.8 3-3.2 1.3 0H-1.3C-3-3.2-2.8-6.8 0-10Z M1.4 1.2C1.8-2.6 4.6-5.2 7.6-4 10-3 9.6.4 7.4.9 8.2-.9 7-2.2 5.6-1.6 4.2-1 3.6.4 3.6 1.2Z"
    + " M-1.4 1.2C-1.8-2.6-4.6-5.2-7.6-4-10-3-9.6.4-7.4.9-8.2-.9-7-2.2-5.6-1.6-4.2-1-3.6.4-3.6 1.2Z M-5 1.2H5V3.4H-5Z M-1.3 3.4C-1.6 5.6-2.8 7.4-4.4 8.4H4.4C2.8 7.4 1.6 5.6 1.3 3.4Z";
  const D_CS = "M0-3L1.2-4.8 1.7-2.5C3.6-3.4 7-5.6 10.6-6.6 9.9-4 9.6-1.6 9.8.8 8.6-.5 7.2-.7 6.2.6 5.5-.9 4-1.1 3 .5 2.4 1.7 1.4 2.7 0 3.1-1.4 2.7-2.4 1.7-3 .5-4-1.1-5.5-.9-6.2.6-7.2-.7-8.6-.5-9.8.8-9.6-1.6-9.9-4-10.6-6.6-7-5.6-3.6-3.4-1.7-2.5L-1.2-4.8Z";
  const RAYONS = (r0, r1, n) => Array.from({ length:n }, (_, i) => { const a = i * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a); return 'M' + (c * r0).toFixed(2) + ' ' + (s * r0).toFixed(2) + 'L' + (c * r1).toFixed(2) + ' ' + (s * r1).toFixed(2); }).join("");
  const ECLAT = c => SY("Ecl" + c[0], '<path d="' + RAYONS(3, 8.4, 12) + '" fill="none" stroke-linecap="round" style="stroke:' + c[1] + ';stroke-width:1.3"/>'
    + Array.from({ length:12 }, (_, i) => { const a = (i + .5) * Math.PI / 6; return '<circle cx="' + (Math.cos(a) * 9.4).toFixed(2) + '" cy="' + (Math.sin(a) * 9.4).toFixed(2) + '" r=".9" style="fill:' + c[1] + '"/>'; }).join(""));
  const FXS = SY("Cit", '<g fill="none" style="stroke:var(--fk-o,rgba(10,20,40,.35));stroke-width:calc(var(--fk-ow,2.4) * 1.3)"><ellipse cx="-3.4" cy="2.4" rx="4.6" ry="6.2"/><ellipse cx="3.4" cy="2.4" rx="4.6" ry="6.2"/><ellipse cy="2.4" rx="4.4" ry="6.8"/></g>'
      + '<g stroke="#a8541a" stroke-width=".7"><ellipse cx="-3.4" cy="2.4" rx="4.6" ry="6.2" fill="#e07b22"/><ellipse cx="3.4" cy="2.4" rx="4.6" ry="6.2" fill="#e07b22"/><ellipse cy="2.4" rx="4.4" ry="6.8" fill="#f39234"/></g>'
      + '<path d="M0-4q.2-3 2.6-4.6" fill="none" stroke="#4d7a2a" stroke-width="2" stroke-linecap="round"/><path fill="#5b2a07" d="M-4.2 1.2l1.5-2.4 1.5 2.4zM1.2 1.2l1.5-2.4 1.5 2.4zM-4.4 4.2q4.4 3.2 8.8 0l-1.4 2.2q-3 1.8-6 0z"/>')
    + SY("Cs", '<g transform="scale(.9)">' + PA(D_CS, "none", ';fill:var(--fx-cs,#3b2d5c)') + '</g>')
    + SY("Coeur1", PA(D_COEUR, "#e4507f") + '<path d="M-6.2-3.4q.3-2 2.3-2.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/>')
    + SY("Coeur2", PA(D_COEUR, "#f28aab") + '<path d="M-6.2-3.4q.3-2 2.3-2.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/>')
    + SY("Sol", '<path d="' + RAYONS(6.6, 9.6, 10) + '" fill="none" stroke="#f0b429" stroke-width="1.6" stroke-linecap="round"/><circle r="5.2" fill="#f6c945" style="' + FO + '"/>')
    + [["1", "#7fc0ef", '<path d="M-6.2 .8l2.07-1.8 2.07 1.8 2.07-1.8 2.07 1.8 2.07-1.8 2.07 1.8" fill="none" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M-5.6 5H5.6" stroke="#3f86c4" stroke-width="1.2"/>'],
       ["2", "#f3a1c4", '<circle cx="-2.6" cy="-2" r="1.1" fill="#fff"/><circle cx="2.4" cy="-1" r="1.1" fill="#fff"/><circle cx="-.4" cy="2.6" r="1.1" fill="#fff"/><circle cx="3" cy="5" r="1" fill="#fff"/><circle cx="-3.6" cy="5" r="1" fill="#fff"/>'],
       ["3", "#a9d878", '<path d="M-6 -.8H6M-6.4 3.4H6.4" stroke="#fff" stroke-width="1.4"/><path d="M-5.8 1.3H5.8" stroke="#f6c945" stroke-width="1.3"/>']].map(([k, c, g]) => SY("Oeuf" + k, PA(D_OEUF, c) + g)).join("")
    + [["1", "#d94f2a"], ["2", "#e8962b"], ["3", "#c0392b"]].map(([k, c]) => SY("Erable" + k, PA(D_ERABLE, c) + '<path d="M0 7.6V10.2" stroke="' + c + '" stroke-width="1.3" stroke-linecap="round"/>')).join("")
    + [["1", "#5f9f47"], ["2", "#8dbd55"]].map(([k, c]) => SY("Feuille" + k, PA("M0-9.6C5.6-6.4 7-.4 0 9.6-7-.4-5.6-6.4 0-9.6Z", c) + '<path d="M0-7V9.4" stroke="#3f7a2f" stroke-width=".8" fill="none"/>')).join("")
    + SY("Lys1", PA(D_LYS, "#2f6fd6")) + SY("Lys2", '<path d="' + D_LYS + '" fill="#fff" style="stroke:#2f6fd6;stroke-width:1.1;paint-order:stroke;stroke-linejoin:round"/>')
    + [["1", "#f4c542"], ["2", "#5fb0e8"], ["3", "#e86a8a"]].map(([k, c]) => SY("Conf" + k, '<rect x="-2.6" y="-5" width="5.2" height="10" rx="1" fill="' + c + '" style="' + FO + '"/>')).join("")
    + SY("Conf4", '<circle r="4" fill="#7cc576" style="' + FO + '"/>')
    + [["1", "#4f8ff0"], ["2", "#f3cf6a"], ["3", "var(--fx-bl,#fff)"]].map(ECLAT).join("");
  const BR = ["M0 0V-8.6M-2.6-6.2L0-4.4L2.6-6.2",
    "M0 0V-8.6M-2.2-3.6L0-2.4L2.2-3.6M-2.6-7L0-5.4L2.6-7",
    "M0 0V-6M0-6L-1.6-7.8L0-9.6L1.6-7.8Z M-2.4-3.2L0-1.8L2.4-3.2",
    "M0 0V-8.6M-1.8-3H1.8M-2.6-5.8H2.6M-1.2-8H1.2"];
  const DEFS = '<svg id="hgFlocons" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + BR.map((b, i) => '<symbol id="hgFk' + (i + 1) + '" viewBox="-10.5 -10.5 21 21">'
    /* styles en ligne (copiés dans chaque <use>) : couleurs par variables héritées (--fk-o contour, --fk-c cristal), selon le thème */
    + '<g fill="none" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--fk-o,rgba(10,20,40,.35));stroke-width:var(--fk-ow,2.4)">' + [0, 60, 120, 180, 240, 300].map(a => '<path d="' + b + '" transform="rotate(' + a + ')"/>').join("") + '</g>'
    + '<g fill="none" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--fk-c,#eef6ff);stroke-width:1.3">' + [0, 60, 120, 180, 240, 300].map(a => '<path d="' + b + '" transform="rotate(' + a + ')"/>').join("") + '</g><circle r="0.9" style="fill:var(--fk-c,#eef6ff)"/></symbol>').join("") + FXS + '</defs></svg>';
  const FLK = (() => { let h = '<span class="hg-flk" aria-hidden="true">', r = 7;
    for (let i = 0; i < 9; i++) { r = (r * 37 + 11) % 97; const x = 4 + (i * 11 + r % 9) % 92, sz = 11 + (r % 12), t = 9 + (r % 6), d = -((i * 1.7 + r % 5) % t).toFixed(1);
      h += '<i style="--x:' + x + '%;--s:' + sz + 'px;--t:' + t + 's;--d:' + d + 's;--r:' + (r % 2 ? 1 : -1) + '"><svg viewBox="0 0 21 21"><use href="#hgFk' + (1 + i % 4) + '" width="21" height="21"/></svg></i>'; }
    return h + '</span>'; })();
  /* Père Noël : silhouette originale (traîneau, père Noël, 3 rennes; nez rouge du renne de tête) + traînée d'étoiles; traverse le haut de droite à gauche en 6 s,
     à l'ouverture puis au plus une fois par minute, jamais pendant un défilement, jamais en version allégée. */
  const ETOILE = (x, y, s, i) => '<path class="st" style="animation-delay:' + (i * .18).toFixed(2) + 's" d="M' + x + ' ' + (y - s) + 'L' + (x + s * .28) + ' ' + (y - s * .28) + 'L' + (x + s) + ' ' + y + 'L' + (x + s * .28) + ' ' + (y + s * .28) + 'L' + x + ' ' + (y + s) + 'L' + (x - s * .28) + ' ' + (y + s * .28) + 'L' + (x - s) + ' ' + y + 'L' + (x - s * .28) + ' ' + (y - s * .28) + 'Z"/>';
  const RENNE = (x, i) => '<g class="rn" style="animation-delay:' + (i * .12) + 's"><ellipse cx="' + (x + 18) + '" cy="34" rx="13" ry="5.6"/><path class="tr" d="M' + (x + 8) + ' 32L' + (x + 3) + ' 22"/>'
    + '<ellipse cx="' + (x + 1) + '" cy="20.5" rx="5" ry="3" transform="rotate(-18 ' + (x + 1) + ' 20.5)"/><path class="tr f" d="M' + (x + 3) + ' 18l2.5-7.5m-1.5 3.6l4-1.8M' + (x + 1) + ' 18l-.8-7.6m.3 3.4l-3.6-2"/>'
    + '<path class="tr" d="M' + (x + 9) + ' 37l-6 7.5M' + (x + 12) + ' 38l-2.5 8.5M' + (x + 25) + ' 38l6.5 6M' + (x + 28) + ' 37l8.5 2.5M' + (x + 30) + ' 31.5l5-3"/>'
    + (i === 0 ? '<circle class="nez" cx="' + (x - 4.4) + '" cy="21.6" r="1.9"/>' : '') + '</g>';
  const PERE = '<div class="hg-pere" aria-hidden="true" hidden><svg viewBox="0 0 252 56">'
    + '<g class="sl">' + [0, 1, 2].map(i => RENNE(4 + i * 40, i)).join("")
    + '<path class="tr f" d="M8 23Q80 36 150 35"/>'
    + '<path class="tr" d="M146 48H204q8 0 9-9" style="stroke-width:2.6"/><path class="tr" d="M156 48v-6M196 48v-6"/>'
    + '<path d="M148 42H198q7 0 9-11l2-8h-8l-3 7H156q-8 0-8 6z"/>'
    + '<circle cx="178" cy="24" r="8.5"/><circle cx="173.5" cy="12.5" r="4.4"/><path d="M169.5 10.8q4-9.4 12.6-6l2.2 4.4z"/><circle cx="185.6" cy="9.4" r="1.8"/>'
    + '<path class="tr" d="M172 23l-12 6" style="stroke-width:3.2"/><ellipse cx="195" cy="22" rx="7" ry="8.4"/></g>'
    + '<g class="trn">' + [[218, 30, 3.4], [227, 22, 2.4], [233, 34, 2.8], [242, 27, 2], [248, 37, 1.6]].map(([x, y, s], i) => ETOILE(x, y, s, i)).join("") + '</g></svg></div>';
  /* ---------- 29 nov. (Jeremy : « fais les autres fêtes ») : table des fêtes. Une seule fête par jour (niveau 2 = jour même > 1 = décor des jours d'avant;
     égalité = ordre de la table). Dates calculées chaque année (Pâques par calcul); relâche et fin de session tirées de l'horaire (cache FC). ---------- */
  const md = d => String(d).slice(5), an = d => +String(d).slice(0, 4), ecart = (d, x) => Math.round((dt(d) - x) / 864e5);
  function paques(y){ const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1, 12); }
  const patriotes = y => { const x = new Date(y, 4, 24, 12); return plus(x, -((x.getDay() + 6) % 7)); };   /* lundi qui précède le 25 mai */
  const actionGrace = y => { const x = new Date(y, 9, 1, 12); return plus(x, (8 - x.getDay()) % 7 + 7); };   /* 2e lundi d'octobre */
  let FC = null;
  function cacheF(){
    if (FC && FC.h === H) return FC;
    FC = new Map(); FC.h = H; FC.rel = new Set(); FC.fin = new Set(); if (!H) return FC;
    const T = new Map(); for (const g in H.horaire) for (const e of H.horaire[g]) { if (!T.has(e.d)) T.set(e.d, []); T.get(e.d).push(e); }
    const libre = k => { const L = T.get(k) || []; return L.some(e => e.type === "conge" || e.type === "pedago") && !L.some(e => e.type === "cours" || e.type === "autre"); };
    for (const d of T.keys()) { const x = dt(d); if (x.getDay() !== 1) continue;   /* relâche : une semaine entière de congé (lun–ven) qui touche mars */
      const S = [0, 1, 2, 3, 4].map(i => iso(plus(x, i)));
      if (S.some(k => k.slice(5, 7) === "03") && S.every(libre) && S.some(k => (T.get(k) || []).some(e => e.type === "conge"))) S.forEach(k => FC.rel.add(k)); }
    const fin = {};   /* fin de session : semaine du dernier cours de l'année scolaire, s'il tombe en juin */
    for (const [d, L] of T) if (d.slice(5, 7) <= "08" && L.some(e => e.type === "cours") && (!fin[an(d)] || d > fin[an(d)])) fin[an(d)] = d;
    for (const y in fin) if (fin[y].slice(5, 7) === "06") { const L0 = lundi(dt(fin[y])); for (let i = 0; i < 5; i++) FC.fin.add(iso(plus(L0, i))); }
    return FC; }
  const FT = [
    { id:"noel", msg:"Joyeuses fêtes", niv:d => estFete(d) ? 2 : 0 },
    { id:"halloween", msg:"Joyeuse Halloween", court:"Halloween", niv:d => md(d) === "10-31" ? 2 : md(d) >= "10-27" && md(d) < "10-31" ? 1 : 0 },
    { id:"valentin", msg:"Bonne Saint-Valentin", court:"Saint-Valentin", niv:d => md(d) === "02-14" ? 2 : md(d) >= "02-12" && md(d) < "02-14" ? 1 : 0 },
    { id:"relache", msg:"Bonne relâche", court:"Relâche", niv:d => cacheF().rel.has(d) ? 2 : 0 },
    { id:"paques", msg:"Joyeuses Pâques", court:"Pâques", niv:d => { const j = ecart(d, paques(an(d))); return j >= -2 && j <= 1 ? 2 : 0; } },   /* Vendredi saint au lundi de Pâques */
    { id:"patriotes", msg:"Bonne fête des Patriotes", court:"Patriotes", niv:d => d === iso(patriotes(an(d))) ? 2 : 0 },
    { id:"session", msg:"Bonne fin de session", court:"Fin de session", niv:d => cacheF().fin.has(d) ? 1 : 0 },
    { id:"stjean", msg:"Bonne Fête nationale", court:"Fête nationale", niv:d => md(d) === "06-24" ? 2 : md(d) >= "06-20" && md(d) < "06-24" ? 1 : 0 },
    { id:"action", msg:"Joyeuse Action de grâce", court:"Action de grâce", niv:d => { const j = ecart(d, actionGrace(an(d))); return j === 0 ? 2 : j >= -3 && j < 0 ? 1 : 0; } } ];
  function feteDe(d){ const C = cacheF(); if (C.has(d)) return C.get(d);
    let r = null; for (const f of FT) { const n = f.niv(d); if (n && (!r || n > r.n)) r = { f, n }; }
    C.set(d, r); return r; }
  const sansCours = L => !L.some(e => (e.type === "cours" || e.type === "autre") && plageDe(e) !== "soir");
  const feteJour = (d, L) => estFete(d) && sansCours(L);
  /* grande case (message + décor à la place de AM / PM) : Noël comme avant; les autres, le jour même seulement, sans cours de jour, pas une journée pédagogique */
  function grandF(d, L){ const r = feteDe(d); if (!r || (!sansCours(L) && r.f.id !== "noel")) return null;   /* 22 déc. : Joyeuses fêtes partout, même s'il reste des cours inscrits */
    return r.f.id === "noel" || r.n === 2 && !L.some(e => e.type === "pedago") ? r.f : null; }
  /* jour de fête avec des cours (ou les jours d'avant) : décor léger seulement (en-tête du jour, case du mois) */
  function legerF(d, L){ const r = feteDe(d); return r && r.f.id !== "noel" && !grandF(d, L) ? r : null; }
  const fcl = f => f.id === "noel" ? "" : " f-" + f.id;
  /* décor : symbole:mode. chute (tombe), monte, pose (posé en bas, se berce), vol (flotte en haut), coin (coin du haut, tourne lentement) */
  const FXD = {
    halloween:"FxCit:pose FxCs:vol FxCit:pose FxCs:vol FxCit:pose",
    valentin:"FxCoeur1:monte FxCoeur2:monte FxCoeur1:monte FxCoeur2:monte FxCoeur1:monte FxCoeur2:monte FxCoeur1:monte FxCoeur2:monte",
    relache:"FxSol:coin Fk1:chute Fk3:chute Fk2:chute Fk4:chute Fk1:chute",
    paques:"FxOeuf1:pose FxOeuf2:pose FxOeuf3:pose FxOeuf2:pose",
    patriotes:"FxFeuille1:chute FxFeuille2:chute FxFeuille1:chute FxFeuille2:chute FxFeuille1:chute",
    session:"FxConf1:chute FxConf2:chute FxConf3:chute FxConf4:chute FxConf1:chute FxConf2:chute FxConf3:chute FxConf4:chute",
    stjean:"FxLys1:monte FxLys2:monte FxLys1:monte FxLys2:monte FxLys1:monte FxLys2:monte FxLys1:monte",
    action:"FxErable1:chute FxErable2:chute FxErable3:chute FxErable1:chute FxErable2:chute FxErable3:chute FxErable1:chute" };
  const FXH = {};
  function deco(f){
    if (f.id === "noel") return FLK; if (FXH[f.id]) return FXH[f.id];
    const L = FXD[f.id].split(" ").map(s => s.split(":")), np = L.filter(x => x[1] === "pose").length, nv = L.filter(x => x[1] === "vol").length;
    let h = '<span class="hg-flk hg-fx fx-' + f.id + '" aria-hidden="true">', r = 5, ip = 0, iv = 0;
    L.forEach(([s, m], i) => { r = (r * 37 + 11) % 97;
      let x = 4 + (i * 11 + r % 9) % 92, sz = 11 + r % 10, t = 9 + r % 6, d = -((i * 1.7 + r % 5) % t), y = 0;
      if (m === "pose") { x = np > 1 ? 14 + ip++ * 72 / (np - 1) : 50; sz = 17 + r % 5; t = 2.4 + r % 3 * .4; d = -i * .7; }
      else if (m === "vol") { x = 26 + iv++ * 48 / Math.max(1, nv - 1); y = 8 + r % 16; sz = 13 + r % 4; t = 3 + r % 3; d = -i * .9; }
      else if (m === "coin") { sz = 20; t = 24; d = 0; }
      else if (m === "monte") t = 7 + r % 5;
      h += '<i class="m-' + m + '" style="--x:' + x.toFixed(1) + '%;--y:' + y + '%;--s:' + sz + 'px;--t:' + t.toFixed(1) + 's;--d:' + d.toFixed(1) + 's;--r:' + (r % 2 ? 1 : -1) + '"><svg viewBox="0 0 21 21"><use href="#hg' + s + '" width="21" height="21"/></svg></i>'; });
    return FXH[f.id] = h + '</span>'; }
  const etiquette = f => '<span class="hg-ftag' + fcl(f) + '">' + esc(f.msg) + '</span>';

  const leger = () => document.documentElement.classList.contains("leger") || document.body.classList.contains("leger");
  const s0 = (L, w) => { const v = L.firstElementChild; v.setAttribute("width", w); v.setAttribute("height", Math.round(w * 56 / 252)); };
  function pere(){
    if (!OV || leger() || document.hidden || !estFete(iso(aujourdhui()))) return;
    if (Date.now() - (ST.defT || 0) < 900) { clearTimeout(OV._pt); OV._pt = setTimeout(pere, 1000); return; }   /* défilement en cours : attendre la fin */
    const B = OV.querySelector(".hg-box"); if (!B) return;
    let L = B.querySelector(".hg-pere"); if (!L) { B.insertAdjacentHTML("beforeend", PERE); L = B.querySelector(".hg-pere"); }
    /* il traverse toute la semaine affichée (grille de l'ordinateur, bande ou calendrier du cellulaire), d'un bout à l'autre, par-dessus les cases */
    const T = B.querySelector(".hg-sem, .hg-mois, .hg-mw, .hg-bd") || B, rb = B.getBoundingClientRect(), rt = T.getBoundingClientRect();
    const W = rt.width, w = mobile() ? 210 : 260, top = Math.max(0, rt.top - rb.top + Math.min(70, rt.height * .25)); s0(L, w);
    Object.assign(L.style, { left:(rt.left - rb.left) + "px", width:W + "px", top:top + "px" });
    const s = L.firstElementChild; L.hidden = false; ST.pereT = Date.now();
    if (!s.animate) { L.hidden = true; return; }
    const a = s.animate([{ transform:"translate(" + (W + 20) + "px,30px) rotate(-5deg)", opacity:0 }, { opacity:1, offset:.05 },
      { transform:"translate(" + Math.round(W / 2 - w / 2) + "px,0px) rotate(0deg)", offset:.5 }, { opacity:1, offset:.95 },
      { transform:"translate(" + (-w - 20) + "px,26px) rotate(5deg)", opacity:0 }], { duration:mobile() ? 7500 : 7000, easing:"cubic-bezier(.45,.05,.55,.95)" });
    a.onfinish = a.oncancel = () => { L.hidden = true; }; }

  /* passages des autres fêtes (mêmes règles que le père Noël) : trav = une silhouette qui traverse de droite à gauche;
     monte / rafale / eclat = plusieurs petits dessins animés en CSS par-dessus la semaine, retirés à la fin (durée dur) */
  const CS1 = (x, y, s, i) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g class="bt" style="animation-delay:' + (i * .11).toFixed(2) + 's"><path d="' + D_CS + '"/></g></g>';
  const TRAV = {
    halloween:{ vb:[150, 56], w:[190, 160], dur:6500, k:(W, w) => [[W + 20, 24, 0], [W / 2 - w / 2, 0, .5], [-w - 20, 18, 1]],
      svg:'<g class="sl">' + CS1(28, 30, 2.3, 0) + CS1(80, 15, 1.7, 1) + CS1(124, 36, 1.4, 2) + '</g>' },
    paques:{ vb:[64, 52], w:[84, 72], dur:6500, ease:"linear", k:(W, w) => [[W + 20, 14, 0], [-w - 20, 14, 1]],
      svg:'<g class="sl"><g class="lp"><ellipse cx="35" cy="33" rx="13" ry="9.5"/><ellipse cx="43" cy="36" rx="8" ry="7.5"/><circle cx="21" cy="25" r="7"/>'
        + '<ellipse cx="22" cy="11" rx="2.5" ry="8.4" transform="rotate(12 22 11)"/><ellipse cx="27" cy="12.5" rx="2.4" ry="7.8" transform="rotate(30 27 12.5)"/>'
        + '<path class="tr" d="M25 38q-3 4-7 4.6" style="stroke-width:3.4"/><ellipse cx="45" cy="44" rx="7.4" ry="2.8"/><circle class="qu" cx="49" cy="29.5" r="3.8"/><circle class="nz" cx="14.4" cy="25.4" r="1.3"/></g></g>' },
    relache:{ vb:[72, 48], w:[104, 86], dur:6000, rot:-7, ease:"cubic-bezier(.3,.1,.6,1)", k:(W, w) => [[W + 20, -6, 0], [-w - 20, 40, 1]],
      svg:'<g class="sl"><circle cx="22" cy="9" r="4.2"/><path d="M17.6 8.2q4.4-7.6 8.8 0z"/><circle cx="22" cy="2" r="1.7"/>'
        + '<path class="tr" d="M26 14L35 24" style="stroke-width:5.4"/><path class="tr" d="M35 24L28 31L32 40M35 24L34 32L39 40" style="stroke-width:3.4"/>'
        + '<path class="tr" d="M27 16L19 22" style="stroke-width:3"/><path class="tr f" d="M19 21L40 40"/><path class="tr" d="M4 37q1 4 6 4H50" style="stroke-width:2.4"/>'
        + '<path class="ech" d="M22 13l6.6.6-1.4 3.4z"/></g><g class="nv">' + [[54, 40, 1.7], [60, 36, 1.3], [65, 41, 1.1], [70, 37, .9]].map(([x, y, r], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" style="animation-delay:' + (i * .15) + 's"/>').join("") + '</g>' } };
  const NUEE = {
    valentin:{ t:"monte", s:["FxCoeur1", "FxCoeur2"], n:12, dur:6000 },
    patriotes:{ t:"rafale", s:["FxFeuille1", "FxFeuille2"], n:7, dur:6500 },
    session:{ t:"rafale", s:["FxConf1", "FxConf2", "FxConf3", "FxConf4"], n:14, dur:6000 },
    stjean:{ t:"eclat", s:["FxEcl1", "FxEcl3", "FxEcl2"], n:6, dur:5600 },
    action:{ t:"rafale", s:["FxErable1", "FxErable2", "FxErable3"], n:10, dur:7000 } };
  function nuee(P, W, Ht){ let h = '', r = 3;
    for (let i = 0; i < P.n; i++) { r = (r * 41 + 7) % 101; const s = P.s[i % P.s.length], st = [];
      if (P.t === "monte") st.push("--x:" + (3 + (i * 17 + r % 11) % 92) + "%", "--s:" + (14 + r % 11) + "px", "--d:" + (i * .19 + r % 5 * .08).toFixed(2) + "s", "--t:" + (3.1 + r % 4 * .25).toFixed(2) + "s", "--H:" + Math.round(Ht + 30) + "px");
      else if (P.t === "rafale") st.push("--y:" + (6 + (i * 23 + r % 13) % 70) + "%", "--s:" + (14 + r % 10) + "px", "--d:" + (i * .16 + r % 4 * .1).toFixed(2) + "s", "--t:" + (3.6 + r % 5 * .3).toFixed(2) + "s", "--W:" + Math.round(W + 20) + "px", "--dy:" + (r % 2 ? 1 : -1) * (14 + r % 30) + "px", "--dy2:" + (20 + r % 40) + "px");
      else st.push("--x:" + (12 + i * 76 / (P.n - 1)).toFixed(1) + "%", "--y:" + (14 + (i * 37 + r % 17) % 46) + "%", "--s:" + (62 + r % 30) + "px", "--d:" + (i * .62 + r % 3 * .12).toFixed(2) + "s");
      h += '<i style="' + st.join(";") + ';--r:' + (r % 2 ? 1 : -1) + '"><svg viewBox="0 0 21 21"><use href="#hg' + s + '" width="21" height="21"/></svg></i>'; }
    return h; }
  function passage(){
    const fa = OV && ST && feteDe(iso(aujourdhui()));
    if (!fa || leger() || document.hidden) return;
    if (fa.f.id === "noel") return pere();
    if (Date.now() - (ST.defT || 0) < 900) { clearTimeout(OV._pt); OV._pt = setTimeout(passage, 1000); return; }   /* défilement en cours : attendre la fin */
    const B = OV.querySelector(".hg-box"), id = fa.f.id, P = TRAV[id] || NUEE[id]; if (!B || !P) return;
    const T = B.querySelector(".hg-sem, .hg-mois, .hg-mw, .hg-bd") || B, rb = B.getBoundingClientRect(), rt = T.getBoundingClientRect(), W = rt.width;
    let L = B.querySelector('.hg-pass[data-f="' + id + '"]');
    if (!L) { B.insertAdjacentHTML("beforeend", '<div class="hg-pass ' + (TRAV[id] ? 'p-trav' : 'p-' + P.t) + ' pf-' + id + '" data-f="' + id + '" aria-hidden="true" hidden>'
      + (TRAV[id] ? '<svg viewBox="0 0 ' + P.vb[0] + ' ' + P.vb[1] + '">' + P.svg + '</svg>' : '') + '</div>'); L = B.querySelector('.hg-pass[data-f="' + id + '"]'); }
    ST.pereT = Date.now();
    if (TRAV[id]) {
      const w = P.w[mobile() ? 1 : 0], hh = Math.round(w * P.vb[1] / P.vb[0]), s = L.firstElementChild, R = P.rot || 0;
      s.setAttribute("width", w); s.setAttribute("height", hh);
      Object.assign(L.style, { left:(rt.left - rb.left) + "px", width:W + "px", height:hh + "px", top:Math.max(0, rt.top - rb.top + Math.min(70, rt.height * .25)) + "px" });
      L.hidden = false; if (!s.animate) { L.hidden = true; return; }
      const K = P.k(W, w).map(([x, y, o]) => ({ transform:"translate(" + Math.round(x) + "px," + y + "px) rotate(" + R + "deg)", offset:o }));
      K[0].opacity = 0; K[K.length - 1].opacity = 0; K.splice(1, 0, { opacity:1, offset:.05 }); K.splice(K.length - 1, 0, { opacity:1, offset:.95 });
      const a = s.animate(K, { duration:P.dur, easing:P.ease || "cubic-bezier(.45,.05,.55,.95)" }); a.onfinish = a.oncancel = () => { L.hidden = true; }; return; }
    const Ht = Math.min(rt.height, P.t === "rafale" ? 320 : 560);
    Object.assign(L.style, { left:(rt.left - rb.left) + "px", top:(rt.top - rb.top) + "px", width:W + "px", height:Ht + "px" });
    L.innerHTML = nuee(P, W, Ht); L.hidden = false;
    if (!L.animate) { L.hidden = true; return; }
    const a = L.animate([{ opacity:1 }, { opacity:1 }], { duration:P.dur }); a.onfinish = a.oncancel = () => { L.hidden = true; L.innerHTML = ""; }; }

  /* ---------- une case ---------- */
  /* 30 nov. (Jeremy : « des étiquettes libres sur les cours ») : définitions dans H.etiquettes { id:{ nom, c, el } } (Administration → Horaire),
     cours : et:[ids] + etx (court texte). Ancien champ « examen » = étiquette Examen. Élève : seulement les étiquettes « el » (le fichier élève n'a déjà que celles-là).
     « Cours annulé » (annule) = cours barré. Anciens fichiers sans définitions : Examen et Cours annulé par défaut. */
  const ETQ_DEF = { examen:{ nom:"Examen", c:"#7d4bc2", el:false }, annule:{ nom:"Cours annulé", c:"#c0392b", el:true } };
  const etqIds = e => { const L = Array.isArray(e.et) ? e.et.slice() : []; if (e.examen && !L.includes("examen")) L.push("examen"); return L; };
  const etqVis = e => { const D = (H && H.etiquettes) || ETQ_DEF; return etqIds(e).filter(k => D[k] && (ST.ens || D[k].el)).map(k => D[k]); };
  const annule = e => etqIds(e).includes("annule") && !!(((H && H.etiquettes) || ETQ_DEF).annule);
  /* 21 déc. (Jeremy : « surligner et ajouter de la couleur ») : précision avec mise en forme simple : **gras**, ==surligné==, [rouge]…[/rouge] (rouge, bleu, vert, orange) */
  const etxH = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/==(.+?)==/g, "<mark>$1</mark>").replace(/\[(rouge|bleu|vert|orange)\](.+?)\[\/\1\]/g, '<span class="etx-$1">$2</span>').replace(/\[(fjaune|fvert|frose|fbleu)\](.+?)\[\/\1\]/g, '<mark class="etx-$1">$2</mark>');
  function etqs(e, enLigne){ const L = etqVis(e), tx = e.etx && (ST.ens || L.length) ? e.etx : "";
    if (!L.length && !tx) return "";
    return (enLigne ? " " : "") + '<span class="hg-et">' + L.map(d => '<i style="--e:' + (/^#[0-9a-f]{6}$/i.test(d.c || "") ? d.c : "#5b6b7f") + '">' + esc(d.nom) + '</i>').join("") + (tx ? '<em>' + etxH(tx) + '</em>' : "") + '</span>'; }
  function cas(e, g, opt){
    const p = e.prof && H.profs[e.prof], ens = ST.ens, f = ST.prof;
    let cl = "hg-c t-" + e.type, st = "";
    if (e.type === "cours" && !p) cl += " na";
    if (p) st = ' style="--p:' + p.c + ';--pa:' + p.c + '2e"';
    if (f && f !== "tout" && e.prof !== f) cl += " pale";
    if (opt && opt.conf) cl += " conf";
    if (annule(e)) cl += " annule";
    const autre = opt && opt.autre;
    /* 17 déc. (Jeremy : idées 2, 3, 6) : examen en vedette, pictogramme du cours, barre d'avancement du cours en cours */
    if (etqVis(e).some(d => d === (((H && H.etiquettes) || ETQ_DEF).examen))) cl += " exam";
    let pg = "";
    if (opt && opt.auj && e.de && e.a && e.type !== "conge") { const n = maintenant(), m = n.getHours() * 60 + n.getMinutes(), a0 = hmA(e.de), a1 = hmA(e.a);
      if (a0 != null && a1 > a0 && m >= a0 && m < a1) { cl += " encours"; pg = ' data-ha="' + a0 + '-' + a1 + '"'; st = st ? st.replace(/"$/, ';--pg:' + Math.round((m - a0) / (a1 - a0) * 100) + '%"') : ' style="--pg:' + Math.round((m - a0) / (a1 - a0) * 100) + '%"'; } }
    const l2 = e.code || "";   /* 17 déc. (Jeremy : « plus beau ») : le local a sa propre pastille */
    const qui = e.type === "cours" ? (p ? esc(p.nom) : "Non assigné") : "";
    if (CI.length > 4000) CI.length = 0; const ci = CI.push({ e, g }) - 1;
    return '<div class="' + cl + '"' + st + pg + ' data-ci="' + ci + '">' + picto(e)
      + (autre ? '<span class="hg-g">' + esc(H.groupes[g].nom) + '</span>' : '')
      + '<b>' + esc(e.module) + '</b>'
      + etqs(e)
      + (l2 || e.local ? '<span class="hg-l">' + esc(l2) + (e.local ? '<span class="hg-loc">' + esc(e.local) + '</span>' : '') + '</span>' : '')
      + '<span class="hg-h">' + heure(e.de) + ' – ' + heure(e.a) + (qui ? ' · <i class="hg-p">' + qui + '</i>' : '') + '</span>'
      + (ens && e.note ? '<span class="hg-n">' + esc(e.note) + '</span>' : '')
      + '</div>'; }

  /* 17 déc. (Jeremy : « toucher une carte = détails ») : fiche du cours (jour, heure, local, enseignant, étiquettes, note et absences de la case pour l'enseignant) */
  const CI = [];
  function carteFiche(i){ const o = CI[i]; if (!o || !OV) return; const e = o.e, p = e.prof && H.profs[e.prof], x = dt(e.d), r = plageDe(e);
    const L = etqVis(e), tx = e.etx && (ST.ens || L.length) ? e.etx : "", ab = ST.ens && r !== "jour" ? absCase(e.d, r, [o.g]) : "";
    let z = OV.querySelector(".hg-absPop"); if (z) z.remove(); z = document.createElement("div"); z.className = "hg-absPop hg-fiche"; z.setAttribute("role", "dialog");
    z.innerHTML = '<div class="hg-absC" style="--p:' + (p ? p.c : "#5b6b7f") + '"><button class="hg-absX" aria-label="Fermer">✕</button><b>' + esc(e.module || "") + '</b>'
      + '<p>' + JOURS[(x.getDay() + 6) % 7] + ' ' + x.getDate() + ' ' + MC[x.getMonth()] + (e.de ? ' · ' + heure(e.de) + ' – ' + heure(e.a) : '') + '</p>'
      + (e.local ? '<p class="hg-fL"><span>Local</span>' + esc(e.local) + '</p>' : '') + (e.code ? '<p class="hg-absM">Code ' + esc(e.code) + '</p>' : '')
      + (e.type === "cours" ? '<p class="hg-fP"><i></i>' + esc(p ? (p.complet || p.nom) : "Non assigné") + '</p>' : '') + (H.groupes[o.g] ? '<p class="hg-absM">' + esc(H.groupes[o.g].nom) + '</p>' : '')
      + (L.length || tx ? '<div class="hg-fE">' + etqs(e) + '</div>' : '') + (ST.ens && e.note ? '<p class="hg-fN">' + esc(e.note) + '</p>' : '') + (ab ? '<div class="hg-fA"><span>Absences</span>' + ab + '</div>' : '') + '</div>';
    OV.appendChild(z);
    z.onclick = ev => { if (ev.target === z || ev.target.closest(".hg-absX")) { z.remove(); return; } const a2 = ev.target.closest("[data-abs]"); if (a2) { z.remove(); absFiche(a2.dataset.abs); } };
    const xb = z.querySelector(".hg-absX"); xb && xb.focus({ preventScroll:true }); }

  /* 17 déc. : pictogramme discret selon le cours (traits fins, sans émoji) */
  const PIC = { feuille:'<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7"/>', flamme:'<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 4 4 4 6 1-1 2-2 2-4 2 2 2 5 2 8 0 3-2 6-6 6z"/>',
    eclair:'<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', casque:'<path d="M4 17h16M6 17v-3a6 6 0 0 1 12 0v3M10 8V6h4v2"/>', goutte:'<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    regle:'<path d="M4 16 16 4l4 4L8 20zM8 12l2 2M11 9l2 2M14 6l2 2"/>', thermo:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/>', livre:'<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 5v16"/>',
    outil:'<path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2z"/>' };
  function picto(e){
    const m = String(e.module || "").toLowerCase();
    const k = e.type === "plage" ? "feuille" : /soud|brasage/.test(m) ? "flamme" : /électri|electri|dispositif|composant/.test(m) ? "eclair" : /santé|sante|sécurité|securite|asp/.test(m) ? "casque"
      : /plomb|tuyau|évacu|evacu|ventil|drain|alimentation|eau/.test(m) ? "goutte" : /plan|devis|dessin|croquis/.test(m) ? "regle" : /chauff|énergie|energie|radiant|périm|perim|brûleur|bruleur|thermo/.test(m) ? "thermo"
      : /entretien|réparation|reparation|outil|matériau|materiau|équipement|equipement|ménager|menager/.test(m) ? "outil" : e.type === "cours" ? "livre" : "";
    return k ? '<svg class="hg-pic" viewBox="0 0 24 24" aria-hidden="true">' + PIC[k] + '</svg>' : ''; }

  /* ---------- vue Semaine ---------- */
  function semaine(){
    const L = lundi(ST.base), d0 = plus(L, 7 * ST.dec), auj = iso(aujourdhui()), GA = ST.groupes, multi = GA.length > 1;
    const autreG = ST.ens && ST.prof !== "tout" ? Object.keys(H.groupes).filter(x => !GA.includes(x)) : [];
    const jours = [0, 1, 2, 3, 4].map(i => iso(plus(d0, i)));
    const soir = jours.some(d => entreesJour(d, GA).map(x => x[1]).concat(...autreG.map(x => duJour(x, d).filter(e => e.prof === ST.prof))).some(e => plageDe(e) === "soir"));
    const R = soir ? ["am", "pm", "soir"] : ["am", "pm"], NOM = { am:"AM", pm:"PM", soir:"Soir" };
    let h = '<div class="hg-sem' + (soir ? ' a-soir' : '') + '"><div class="hg-coin"></div>' + R.map((r, i) => '<div class="hg-rl" style="--r:' + (i + 2) + '">' + NOM[r] + '</div>').join("");
    jours.forEach((d, i) => {
      const x = dt(d), LL = entreesJour(d, GA), cf = conflits(LL), L1 = LL.map(y => y[1]), GO = new Map(LL.map(([gg, e]) => [e, gg])), off = offJour(LL), jr = off ? off[1] : L1.find(e => plageDe(e) === "jour" && e.type === "autre");
      const fete = grandF(d, L1), lf = legerF(d, L1);
      h += '<div class="hg-jt' + (d === auj ? ' auj' : d < auj ? ' passe' : '') + (lf ? ' fd' + fcl(lf.f) : '') + '" style="--c:' + (i + 2) + '"><b>' + JOURS[i] + '</b><span>' + x.getDate() + ' ' + MC[x.getMonth()] + '</span>' + (lf && lf.n === 2 ? '<em class="hg-jf">' + esc(lf.f.court) + '</em>' : '') + (lf ? deco(lf.f) : '') + '</div>';
      if (fete) h += '<div class="hg-cel hg-fete' + fcl(fete) + (d === auj ? ' auj' : '') + '" style="--c:' + (i + 2) + ';--r:2;--rs:2"><b>' + esc(fete.msg) + '</b>' + deco(fete) + '</div>';
      if (!fete && jr && (jr.type === "conge" || jr.type === "pedago")) {
        h += '<div class="hg-cel hg-off' + (d === auj ? ' auj' : '') + '" style="--c:' + (i + 2) + ';--r:2;--rs:' + R.length + '"><span class="hg-rm">Journée</span><b>' + esc(jr.module) + '</b>' + (ST.ens && jr.note ? '<span class="hg-n">' + esc(jr.note) + '</span>' : '') + '</div>'; return; }
      R.forEach((r, k) => {
        if (fete && r !== "soir") return;
        if (jr && r === "pm") return;   /* journée « autre » (Mathématiques) : une seule case sur AM et PM */
        const E = L1.filter(e => (plageDe(e) === r || (plageDe(e) === "jour" && r === "am")) && e.type !== "conge" && e.type !== "pedago");
        const A = autreG.flatMap(x => duJour(x, d).filter(e => e.prof === ST.prof && plageDe(e) === r).map(e => [x, e]));
        h += '<div data-r="' + r + '" data-d="' + d + '" class="hg-cel' + (d === auj ? ' auj' : d < auj ? ' passe' : '') + (jr && r !== "soir" ? ' hg-jour' : '') + (r === "soir" && !E.length && !A.length ? ' hg-sv' : '') + '" style="--c:' + (i + 2) + ';--r:' + (k + 2) + (jr && r === "am" ? ';--rs:2' : '') + '"><span class="hg-rm">' + (jr && r === "am" ? "Journée" : NOM[r]) + '</span>'
          + (absEleve(d, r) ? absCarte(d, r, E) : (E.length || A.length ? E.map(e => cas(e, GO.get(e), { autre:multi && e.type !== "plage", conf:cf.has(e), auj:d === auj })).join("") + (E.some(e => cf.has(e)) ? CONF : '') + A.map(([x, e]) => cas(e, x, { autre:true })).join("") : '<span class="hg-vide">—</span>') + absCase(d, r, GA)) + '</div>';
      });
    });
    return h + '</div>'; }

  /* ---------- vue Mois (ordinateur : bandes AM/PM; cellulaire : points de couleur) ---------- */
  function mois(){
    const a = aujourdhui(), m0 = new Date(a.getFullYear(), a.getMonth() + ST.mdec, 1, 12), auj = iso(a), M = mobile();
    let d = lundi(m0), h = '<div class="hg-mois' + (M ? ' hg-mm' : '') + '">' + JC.map(j => '<div class="hg-mj">' + j + '</div>').join("");
    const fin = new Date(m0.getFullYear(), m0.getMonth() + 1, 0, 12);
    const attr = e => { const p = e.prof && H.profs[e.prof], pale = ST.prof !== "tout" && e.prof !== ST.prof;
      return ' class="X t-' + e.type + (e.type === "cours" && !p ? ' na' : '') + (pale ? ' pale' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : ''); };
    while (d <= fin) {
      for (let i = 0; i < 5; i++) {
        const x = plus(d, i), k = iso(x), hors = x.getMonth() !== m0.getMonth(), L1 = entreesJour(k, ST.groupes).map(y => y[1]), jr = L1.find(e => plageDe(e) === "jour");
        const off = jr && (jr.type === "conge" || jr.type === "pedago");
        const bande = r => { const e = L1.find(y => plageDe(y) === r) || (jr && !off ? jr : null); if (!e) return '<i class="hg-b vide"></i>';
          return '<i' + attr(e).replace("X", "hg-b") + '>' + esc(court(e.module)) + '</i>'; };
        let corps;
        if (M) corps = off ? '<span class="hg-mo">' + esc(jr.module.slice(0, 5)) + '.</span>'
          : '<span class="hg-dots">' + L1.filter(e => e.type !== "libre").map(e => '<i' + attr(e).replace("X", "hg-dot" + (e.soir ? " soir" : "")) + '></i>').join("") + '</span>';
        const gf = !M && grandF(k, L1), lf = !M && legerF(k, L1);
        if (!M) corps = gf ? '<span class="hg-mo hg-mfete">' + esc(gf.msg) + '</span>' + deco(gf) : (off ? '<span class="hg-mo">' + esc(jr.module) + '</span>' : bande("am") + bande("pm")) + (lf ? deco(lf.f) : '');
        h += '<button class="hg-md' + (hors ? ' hors' : '') + (k === auj ? ' auj' : '') + (M && k === ST.jour ? ' on' : '') + (gf ? ' fete' + fcl(gf) : off ? ' off' : '') + (lf ? ' fd' + fcl(lf.f) : '') + '" data-jour="' + k + '"><span class="hg-mn">' + x.getDate() + (!M && L1.some(e => plageDe(e) === "soir") ? '<i class="hg-pt" title="Cours du soir"></i>' : '') + '</span>' + corps + '</button>'; }
      d = plus(d, 7); }
    return h + '</div><p class="hg-leg">' + (M ? 'Un point par période, à la couleur de l\'enseignant (contour = cours du soir). Touche un jour pour l\'ouvrir.' : '<i class="hg-pt"></i> Cours du soir · Touche un jour pour voir sa semaine.') + '</p>'; }
  const court = t => { const m = String(t).split(/\s+/); return m[0].length > 11 ? m[0].slice(0, 10) + "." : m[0]; };

  /* ---------- cellulaire (≤ 760 px) : vue Jour (bandeau des 5 jours + cartes), glisser = jour suivant / précédent ---------- */
  /* 3 déc. (Jeremy : « sur l'ordi, l'horaire du groupe devrait devenir Mon horaire, un peu comme sur le cellulaire ») : à l'ordinateur, un enseignant
     lié à un prof en mode « Mon horaire » a la vue du cellulaire dans un panneau centré (#hgOv.hg-om, css généré par outils/horaire-ordi-moi.py) */
  const cell = () => matchMedia("(max-width:760px)").matches;
  const ordiMoi = () => !cell() && !!(ST && ST.moi) && ST.mode === "moi" && !ST.el && !(OV && OV.classList.contains("hg-dans"));
  const mobile = () => cell() || ordiMoi();
  const NOMP = { am:"Avant-midi", pm:"Après-midi", soir:"Soir", jour:"Journée" };
  function jourInit(){ const a = aujourdhui(), j = a.getDay(); return iso(j === 6 ? plus(a, 2) : j === 0 ? plus(a, 1) : a); }
  function carteM(e, g, autre){
    const p = e.prof && H.profs[e.prof], f = ST.prof, l2 = [e.code, e.local && "Local " + e.local].filter(Boolean).join(" · ");
    let cl = "hg-k t-" + e.type + (e.type === "cours" && !p ? " na" : "") + (f !== "tout" && e.prof !== f ? " pale" : "") + (annule(e) ? " annule" : "");
    return '<div class="' + cl + '"' + (p ? ' style="--p:' + p.c + ';--pa:' + p.c + '24"' : '') + '>'
      + '<div class="hg-kh"><b>' + heure(e.de) + ' – ' + heure(e.a) + '</b><span>' + NOMP[plageDe(e)] + '</span>' + (autre ? '<span class="hg-g">' + esc(H.groupes[g].nom) + '</span>' : '') + '</div>'
      + '<div class="hg-km">' + esc(e.module) + etqs(e, 1) + '</div>'
      + (l2 ? '<div class="hg-kl">' + esc(l2) + '</div>' : '')
      + (e.type === "cours" ? '<div class="hg-kq"><i></i>' + (p ? esc(p.nom) : 'Non assigné') + '</div>' : '')
      + (ST.ens && e.note ? '<div class="hg-n">' + esc(e.note) + '</div>' : '') + '</div>'; }
  function jourM(){
    const d = ST.jour, x = dt(d), g = ST.groupe, L1 = duJour(g, d), jr = L1.find(e => plageDe(e) === "jour");
    const A = ST.prof !== "tout" ? Object.keys(H.groupes).filter(k => k !== g).flatMap(k => duJour(k, d).filter(e => e.prof === ST.prof).map(e => [k, e])) : [];
    let h = '<div class="hg-jour"><h3>' + JOURS[(x.getDay() + 6) % 7] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()] + (d === iso(aujourdhui()) ? ' <span class="hg-tag">Aujourd\'hui</span>' : '') + '</h3>';
    if (jr && (jr.type === "conge" || jr.type === "pedago")) h += '<div class="hg-k hg-koff"><div class="hg-km">' + esc(jr.module) + '</div><div class="hg-kl">Aucun cours cette journée.</div>' + (ST.ens && jr.note ? '<div class="hg-n">' + esc(jr.note) + '</div>' : '') + '</div>';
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
      try { v.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"translateX(" + (-70 * sens) + "px)" }], { duration:170, easing:"ease-in", fill:"forwards" }).onfinish = () => {
        Z.innerHTML = html; const n = Z.firstElementChild; if (n && n.animate) n.animate([{ opacity:0, transform:"translateX(" + (90 * sens) + "px)" }, { opacity:1, transform:"none" }], { duration:420, easing:"cubic-bezier(.16,1,.3,1)" }); }; return; } catch(e){} }
    Z.innerHTML = html; }

  /* ---------- 29 nov. (Jeremy : « d'un clic, je dois savoir où je suis et si je travaille, tout groupe confondu ») ----------
     « Mon horaire » : cours de l'enseignant connecté (prof déduit du compte), DEP 1 et DEP 3 confondus. Carte « Maintenant / Prochain cours »
     en haut (rafraîchie chaque minute), sa journée, puis le résumé des prochains jours. Cellulaire : vue par défaut (choix gardé : hgMode).
     Ordinateur / iPad : grille inchangée + la carte en haut. Heure simulable : ?heure=HH:MM (tests). */
  const aplat = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  function profDuCompte(){
    const s = (AC && AC.session) || {}, id = aplat(s.id), nom = aplat(s.nom);
    for (const [k, p] of Object.entries(H.profs)) { const c = aplat(p.complet); if (c && (c === id || c === nom)) return k; }
    return null; }
  function maintenant(){
    const d = aujourdhui(), m = /[?&]heure=(\d{1,2}):?(\d{2})/.exec(location.search), n = new Date();
    if (m) d.setHours(+m[1], +m[2], 0, 0); else d.setHours(n.getHours(), n.getMinutes(), 0, 0);
    return d; }
  const hm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const minutes = h => { const [a, b] = h.split(":"); return +a * 60 + +b; };
  const nomG = g => (H.groupes[g] || {}).nom || g;
  const estC = e => e.type === "cours" || (ST.el && e.type === "autre");
  function mesDuJour(d){
    const out = [], vu = new Set();
    for (const g of (ST.el ? [ST.groupe] : Object.keys(H.groupes))) for (const e of duJour(g, d)) {
      if (ST.el ? estC(e) : e.type === "cours" && e.prof === ST.moi) out.push([g, e]);
      else if (e.type === "conge" || e.type === "pedago" || e.type === "plage") { const k = e.type + e.de; if (!vu.has(k)) { vu.add(k); out.push([g, e]); } } }
    return out.sort((a, b) => a[1].de.localeCompare(b[1].de)); }
  const offDe = L => L.find(([, e]) => e.type === "conge" || e.type === "pedago");
  function prochain(n){
    const h = hm(n);
    for (let i = 0; i < 150; i++) { const d = iso(plus(n, i)), L = mesDuJour(d);
      if (offDe(L)) continue;
      const c = L.find(([, e]) => estC(e) && (i > 0 || e.de > h)); if (c) return [c[0], c[1], d]; }
    return null; }
  function quandDe(n, pr){
    const [, e, d] = pr, auj = iso(n);
    if (d === auj) { const m = minutes(e.de) - minutes(hm(n)); return m < 60 ? "dans " + m + " min" : "à " + heure(e.de); }
    if (d === iso(plus(n, 1))) return "demain à " + heure(e.de);
    const x = dt(d); return JOURS[(x.getDay() + 6) % 7].toLowerCase() + " " + x.getDate() + " " + MC[x.getMonth()] + " à " + heure(e.de); }
  function carteNow(compact){
    const n = maintenant(), d = iso(n), h = hm(n), L = mesDuJour(d), off = offDe(L), we = n.getDay() === 0 || n.getDay() === 6;
    const cours = L.filter(([, e]) => estC(e)), enCours = cours.find(([, e]) => e.de <= h && h < e.a), plage = L.find(([, e]) => e.type === "plage" && e.de <= h && h < e.a);
    let msg = "", et = "next", it = null, quand = "", t2 = "Prochain cours";
    const fr = feteDe(d), tag = () => fr && fr.f.id !== "noel" && msg !== fr.f.msg ? etiquette(fr.f) : "";   /* jour de fête avec des cours : petite étiquette */
    if (enCours && !off) { et = "now"; it = enCours; quand = "jusqu'à " + heure(enCours[1].a); t2 = "Maintenant"; }
    else {
      if (estFete(d)) { msg = "Joyeuses fêtes"; et = "off e-fete"; }
      else if (fr && grandF(d, L.map(y => y[1]))) { msg = fr.f.msg; et = "off e-fete" + fcl(fr.f); }
      else if (off) { msg = off[1].type === "conge" ? "Congé aujourd'hui" : "Journée pédagogique aujourd'hui"; et = "off"; }
      else if (we || !cours.length) { msg = "Pas de cours aujourd'hui"; et = "off"; }
      else if (plage) msg = "Plage verte jusqu'à " + heure(plage[1].a);
      else if (!cours.some(([, e]) => e.de > h)) { msg = (ST.el ? "Les cours sont terminés aujourd'hui" : "Tes cours sont terminés aujourd'hui"); et = "off"; }
      const pr = prochain(n); if (pr) { it = pr; quand = quandDe(n, pr); } }
    if (compact) {   /* ordinateur / iPad : carte compacte (inchangée) */
      let x = '<section class="hg-now e-' + et + ' hg-nowc" aria-live="polite">' + (tag() ? '<p class="hg-ftw">' + tag() + '</p>' : '') + (msg ? '<p class="hg-now-m">' + esc(msg) + '</p>' : '');
      if (it) { const e = it[1], p = H.profs[e.prof];
        x += '<div class="hg-now-c"' + (p ? ' style="--p:' + p.c + '"' : '') + '><div class="hg-now-h"><span class="hg-now-t">' + t2 + '</span><span class="hg-now-q">' + esc(quand) + '</span></div>'
          + '<div class="hg-now-l"><span>Local</span><b' + (e.local ? '' : ' class="nl"') + '>' + esc(e.local || "à confirmer") + '</b></div>'
          + '<div class="hg-now-mod">' + esc(e.module) + etqs(e, 1) + '</div>'
          + '<div class="hg-now-g">' + esc(ST.el ? (p ? p.nom : "Enseignant à confirmer") : nomG(it[0])) + ' · ' + heure(e.de) + ' – ' + heure(e.a) + (e.code ? ' · ' + esc(e.code) : '') + '</div></div>'; }
      else if (!msg) x += '<p class="hg-now-m">Aucun cours à venir dans l\'horaire.</p>';
      return x + '</section>'; }
    /* cellulaire (29 nov., Jeremy : « c'est mêlant ») : UNE carte = module, DEP, heure, LOCAL en très gros; rien d'autre */
    const e = it && it[1], p = e && H.profs[e.prof];
    return '<section class="hg-now hg-un e-' + et + '" aria-live="polite"' + (p ? ' style="--p:' + p.c + '"' : '') + '>'
      + '<p class="hg-un-t">' + esc(msg || t2) + tag() + '</p>'
      + (e ? '<div class="hg-un-c"><div class="hg-un-i"><b class="hg-un-mod">' + esc(e.module) + '</b><span class="hg-un-g">' + esc(ST.el ? (p ? p.nom : "Enseignant à confirmer") : nomG(it[0])) + '</span>'
          + '<span class="hg-un-q">' + (msg ? 'Prochain cours ' : '') + esc(quand) + '</span></div>'
          + '<div class="hg-un-l"><span>Local</span><b' + (e.local ? '' : ' class="nl"') + '>' + esc(e.local || "à confirmer") + '</b></div></div>'
        : '<p class="hg-un-q">Aucun cours à venir dans l\'horaire.</p>')
      + '</section>'; }
  /* une ligne par période : « 8 h 30 – 11 h 50 · Radiant · DEP 3 · R-1025 » (ni code ni note) */
  /* 29 nov. (Jeremy : « c'est l'horaire DES GROUPES qui gagnait à être simplifié sur mobile ») : même langage que Mon horaire.
     Ligne : « 8 h 30 – 11 h 50 · Santé sécurité · Sylvain · R-1024 » (trait = couleur du prof; « Non assigné » si aucun), ni code ni note. */
  const grs = () => ST.mode === "groupes" || !ST.moi;
  function lignesGrp(d){
    const L = duJour(ST.groupe, d).slice().sort((a, b) => a.de.localeCompare(b.de)), off = L.find(e => e.type === "conge" || e.type === "pedago");
    if (off) return '<div class="hg-l1s"><p class="hg-l1 off">' + esc(off.module) + '</p></div>';
    if (!L.length) return '<div class="hg-l1s"><p class="hg-l1 vide">Pas de cours</p></div>';
    return '<div class="hg-l1s">' + L.map(e => { const p = H.profs[e.prof], na = e.type === "cours" && !p;
      return '<p class="hg-l1 t-' + e.type + (na ? ' na' : '') + (e.soir ? ' soir' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : '') + '><b>' + heure(e.de) + ' – ' + heure(e.a) + '</b> · ' + esc(e.module) + etqs(e, 1)
        + (e.type === "cours" ? ' · <span class="nw' + (na ? ' hg-na' : '') + '">' + (p ? esc(p.nom) : 'Non assigné') + '</span>' + (e.local ? ' · <span class="nw">' + esc(e.local) + '</span>' : '') : '') + '</p>'; }).join("") + '</div>'; }
  function lignesMoi(d){
    if (grs()) return lignesGrp(d);
    const L = mesDuJour(d), off = offDe(L);
    if (off) return '<div class="hg-l1s"><p class="hg-l1 off">' + esc(off[1].module) + '</p></div>';
    const T = L.filter(([, e]) => e.type === "cours" || e.type === "plage");
    if (!T.some(([, e]) => e.type === "cours")) return '<div class="hg-l1s"><p class="hg-l1 vide">Pas de cours</p></div>';
    return '<div class="hg-l1s">' + T.map(([g, e]) => { const p = H.profs[e.prof];
      return '<p class="hg-l1 t-' + e.type + '"' + (p ? ' style="--p:' + p.c + '"' : '') + '><b>' + heure(e.de) + ' – ' + heure(e.a) + '</b> · '
        + (e.type === "cours" ? esc(e.module) + ' · <span class="nw">' + esc(nomG(g)) + '</span>' + (e.local ? ' · <span class="nw">' + esc(e.local) + '</span>' : '') : esc(e.module)) + '</p>'; }).join("") + '</div>'; }
  function joursMoi(){
    const L0 = lundi(dt(ST.mj)), auj = iso(aujourdhui());
    return [0, 1, 2, 3, 4].map(i => { const x = plus(L0, i), k = iso(x), G = grs() && duJour(ST.groupe, k), M = G ? G.map(e => [ST.groupe, e]) : mesDuJour(k), c = !offDe(M) && M.some(([, e]) => e.type === "cours" || G && e.type === "autre");
      return '<button data-mjm="' + k + '" class="' + (k === ST.mj ? 'on' : '') + (k === auj ? ' auj' : '') + '" aria-label="' + JOURS[i] + ' ' + x.getDate() + (c ? ', cours' : ', pas de cours') + '"><span>' + JC[i] + '</span><b>' + x.getDate() + '</b><i' + (c ? ' class="oui"' : '') + '></i></button>'; }).join(""); }
  const semL = () => { const d0 = lundi(dt(ST.mj)), d4 = plus(d0, 4); return d0.getDate() + " " + MC[d0.getMonth()] + " – " + d4.getDate() + " " + MC[d4.getMonth()]; };
  /* 29 nov. (Jeremy : « tu défiles DANS la semaine avec ton doigt ») : groupes au cellulaire = bande horizontale de jours (lun–ven, toute la
     session) qu'on fait défiler au doigt (défilement natif, aimanté par jour), colonne AM / PM / Soir fixe à gauche, séparation entre les semaines,
     ouverture sur aujourd'hui (1re colonne), bouton « Aujourd'hui » quand on s'en éloigne, toucher une case = détail. Jours remplis à l'approche (virtualisation). */
  const NOMR = { am:"AM", pm:"PM", soir:"Soir" };
  /* 29 nov. (Jeremy : « même chose pour Mon horaire ») : la même bande sert à Mon horaire (ses cours, DEP 1 et DEP 3 confondus; case = module, DEP, local) */
  function srcJour(d){   /* [groupe, plage, index dans duJour] */
    if (grs()) return entreesJour(d, ST.groupes);
    const out = [], vu = new Set();
    for (const g of Object.keys(H.groupes)) duJour(g, d).forEach((e, k) => {
      if (e.type === "cours" && (e.prof === ST.moi || (e.echDe && e.echP0 === ST.moi))) out.push([g, e, k]);   /* 4 déc. : mon cours remplacé reste, en gris */
      else if (e.type === "conge" || e.type === "pedago" || e.type === "plage") { const c = e.type + e.de; if (!vu.has(c)) { vu.add(c); out.push([g, e, k]); } } });
    return out.sort((a, b) => a[1].de.localeCompare(b[1].de)); }
  function joursSession(){
    const L = (grs() ? ST.groupes : Object.keys(H.groupes)).flatMap(g => H.horaire[g] || []).map(e => e.d).sort(), a0 = jourInit();
    const d0 = L.length && L[0] < a0 ? L[0] : a0, d1 = L.length && L[L.length - 1] > a0 ? L[L.length - 1] : a0;
    let a = lundi(dt(d0)); const fin = plus(lundi(dt(d1)), 4), out = [];
    while (a <= fin) { const j = (a.getDay() + 6) % 7; if (j < 5) out.push(iso(a)); a = plus(a, 1); }
    return out; }
  const rangees = () => (grs() ? ST.groupes.some(g => (H.horaire[g] || []).some(e => plageDe(e) === "soir"))
    : Object.values(H.horaire).some(L => L.some(e => e.prof === ST.moi && plageDe(e) === "soir"))) ? ["am", "pm", "soir"] : ["am", "pm"];
  function colonne(d, R){
    const L1 = srcJour(d), off = offJour(L1), jr = off || L1.find(([, e]) => plageDe(e) === "jour" && e.type === "autre"), cf = conflits(L1), multi = grs() && ST.groupes.length > 1 || !grs() && L1.filter(([, e]) => e.type === "cours").length > 1 && cf.size > 0;
    const fete = grandF(d, L1.map(y => y[1]));
    if (!fete && jr && (jr[1].type === "conge" || jr[1].type === "pedago")) return '<div class="hg-dz hg-doff' + (/temp[êe]te/i.test(jr[1].module) ? ' tp' : '') + '" style="--rs:' + R.length + '"><span>'  + esc(jr[1].module) + '</span></div>';
    return (fete ? '<div class="hg-dz hg-dfete' + fcl(fete) + '"><b>' + esc(fete.msg) + '</b>' + deco(fete) + '</div>' : '') + R.filter(r => !fete || r === "soir").map(r => { if (jr && !fete && r === "pm") return "";
      const E = L1.filter(([, e]) => (plageDe(e) === r || (plageDe(e) === "jour" && r === "am")) && e.type !== "conge" && e.type !== "pedago");
      if (absEleve(d, r)) return '<div class="hg-dz z-' + r + '">' + absCarte(d, r, E.map(y => y[1])) + '</div>';
      return '<div class="hg-dz z-' + r + (jr && r === "am" ? ' z-jour' : '') + '" data-d="' + d + '" data-r="' + r + '">' + E.map(([g, e, k]) => { const p = H.profs[e.prof], na = e.type === "cours" && !p, key = g + "|" + d + "|" + k;
        /* 4 déc. (Jeremy, choix 2) : mon cours donné par un collègue (remplacement, heures créditées) : gris, « Remplacé par X », dans MON horaire */
        const rm = !!(ST.moi && e.echDe && e.echP0 === ST.moi && e.prof !== ST.moi), sty = p && !rm ? ' style="--p:' + p.c + ';--pa:' + p.c + '30"' : '', qui = rm ? 'Remplacé par ' + esc(p ? String(p.nom).split(/\s+/)[0] : "un collègue") : (p ? esc(p.nom) : 'Non assigné');
        if (e.type === "plage") return '<button class="hg-gp" data-ce="' + key + '">' + esc(e.module) + '</button>';
        if (multi) return '<button class="hg-gc hg-mini t-' + e.type + (na ? ' na' : '') + (rm ? ' rempm' : '') + (cf.has(e) ? ' conf' : '') + (annule(e) ? ' annule' : '') + '" data-ce="' + key + '"' + sty + '><b>' + esc(e.module) + '</b>' + etqs(e)
          + '<span><em class="hg-tg">' + esc(nomG(g)) + '</em> ' + (e.type === "cours" && (grs() || rm) ? qui : '') + '</span>' + (e.local ? '<small>' + esc(e.local) + '</small>' : '') + '</button>';
        return '<button class="hg-gc t-' + e.type + (na ? ' na' : '') + (rm ? ' rempm' : '') + (cf.has(e) ? ' conf' : '') + (annule(e) ? ' annule' : '') + '" data-ce="' + key + '"' + sty + '><b>' + esc(e.module) + '</b>' + etqs(e)
          + (e.type === "cours" ? '<span>' + (rm ? qui : grs() ? qui : esc(nomG(g))) + '</span>' : '') + (e.local ? '<small>' + esc(e.local) + '</small>' : '') + '</button>'; }).join("") + (E.some(([, e]) => cf.has(e)) ? CONF : '') + absCase(d, r, grs() ? ST.groupes : null) + '</div>'; }).join(""); }
  const moiChevauche = () => joursSession().some(d => { const L = srcJour(d).filter(([, e]) => e.type === "cours"); return conflits(L).size > 0; });
  function bandeG(){
    const R = rangees(), auj = jourInit();
    let h = '<div class="hg-bd' + (R.length > 2 ? ' a-soir' : '') + (grs() && ST.groupes.length > 1 || !grs() && moiChevauche() ? ' multi' : '') + '"><div class="hg-rl3"><i></i>' + R.map(r => '<i class="z-' + r + '">' + NOMR[r] + '</i>').join("") + '</div><div class="hg-band" tabindex="0" aria-label="Jours, glisser pour défiler">';
    joursSession().forEach((d, i) => { const x = dt(d);
      if (i && x.getDay() === 1) h += '<div class="hg-ws" aria-hidden="true"><span>Semaine du ' + x.getDate() + ' ' + MC[x.getMonth()] + '</span></div>';
      h += '<div class="hg-dc' + (d === auj ? ' auj' : '') + '" data-d="' + d + '"><div class="hg-dh"><b>' + JC[(x.getDay() + 6) % 7] + '</b> ' + x.getDate() + ' ' + MC[x.getMonth()] + '</div></div>'; });
    return h + '</div></div>'; }
  function remplir(B){
    const b = B.querySelector(".hg-band"); if (!b) return;
    const R = rangees(), w = b.clientWidth, x0 = b.scrollLeft;
    let centre = null, dmin = 1e9;
    /* 4 déc. (Gardien, journal de fluidité : jusqu'à 4,4 s) : lire toutes les positions AVANT d'insérer (sinon une mise en page forcée par colonne); largeur des colonnes fixe (flex-basis) */
    const C = [...b.querySelectorAll(".hg-dc")].map(c => [c, c.offsetLeft - x0]), A = b.querySelector(".hg-dc.auj"), ao = A ? A.offsetLeft - x0 : 0;
    C.forEach(([c, o]) => {
      if (!c.dataset.ok && o > -3 * w && o < 4 * w) { c.insertAdjacentHTML("beforeend", colonne(c.dataset.d, R)); c.dataset.ok = "1";
        const lf = legerF(c.dataset.d, srcJour(c.dataset.d).map(y => y[1])), hd = c.firstElementChild; if (lf && hd) { hd.className += " fd" + fcl(lf.f); hd.insertAdjacentHTML("beforeend", deco(lf.f)); } }
      const m = Math.abs(o); if (m < dmin) { dmin = m; centre = c; } });
    if (!centre) return;
    ST.mj = centre.dataset.d;
    const L0 = lundi(dt(ST.mj)), d4 = plus(L0, 4), sl = B.querySelector(".hg-seml b");
    if (sl) sl.textContent = L0.getDate() + " " + MC[L0.getMonth()] + " – " + d4.getDate() + " " + MC[d4.getMonth()];
    const bt = B.querySelector(".hg-auj");
    if (bt) bt.hidden = !A || Math.abs(ao) < w * .45; }
  function allerA(B, d, doux){
    const b = B.querySelector(".hg-band"); if (!b) return;
    if (OV && OV.classList.contains("hg-om")) d = iso(lundi(dt(d)));   /* 3 déc. : à l'ordinateur, la semaine complète (on part du lundi) */
    const L = [...b.querySelectorAll(".hg-dc")], c = L.find(x => x.dataset.d >= d) || L[L.length - 1]; if (!c) return;
    if (doux && b.scrollTo) b.scrollTo({ left:c.offsetLeft, behavior:"smooth" }); else b.scrollLeft = c.offsetLeft;
    remplir(B); }
  function poserBande(B){
    const b = B.querySelector(".hg-band"); if (!b) return;
    let f = 0; b.addEventListener("scroll", () => { if (!f) f = requestAnimationFrame(() => { f = 0; remplir(B); }); }, { passive:true });
    requestAnimationFrame(() => allerA(B, ST.mj)); }
  function detailCase(key){
    const [g, d, k] = String(key).split("|"), e = duJour(g, d)[+k]; if (!e) return "";
    const p = H.profs[e.prof], x = dt(e.d);
    return '<div class="hg-bc"' + (p ? ' style="--p:' + p.c + '"' : '') + '><p class="hg-bj">' + JOURS[(x.getDay() + 6) % 7] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()] + ' · ' + heure(e.de) + ' – ' + heure(e.a) + '</p>'
      + '<p class="hg-bm">' + esc(e.module) + etqs(e, 1) + '</p>'
      + '<p class="hg-bd2">' + [esc(nomG(g)), e.type === "cours" ? (p ? esc(p.complet || p.nom) : 'Non assigné') : '', e.code ? 'Code ' + esc(e.code) : '', e.local ? 'Local ' + esc(e.local) : ''].filter(Boolean).join(' · ') + '</p>'
      + (e.echDe ? '<p class="hg-bd2">' + esc(e.echTxt || "") + '</p>' : '')
      + (ST.ens && ST.moi && e.prof === ST.moi && e.type === "cours" && !e.rdvProf && !e.echDe && e.d >= iso(new Date(aujourdhui().getTime() - 60 * 864e5)) ? '<div class="hg-rdvb"><button type="button" data-echp>Changer l\'enseignant</button></div><div class="hg-rdvf hg-echf" hidden></div>' : '')
      + (e.rdvProf && e.rdvId ? '<p class="hg-bd2">' + (e.et[0] === "rdvoui" ? "L'élève a accepté." : e.et[0] === "rdvnon" ? "L'élève a refusé." : "En attente de la réponse de l'élève.") + '</p><div class="hg-rdvb"><button type="button" data-rdvm>Déplacer</button><button type="button" class="rouge" data-rdvx>Annuler le rendez-vous</button></div><div class="hg-rdvf" hidden></div>' : '')
      + '<button class="hg-bx" aria-label="Fermer le détail">✕</button></div>'; }
  /* 3 déc. (Jeremy : « un prof pourrait suggérer un changement d'horaire à un autre; ça changerait si l'autre accepte, avec l'option d'aviser les élèves;
     on aurait en note : tu dois 3 h à Michel, et si je le remplace un jour, ça se balance ») : outils/echanges.sql. EX = échanges lus au serveur. */
  let EX = [], CPT = null;
  const comptesP = async () => { if (CPT) return CPT; try { CPT = (await (await fetch("comptes.json", { cache:"no-cache" })).json()).comptes || {}; } catch(e){ CPT = {}; } return CPT; };
  const profDe = id => { const C = CPT || {}, c = C[id]; for (const [k, p] of Object.entries(H.profs || {})) { const x = aplat(p.complet); if (x && (x === aplat(id) || (c && x === aplat(c.nom)))) return k; } return null; };
  const compteDe = k => { const p = H.profs[k]; if (!p) return null; const x = aplat(p.complet); return Object.keys(CPT || {}).find(id => !CPT[id].eleve && (aplat(id) === x || aplat(CPT[id].nom) === x)) || null; };
  const prenomDe = id => { const c = (CPT || {})[id]; return String((c && c.nom) || id || "").split(/[\s.]+/)[0].replace(/^./, m => m.toUpperCase()); };
  const hpG = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
  const dureeH = (a, b) => Math.max(0, (minutes(b) - minutes(a)) / 60);
  async function chargerEchEl(){ try {
      const m = absMoi(); if (!m || !H || !ST) return 0;
      const L = await rpcA("echange_eleve", { p_code:m.c, p_cle:m.k, p_groupe:ST.groupe }); if (!Array.isArray(L) || !L.length) return 0;
      let n = 0;
      for (const x of L) { const e = (H.horaire[ST.groupe] || []).find(y => y.d === x.d && y.de === x.h1 && y.type === "cours"); if (!e || !x.a) continue;
        let k = Object.keys(H.profs).find(q => aplat(H.profs[q].nom).startsWith(aplat(x.a)) || aplat(H.profs[q].complet).startsWith(aplat(x.a)));
        if (!k) { k = "_r_" + aplat(x.a); H.profs[k] = H.profs[k] || { nom:x.a, complet:x.a, c:"#7a8aa5", couleur:"#7a8aa5" }; }
        e.prof = k; n++; }
      return n; } catch(e){ return 0; } }
  async function chargerEchanges(){ try {
      const E = absEns(); if (!E || !H) return 0; await comptesP();
      const L = await rpcA("echange_lire", { p_ens:E.ens, p_jeton:E.j }); if (!Array.isArray(L)) return 0; EX = L;
      for (const g in H.horaire) for (const e of H.horaire[g]) if (e.echDe) { e.prof = e.echP0; delete e.echDe; delete e.echTxt; e.et = (e.et || []).filter(x => x !== "rempl"); }
      H.etiquettes = H.etiquettes || {}; H.etiquettes.rempl = { nom:"Remplacement", c:"#7a5af5" };
      const trouve = (g, d, h1, pk) => { const gk = Object.keys(H.horaire).find(k => k === g) || Object.keys(H.horaire).find(k => hpG(k) === hpG(g)); return gk ? (H.horaire[gk] || []).find(e => e.d === d && e.de === h1 && e.type === "cours" && (e.prof === pk || e.echP0 === pk)) : null; };
      let n = 0;
      for (const x of L.filter(y => y.statut === "accepte")) { const pa = profDe(x.de_ens), pb = profDe(x.a_ens); if (!pa || !pb) continue;
        const e1 = trouve(x.groupe, x.d, x.h1, pa); if (e1) { e1.echP0 = pa; e1.prof = pb; e1.echDe = x.id; e1.et = (e1.et || []).concat("rempl"); e1.echTxt = prenomDe(x.a_ens) + " remplace " + prenomDe(x.de_ens) + (x.type === "echange" ? " (échange)" : ""); n++; }
        if (x.type === "echange") { const e2 = trouve(x.groupe2, x.d2, x.h21, pb); if (e2) { e2.echP0 = pb; e2.prof = pa; e2.echDe = x.id; e2.et = (e2.et || []).concat("rempl"); e2.echTxt = prenomDe(x.de_ens) + " remplace " + prenomDe(x.a_ens) + " (échange)"; n++; } } }
      return n + L.filter(y => y.statut === "propose").length; } catch(e){ return 0; } }
  /* solde avec chaque collègue (remplacements acceptés) : + = il me doit, - = je lui dois */
  function soldes(moi, L){ const S = {}; for (const x of (L || EX).filter(y => y.statut === "accepte" && (y.type === "remplacement" || y.type === "ajustement"))) { const h = x.type === "ajustement" ? +x.heures || 0 : dureeH(x.h1, x.h2);
      if (x.de_ens === moi) S[x.a_ens] = (S[x.a_ens] || 0) - h; else if (x.a_ens === moi) S[x.de_ens] = (S[x.de_ens] || 0) + h; } return S; }
  const hTxt = h => (Math.round(h * 4) / 4).toLocaleString("fr-CA") + " h";
  function echBouton(){ if (!ST || !ST.ens || !OV || !absEns()) return; const E = absEns(), att = EX.filter(x => x.statut === "propose" && x.a_ens === E.ens).length;
    let b = OV.querySelector(".hg-ech"); if (!b) { const x = OV.querySelector(".hg-tete .hg-x, .hg-tete .hg-pdf"); if (!x) return;
      x.insertAdjacentHTML("beforebegin", '<button type="button" class="hg-pdf hg-ech" aria-label="Échanges avec mes collègues"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg><span>Échanges</span><i hidden></i></button>');
      b = OV.querySelector(".hg-ech"); b.onclick = ev => { ev.stopPropagation(); echPanneau(); }; }
    const i = b.querySelector("i"); i.hidden = !att; i.textContent = att; }
  /* 22 déc. (Jeremy : « l'admin devrait pouvoir ajouter ou changer les banques d'horaire des autres ») : administrateur seulement (vérifié par admin_ok) */
  let BQ_SEL = "";
  async function banquePanneau(){ const bu = (document.documentElement.classList.contains("hm-on") ? bulMob() : null) || (OV && OV.querySelector(".hg-bulle")), E = absEns(); if (!bu || !E) return; await comptesP();
    bu.hidden = false; requestAnimationFrame(() => bu.classList.add("vu"));
    const profs = Object.keys(CPT).filter(k => !CPT[k].eleve && k !== "claude.assistant").sort((a, b) => prenomDe(a).localeCompare(prenomDe(b), "fr"));
    if (!BQ_SEL || !profs.includes(BQ_SEL)) BQ_SEL = profs.includes(E.ens) ? E.ens : profs[0];
    if (!bu.querySelector(".hg-bq")) bu.innerHTML = '<div class="hg-bc hg-bq"><p class="hg-bj">Banque d\'heures</p><p class="hg-bd2">Chargement…</p><button class="hg-bx" aria-label="Fermer">✕</button></div>';
    let L = null; try { L = await rpcA("echange_banque", { p_ens:E.ens, p_jeton:E.j }); } catch(e){}
    if (!Array.isArray(L)) { bu.innerHTML = '<div class="hg-bc hg-bq"><p class="hg-bj">Banque d\'heures</p><p class="hg-bd2">Impossible de lire la banque (administrateur seulement, ou la mise à jour de la base n\'est pas faite).</p><div class="hg-rdvb"><button type="button" data-bqr>Retour</button></div><button class="hg-bx" aria-label="Fermer">✕</button></div>'; bu.querySelector("[data-bqr]").onclick = () => echPanneau(); return; }
    const pr = id => esc(prenomDe(id)), opt = (sel, sauf) => profs.filter(k => k !== sauf).map(k => '<option value="' + k + '"' + (k === sel ? " selected" : "") + '>' + esc((CPT[k] && CPT[k].nom) || prenomDe(k)) + '</option>').join("");
    const S = soldes(BQ_SEL, L), autres = profs.filter(k => k !== BQ_SEL), arr = v => Math.round(v * 4) / 4;
    const phrase = (k, v) => v > 0 ? pr(k) + " doit " + hTxt(v) + " à " + pr(BQ_SEL) : v < 0 ? pr(BQ_SEL) + " doit " + hTxt(-v) + " à " + pr(k) : "Balancé";
    const nonNuls = autres.filter(k => Math.abs(arr(S[k] || 0)) > .01), nuls = autres.filter(k => !nonNuls.includes(k));
    const carte = k => { const v = arr(S[k] || 0); return '<button type="button" class="hg-bqk' + (v > 0 ? " plus" : v < 0 ? " moins" : "") + '" data-bqk="' + k + '" data-bqv="' + v + '"><span><b>' + pr(k) + '</b><small>' + phrase(k, v) + '</small></span><em>' + (v ? (v > 0 ? "+" : "−") + hTxt(Math.abs(v)) : "0 h") + '</em></button>'; };
    const hist = L.filter(x => x.de_ens === BQ_SEL || x.a_ens === BQ_SEL).slice(-15).reverse();
    bu.innerHTML = '<div class="hg-bc hg-bq"><p class="hg-bj">Banque d\'heures</p>'
      + '<div class="hg-bqps" role="tablist" aria-label="Enseignant">' + profs.map(k => { const n = Object.values(soldes(k, L)).filter(v => Math.abs(v) > .01).length;
          return '<button type="button" role="tab" data-bqp="' + k + '"' + (k === BQ_SEL ? ' class="on" aria-selected="true"' : '') + '><i>' + esc(prenomDe(k).charAt(0)) + '</i>' + pr(k) + (n ? '<u>' + n + '</u>' : '') + '</button>'; }).join("") + '</div>'
      + '<p class="hg-bm">Soldes de ' + pr(BQ_SEL) + '</p>'
      + (nonNuls.length ? '<div class="hg-bqls">' + nonNuls.map(carte).join("") + '</div>' : '<p class="hg-bd2">Tout est balancé.</p>')
      + (nuls.length ? '<details class="hg-bqz"><summary>Balancé avec ' + nuls.length + ' collègue' + (nuls.length > 1 ? "s" : "") + '</summary><div class="hg-bqls">' + nuls.map(carte).join("") + '</div></details>' : '')
      + '<p class="hg-bm">Inscrire un remplacement</p><div class="hg-bqf"><select data-bqa>' + opt(autres[0], BQ_SEL) + '</select><span>a remplacé</span><select data-bqd>' + opt(BQ_SEL) + '</select>'
      + '<span>pendant</span><div class="hg-bqst"><button type="button" data-bqm="-0.5" aria-label="Moins">−</button><output data-bqh>1 h</output><button type="button" data-bqm="0.5" aria-label="Plus">+</button></div>'
      + '<input type="text" maxlength="80" placeholder="Note (facultatif)" data-bqn><button type="button" class="vert" data-bqo>Inscrire</button></div>'
      + (hist.length ? '<details class="hg-bqz"><summary>Historique (' + hist.length + ')</summary>' + hist.map(x => '<div class="hg-echd"><p><small>' + esc(x.d) + '</small> ' + (x.type === "ajustement" ? (+x.heures > 0 ? pr(x.de_ens) + " doit " + hTxt(+x.heures) + " à " + pr(x.a_ens) : pr(x.a_ens) + " doit " + hTxt(-x.heures) + " à " + pr(x.de_ens)) + (x.module && x.module !== "Ajustement" ? " · " + esc(x.module) : "") : pr(x.a_ens) + " a remplacé " + pr(x.de_ens) + " · " + hTxt(dureeH(x.h1, x.h2)) + " · " + esc(x.module)) + '</p><div class="hg-rdvb"><button type="button" class="rouge" data-bqx="' + x.id + '">Retirer</button></div></div>').join("") + '</details>' : '')
      + '<div class="hg-rdvb"><button type="button" data-bqr>Retour aux échanges</button></div><p class="hg-rdve"></p><button class="hg-bx" aria-label="Fermer">✕</button></div>';
    const er = t => { bu.querySelector(".hg-rdve").textContent = t; };
    const ajouter = async (de, a, h, note) => { let o = null; try { o = await rpcA("echange_ajuster", { p_ens:E.ens, p_jeton:E.j, p_de:de, p_a:a, p_h:h, p_note:note || "" }); } catch(e){}
      if (!o || !o.ok) { er(o && o.err === "admin" ? "Réservé aux administrateurs." : "Impossible d'enregistrer."); return false; } await chargerEchanges(); banquePanneau(); return true; };
    bu.querySelectorAll("[data-bqp]").forEach(b => b.onclick = () => { if (b.dataset.bqp === BQ_SEL) return; BQ_SEL = b.dataset.bqp; banquePanneau(); });
    bu.querySelector("[data-bqr]").onclick = () => echPanneau();
    let H0 = 1; const hOut = bu.querySelector("[data-bqh]");
    bu.querySelectorAll("[data-bqm]").forEach(b => b.onclick = () => { H0 = Math.max(.5, Math.min(40, H0 + +b.dataset.bqm)); hOut.textContent = hTxt(H0); });
    const lier = (x, y) => () => { const a = bu.querySelector(x), b = bu.querySelector(y); if (a.value === b.value) b.value = profs.find(k => k !== a.value); };
    bu.querySelector("[data-bqa]").onchange = lier("[data-bqa]", "[data-bqd]"); bu.querySelector("[data-bqd]").onchange = lier("[data-bqd]", "[data-bqa]");
    bu.querySelector("[data-bqo]").onclick = ev => { const a = bu.querySelector("[data-bqa]").value, de = bu.querySelector("[data-bqd]").value;
      if (de === a) return er("Choisis deux enseignants différents."); ev.target.disabled = true; ajouter(de, a, H0, bu.querySelector("[data-bqn]").value.trim() || "Remplacement inscrit par l'administrateur").then(ok => { if (!ok) ev.target.disabled = false; }); };
    /* toucher un collègue : régler le solde avec − / + et voir la phrase changer */
    bu.querySelectorAll(".hg-bqk").forEach(b => b.onclick = () => { const k = b.dataset.bqk, v0 = +b.dataset.bqv; let v = v0;
      bu.querySelectorAll(".hg-bqe").forEach(x => x.remove()); bu.querySelectorAll(".hg-bqk.ouv").forEach(x => x.classList.remove("ouv"));
      b.classList.add("ouv"); b.insertAdjacentHTML("afterend", '<div class="hg-bqe"><p class="hg-bqph"></p><div class="hg-bqst"><button type="button" data-d="-1">−1</button><button type="button" data-d="-0.25">−¼</button><output></output><button type="button" data-d="0.25">+¼</button><button type="button" data-d="1">+1</button></div>'
        + '<div class="hg-rdvb"><button type="button" data-z>Remettre à 0</button><button type="button" class="vert" data-ok>Enregistrer</button></div></div>');
      const e = b.nextElementSibling, maj = () => { e.querySelector(".hg-bqph").innerHTML = v ? phrase(k, v) : "Balancé (personne ne doit rien)"; e.querySelector("output").textContent = (v > 0 ? "+" : v < 0 ? "−" : "") + hTxt(Math.abs(v)); e.querySelector("[data-ok]").disabled = Math.abs(v - v0) < .01; };
      maj(); e.querySelectorAll("[data-d]").forEach(x => x.onclick = () => { v = arr(v + +x.dataset.d); maj(); });
      e.querySelector("[data-z]").onclick = () => { v = 0; maj(); };
      e.querySelector("[data-ok]").onclick = ev => { const dif = Math.round((v - v0) * 100) / 100; if (Math.abs(dif) < .01) return; ev.target.disabled = true; ajouter(k, BQ_SEL, dif, "Solde corrigé par l'administrateur").then(ok => { if (!ok) ev.target.disabled = false; }); }; });
    bu.querySelectorAll("[data-bqx]").forEach(b => b.onclick = async () => { if (!confirm("Retirer cette entrée de la banque d'heures?")) return; b.disabled = true; let o = null; try { o = await rpcA("echange_admin_annuler", { p_ens:E.ens, p_jeton:E.j, p_id:+b.dataset.bqx }); } catch(e){}
      if (o !== true) { b.disabled = false; return er("Impossible de retirer."); } await chargerEchanges(); if (ST && OV) dessiner(); banquePanneau(); });
  }
  function echPanneau(){ const bu = OV.querySelector(".hg-bulle"), E = absEns(); if (!bu || !E) return; const moi = E.ens, S = soldes(moi);
    const j = d => { const x = dt(d); return JOURS[(x.getDay() + 6) % 7] + " " + x.getDate() + " " + MOIS[x.getMonth()]; };
    const ligne = x => j(x.d) + ", " + heure(x.h1) + " · " + esc(x.module) + " (" + esc(nomG(x.groupe)) + ")" + (x.type === "echange" ? " ⇄ " + j(x.d2) + ", " + heure(x.h21) + " · " + esc(x.module2) : "");
    const recues = EX.filter(x => x.statut === "propose" && x.a_ens === moi), envoyees = EX.filter(x => x.statut === "propose" && x.de_ens === moi);
    const avenir = EX.filter(x => x.statut === "accepte" && x.type !== "ajustement" && (x.de_ens === moi || x.a_ens === moi) && x.d >= iso(aujourdhui()));
    bu.innerHTML = '<div class="hg-bc"><p class="hg-bj">Remplacements et échanges</p>'
      + (() => { const Z = Object.entries(S).map(([id, v]) => [id, Math.round(v * 4) / 4]).filter(([, v]) => Math.abs(v) > .01).sort((a, b) => a[1] - b[1]), tot = Z.reduce((t, [, v]) => t + v, 0);   /* 23 déc. (Jeremy) : ce que chaque enseignant doit, en cartes claires */
          return '<p class="hg-bm">Ma banque d\'heures</p>' + (Z.length ? '<div class="hg-bqtot ' + (tot < 0 ? "moins" : tot > 0 ? "plus" : "") + '"><small>' + (tot < 0 ? "Au total, tu dois" : tot > 0 ? "Au total, on te doit" : "Au total") + '</small><b>' + (tot ? hTxt(Math.abs(tot)) : "Balancé") + '</b></div><div class="hg-bqls">'
            + Z.map(([id, v]) => '<div class="hg-bqk ' + (v < 0 ? "moins" : "plus") + '"><span><b>' + esc(prenomDe(id)) + '</b><small>' + (v < 0 ? "Tu lui dois " + hTxt(-v) : "Te doit " + hTxt(v)) + '</small></span><em>' + (v < 0 ? "−" : "+") + hTxt(Math.abs(v)) + '</em></div>').join("") + '</div>'
            : '<div class="hg-bqtot"><small>Ma banque d\'heures</small><b>Tout est balancé</b></div>'); })()
      + (recues.length ? '<p class="hg-bm">Demandes reçues</p>' + recues.map(x => '<div class="hg-echd"><p><b>' + esc(prenomDe(x.de_ens)) + '</b> te demande ' + (x.type === "echange" ? "un échange" : "un remplacement") + ' : ' + ligne(x) + (x.aviser ? ' <small>(élèves avisés)</small>' : '') + '</p><div class="hg-rdvb"><button type="button" data-echo="' + x.id + '">Accepter</button><button type="button" class="rouge" data-echn="' + x.id + '">Refuser</button></div></div>').join("") : '')
      + (envoyees.length ? '<p class="hg-bm">Mes demandes en attente</p>' + envoyees.map(x => '<div class="hg-echd"><p>À <b>' + esc(prenomDe(x.a_ens)) + '</b> : ' + ligne(x) + '</p><div class="hg-rdvb"><button type="button" class="rouge" data-echx="' + x.id + '">Retirer</button></div></div>').join("") : '')
      + (avenir.length ? '<p class="hg-bm">Changements à venir</p>' + avenir.map(x => '<div class="hg-echd"><p><b>' + esc(prenomDe(x.a_ens)) + '</b> remplace <b>' + esc(prenomDe(x.de_ens)) + '</b> : ' + ligne(x) + '</p><div class="hg-rdvb"><button type="button" class="rouge" data-echx="' + x.id + '">Annuler</button></div></div>').join("") : '')
      + (!recues.length && !envoyees.length && !avenir.length ? '<p class="hg-bd2">Aucun changement à venir.</p>' : '')
      + (CPT && CPT[moi] && CPT[moi].admin ? '<div class="hg-rdvb"><button type="button" data-banque>Banque d\'heures des enseignants</button></div>' : '')
      + '<p class="hg-rdve"></p><button class="hg-bx" aria-label="Fermer">✕</button></div>';
    bu.hidden = false; requestAnimationFrame(() => bu.classList.add("vu"));
    { const bq = bu.querySelector("[data-banque]"); if (bq) bq.onclick = () => banquePanneau(); }
    const er = t => { bu.querySelector(".hg-rdve").textContent = t; }, apres = () => chargerEchanges().then(() => { if (ST && OV) { dessiner(); echBouton(); echPanneau(); } });
    bu.querySelectorAll("[data-echo],[data-echn]").forEach(b => b.onclick = async () => { const id = +(b.dataset.echo || b.dataset.echn), oui = !!b.dataset.echo, x = EX.find(y => +y.id === id); b.disabled = true;
      const t1 = x && x.aviser ? "Changement d'horaire : " + j(x.d).toLowerCase() + ", " + heure(x.h1) + " (" + x.module + ") : " + prenomDe(x.a_ens) + " remplace " + prenomDe(x.de_ens) + "." : "";
      const t2 = x && x.aviser && x.type === "echange" ? "Changement d'horaire : " + j(x.d2).toLowerCase() + ", " + heure(x.h21) + " (" + x.module2 + ") : " + prenomDe(x.de_ens) + " remplace " + prenomDe(x.a_ens) + "." : "";
      let o = null; try { o = await rpcA("echange_repondre", { p_ens:E.ens, p_jeton:E.j, p_id:id, p_oui:oui, p_texte:t1.slice(0, 240), p_texte2:t2.slice(0, 240) }); } catch(e){}
      if (!o || !o.ok) { b.disabled = false; return er(!o ? "Pas envoyé : exécute outils/echanges.sql dans Supabase, ou vérifie la connexion." : "Refusé par le serveur."); } apres(); });
    bu.querySelectorAll("[data-echx]").forEach(b => b.onclick = async () => { b.disabled = true; let o = null; try { o = await rpcA("echange_annuler", { p_ens:E.ens, p_jeton:E.j, p_id:+b.dataset.echx }); } catch(e){}
      if (o !== true) { b.disabled = false; return er("Pas retiré : vérifie la connexion."); } apres(); }); }
  function brancherEch(bu, key){
    const [g, d, k] = String(key).split("|"), e = duJour(g, d)[+k], b = bu.querySelector("[data-echp]"); if (!e || !b) return;
    b.onclick = async () => { const f = bu.querySelector(".hg-echf"); if (!f.hidden) { f.hidden = true; return; } f.hidden = false; const E = absEns();
      if (!E) { f.innerHTML = '<p class="hg-rdve">Ouvre « Portail » une fois sur cet appareil (clé d\'approbation).</p>'; return; }
      await comptesP(); const P = Object.keys(H.profs).filter(p => p !== ST.moi && compteDe(p));
      /* 4 déc. (Jeremy : « un cours passé : peut-être juste créditer des heures ») : cours passé = remplacement seulement, « Créditer les heures », sans avis */
      const passe = e.d < iso(aujourdhui());
      f.innerHTML = '<label>Collègue<select data-ec>' + P.map(p => '<option value="' + esc(p) + '">' + esc(H.profs[p].nom || H.profs[p].complet) + '</option>').join("") + '</select></label>'
        + (passe ? '<p class="hg-bd2" data-eti>Cours passé : ton collègue l\'a donné à ta place. Tu lui dois ' + hTxt(dureeH(e.de, e.a)) + ' (ajouté au solde des heures).</p>'
          : '<div class="hg-echt" role="group"><button type="button" class="on" data-et="remplacement">Remplacement</button><button type="button" data-et="echange">Échange</button></div>'
          + '<p class="hg-bd2" data-eti>Ton collègue donne ce cours; tu lui dois ' + hTxt(dureeH(e.de, e.a)) + '.</p><label data-ec2z hidden>Son cours que tu prends<select data-ec2></select></label>'
          + '<label class="hg-echa"><input type="checkbox" data-ea> Aviser les élèves (message au groupe)</label>')
        + '<button type="button" class="hg-rdvok" data-eok>' + (passe ? 'Créditer les heures' : 'Appliquer le changement') + '</button><p class="hg-rdve"></p>';
      let ty = "remplacement"; const sel = f.querySelector("[data-ec]"), s2 = f.querySelector("[data-ec2]") || document.createElement("select"), z2 = f.querySelector("[data-ec2z]") || {};
      const cours2 = () => { const pk = sel.value, auj = iso(aujourdhui()), L = []; for (const gg of Object.keys(H.groupes)) for (const x of (H.horaire[gg] || [])) if (x.type === "cours" && x.prof === pk && x.d >= auj && x.d <= iso(plus(aujourdhui(), 45))) L.push([gg, x]);
        L.sort((a, c) => (a[1].d + a[1].de).localeCompare(c[1].d + c[1].de)); s2.innerHTML = L.length ? L.map(([gg, x]) => { const y = dt(x.d); return '<option value="' + esc(gg + "|" + x.d + "|" + x.de + "|" + x.a + "|" + x.module) + '">' + JC[(y.getDay() + 6) % 7] + " " + y.getDate() + " " + MOIS[y.getMonth()].slice(0, 4) + ", " + heure(x.de) + " · " + esc(x.module) + " (" + esc(nomG(gg)) + ")</option>"; }).join("") : '<option value="">Aucun cours de ce collègue dans les 45 prochains jours</option>'; };
      f.querySelectorAll("[data-et]").forEach(x => x.onclick = () => { ty = x.dataset.et; f.querySelectorAll("[data-et]").forEach(y => y.classList.toggle("on", y === x)); z2.hidden = ty !== "echange";
        f.querySelector("[data-eti]").textContent = ty === "echange" ? "Il prend ton cours, tu prends un des siens : aucune dette." : "Ton collègue donne ce cours; tu lui dois " + hTxt(dureeH(e.de, e.a)) + "."; if (ty === "echange") cours2(); });
      sel.onchange = () => { if (ty === "echange") cours2(); };
      f.querySelector("[data-eok]").onclick = async ev => { const bt = ev.currentTarget, er = f.querySelector(".hg-rdve"), a = compteDe(sel.value); if (!a) { er.textContent = "Ce collègue n'a pas de compte Métier+."; return; }
        const o = { type:ty, a, groupe:g, d:e.d, h1:e.de, h2:e.a, module:String(e.module || "Cours").slice(0, 80), aviser:!!(f.querySelector("[data-ea]") || {}).checked };   /* 4 déc. (Jeremy : « un cours passé, on devrait pouvoir le faire ») : 60 derniers jours, sans avis */
        if (ty === "echange") { const v = String(s2.value || "").split("|"); if (v.length < 5) { er.textContent = "Choisis le cours que tu prends en échange."; return; } Object.assign(o, { groupe2:v[0], d2:v[1], h21:v[2], h22:v[3], module2:v.slice(4).join("|").slice(0, 80) }); }
        /* 3 déc. (Jeremy : « pas besoin d'envoyer de demande ni d'aviser l'autre prof pour le moment ») : appliqué tout de suite; avis aux élèves au besoin */
        const moiP = prenomDe(E.ens), luiP = prenomDe(a), jj = d0 => { const x = dt(d0); return JOURS[(x.getDay() + 6) % 7].toLowerCase() + " " + x.getDate() + " " + MOIS[x.getMonth()]; };
        if (o.aviser) { o.texte = ("Changement d'horaire : " + jj(o.d) + ", " + heure(o.h1) + " (" + o.module + ") : " + luiP + " remplace " + moiP + ".").slice(0, 240);
          if (ty === "echange") o.texte2 = ("Changement d'horaire : " + jj(o.d2) + ", " + heure(o.h21) + " (" + o.module2 + ") : " + moiP + " remplace " + luiP + ".").slice(0, 240); }
        bt.disabled = true; bt.textContent = "Envoi…"; let r = null; try { r = await rpcA("echange_proposer", { p_ens:E.ens, p_jeton:E.j, p_o:o }); } catch(x){}
        if (!r || !r.ok) { bt.disabled = false; bt.textContent = "Appliquer le changement"; er.textContent = !r ? "Pas envoyé : exécute outils/echanges.sql dans Supabase, ou vérifie la connexion." : r.err === "date" ? "Ce cours est déjà passé." : "Refusé par le serveur."; return; }
        f.innerHTML = '<p class="hg-bd2">Changé : ' + esc(H.profs[sel.value].nom || "") + ' donne ce cours.' + (o.aviser ? ' Les élèves sont avisés.' : '') + '</p>'; chargerEchanges().then(() => { if (ST && OV) { dessiner(); echBouton(); } }); }; }; }
  /* 3 déc. (Jeremy : « dans l'horaire, en cliquant dessus, le prof pourrait déplacer ou annuler le rendez-vous ») : outils/messages-rdv.sql (rdv_modifier, message_retirer) */
  function brancherRdv(bu, key){
    const [g, d, k] = String(key).split("|"), e = duJour(g, d)[+k]; if (!e || !e.rdvProf || !e.rdvId) return;
    const E = absEns(), msg = t => { const f = bu.querySelector(".hg-rdvf"); f.hidden = false; f.innerHTML = '<p class="hg-rdve">' + esc(t) + '</p>'; };
    const local = f => { try { const k2 = "mpRdvProf|" + ((E && E.ens) || ""); localStorage.setItem(k2, JSON.stringify(f(JSON.parse(localStorage.getItem(k2) || "[]") || []))); } catch(x){} };
    const fini = () => { fermerBulle(); chargerRdv().then(() => { if (ST && OV) dessiner(); }); };
    const mx = bu.querySelector("[data-rdvx]"), mm = bu.querySelector("[data-rdvm]");
    mx.onclick = async () => { if (!E) return msg("Ouvre « Portail » une fois sur cet appareil (clé d'approbation)."); if (!confirm("Annuler ce rendez-vous ? Il disparaît aussi de l'horaire de l'élève.")) return;
      mx.disabled = true; try { await rpcA("message_retirer", { p_ens:E.ens, p_jeton:E.j, p_id:+e.rdvId }); } catch(x){ mx.disabled = false; return msg("Pas annulé : pas de connexion au serveur."); }
      local(L => L.filter(y => +y.id !== +e.rdvId)); fini(); };
    mm.onclick = () => { const f = bu.querySelector(".hg-rdvf"); if (!f.hidden && f.querySelector("[data-nd]")) { f.hidden = true; return; } f.hidden = false;
      f.innerHTML = '<label>Nouvelle date<input type="date" data-nd value="' + e.d + '" min="' + iso(aujourdhui()) + '"></label><div class="hg-rdvh"><label>De<input type="time" data-n1 value="' + e.de + '" step="300"></label><label>À<input type="time" data-n2 value="' + e.a + '" step="300"></label></div><button type="button" class="hg-rdvok" data-nok>Déplacer le rendez-vous</button><p class="hg-rdve"></p>';
      f.querySelector("[data-nok]").onclick = async ev => { const b = ev.currentTarget, er = f.querySelector(".hg-rdve"), nd = f.querySelector("[data-nd]").value, n1 = f.querySelector("[data-n1]").value, n2 = f.querySelector("[data-n2]").value;
        const j = nd ? dt(nd).getDay() : -1; if (!nd || !n1 || !n2 || n2 <= n1) { er.textContent = "Choisis la date et une heure de fin après le début."; return; }
        if (j === 0 || j === 6) { er.textContent = "Pas la fin de semaine : choisis un jour de semaine."; return; }
        if (!E) { er.textContent = "Ouvre « Portail » une fois sur cet appareil (clé d'approbation)."; return; }
        const r = Object.assign({}, e.rdvR, { d:nd, de:n1, a:n2 }), h = x => x.replace(":", " h ").replace(/ h 00$/, " h"), x0 = dt(nd);
        const texte = "Rendez-vous déplacé : " + r.type + (r.avec ? " avec " + r.avec : "") + ", " + JOURS[(x0.getDay() + 6) % 7].toLowerCase() + " " + x0.getDate() + " " + MOIS[x0.getMonth()] + ", " + h(n1) + " à " + h(n2) + (r.etx ? " (" + r.etx + ")" : "");
        b.disabled = true; b.textContent = "Envoi…"; let o = null; try { o = await rpcA("rdv_modifier", { p_ens:E.ens, p_jeton:E.j, p_id:+e.rdvId, p_rdv:r, p_texte:texte.slice(0, 240) }); } catch(x){}
        if (!o || !o.ok) { b.disabled = false; b.textContent = "Déplacer le rendez-vous"; er.textContent = !o ? "Pas déplacé : exécute outils/messages-rdv.sql dans Supabase, ou vérifie la connexion." : o.err === "date" ? "Date passée ou trop loin." : "Refusé par le serveur."; return; }
        local(L => L.map(y => +y.id === +e.rdvId ? Object.assign({}, y, { rdv:r, rep:null }) : y)); fini(); }; }; }
  function fermerBulle(){ const b = OV && OV.querySelector(".hg-bulle"); if (b && !b.hidden) { b.classList.remove("vu"); b.hidden = true; } }
  /* 29 nov. (Jeremy) : vue Mois au cellulaire (Mon horaire et groupes) : calendrier lun–ven, points AM / PM (couleur du prof; contour = soir),
     congé / pédago hachuré, glisser = mois voisin, toucher un jour = retour à la bande sur ce jour. ST.mv (localStorage hgVueM), ST.mmois = 1er du mois. */
  const MOISM = m => MOIS[m.getMonth()].replace(/^./, c => c.toUpperCase()) + " " + m.getFullYear();
  function grilleMois(){
    const m0 = ST.mmois, fin = new Date(m0.getFullYear(), m0.getMonth() + 1, 0, 12), auj = jourInit();
    let d = lundi(m0), h = '<div class="hg-mg">' + JC.map(j => '<i class="hg-mgj">' + j + '</i>').join("");
    while (d <= fin) { for (let i = 0; i < 5; i++) { const x = plus(d, i), k = iso(x), L = srcJour(k), off = offJour(L);
        const pts = off ? "" : L.filter(([, e]) => e.type !== "libre" && e.type !== "conge" && e.type !== "pedago").slice(0, 4).map(([, e]) => { const p = H.profs[e.prof];
          return '<i class="hg-dt t-' + e.type + (e.type === "cours" && !p ? ' na' : '') + (plageDe(e) === "soir" ? ' soir' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : '') + '></i>'; }).join("");
        const fr = feteDe(k), nf = fr && fr.f.id !== "noel" ? fr.f : null, gf = nf && grandF(k, L.map(y => y[1])), nfl = nf && off && !gf;
        const fe = estFete(k) || !!nf && !nfl, pts2 = estFete(k) || gf ? L.filter(([, e]) => e.type === "cours").map(([, e]) => { const p = H.profs[e.prof]; return '<i class="hg-dt' + (plageDe(e) === "soir" ? ' soir' : '') + '"' + (p ? ' style="--p:' + p.c + '"' : '') + '></i>'; }).join("") : pts;
        h += '<button class="hg-mjr' + (x.getMonth() !== m0.getMonth() ? ' hors' : '') + (k === auj ? ' auj' : '') + (fe ? ' fete' + (nf ? fcl(nf) : '') : off ? ' off' + (nfl ? ' fd' + fcl(nf) : '') : '') + '" data-mjour="' + k + '" aria-label="' + JOURS[i] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()] + (fe ? ', ' + (nf ? nf.msg : 'Joyeuses fêtes') : off ? ', ' + esc(off[1].module) : '') + '"><b>' + x.getDate() + '</b><span class="hg-dts">' + pts2 + '</span>' + (nf ? deco(nf) : fe ? FLK : '') + '</button>'; }
      d = plus(d, 7); }
    return h + '</div>'; }
  /* bandeau du mois : la fête d'aujourd'hui si elle est dans ce mois, sinon la prochaine du mois, sinon la dernière */
  function banFetes(){ const m0 = ST.mmois, fin = new Date(m0.getFullYear(), m0.getMonth() + 1, 0, 12), auj = iso(aujourdhui()), ra = feteDe(auj), V = [];
    for (let x = new Date(m0); x <= fin; x = plus(x, 1)) { const k = iso(x), r = feteDe(k); if (r) V.push([k, r.f]); }
    if (!V.length) return '';
    const f = (ra && V.some(v => v[1] === ra.f) ? ra.f : null) || (V.find(v => v[0] >= auj) || V[V.length - 1])[1];
    return '<p class="hg-fban' + fcl(f) + '">' + deco(f) + '<span>' + esc(f.msg) + '</span></p>'; }
  function moisM(){
    return '<div class="hg-semh hg-mh2"><button class="hg-mfl" data-mdir="-1" aria-label="Mois précédent">‹</button><p class="hg-seml"><b>' + MOISM(ST.mmois) + '</b></p><button class="hg-mfl" data-mdir="1" aria-label="Mois suivant">›</button></div>'
      + '<div class="hg-fbz">' + banFetes() + '</div><div class="hg-mw">' + grilleMois() + '</div><p class="hg-mleg">Point = cours (couleur de l\'enseignant) · contour = soir · touche un jour pour l\'ouvrir</p>'; }
  function moisBouger(s){
    ST.mmois = new Date(ST.mmois.getFullYear(), ST.mmois.getMonth() + s, 1, 12);
    const B = OV.querySelector(".hg-moi"); if (!B) return;
    B.querySelector(".hg-mh2 .hg-seml b").textContent = MOISM(ST.mmois); const fz = B.querySelector(".hg-fbz"); if (fz) fz.innerHTML = banFetes();
    const W = B.querySelector(".hg-mw"), v = W.firstElementChild, de = v && v.style.transform || "none";
    const poser = () => { W.innerHTML = grilleMois(); const n = W.firstElementChild; if (n.animate) n.animate([{ transform:"translateX(" + (s * 100) + "%)", opacity:.3 }, { transform:"none", opacity:1 }], { duration:420, easing:"cubic-bezier(.34,1.3,.64,1)" }); };
    if (v && v.animate) { const a = v.animate([{ transform:de }, { transform:"translateX(" + (-s * 100) + "%)", opacity:.3 }], { duration:160, easing:"ease-in", fill:"forwards" }); a.onfinish = poser; } else poser(); }
  function moiM(){
    if (ST.mv === "mois") return (grs() && !ST.el || ordiMoi() ? '' : carteNow()) + moisM()
      + (grs() ? (ST.moi ? '<button class="hg-lien" data-mode="moi">‹ Mon horaire</button>' : '') : '<button class="hg-lien" data-mode="groupes">Voir l\'horaire des groupes ›</button>');
    if (grs()) return (ST.el ? carteNow() : '') + '<div class="hg-semh"><p class="hg-seml"><b>' + semL() + '</b></p>' + ((r => r && r.f.id !== "noel" ? etiquette(r.f) : '')(feteDe(iso(aujourdhui())))) + '<button class="hg-auj" hidden>Aujourd\'hui</button></div>'
      + bandeG() + '<div class="hg-bulle" hidden></div>'
      + (ST.moi ? '<button class="hg-lien" data-mode="moi">‹ Mon horaire</button>' : '');
    return (ordiMoi() ? '' : carteNow()) + '<div class="hg-semh"><p class="hg-seml"><b>'   /* 18 déc. (Jeremy) : à l'ordinateur, pas d'encadré « Maintenant / Prochain cours » dans Mon horaire */ + semL() + '</b></p><button class="hg-auj" hidden>Aujourd\'hui</button>' + btnDisc()
      + (ordiMoi() ? '<span class="hg-semnav"><button class="hg-mnav" data-semd="-1" aria-label="Semaine précédente">‹</button><button class="hg-mnav" data-semd="1" aria-label="Semaine suivante">›</button></span>' : '') + '</div>'
      + bandeG() + '<div class="hg-bulle" hidden></div><button class="hg-lien" data-mode="groupes">Voir l\'horaire des groupes ›</button>'; }
  function majMoi(sens, semaine){
    const B = OV.querySelector(".hg-moi"); if (!B) return;
    const P = B.querySelector(".hg-pj"); P.innerHTML = joursMoi(); const sl = B.querySelector(".hg-seml"); if (sl) sl.textContent = semL();
    if (semaine && P.animate) P.animate([{ opacity:0, transform:"translateX(" + (30 * sens) + "px)" }, { opacity:1, transform:"none" }], { duration:280, easing:"cubic-bezier(.16,1,.3,1)" });
    glisser(B.querySelector(".hg-mjour"), lignesMoi(ST.mj), sens); }
  function bougerMoi(s){
    const x = dt(ST.mj), j = (x.getDay() + 6) % 7, bout = j + s > 4 || j + s < 0;
    ST.mj = iso(j + s > 4 ? plus(x, 7 - j) : j + s < 0 ? plus(x, -j - 3) : plus(x, s)); majMoi(s, bout); }
  function rafraichir(){
    if (!OV || document.hidden) return;
    const B = OV.querySelector(".hg-box");
    if (B.classList.contains("hg-moi")) { const c = B.querySelector(".hg-now"); if (c) c.outerHTML = carteNow(); }
    const nd = B.querySelector(".hg-nowd"); if (nd) nd.innerHTML = carteNow(true);
    const n = maintenant(), mn = n.getHours() * 60 + n.getMinutes();
    B.querySelectorAll("[data-ha]").forEach(c => { const [a0, a1] = c.dataset.ha.split("-").map(Number); if (mn >= a1) { c.classList.remove("encours"); c.removeAttribute("data-ha"); } else c.style.setProperty("--pg", Math.round((mn - a0) / (a1 - a0) * 100) + "%"); }); }

  /* ---------- fenêtre ---------- */
  function titreNav(){
    if (ST.vue === "mois") { const a = aujourdhui(), m0 = new Date(a.getFullYear(), a.getMonth() + ST.mdec, 1);
      return [ST.mdec === 0 ? "Ce mois-ci" : ST.mdec === 1 ? "Mois prochain" : MOIS[m0.getMonth()].replace(/^./, c => c.toUpperCase()), MOIS[m0.getMonth()] + " " + m0.getFullYear()]; }
    const d0 = plus(lundi(ST.base), 7 * ST.dec), d4 = plus(d0, 4);
    return [ST.dec === 0 ? "Cette semaine" : ST.dec === 1 ? "Semaine prochaine" : ST.dec === -1 ? "Semaine passée" : "Semaine du " + d0.getDate() + " " + MC[d0.getMonth()],
      d0.getDate() + " " + MC[d0.getMonth()] + " – " + d4.getDate() + " " + MC[d4.getMonth()] + " " + d4.getFullYear()]; }

  /* 1er déc. (Jeremy : « dans l'horaire, une petite ligne qui nous montre où on est ») : ligne rouge dans les cases d'aujourd'hui, selon l'heure
     (AM 8 h 30 – 11 h 50, PM 13 h – 16 h 20, soir 17 h – 21 h; au dîner, au bas de l'AM). Remise à jour chaque minute. */
  const PL_H = { am:[510, 710], pm:[780, 980], soir:[1020, 1260] };
  function ligneIci(){ if (!OV) return; OV.querySelectorAll(".hg-ici-l").forEach(x => x.remove());
    const n = aujourdhui(), m = n.getHours() * 60 + n.getMinutes(), hh = n.getHours() + " h " + String(n.getMinutes()).padStart(2, "0");
    const Z = [...OV.querySelectorAll(".hg-dc.auj .hg-dz:not(.hg-doff), .hg-cel.auj[data-r]")];
    Z.forEach(z => { const r = z.dataset.r || ((z.className.match(/\bz-(am|pm|soir)\b/) || [])[1]); const P = PL_H[r]; if (!P) return;
      let f = (m - P[0]) / (P[1] - P[0]); if (r === "am" && m > P[1] && m < PL_H.pm[0]) f = 1; if (f < 0 || f > 1) return;
      const l = document.createElement("i"); l.className = "hg-ici-l"; l.style.top = "clamp(8px, " + (f * 100).toFixed(1) + "%, calc(100% - 8px))";   /* 2 déc. : l'étiquette de l'heure reste dans la case (au dîner, elle dépassait sous l'AM) */ l.setAttribute("aria-hidden", "true"); l.dataset.h = hh; if (getComputedStyle(z).position === "static") z.style.position = "relative"; z.appendChild(l); }); }
  setInterval(ligneIci, 60000);
  function dessiner(sens, semaineChange){ dessiner0(sens, semaineChange); try { ligneIci(); } catch(e){} setTimeout(() => { try { ligneIci(); } catch(e){} }, 450); }
  function dessiner0(sens, semaineChange){
    const B = OV.querySelector(".hg-box"), M = B.classList.contains("hg-m"), G = Object.keys(H.groupes);
    if (B.classList.contains("hg-moi")) { const D = B.querySelector(".hg-dep");
      if (D) D.querySelectorAll("[data-grp]").forEach(b => { const on = ST.groupes.includes(b.dataset.grp); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      const J = B.querySelector(".hg-jm"); if (J) { J.style.setProperty("--i", ST.mv === "mois" ? 1 : 0); J.querySelectorAll("[data-jm]").forEach(b => b.classList.toggle("on", b.dataset.jm === (ST.mv === "mois" ? "mois" : "jours"))); }
      B.querySelector(".hg-mliste").innerHTML = moiM(); if (ST.mv !== "mois") poserBande(B);
      if (sens && B.querySelector(".hg-mliste").animate) { const x = B.querySelector(ST.mv === "mois" ? ".hg-mw" : ".hg-bd"); if (x) x.animate([{ opacity:0, transform:"translateY(10px) scale(.98)" }, { opacity:1, transform:"none" }], { duration:320, easing:"cubic-bezier(.16,1,.3,1)" }); }
      return; }
    const nd = B.querySelector(".hg-nowd"); if (nd) nd.innerHTML = carteNow(true);
    if (M && ST.vue === "semaine") ST.dec = Math.round((lundi(dt(ST.jour)) - ST.base) / (7 * 864e5));
    const [t1, t2] = titreNav();
    B.querySelector(".hg-sous").textContent = ST.groupes.map(k => H.groupes[k].nom + " · " + k).join(" + ");
    B.querySelector(".hg-nt b").textContent = t1; B.querySelector(".hg-nt span").textContent = t2;
    /* 21 déc. (Jeremy : « oui ») : à l'ordinateur, la fête d'aujourd'hui (Halloween, Saint-Valentin…) en étiquette à côté du titre de la semaine courante (le cellulaire l'a déjà) */
    { const NT = B.querySelector(".hg-nt"), r = !M && ST.vue === "semaine" && ST.dec === 0 ? feteDe(iso(aujourdhui())) : null; let tg = NT.querySelector(".hg-ftag");
      if (r && r.f.id !== "noel") { if (!tg) { NT.insertAdjacentHTML("beforeend", etiquette(r.f)); } else if (tg.textContent !== r.f.msg) tg.outerHTML = etiquette(r.f); } else if (tg) tg.remove(); }
    B.querySelectorAll("[data-vue]").forEach(b => b.classList.toggle("on", b.dataset.vue === ST.vue));
    if (!ST.el) B.querySelector(".hg-grp").innerHTML = G.map(k => '<button class="' + (ST.groupes.includes(k) ? 'on' : '') + '" aria-pressed="' + ST.groupes.includes(k) + '" data-grp="' + k + '">' + esc(H.groupes[k].nom) + '</button>').join("");
    { const F = B.querySelector(".hg-flt"); if (F) { F.innerHTML = ""; F.hidden = true; } }
    if (false) B.querySelector(".hg-flt").innerHTML = [["tout", M ? "Tous" : "Tout le groupe"]].concat(Object.entries(H.profs).map(([k, p]) => [k, p.nom])).map(([k, n]) =>
      '<button class="' + (k === ST.prof ? 'on' : '') + '" data-prof="' + k + '"' + (k !== "tout" ? ' style="--p:' + H.profs[k].c + '"' : '') + '>' + (k !== "tout" ? '<i></i>' : '') + esc(n) + '</button>').join("");
    if (M) {
      const S = B.querySelector(".hg-strip"); S.hidden = ST.vue !== "semaine";
      if (ST.vue === "semaine") { if (semaineChange && S.animate) { S.innerHTML = bandeM(); S.animate([{ opacity:0, transform:"translateX(" + (30 * sens) + "px)" }, { opacity:1, transform:"none" }], { duration:280, easing:"cubic-bezier(.16,1,.3,1)" }); } else S.innerHTML = bandeM(); }
      const Z = B.querySelector(".hg-mliste"); glisser(Z, ST.vue === "mois" ? mois() : jourM(), sens); if (!sens) Z.scrollTop = 0;
      return; }
    glisser(B.querySelector(".hg-zone"), ST.vue === "mois" ? mois() : semaine(), sens); }

  /* 21 déc. (Jeremy : « refais l'interface plus intuitive ») : au cellulaire, « Mon horaire | Groupes » en contrôle segmenté en haut (au lieu du lien en bas) */
  const MG = () => ST.moi && !ST.el ? '<div class="hg-mgs" role="group" aria-label="Horaire affiché" style="--i:' + (ST.mode === "moi" ? 0 : 1) + '"><button data-mode="moi" class="' + (ST.mode === "moi" ? 'on' : '') + '" aria-pressed="' + (ST.mode === "moi") + '">Mon horaire</button><button data-mode="groupes" class="' + (ST.mode !== "moi" ? 'on' : '') + '" aria-pressed="' + (ST.mode !== "moi") + '">Groupes</button></div>' : '';
  const JM = () => '<div class="hg-jm" role="group" aria-label="Affichage" style="--i:' + (ST.mv === "mois" ? 1 : 0) + '"><button data-jm="jours" class="' + (ST.mv !== "mois" ? 'on' : '') + '">Jours</button><button data-jm="mois" class="' + (ST.mv === "mois" ? 'on' : '') + '">Mois</button></div>';
  function construire(){
    if (OV) OV.classList.toggle("hg-om", ordiMoi());
    const M = mobile(), pied = '<p class="hg-pied">Mis à jour le ' + dt(H.maj).getDate() + ' ' + MOIS[dt(H.maj).getMonth()] + ' ' + dt(H.maj).getFullYear() + '. Source : ' + esc(H.source) + '.</p>';
    const nav = '<div class="hg-nav"><button class="hg-fl" data-dir="-1" aria-label="Précédent">‹</button><div class="hg-nt"><b></b><span></span></div><button class="hg-fl" data-dir="1" aria-label="Suivant">›</button></div>';
    const seg = '<div class="hg-seg"><button data-vue="semaine">' + (M ? 'Jour' : 'Semaine') + '</button><button data-vue="mois">Mois</button></div>';
    if (M && grs()) {
      const G = Object.keys(H.groupes);
      OV.innerHTML = '<div class="hg-box hg-m hg-moi hg-grs"><div class="hg-mh"><div class="hg-tire"><div class="hg-poi" aria-hidden="true"></div><div class="hg-tete"><div><h2>' + (ST.el ? 'Mon horaire</h2><p class="hg-sous">' + esc(nomG(ST.groupe)) + ' · ' + esc(ST.groupe) + '</p>' : 'Horaire des groupes</h2>') + '</div><button class="hg-x" aria-label="Fermer">✕</button></div></div>'
        + (ST.el ? '' : '<div class="hg-dep" role="group" aria-label="Groupes affichés (un ou plusieurs)" style="--n:' + G.length + '">' + G.map(k => '<button data-grp="' + k + '" aria-pressed="' + ST.groupes.includes(k) + '" class="' + (ST.groupes.includes(k) ? 'on' : '') + '">' + esc(H.groupes[k].nom) + '</button>').join("") + '</div>')
        + MG() + JM() + '</div><div class="hg-mliste"></div></div>';
      gestes(); avisPoser(); return; }
    if (M && ST.moi && ST.mode === "moi") {
      OV.innerHTML = '<div class="hg-box hg-m hg-moi"><div class="hg-mh"><div class="hg-tire"><div class="hg-poi" aria-hidden="true"></div><div class="hg-tete"><div><h2>Mon horaire</h2><p class="hg-sous">' + esc(H.profs[ST.moi].nom) + ' · ' + Object.values(H.groupes).map(g => esc(g.nom)).join(" et ") + '</p></div><button class="hg-x" aria-label="Fermer">✕</button></div></div>'
        + MG() + JM() + '</div><div class="hg-mliste"></div></div>';
      gestes(); avisPoser(); return; }
    OV.innerHTML = M
      ? '<div class="hg-box hg-m"><div class="hg-mh"><div class="hg-tire"><div class="hg-poi" aria-hidden="true"></div><div class="hg-tete"><div><h2>Horaire du groupe</h2><p class="hg-sous"></p></div><button class="hg-x" aria-label="Fermer">✕</button></div></div>'
        + '<div class="hg-barre">' + seg + '<button class="hg-ici">Aujourd\'hui</button>' + btnDisc() + '</div>'
        + '<div class="hg-chips" role="group" aria-label="Groupe et enseignant">' + (ST.moi ? '<button class="hg-mode" data-mode="moi"><span aria-hidden="true">‹</span> Mon horaire</button>' : '') + '<div class="hg-seg hg-grp"></div><div class="hg-flt"></div></div>'
        + nav + '<div class="hg-strip"></div></div><div class="hg-mliste"></div></div>'
      : '<div class="hg-box"><div class="hg-tete"><div><h2>' + (ST.el ? 'Mon horaire' : 'Horaire du groupe') + '</h2><p class="hg-sous"></p></div>' + (ST.el ? '' : '<div class="hg-ens hg-ens-t"><div class="hg-seg hg-grp"></div><div class="hg-flt" hidden></div></div>') + '<button class="hg-x" aria-label="Fermer">✕</button></div>'
        + (ST.el ? '<div class="hg-nowd"></div>' : '')   /* 17 déc. (Jeremy) : carte « Prochain cours » retirée de l'horaire des groupes pour les enseignants (gardée dans Mon horaire) */
        + '<div class="hg-barre">' + (ST.moi && !ST.el ? '<button class="hg-mode" data-mode="moi"><span aria-hidden="true">‹</span> Mon horaire</button>' : '') + seg + nav + '<button class="hg-ici">Aujourd\'hui</button>' + btnDisc() + '</div>'
        /* 17 déc. (Jeremy : « plus chic ») : le choix du groupe (DEP 1, DEP 3…) monte dans la ligne du titre (une rangée de moins) */
        + '<div class="hg-zone"></div>' + pied + '</div>';
    avisPoser();
    if (M) gestes(); }
  /* 1er déc. (Jeremy : « avis aux élèves quand leur horaire change cette semaine ») : H.avis (fichier du groupe, fait à « Publier » dans Administration → Horaire);
     élève seulement, discret, fermable (localStorage hgAvisVu = identifiants déjà vus). Aucun nom. */
  /* 1er déc. (Jeremy : « on devrait pouvoir envoyer mon horaire à quelqu'un en PDF ») : petit bouton dans l'en-tête (enseignants), VRAI PDF (js/horaire-pdf.js, chargé au besoin) de ce qui est affiché :
     Mon horaire (filtre de l'enseignant, tous ses groupes) ou le(s) groupe(s) choisi(s), semaine ou mois. Version « à partager » : comme la version élève (sans notes, sans étiquettes
     réservées aux enseignants, sans absences). Cellulaire / iPad : feuille de partage; ordinateur : téléchargement. */
  function pdfBouton(){ if (!ST.ens || !OV || OV.querySelector(".hg-pdf")) return; const x = OV.querySelector(".hg-tete .hg-x"); if (!x) return;
    x.insertAdjacentHTML("beforebegin", '<button type="button" class="hg-pdf" aria-label="Envoyer en PDF" title="Envoyer en PDF"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg><span>PDF</span></button>');
    OV.querySelector(".hg-pdf").onclick = e => { const b = e.currentTarget; b.disabled = true; envoyerPdf().catch(err => { (window.ACCES && ACCES.aviser ? ACCES.aviser : alert)("PDF impossible : " + err.message); }).finally(() => { b.disabled = false; }); }; }
  const chargerPdf = () => window.mpHorairePdf ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "js/horaire-pdf.js?v=2"; s.onload = ok; s.onerror = () => ko(new Error("réseau")); document.head.appendChild(s); });
  function pdfDonnees(){
    const M = mobile(), mois = M ? ST.mv === "mois" : ST.vue === "mois", a = aujourdhui();
    const prof = ST.moi && ST.mode === "moi" ? ST.moi : (ST.prof && ST.prof !== "tout" ? ST.prof : null);
    let d0, d1; if (mois){ const m0 = M && ST.mmois ? (typeof ST.mmois === "string" ? dt(ST.mmois) : new Date(ST.mmois)) : new Date(a.getFullYear(), a.getMonth() + ST.mdec, 1, 12); d0 = new Date(m0.getFullYear(), m0.getMonth(), 1, 12); d1 = new Date(m0.getFullYear(), m0.getMonth() + 1, 0, 12); }
    else { d0 = M && ST.jour ? lundi(dt(ST.jour)) : plus(lundi(ST.base), 7 * ST.dec); d1 = plus(d0, 4); }
    const D0 = iso(lundi(d0)), D1 = iso(plus(d1, 6)), defs = (H && H.etiquettes) || ETQ_DEF, vis = e => etqIds(e).filter(k => defs[k] && defs[k].el === true && k !== "annule").map(k => defs[k].nom), vis2 = e => { const n = vis(e); return n.length && e.etx ? n.concat(e.etx) : n; };
    const GS = prof ? Object.keys(H.horaire).filter(g => (H.horaire[g] || []).some(e => e.prof === prof && e.d >= D0 && e.d <= D1)) : ST.groupes.slice(), plusieurs = !prof && GS.length > 1, vu = new Set(), E = [];
    GS.forEach(g => (H.horaire[g] || []).forEach(e => { if (e.d < D0 || e.d > D1 || e.type === "libre") return; const off = e.type === "conge" || e.type === "pedago";
      if (prof && !off && !(e.type === "cours" && e.prof === prof)) return;
      if (off || e.type === "plage"){ const k = e.d + e.type + e.de; if (vu.has(k)) return; vu.add(k); }
      const p = e.prof && H.profs[e.prof];
      E.push({ d:e.d, de:e.de, a:e.a, module:e.module, local:e.local || "", qui:prof ? H.groupes[g].nom : [p ? p.nom : (e.type === "cours" ? "Non assigné" : ""), plusieurs ? H.groupes[g].nom : ""].filter(Boolean).join(" · "),
        c:p ? p.c : e.type === "plage" ? "#2e9e5b" : null, etqs:vis2(e), annule:annule(e), off }); }));
    const nomP = prof && H.profs[prof] ? H.profs[prof].nom : "", nomG = GS.map(g => H.groupes[g].nom).join(" + ");
    const periode = mois ? ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][d0.getMonth()] + " " + d0.getFullYear() : "Semaine du " + d0.getDate() + " " + MOIS[d0.getMonth()] + " " + d0.getFullYear();
    return { titre:prof ? "Horaire de " + nomP : "Horaire · " + nomG, sous:periode.replace(/^./, c => c.toUpperCase()), mois, debut:iso(d0), E, base:prof ? nomP : nomG }; }
  async function envoyerPdf(){ await chargerPdf(); const o = pdfDonnees(), u = mpHorairePdf.faire(o); window.__hgPdf = u;
    return mpHorairePdf.envoyer(u, mpHorairePdf.nomFichier(o.base, o.debut), o.titre); }
  function avisPoser(){ pdfBouton(); try { echBouton(); } catch(e){} if (!ST.el || !OV || !Array.isArray(H.avis) || !H.avis.length) return; let vus = []; try { vus = JSON.parse(lire("hgAvisVu") || "[]") || []; } catch(e){}
    const L = H.avis.filter(a => a && a.id && !vus.includes(a.id)), t = OV.querySelector(".hg-tire") || OV.querySelector(".hg-tete"); if (!L.length || !t || OV.querySelector(".hg-avis")) return;
    t.insertAdjacentHTML("afterend", '<div class="hg-avis" role="status"><div><b>Changements à ton horaire</b><ul>' + L.map(a => '<li>' + esc(a.t) + '</li>').join("") + '</ul></div><button type="button" class="hg-avx" aria-label="Fermer ces avis">✕</button></div>');
    OV.querySelector(".hg-avx").onclick = () => { ecrire("hgAvisVu", JSON.stringify(vus.concat(L.map(a => a.id)).slice(-200))); const b = OV.querySelector(".hg-avis"); if (b) b.remove(); }; }
  const dans = () => !!(OV && OV.classList.contains("hg-dans"));

  function gestes(){   /* cellulaire : glisser la liste (jour) et tirer la poignée vers le bas (fermer) */
    const B = OV.querySelector(".hg-box"), Z = B.querySelector(".hg-mliste"), T = B.querySelector(".hg-tire");
    let g = null; const gr = () => B.classList.contains("hg-moi"), cible = () => gr() ? (ST.mv === "mois" ? (B.querySelector(".hg-mw") || Z).firstElementChild : null) : B.classList.contains("hg-moi") ? (B.querySelector(".hg-mjour") || Z).firstElementChild : Z.firstElementChild;
    Z.addEventListener("pointerdown", e => { const moi = B.classList.contains("hg-moi"); if ((gr() && ST.mv !== "mois") || (!moi && ST.vue !== "semaine") || e.pointerType === "mouse" && e.button) return; g = { x:e.clientX, y:e.clientY, h:false }; });
    Z.addEventListener("pointermove", e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.h) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) > 12) g.h = true; else return; }
      const c = cible(); if (c) { if (gr()) c.style.transform = "translateX(" + dx + "px)"; else { c.style.transform = "translateX(" + dx * .5 + "px)"; c.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / 400)); } } });
    const fin = e => { if (!g) return; const dx = e.clientX - g.x, h = g.h; g = null; const c = cible(); if (!h || !c) return;
      ST.glisse = Date.now();
      if (Math.abs(dx) > 60 && gr()) { moisBouger(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dx) > 60) { c.style.transform = ""; c.style.opacity = ""; (B.classList.contains("hg-moi") ? bougerMoi : bougerJour)(dx < 0 ? 1 : -1); }
      else if (c.animate) { const t0 = c.style.transform; c.style.transform = ""; c.style.opacity = ""; c.animate([{ transform:t0 }, { transform:"none" }], { duration:gr() ? 420 : 220, easing:gr() ? "cubic-bezier(.34,1.56,.64,1)" : "cubic-bezier(.16,1,.3,1)" }); } };
    Z.addEventListener("pointerup", fin); Z.addEventListener("pointercancel", () => { g = null; const c = cible(); if (c) { c.style.transform = ""; c.style.opacity = ""; } });
    let t = null;
    T.addEventListener("pointerdown", e => { if (e.target.closest(".hg-x, .hg-pdf") || dans()) return; t = { y:e.clientY }; try { T.setPointerCapture(e.pointerId); } catch(x){} B.style.transition = "none"; });
    T.addEventListener("pointermove", e => { if (!t) return; const dy = Math.max(0, e.clientY - t.y); B.style.transform = "translateY(" + dy + "px)"; t.dy = dy; });
    const tf = () => { if (!t) return; const dy = t.dy || 0; t = null; B.style.transition = ""; if (dy > 110) { B.dataset.tire = "1"; B.style.transform = "translateY(100%)"; fermer(); } else B.style.transform = ""; };
    T.addEventListener("pointerup", tf); T.addEventListener("pointercancel", tf); }

  async function ouvrir(o){
    o = o || {}; AC = o.acces || window.ACCES;
    const EL = !!o.eleve;   /* élève : compte de groupe, fichier de son groupe seulement */
    if (!AC || !AC.session || (EL ? !(o.groupe && /^horaires\/groupe-[A-Za-z0-9]+\.chiffre\.json$/.test(o.fichier || "")) : (!o.enseignant || AC.eleve))) return false;
    await donnees(EL ? o.fichier : null);
    if (EL && (!H.horaire || !H.horaire[o.groupe] || Object.keys(H.horaire).length !== 1)) return false;
    /* 2 déc. (Jeremy : « récup avec Jeremy dans l'horaire d'un élève ») : rendez-vous personnels (outils/rdv-eleve.sql), donnés par Mon accès (o.perso),
       ajoutés à l'horaire de cet élève seulement, avec l'étiquette « Pour toi ». */
    if (EL && Array.isArray(o.perso)) { H.horaire[o.groupe] = H.horaire[o.groupe].filter(e => !e.perso);
      H.etiquettes = H.etiquettes || {}; H.etiquettes.pourtoi = { nom:"Pour toi", c:"#0f9d8a", el:true };
      o.perso.forEach(r => { if (r && /^\d{4}-\d\d-\d\d$/.test(r.d) && /^\d\d:\d\d$/.test(r.de) && /^\d\d:\d\d$/.test(r.a))
        H.horaire[o.groupe].push({ d:r.d, de:r.de, a:r.a, type:"cours", module:String(r.type || "Rendez-vous") + (r.avec ? " avec " + r.avec : ""), et:["pourtoi"], etx:String(r.etx || "").slice(0, 300), prof:null, perso:true }); });
      H.horaire[o.groupe].sort((x, y) => (x.d + x.de).localeCompare(y.d + y.de)); }
    const G = Object.keys(H.groupes);
    let g = o.groupe && H.groupes[o.groupe] ? o.groupe : null;
    /* 29 nov. (Gestion de classe) : code du registre (2608PLCA1) → groupe de l'horaire (2608PLC1), même règle que hp_cle */
    const hp = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
    if (!g && o.groupe && o.seul) g = G.find(k => hp(k) === hp(o.groupe)) || null;
    if (!g && o.seul) return false;
    if (!g && !EL) g = H.groupes[lire("hgGroupe")] ? lire("hgGroupe") : G[0];
    if (!g) return false;
    const a = aujourdhui(), we = a.getDay() === 0 || a.getDay() === 6;
    ST = { groupe:g, ens:!EL, el:EL, prof:"tout",   /* 17 déc. (Jeremy) : plus de tri par enseignant dans l'horaire des groupes (chacun a déjà « Mon horaire ») */ vue:"semaine", base:we ? plus(lundi(a), 7) : lundi(a), dec:0, mdec:0, jour:jourInit() };
    if (EL) ST.groupes = [g];
    else try { const gs = JSON.parse(lire("hgGroupes") || "[]").filter(k => H.groupes[k]); ST.groupes = gs.length ? gs : [g]; } catch(e){ ST.groupes = [g]; }
    if (o.seul) { ST.groupes = [g]; ST.mode = "groupes"; }   /* un seul groupe imposé (Gestion de classe) : préférences de l'appareil inchangées */
    ST.groupe = ST.groupes[0];
    ABS = []; if (EL || !ecranClasse()) chargerAbs().then(n => { if (n && ST && OV) dessiner(); });
    ST.moi = EL ? null : profDuCompte(); ST.mv = lire("hgVueM") === "mois" ? "mois" : "jours"; ST.mode = EL || lire("hgModeEssai") === "groupes" ? "groupes" : "moi";   /* 3 déc. (Jeremy) : « Mon horaire » ouvre toujours sur l'horaire du prof (hgModeEssai : essais automatiques seulement) */ if (o.seul) ST.mode = "groupes"; ST.mj = ST.jour; ST.mmois = new Date(dt(ST.mj).getFullYear(), dt(ST.mj).getMonth(), 1, 12);
    if (!EL && ST.moi) chargerRdv().then(n => { if (n && ST && OV) dessiner(); });   /* 3 déc. : rendez-vous du prof */
    if (!EL && ST.ens) chargerEchanges().then(n => { if (n && ST && OV) dessiner(); echBouton(); });   /* 3 déc. : échanges d'horaire entre enseignants */
    if (EL) chargerEchEl().then(n => { if (n && ST && OV) dessiner(); });   /* 3 déc. (Jeremy : « le nom du prof change pour l'élève, sans flafla ») */
    fermer(true);
    OV = document.createElement("div"); OV.id = "hgOv"; OV.setAttribute("aria-label", EL ? "Mon horaire" : "Horaire du groupe"); if (EL) OV.classList.add("hg-el");
    if (o.dans) { OV.classList.add("hg-dans"); o.dans.appendChild(OV); }
    else { OV.setAttribute("role", "dialog"); OV.setAttribute("aria-modal", "true"); document.body.appendChild(OV); }
    construire();
    if (!o.dans) try { document.documentElement.classList.add("hg-ouvert"); } catch(e){}
    dessiner(); requestAnimationFrame(() => requestAnimationFrame(() => OV && OV.classList.add("vu")));
    if (!o.dans && !EL && window.mpHoraireMobile && mpHoraireMobile.monterPC) try { mpHoraireMobile.monterPC(); } catch(e){}   /* 23 déc. (Jeremy) : Mon horaire du site = même vue que le Portail */
    /* 22 déc. (Jeremy : « un appui long sur la plage horaire à modifier devrait faire apparaître Modifier, Copier, Coller ») :
       administrateur dans le Portail (window.mpHoraireModifier, js/centre-controle.js) : garder le doigt sur un cours (ou clic droit) → éditeur sur ce cours */
    { let lp = null; const lpFin = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
      const cibleDe = el => { const ce = el.closest("[data-ce]"), cc = el.closest(".hg-c[data-ci]");
        if (ce) { const [g, d, k] = ce.dataset.ce.split("|"), x = duJour(g, d)[+k]; return x ? { g, d, de:x.de } : null; }
        if (cc) { const o = CI[+cc.dataset.ci]; return o ? { g:o.g, d:o.e.d, de:o.e.de } : null; }
        const ca = el.closest(".hg-cel[data-d], .hg-dz[data-d]"); if (ca && !ca.querySelector("[data-ce], .hg-c[data-ci]")) return { g:grs() ? ST.groupe : null, d:ca.dataset.d, p:ca.dataset.r === "jour" ? "am" : ca.dataset.r, vide:true };   /* 22 déc. : case vide (grille ou cellulaire) → Ajouter / Coller */
        return null; };
      let LP_EL = null; const lancer = c => { ST.glisse = Date.now(); ST.lpT = Date.now(); try { navigator.vibrate && navigator.vibrate(15); } catch(x){} window.mpHoraireModifier(c, LP_EL); };
      OV.addEventListener("pointerdown", ev => { if (!ST.ens || typeof window.mpHoraireModifier !== "function" || (ev.pointerType === "mouse")) return;
        const c = cibleDe(ev.target); if (!c) return; LP_EL = ev.target.closest("[data-ce], .hg-c[data-ci], .hg-cel, .hg-dz"); lpFin(); lp = { x:ev.clientX, y:ev.clientY, t:setTimeout(() => { lp = null; lancer(c); }, 550) }; });
      OV.addEventListener("pointermove", ev => { if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) lpFin(); });
      ["pointerup", "pointercancel", "scroll"].forEach(t => OV.addEventListener(t, lpFin, true));
      OV.addEventListener("contextmenu", ev => { if (!ST.ens || typeof window.mpHoraireModifier !== "function") return; const c = cibleDe(ev.target); if (!c) return;
        ev.preventDefault(); LP_EL = ev.target.closest("[data-ce], .hg-c[data-ci], .hg-cel, .hg-dz"); if (Date.now() - (ST.lpT || 0) > 1200) lancer(c); }); }
    OV.addEventListener("click", e => {
      if (!OV) return;   /* fenêtre déjà fermée (clic qui suit le glisser de la poignée) */
      const t = e.target, M = mobile();
      if (t.closest(".hg-absPop")) return;
      if (t.closest("[data-disc]")) { try { localStorage.hgDiscret = discret() ? "0" : "1"; } catch(x){}
        OV.querySelectorAll("[data-disc]").forEach(b => b.outerHTML = btnDisc()); const bu0 = OV.querySelector(".hg-bulle"); if (bu0) bu0.hidden = true; dessiner(); if (ST.moi) majMoi(0); return; }
      { const ab = t.closest("[data-abs]"); if (ab) { e.stopPropagation(); absFiche(ab.dataset.abs); return; } }
      { const cc = t.closest(".hg-c[data-ci]"); if (cc && !t.closest("button, a, [data-moij], [data-mjour], [data-jour], [data-mjm]") && Date.now() - (ST.glisse || 0) > 350) { carteFiche(+cc.dataset.ci); return; } }
      if (!dans() && (t === OV || t.closest(".hg-x"))) { fermer(); return; }
      const ce = t.closest("[data-ce]"), bu = OV.querySelector(".hg-bulle");
      if (ce) { if (Date.now() - (ST.glisse || 0) < 350) return; bu.innerHTML = detailCase(ce.dataset.ce); bu.hidden = false; brancherRdv(bu, ce.dataset.ce); brancherEch(bu, ce.dataset.ce); OV.querySelectorAll(".hg-gc.sel,.hg-gp.sel").forEach(x => x.classList.remove("sel")); ce.classList.add("sel");
        requestAnimationFrame(() => bu.classList.add("vu")); if (bu.scrollIntoView) bu.scrollIntoView({ block:"nearest", behavior:"smooth" }); return; }
      if (bu && !bu.hidden) { if (t.closest(".hg-bulle") && !t.closest(".hg-bx")) return;
        fermerBulle(); OV.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); if (!t.closest("[data-grp],[data-mode],.hg-x")) return; }
      const jm = t.closest("[data-jm]"); if (jm) { const v = jm.dataset.jm; if ((ST.mv === "mois") !== (v === "mois")) { ST.mv = v; ecrire("hgVueM", v); if (v === "mois") ST.mmois = new Date(dt(ST.mj).getFullYear(), dt(ST.mj).getMonth(), 1, 12); dessiner(1); } return; }
      const mdr = t.closest("[data-mdir]"); if (mdr) { moisBouger(+mdr.dataset.mdir); return; }
      const mjr = t.closest("[data-mjour]"); if (mjr) { if (Date.now() - (ST.glisse || 0) < 350) return; ST.mj = mjr.dataset.mjour; ST.mv = "jours"; ecrire("hgVueM", "jours"); dessiner(1); return; }
      if (t.closest(".hg-auj")) { const B2 = OV.querySelector(".hg-moi"); if (B2) allerA(B2, jourInit(), true); return; }
      { const sd = t.closest("[data-semd]"); if (sd) { const B2 = OV.querySelector(".hg-moi"); if (B2) allerA(B2, iso(plus(lundi(dt(ST.mj || iso(aujourdhui()))), 7 * +sd.dataset.semd)), true); return; } }   /* 3 déc. : semaines à l'ordinateur */
      const md = t.closest("[data-mode]"); if (md) { ST.mode = md.dataset.mode; ecrire("hgMode", ST.mode); construire(); OV.classList.add("vu"); dessiner(); return; }
      const mm = t.closest("[data-mjm]"); if (mm) { if (mm.dataset.mjm !== ST.mj) { const s = mm.dataset.mjm > ST.mj ? 1 : -1; ST.mj = mm.dataset.mjm; majMoi(s); } return; }
      const mo = t.closest("[data-moij]"); if (mo) { ST.mode = "groupes"; ST.vue = "semaine"; ST.jour = mo.dataset.moij; construire(); OV.classList.add("vu"); dessiner(); return; }
      const v = t.closest("[data-vue]"); if (v && v.dataset.vue !== ST.vue) { ST.vue = v.dataset.vue; if (ST.vue === "mois" && M) { const x = dt(ST.jour), a2 = aujourdhui(); ST.mdec = (x.getFullYear() - a2.getFullYear()) * 12 + x.getMonth() - a2.getMonth(); } dessiner(ST.vue === "mois" ? 1 : -1); return; }
      const f = t.closest("[data-dir]"); if (f) { const s = +f.dataset.dir; if (ST.vue === "mois") ST.mdec += s; else if (M) ST.jour = iso(plus(dt(ST.jour), 7 * s)); else ST.dec += s; dessiner(s, true); return; }
      if (t.closest(".hg-ici")) { const s = ST.vue === "mois" ? -Math.sign(ST.mdec) : M ? (ST.jour > jourInit() ? -1 : 1) : -Math.sign(ST.dec); ST.dec = 0; ST.mdec = 0; ST.jour = jourInit(); dessiner(s || 0, true); return; }
      const mj = t.closest("[data-mj]"); if (mj) { const s = mj.dataset.mj > ST.jour ? 1 : -1; if (mj.dataset.mj !== ST.jour) { ST.jour = mj.dataset.mj; dessiner(s); } return; }
      const j = t.closest("[data-jour]"); if (j) { ST.vue = "semaine"; ST.jour = j.dataset.jour; ST.dec = Math.round((lundi(dt(j.dataset.jour)) - ST.base) / (7 * 864e5)); dessiner(-1, true); return; }
      const gr = t.closest("[data-grp]"); if (gr) { const k = gr.dataset.grp, on = ST.groupes.includes(k);
        if (on && ST.groupes.length === 1) { if (gr.animate) gr.animate([{ transform:"translateX(0)" }, { transform:"translateX(-4px)" }, { transform:"translateX(4px)" }, { transform:"none" }], { duration:240 }); return; }   /* au moins un groupe */
        ST.groupes = on ? ST.groupes.filter(x => x !== k) : Object.keys(H.groupes).filter(x => x === k || ST.groupes.includes(x));
        if (o.seul) { ST.groupes = [g]; ST.mode = "groupes"; }   /* un seul groupe imposé (Gestion de classe) : préférences de l'appareil inchangées */
    ST.groupe = ST.groupes[0]; ecrire("hgGroupe", ST.groupe); ecrire("hgGroupes", JSON.stringify(ST.groupes)); dessiner(); return; }
      const p = t.closest("[data-prof]"); if (p) { ST.prof = p.dataset.prof; ecrire("hgProf", ST.prof); dessiner(); return; }
    });
    OV._k = e => { if (dans() && (!OV.offsetParent || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || ""))) return;   /* onglet caché ou saisie en cours */
      if (e.key === "Escape") { const pz = OV.querySelector(".hg-absPop"); if (pz) { pz.remove(); return; } if (!dans()) fermer(); } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const s = e.key === "ArrowRight" ? 1 : -1; if (mobile() && ST.vue === "semaine") bougerJour(s); else { const b = OV.querySelector('[data-dir="' + s + '"]'); b && b.click(); } } };
    OV._r = () => { if (!OV) return; const M = OV.querySelector(".hg-box").classList.contains("hg-m"); if (M !== mobile()) { construire(); OV.classList.add("vu"); dessiner(); } };
    document.addEventListener("keydown", OV._k); addEventListener("resize", OV._r);
    /* 17 déc. (Jeremy : « flèches et balayage ») : à l'ordinateur et au TNI, glisser la semaine du doigt (ou de la souris) change de semaine */
    { let g0 = null; OV.addEventListener("pointerdown", ev => { if (mobile() || dans() || !ev.target.closest(".hg-zone") || ev.target.closest("button")) return; g0 = { x:ev.clientX, y:ev.clientY }; });
      OV.addEventListener("pointerup", ev => { if (!g0) return; const dx = ev.clientX - g0.x, dy = ev.clientY - g0.y; g0 = null;
        if (Math.abs(dx) > 80 && Math.abs(dy) < 60) { ST.glisse = Date.now(); const b2 = OV.querySelector('[data-dir="' + (dx < 0 ? 1 : -1) + '"]'); b2 && b2.click(); } });
      OV.addEventListener("pointercancel", () => { g0 = null; }); }
    if (!document.getElementById("hgFlocons")) document.body.insertAdjacentHTML("beforeend", DEFS);
    OV.addEventListener("scroll", () => { ST.defT = Date.now(); }, true);
    OV._pt = setTimeout(passage, 900); OV._p = setInterval(() => { if (Date.now() - (ST.pereT || 0) >= 60000) passage(); }, 5000);
    OV._v = () => { document.documentElement.classList.toggle("hg-cache", document.hidden); rafraichir(); }; document.addEventListener("visibilitychange", OV._v); OV._t = setInterval(rafraichir, 60000);
    if (!o.dans) setTimeout(() => { const x = OV && OV.querySelector(".hg-x"); x && x.focus({ preventScroll:true }); }, 50);
    return true; }

  function fermer(tout){
    const o = OV; if (!o) return; OV = null; try { window.mpHoraireMobile && mpHoraireMobile.demonterPC && mpHoraireMobile.demonterPC(); } catch(e){} document.removeEventListener("keydown", o._k); removeEventListener("resize", o._r);
    document.removeEventListener("visibilitychange", o._v); clearInterval(o._t); clearInterval(o._p); clearTimeout(o._pt);
    document.documentElement.classList.remove("hg-ouvert");
    if (tout || o.classList.contains("hg-dans")) { o.remove(); return; }
    const B = o.querySelector(".hg-box"); if (B && !B.dataset.tire) B.style.transform = "";
    o.classList.remove("vu"); o.classList.add("sort"); setTimeout(() => o.remove(), 300); }

  /* 30 nov. (Jeremy : « les élèves signalent leur absence : un petit rappel dans l'horaire », puis « la pastille dans la bonne case,
     au bon prof; quand on clique, on peut modifier l'absence; aussi dans l'horaire de l'élève ») :
     - enseignant : ses absences (absence_prof_lire, clé du magasin), détails déchiffrés avec sa clé (genre, moment, motif);
       pastille dans la case AM / PM du jour (journée = AM et PM; retard / départ selon l'heure); toucher = fiche + Motivée / Non motivée / Billet.
     - élève : ses propres signalements (absence_eleve avec sa carte), déchiffrés avec la clé de sa carte, dans ses cases.
     Rien n'est gardé sur l'appareil. */
  let ABS = [];
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLEP = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const rpcA = (f, b) => fetch(SUPA + f, { method:"POST", headers:{ apikey:CLEP, "Content-Type":"application/json" }, body:JSON.stringify(b), cache:"no-store" }).then(r => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)));
  const GEN = { absence:"Absence", retard:"Retard", depart:"Départ hâtif" }, STAT = { m:"Motivée", n:"Non motivée", b:"Billet attendu" };
  const MOT = [null, "Non motivée", "Motivée selon le règlement", "Non motivée", "Motivée selon le règlement", "Motivée selon le règlement", "Non motivée", "Motivée selon le règlement", "Non motivée", "Non motivée", "Non motivée"];
  const u64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  function absMoi(){ try { const m = JSON.parse(sessionStorage.getItem("eleveMoi") || "null"); if (m && m.c && m.k) return { c:String(m.c), k:String(m.k) }; } catch(e){}
    try { const K = JSON.parse(localStorage.getItem("mpCarte") || "null"), x = K && String(K.c).match(/^MP-(\d{5})-([A-Z0-9]{4,12})$/i); if (x) return { c:x[1], k:x[2].toUpperCase() }; } catch(e){} return null; }
  function absEns(){ const ens = (AC && AC.session && AC.session.id) || (window.ACCES && ACCES.session && ACCES.session.id) || (typeof ENS !== "undefined" && ENS) || ""; if (!ens) return null;
    let j = (typeof JETON !== "undefined" && typeof ENS !== "undefined" && ENS === ens && JETON) || ""; if (!j) try { j = JSON.parse(localStorage.getItem("magJeton|" + ens) || '""'); } catch(e){}
    return j ? { ens, j } : null; }
  async function ouvrirEnvA(env){ const S = (AC && AC.session) || (window.ACCES && ACCES.session); if (!S || !S.priv || !env) return null; const sub = crypto.subtle;
    if (env[0] === "E"){ const u = u64(env.slice(1)), pub = await sub.importKey("raw", u.subarray(0, 65), { name:"ECDH", namedCurve:"P-256" }, false, []);
      const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name:"ECDH", public:pub }, S.priv, 256)), "AES-GCM", false, ["decrypt"]);
      return new TextDecoder().decode(await sub.decrypt({ name:"AES-GCM", iv:u.subarray(65, 77) }, k, u.subarray(77))); }
    return new TextDecoder().decode(await sub.decrypt({ name:"RSA-OAEP" }, S.priv, u64(env.slice(1)))); }
  /* rechiffrement d'une correction (même format que envPour de magasin.html : « E » + clé éphémère 65 o + iv 12 o + AES-GCM) */
  let COMPTES_A = null;
  async function envA(pub, txt){ const S = crypto.subtle, brut = new TextEncoder().encode(txt), b64 = u => btoa(String.fromCharCode(...u)); if (!pub) return null;
    if (pub.kty === "RSA") { const pk = await S.importKey("jwk", { kty:"RSA", n:pub.n, e:pub.e, alg:"RSA-OAEP-256", ext:true }, { name:"RSA-OAEP", hash:"SHA-256" }, false, ["encrypt"]); return "R" + b64(new Uint8Array(await S.encrypt({ name:"RSA-OAEP" }, pk, brut))); }
    if (pub.kty !== "EC") return null; const EC = { name:"ECDH", namedCurve:"P-256" }, eph = await S.generateKey(EC, true, ["deriveBits"]), pc = await S.importKey("jwk", { kty:"EC", crv:"P-256", x:pub.x, y:pub.y, ext:true }, EC, true, []);
    const k = await S.importKey("raw", await S.digest("SHA-256", await S.deriveBits({ name:"ECDH", public:pc }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await S.encrypt({ name:"AES-GCM", iv }, k, brut)), e = new Uint8Array(await S.exportKey("raw", eph.publicKey)), o = new Uint8Array(77 + ct.length); o.set(e); o.set(iv, 65); o.set(ct, 77); return "E" + b64(o); }
  async function carteA(code, cle, txt){ const S = crypto.subtle, k = await S.importKey("raw", await S.digest("SHA-256", new TextEncoder().encode("metier+|absence|" + code + "|" + cle)), "AES-GCM", false, ["encrypt"]), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await S.encrypt({ name:"AES-GCM", iv }, k, new TextEncoder().encode(txt))), u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12); return btoa(String.fromCharCode(...u)); }
  async function absModifier(a, n){ const E = absEns(); if (!E) throw new Error("clé");
    if (!COMPTES_A) COMPTES_A = (await (await fetch("comptes.json", { cache:"no-cache" })).json()).comptes || {};
    const txt = JSON.stringify({ g:n.genre, m:a.motif || 0, p:n.genre === "absence" ? n.part : "j", h:n.genre === "absence" ? "" : n.heure }), D = {};
    for (const id of (a.profs && a.profs.length ? a.profs : [E.ens])) { const e = await envA((COMPTES_A[id] || {}).pub, txt); if (e) D[id] = e; }
    if (!D[E.ens]) throw new Error("clé");
    const k = KCARTE[String(a.code)]; if (k) D._e = await carteA(String(a.code), k, txt);
    const r = await rpcA("absence_modifier", { p_ens:E.ens, p_jeton:E.j, p_id:a.id, p_du:n.du, p_au:n.au, p_data:D }); if (r !== true) throw new Error("refus");
    Object.assign(a, n, { modifie:true }); }
  /* 3 déc. (Jeremy : « le rendez-vous doit aussi se mettre dans l'horaire du prof ») : rendez-vous créés par CET enseignant (dossier de l'élève →
     Rendez-vous) : serveur (outils/rdv-prof.sql) + copie de cet appareil; ajoutés à Mon horaire, étiquette « Rendez-vous », prénom tiré de son dossier */
  async function chargerRdv(){ try {
      const E = absEns(), id = (E && E.ens) || (AC && AC.session && AC.session.id) || ""; if (!id) return 0;
      let L = []; try { L = JSON.parse(localStorage.getItem("mpRdvProf|" + id) || "[]") || []; } catch(e){}
      if (E) try { const S2 = await rpcA("rdv_liste_prof", { p_ens:E.ens, p_jeton:E.j }); if (Array.isArray(S2)) { const vu = new Set(S2.map(x => +x.id)); L = S2.concat(L.filter(x => !vu.has(+x.id))); } } catch(e){}
      L = L.filter(x => x && x.rdv && /^\d{4}-\d\d-\d\d$/.test(x.rdv.d) && /^\d\d:\d\d$/.test(x.rdv.de) && /^\d\d:\d\d$/.test(x.rdv.a)); if (!L.length || !H || !ST) return 0;
      const P = await prenomsEns(L.map(x => String(x.rdv.c || "")).filter(Boolean));
      const hp = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
      H.etiquettes = H.etiquettes || {}; if (!H.etiquettes.rdv) H.etiquettes.rdv = { nom:"Rendez-vous", c:"#0f9d8a" };
      H.etiquettes.rdvoui = { nom:"Rendez-vous accepté", c:"#1f9d58" }; H.etiquettes.rdvnon = { nom:"Rendez-vous refusé", c:"#d64535" };   /* 3 déc. : réponse de l'élève */
      const G0 = Object.keys(H.groupes); let n = 0;
      for (const k of G0) H.horaire[k] = (H.horaire[k] || []).filter(e => !e.rdvProf);
      for (const x of L) { const g = G0.find(k => k === x.groupe) || G0.find(k => hp(k) === hp(x.groupe)) || G0[0]; if (!g) continue; const r = x.rdv, pr = P[String(r.c || "")] || "";
        H.horaire[g].push({ d:r.d, de:r.de, a:r.a, type:"cours", module:String(r.type || "Rendez-vous") + (pr ? " · " + pr : " · élève"), prof:ST.moi, et:[x.rep === "oui" ? "rdvoui" : x.rep === "non" ? "rdvnon" : "rdv"], etx:String(r.etx || "").slice(0, 60), rdvProf:true, rdvId:x.id, rdvG:x.groupe, rdvR:r, rdvPr:pr }); n++; }
      for (const k of G0) H.horaire[k].sort((a, b) => (a.d + a.de).localeCompare(b.d + b.de));
      return n; } catch(e){ return 0; } }
  async function chargerAbs(){ try { let L = [], cle = null;
      if (ST.el) { const m = absMoi(); if (!m) return 0; L = await rpcA("absence_eleve", { p_code:m.c, p_cle:m.k }) || [];
        cle = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|absence|" + m.c + "|" + m.k)), "AES-GCM", false, ["decrypt"]); }
      else { const E = absEns(); if (!E) return 0; L = await rpcA("absence_prof_lire", { p_ens:E.ens, p_jeton:E.j }) || []; }
      if (!Array.isArray(L)) return 0;
      const P = ST.el ? {} : await prenomsEns(L.map(a => String(a.code)));
      for (const a of L) { try { let o = null;
          if (ST.el && a.data) { const u = u64(a.data); o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:"AES-GCM", iv:u.subarray(0, 12) }, cle, u.subarray(12)))); }
          else if (!ST.el && a.data) o = JSON.parse(await ouvrirEnvA(a.data));
          if (o) Object.assign(a, { genre:o.g || a.genre, motif:o.m || a.motif, part:o.p || a.part, heure:o.h || a.heure, choisis:Array.isArray(o.c) ? o.c : null }); } catch(e){}
        a.prenom = P[String(a.code)] || ""; a.gg = String(a.groupe || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(); }
      ABS = L.filter(a => a && a.du && (ST.el || absPourMoi(a))); return ABS.length; } catch(e){ return 0; } }
  /* 3 déc. (Jeremy : « juste les enseignants à l'horaire durant cette absence doivent la voir ») : une absence d'une journée part à tous les enseignants du groupe;
     un enseignant la voit s'il a été coché par l'élève (o.c; anciens signalements : toujours) ou s'il donne un cours à ce groupe pendant l'absence */
  function absPourMoi(a){ const ens = (AC && AC.session && AC.session.id) || (window.ACCES && ACCES.session && ACCES.session.id) || ""; if (!ens) return true; const E = { ens };
    if (!a.choisis || a.choisis.includes(E.ens)) return true;
    const k = Object.keys(H.profs || {}).find(x => H.profs[x].compte === E.ens) || (ST && ST.moi); if (!k) return false;
    const hp = x => { const t = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = t.match(/(\d{4}PLC)/); return m ? m[1] : t; }, pl = absPlages(a), au = a.au || a.du;
    return Object.keys(H.horaire || {}).some(g => hp(g) === hp(a.groupe) && (H.horaire[g] || []).some(e => e.type === "cours" && e.prof === k && e.d >= a.du && e.d <= au
      && (pl.includes(plageDe(e)) || (plageDe(e) === "jour" && pl.length)))); }
  /* prénoms des élèves pour l'enseignant (Jeremy : « je vois juste le numéro de l'élève ») : mêmes sources que le Portail (magasin.html,
     prenomsDossier) : Gestion de classe chargée, copie locale des dossiers, cache des prénoms, sinon le coffre de l'enseignant */
  const KCARTE = {};   /* clé de carte de chaque élève (dossier de l'enseignant) : pour rechiffrer une correction pour l'élève */
  async function prenomsEns(codes){ const N = {}, aj = el => { for (const id in (el || {})) { const e = el[id]; if (e && e.c && e.k && !e.x) KCARTE[String(e.c)] = String(e.k); if (e && e.c && e.p && !e.x && !N[e.c]) N[String(e.c)] = String(e.p).trim().split(/\s+/)[0].slice(0, 20); } }, manque = () => codes.some(c => !N[c] || !KCARTE[c]);
    try { if (window.CLASSE && CLASSE.eleves) for (const e of await CLASSE.eleves()) { if (e && e.c && e.p) N[String(e.c)] = String(e.p).split(/\s+/)[0]; if (e && e.c && e.k) KCARTE[String(e.c)] = String(e.k); } } catch(e){}
    if (manque()) try { aj((JSON.parse(localStorage.getItem("passeportOutils") || "null") || {}).el); } catch(e){}
    if (manque()) try { if (self.caches) { const r = await (await caches.open("mp-prenoms")).match("/__prenoms"); const V = r ? await r.json() : {}; for (const c in V || {}) if (!N[c] && V[c]) N[c] = V[c]; } } catch(e){}
    if (manque()) try { if (!window.COFFRE) await new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "coffre.js?v=296"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
      const r = await COFFRE.recevoir("passeport"); aj((JSON.parse((r && r.v && r.v.passeportOutils) || "null") || {}).el); } catch(e){}
    return N; }
  const absPlages = a => a.genre === "retard" || a.genre === "depart" ? [String(a.heure || "") && String(a.heure) < "12:00" ? "am" : "pm"] : a.part === "am" ? ["am"] : a.part === "pm" ? ["pm"] : ["am", "pm"];
  /* 30 nov. (Jeremy : « je projette seulement les horaires de groupe ») : au TNI (même règle que js/journal-perf.js) et en mode classe,
     les absences (renseignements personnels) ne s'affichent pas : l'horaire projeté devant le groupe reste sans prénoms. */
  const ecranClasse = () => { const ua = navigator.userAgent, t = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    return (t && /Android/.test(ua) && !/Mobile/.test(ua) && Math.max(screen.width, screen.height) >= 1280) || !!(document.body && document.body.classList.contains("classe")); };
  /* 30 nov. (Jeremy : « ce que l'élève voit : il s'est déclaré absent, ça devrait prendre la place de son cours prévu pour qu'il voie bien son absence ») :
     élève seulement, absence (pas retard / départ) : la case montre une carte « Absent » à la place du cours, le cours prévu rappelé en petit. */
  const absEleve = (d, r) => ST && ST.el && r !== "soir" && ABS.find(a => a.genre === "absence" && a.du <= d && (a.au || a.du) >= d && absPlages(a).includes(r));
  function absCarte(d, r, E){ const a = absEleve(d, r), C = (E || []).filter(e => e.type === "cours");
    return '<button class="hg-absCas" data-abs="' + esc(a.id) + '"><b>Absent</b><span>' + (a.part === "am" ? "Avant-midi" : a.part === "pm" ? "Après-midi" : "Journée") + ' signalée à ton enseignant</span>'
      + (C.length ? '<small>Cours prévu : ' + C.map(e => esc(e.module)).join(", ") + '</small>' : '') + '</button>'; }
  function absCase(d, r, GA){ if (!ABS.length || r === "soir" || (!ST.el && (ecranClasse() || discret()))) return "";
    const hp = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
    const L = ABS.filter(a => a.du <= d && (a.au || a.du) >= d && absPlages(a).includes(r) && (ST.el || !GA || !a.gg || GA.some(g => hp(g) === hp(a.gg)))); if (!L.length) return "";
    /* 17 déc. (Jeremy : « les absences, ça pourrait pas être mieux ? ») : petite carte par élève, initiale dans un rond coloré selon le genre
       (absence rouge, retard ambre, départ hâtif bleu), prénom en gras et durée en dessous; le statut (motivé…) en petit point. */
    return '<div class="hg-absL">' + L.map(a => { const nm = a.prenom || "Élève " + a.code, g = a.genre === "retard" || a.genre === "depart" ? a.genre : "absence";
      return '<button class="hg-abs g-' + g + (a.statut ? ' s-' + a.statut : '') + '" data-abs="' + esc(a.id) + '" title="' + esc((ST.el ? "" : nm + " · ") + absDuree(a, d, r, !ST.el)) + '">'
        + (ST.el ? '' : '<i class="hg-abI" aria-hidden="true">' + esc(nm.trim().charAt(0).toUpperCase()) + '</i>')
        + '<span class="hg-abT">' + (ST.el ? '' : '<b>' + esc(nm) + '</b>') + '<em>' + esc(absDuree(a, d, r, !ST.el)) + '</em></span></button>'; }).join("") + '</div>'; }
  /* 30 nov. (Jeremy : « sur l'horaire, ça ne dit pas combien de temps l'absence ») : durée dans la pastille.
     Absence : journée / avant-midi / après-midi (+ nombre de jours si plusieurs). Retard : minutes après le début du cours de la case
     (et l'heure d'arrivée). Départ hâtif : minutes avant la fin du cours (et l'heure de départ). */
  const hmA = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const hTxtA = t => String(t || "").replace(/^0?(\d{1,2}):(\d{2}).*$/, (x, h, m) => h + " h" + (m === "00" ? "" : " " + m));
  const dureeTxt = n => n >= 60 ? Math.floor(n / 60) + " h" + (n % 60 ? " " + String(n % 60).padStart(2, "0") : "") : n + " min";
  function absDuree(a, d, r, court){
    const g = GEN[a.genre] || "Absence", jours = a.au && a.au !== a.du ? Math.round((dt(a.au) - dt(a.du)) / 864e5) + 1 : 1;
    if (a.genre === "retard" || a.genre === "depart") {
      const E = d && r ? srcJour(d).map(y => y[1]).filter(e => e.type === "cours" && (plageDe(e) === r || plageDe(e) === "jour")) : [];
      const h = hmA(a.heure), deb = E.length ? Math.min(...E.map(e => hmA(e.de))) : null, fin = E.length ? Math.max(...E.map(e => hmA(e.a))) : null;
      const n = h == null ? null : a.genre === "retard" ? (deb != null ? h - deb : null) : (fin != null ? fin - h : null);
      return (court ? g.toLowerCase() : g) + (n != null && n > 0 ? " " + dureeTxt(n) : "") + (a.heure ? (a.genre === "retard" ? " (arrivée " : " (départ ") + hTxtA(a.heure) + ")" : ""); }
    return (court ? "absent" : g) + " " + (a.part === "am" ? "l'avant-midi" : a.part === "pm" ? "l'après-midi" : "la journée") + (jours > 1 ? " · " + jours + " jours" : ""); }
  /* 30 nov. (Jeremy : « si l'élève se trompe, je clique dessus et je modifie son absence; ex. c'était un départ hâtif, il a manqué 30 min de la dernière heure ») */
  function absForm(a, z){ const n = { genre:a.genre || "absence", part:a.part || "j", heure:a.heure || "", du:a.du, au:a.au || a.du };
    const C = z.querySelector(".hg-absC"), dessinF = () => {
      C.innerHTML = '<button class="hg-absX" aria-label="Fermer">✕</button><b>' + esc(a.prenom || "Élève " + a.code) + ' · modifier</b>'
        + '<div class="hg-absSeg">' + [["absence", "Absence"], ["retard", "Retard"], ["depart", "Départ hâtif"]].map(([k, t]) => '<button data-g="' + k + '" class="' + (n.genre === k ? "on" : "") + '">' + t + '</button>').join("") + '</div>'
        + (n.genre === "absence" ? '<div class="hg-absSeg">' + [["j", "Journée"], ["am", "Avant-midi"], ["pm", "Après-midi"]].map(([k, t]) => '<button data-p="' + k + '" class="' + (n.part === k ? "on" : "") + '">' + t + '</button>').join("") + '</div>'
          + '<label class="hg-absF">Du <input type="date" data-du value="' + esc(n.du) + '"></label><label class="hg-absF">Au <input type="date" data-au value="' + esc(n.au) + '"></label>'
          : '<label class="hg-absF">Le <input type="date" data-du value="' + esc(n.du) + '"></label><label class="hg-absF">' + (n.genre === "retard" ? "Arrivée à" : "Départ à") + ' <input type="time" data-h value="' + esc(n.heure) + '" step="300"></label>')
        + '<p class="hg-absM" data-ap></p><div class="hg-absB"><button data-ok>Enregistrer</button><button data-annul>Retour</button></div><p class="hg-absE"></p>';
      const ap = () => { const t = { ...a, ...n }; C.querySelector("[data-ap]").textContent = "Durée : " + absDuree(t, n.du, absPlages(t)[0], false); }; ap();
      C.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { n.genre = b.dataset.g; if (n.genre !== "absence") n.au = n.du; dessinF(); });
      C.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { n.part = b.dataset.p; dessinF(); });
      const du = C.querySelector("[data-du]"), au = C.querySelector("[data-au]"), h = C.querySelector("[data-h]");
      du.onchange = () => { n.du = du.value; if (!au || n.au < n.du) n.au = n.du; if (au) au.value = n.au; ap(); };
      if (au) au.onchange = () => { n.au = au.value < n.du ? n.du : au.value; au.value = n.au; ap(); };
      if (h) h.oninput = () => { n.heure = h.value; ap(); };
      C.querySelector("[data-annul]").onclick = () => absFiche(a.id);
      C.querySelector("[data-ok]").onclick = async () => { const er = C.querySelector(".hg-absE"); er.textContent = "";
        if (n.genre !== "absence" && !n.heure) { er.textContent = n.genre === "retard" ? "Écris l'heure d'arrivée." : "Écris l'heure de départ."; return; }
        const b = C.querySelector("[data-ok]"); b.disabled = true; b.textContent = "Enregistrement…";
        try { await absModifier(a, n); z.remove(); dessiner(); }
        catch(x){ b.disabled = false; b.textContent = "Enregistrer"; er.textContent = "Pas enregistré : le serveur n'est pas encore prêt (outils/absences-motive.sql) ou pas de connexion."; } }; };
    dessinF(); }
  function absFiche(id){ const a = ABS.find(x => String(x.id) === String(id)); if (!a || !OV) return;
    const fJ = s => { const x = dt(s); return JOURS[(x.getDay() + 6) % 7] + " " + x.getDate() + " " + MC[x.getMonth()]; };
    const quand = (a.du === (a.au || a.du) ? fJ(a.du) : fJ(a.du) + " au " + fJ(a.au)) + (a.genre === "absence" ? (a.part === "am" ? " · avant-midi" : a.part === "pm" ? " · après-midi" : " · journée") : "") + (a.heure ? " · " + hTxtA(a.heure) : "");
    let z = OV.querySelector(".hg-absPop"); if (z) z.remove(); z = document.createElement("div"); z.className = "hg-absPop"; z.setAttribute("role", "dialog");
    z.innerHTML = '<div class="hg-absC"><button class="hg-absX" aria-label="Fermer">✕</button><b>' + esc(ST.el ? (GEN[a.genre] || "Absence") + " signalée" : (a.prenom || "Élève " + a.code)) + '</b>'
      + '<p>' + esc((ST.el ? "" : (GEN[a.genre] || "Absence") + " · ") + quand) + '</p>' + '<p class="hg-absM">Durée : ' + esc(absDuree(a, a.du, absPlages(a)[0], false)) + '</p>' + (MOT[a.motif] ? '<p class="hg-absM">' + esc(MOT[a.motif]) + '</p>' : '')
      + (ST.el ? '<p class="hg-absM">' + (a.vu ? "Vue par ton enseignant." : "Envoyée à ton enseignant.") + '</p>'
        : (a.statut ? '<p class="hg-absS s-' + a.statut + '">' + STAT[a.statut] + '</p>' : '') + '<div class="hg-absB"><button data-aj="m">Motivée</button><button data-aj="n">Non motivée</button><button data-aj="b">En attente de billet</button></div><div class="hg-absL2"><button class="hg-absA" data-am="1">Modifier l\'absence</button><button class="hg-absA" data-ax="1">Annuler l\'absence</button></div><p class="hg-absE"></p>') + '</div>';
    OV.appendChild(z);
    z.onclick = async e => { if (e.target === z || e.target.closest(".hg-absX")) { z.remove(); return; }
      if (e.target.closest("[data-am]")) { absForm(a, z); return; }
      if (e.target.closest("[data-ax]")) { const E = absEns(); if (!E || !confirm("Annuler ce signalement ? Il sera effacé pour de bon.")) return;   /* 30 nov. : annuler une absence */
        try { const r = await rpcA("absence_prof_annuler", { p_ens:E.ens, p_jeton:E.j, p_id:a.id }); if (r !== true) throw 0; ABS = ABS.filter(x => x !== a); z.remove(); dessiner(); }
        catch(x){ z.querySelector(".hg-absE").textContent = "Pas annulée : le serveur n'est pas encore prêt (outils/absences-motive.sql) ou pas de connexion."; } return; }
      const b = e.target.closest("[data-aj]"); if (!b) return; const E = absEns(); if (!E) return;
      z.querySelectorAll("[data-aj]").forEach(x => x.disabled = true);
      try { const r = await rpcA("absence_juger", { p_ens:E.ens, p_jeton:E.j, p_id:a.id, p_statut:b.dataset.aj }); if (r !== true) throw 0; a.statut = b.dataset.aj; if (a.statut !== "b") a.vu = true; z.remove(); dessiner(); }
      catch(x){ z.querySelectorAll("[data-aj]").forEach(y => y.disabled = false); z.querySelector(".hg-absE").textContent = "Pas enregistré : le serveur n'est pas encore prêt (outils/absences-motive.sql) ou pas de connexion."; } }; }
  /* 3 déc. (Jeremy : « on devrait pouvoir voir sur l'horaire et ça nous apporte directement à la bonne place ») : Portail → Absences → « Voir dans l'horaire » :
     Mon horaire, au jour de l'absence, la case de l'absence mise en évidence. true = trouvée */
  /* 21 déc. (Jeremy : « quand on ouvre l'onglet Horaire, ça devrait ouvrir à la date d'aujourd'hui ») : retour à aujourd'hui, sans changer de vue ni de mode */
  function revenir(){ if (!ST || !OV) return; const d = iso(maintenant()); if (ST.jour === d && ST.mj === d) { const B0 = OV.querySelector(".hg-moi"); if (B0) allerA(B0, d); return; }
    ST.mj = d; ST.jour = d; dessiner(); const B = OV.querySelector(".hg-moi"); if (B) allerA(B, d); }
  function voir(d, id){
    if (!ST || !OV || !/^\d{4}-\d\d-\d\d$/.test(d || "")) return false;
    if (ST.moi && ST.mode !== "moi") { ST.mode = "moi"; construire(); OV.classList.add("vu"); }
    ST.mj = d; ST.jour = d; dessiner();
    const B = OV.querySelector(".hg-moi"); if (B) allerA(B, d);
    const el = id ? OV.querySelector('[data-abs="' + CSS.escape(String(id)) + '"]') : null;
    const cible = el || OV.querySelector('.hg-dc[data-d="' + d + '"]');
    if (cible) { cible.scrollIntoView({ block:"center", inline:"nearest", behavior:"smooth" }); cible.classList.remove("hg-flash"); void cible.offsetWidth; cible.classList.add("hg-flash"); setTimeout(() => cible.classList.remove("hg-flash"), 2600); }
    return !!el; }
  /* 20 déc. : résumé du jour pour l'onglet « Aujourd'hui » du Portail (cours en cours ou prochain, cours qui restent aujourd'hui) */
  function resume(){ try { if (!H || !ST) return null;
    const n = maintenant(), d = iso(n), h = hm(n), L = mesDuJour(d), off = offDe(L), cours = L.filter(([, e]) => estC(e));
    const enC = !off ? cours.find(([, e]) => e.de <= h && h < e.a) : null, pr = enC || prochain(n), m = x => x ? Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)) : 0;
    return { maintenant:!!enC, quand:pr ? (enC ? "jusqu'à " + heure(enC[1].a) : quandDe(n, pr)) : "", module:pr ? pr[1].module : "", local:pr ? pr[1].local || "" : "", groupe:pr ? nomG(pr[0]) : "",
      heures:pr ? heure(pr[1].de) + " – " + heure(pr[1].a) : "", debut:pr ? new Date((enC ? d : pr[2]) + "T" + pr[1].de + ":00").getTime() : 0, fin:pr ? new Date((enC ? d : pr[2]) + "T" + pr[1].a + ":00").getTime() : 0, decal:n.getTime() - Date.now(), prog:enC ? Math.max(0, Math.min(1, (m(h) - m(enC[1].de)) / Math.max(1, m(enC[1].a) - m(enC[1].de)))) : 0,
      reste:cours.filter(([, e]) => e.de > h && (!pr || e !== pr[1])).map(([g, e]) => ({ module:e.module, groupe:nomG(g), de:heure(e.de), local:e.local || "" })),
      repos:estFete(d) ? "Joyeuses fêtes" : off ? (off[1].type === "conge" ? "Congé aujourd'hui" : "Journée pédagogique") : (n.getDay() === 0 || n.getDay() === 6 || !cours.length) ? "Pas de cours aujourd'hui" : "" }; }
    catch(e){ return null; } }
  /* 22 déc. (Jeremy : « les transitions… surtout le retour à l'horaire ») : relire l'horaire après un changement SANS le refaire :
     même groupe, même semaine, même défilement; les cases changées font un petit fondu. */
  async function recharger(){ if (!ST || !OV || !AC) return false; const s = ST, f = H && H._f, av = new Map([...OV.querySelectorAll(".hg-cel[data-d]")].map(c => [c.dataset.d + "|" + c.dataset.r, c.textContent]));
    try { H = null; await donnees(f && f !== "horaires/groupes.chiffre.json" ? f : null); } catch(e){ return false; }
    if (!H || !H.groupes || !H.groupes[s.groupe]) return false; ST = s; dessiner();
    OV.querySelectorAll(".hg-cel[data-d]").forEach(c => { const k = c.dataset.d + "|" + c.dataset.r; if (av.has(k) && av.get(k) !== c.textContent) { c.classList.remove("hg-maj"); void c.offsetWidth; c.classList.add("hg-maj"); } });
    return true; }
  /* 22 déc. : données pour la vue cellulaire du Portail (js/horaire-mobile.js) */
  const mob = () => (H && ST) ? { H, ST, duJour, plageDe, nomG, feteDe, aujourdhui, iso, dt, lundi, plus, etqVis, etxH, annule, profDuCompte } : null;
  /* 22 déc. (Jeremy : « l'échange oui ») : vue cellulaire du Portail : fiche d'un cours (avec Remplacement / Échange) et panneau des échanges,
     montrés en feuille par-dessus la nouvelle vue (#hgOv.hm-bul) */
  function bulMob(){ if (!OV) return null; const bu = OV.querySelector(".hg-bulle"); if (!bu) return null; OV.classList.add("hm-bul");
    if (!bu._obs) { bu._obs = new MutationObserver(() => { if (bu.hidden || !bu.classList.contains("vu")) setTimeout(() => { if (bu.hidden || !bu.classList.contains("vu")) OV.classList.remove("hm-bul"); }, 250); }); bu._obs.observe(bu, { attributes:true, attributeFilter:["hidden", "class"] }); }
    return bu; }
  function mobFiche(g, d, de){ const L = duJour(g, d), k = L.findIndex(e => e.de === de); if (k < 0) return false; const key = g + "|" + d + "|" + k, bu = bulMob(); if (!bu) return false;
    bu.innerHTML = detailCase(key); bu.hidden = false; brancherRdv(bu, key); brancherEch(bu, key); requestAnimationFrame(() => bu.classList.add("vu")); return true; }
  function mobEch(){ if (!bulMob()) return false; echPanneau(); return true; }
  const echAtt = () => { const E = absEns(); return E ? EX.filter(x => x.statut === "propose" && x.a_ens === E.ens).length : 0; };
  /* 23 déc. (Jeremy : points 3-4) : PDF de la semaine ou du mois depuis la nouvelle vue (même fabrication que l'ancienne grille) */
  async function pdfDe(mois, d){ if (!ST) return; const g = { mv:ST.mv, jour:ST.jour, mmois:ST.mmois, vue:ST.vue, dec:ST.dec, mdec:ST.mdec, mode:ST.mode }, x = dt(d), a = aujourdhui();
    try { if (ST.moi) ST.mode = "moi"; ST.mv = mois ? "mois" : "jour"; ST.jour = d; ST.mmois = iso(new Date(x.getFullYear(), x.getMonth(), 1, 12)); ST.vue = mois ? "mois" : "semaine";
      ST.dec = Math.round((lundi(x) - lundi(ST.base)) / (7 * 864e5)); ST.mdec = (x.getFullYear() - a.getFullYear()) * 12 + x.getMonth() - a.getMonth(); await envoyerPdf(); }
    finally { Object.assign(ST, g); } }
  window.mpHoraire = { _ech:() => EX, banque:() => banquePanneau(), pdf:pdfDe, rdvRecharger:() => chargerRdv(), ouvrir, recharger, mob, mobFiche, mobEch, echAtt, resume, revenir, fermer:() => fermer(), voir, get etat(){ return ST; }, _absPourMoi:a => absPourMoi(a), pdfDonnees:() => pdfDonnees(), envoyerPdf:() => envoyerPdf() };
})();
