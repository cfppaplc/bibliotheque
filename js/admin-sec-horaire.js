/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — admin-sec-horaire.js (30 nov.)
   Administration → « Horaire » (Jeremy : « dans l'admin, un onglet Horaire où je peux créer, modifier, ajouter les horaires »;
   « si ces fonctions existent ailleurs, elles sont relocalisées à cet endroit »; « propre, moderne et bien pensé : copier-coller, drag and drop »).
   VRAIE section du panneau (pas de cadre), même langage que Gestion de classe (ad-carte, tiroirs .ad-tiroir + champs .cl-chp, toast .cl-toast).
   - groupe (segmenté; menu au cellulaire) + « Nouveau groupe » (code + nom);
   - semaine lun–ven × AM / PM / Soir : toucher une case = ajouter; toucher un cours = petit menu (Modifier, Copier, Dupliquer sur d'autres jours, Supprimer);
     glisser-déposer à la souris et au doigt (appui long), Maj ou Alt en lâchant = copier; tirer le bas d'un cours = heure de fin (bornes de la journée du Pavillon);
     Ctrl+C / Ctrl+V (case survolée ou touchée), Suppr, Ctrl+Z / Ctrl+Maj+Z (boutons aussi); menu Semaine : copier / coller / vider une semaine.
   - BROUILLON en mémoire seulement (jamais en clair sur l'appareil). À « Publier » (acces.js, CX.horaire), le navigateur régénère EXACTEMENT les fichiers
     de outils/horaire-outlook.py : horaires/groupes.chiffre.json (enseignants), horaires/groupe-<G>.chiffre.json (comptes de groupe de G + enseignants,
     SANS notes ni « examen », profs = prénom + couleur), horaires/eleves.json (public, liste des fichiers); maj = aujourd'hui, source « Administration ».
     Puis l'horaire des avis (table horaire_prof) est rechargé par horaire_prof_remplacer (outils/horaire-prof-charger.sql, à exécuter une fois).
   - Réglages de l'horaire DÉPLACÉS ici depuis Site : couleurs, avis au prof selon l'horaire, élèves voient l'horaire, groupes reliés; lien de planification.
   Loi 25 : aucune donnée d'élève; seuls des identifiants de comptes de groupe (déjà publics dans comptes.json). */
window.ADMIN_HORAIRE = (function(){
  "use strict";
  const SUPA = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const F_ENS = "horaires/groupes.chiffre.json";
  /* mêmes listes que outils/horaire-outlook.py */
  const PROFS_DEF = { jeremy:{ nom:"Jérémy", complet:"Jérémy Raymond", couleur:"#2f7fe0" }, michel:{ nom:"Michel", complet:"Michel Beauchesne", couleur:"#12a39a" },
    sylvain:{ nom:"Sylvain", complet:"Sylvain Gagné", couleur:"#e8664f" }, jeanrene:{ nom:"Jean-René", complet:"Jean-René Ouellet", couleur:"#d9961a" } };
  const PROFS_COMPTES = ["jeremy.raymond", "michel.beauchesne", "sylvain.gagne", "jean-rene.ouellet", "jeanrene.ouellet"];
  const COMPTE_DE = { jeremy:["jeremy.raymond"], michel:["michel.beauchesne"], sylvain:["sylvain.gagne"], jeanrene:["jean-rene.ouellet", "jeanrene.ouellet"] };
  /* 30 nov. (Jeremy : « des étiquettes libres, à la place d'ajouter des boutons pour chaque cas ») : définitions gardées dans le fichier chiffré
     (H.etiquettes { id:{ nom, c, el } }, el = visible par les élèves), cours : et:[ids] + etx (court texte). Palette courte, mauve réservé à Examen. */
  const MAUVE = "#7d4bc2", PALETTE = ["#2f7fe0", "#12a39a", "#2e9e5b", "#d9961a", "#e8664f", "#c0392b", "#b0742c", "#5b6b7f"];
  const ETQ_DEF = { remise:{ nom:"Remise de travaux", c:"#2f7fe0", el:true }, sortie:{ nom:"Sortie / visite", c:"#12a39a", el:true }, evalp:{ nom:"Évaluation pratique", c:"#e8664f", el:true },
    apporter:{ nom:"Apporter", c:"#d9961a", el:true }, local:{ nom:"Changement de local", c:"#b0742c", el:true }, suppleant:{ nom:"Suppléant", c:"#5b6b7f", el:true },
    annule:{ nom:"Cours annulé", c:"#c0392b", el:true }, examen:{ nom:"Examen", c:MAUVE, el:false }, reprise:{ nom:"Reprise", c:"#2e9e5b", el:false },
    reunion:{ nom:"Réunion", c:"#5b6b7f", el:false }, preparer:{ nom:"À préparer", c:"#d9961a", el:false } };
  const TYPES = [["cours", "Cours"], ["plage", "Plage verte"], ["conge", "Congé ou férié"], ["pedago", "Pédagogique"], ["libre", "Libre"], ["autre", "Autre"]];
  const MOD_DEF = { plage:"Plage verte", conge:"Congé", pedago:"Pédagogique", libre:"Libre" };
  const PL = { am:["08:30", "11:50"], pm:["13:00", "16:20"], soir:["18:00", "21:00"] }, NOMP = { am:"AM", pm:"PM", soir:"Soir" };
  /* fins possibles (journée du Pavillon : 8 h – 9 h 30, 9 h 35 – 10 h 35, 10 h 50 – 11 h 50, 13 h – 14 h, 14 h 05 – 15 h 05, 15 h 20 – 16 h 20; soir aux 30 min) */
  const FINS = ["09:30", "10:35", "11:50", "14:00", "15:05", "16:20", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"];
  const JC = ["Lun", "Mar", "Mer", "Jeu", "Ven"], JL = ["lundi", "mardi", "mercredi", "jeudi", "vendredi"];
  const MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const sansAcc = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const dt = s => new Date(s + "T12:00");
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const lundi = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return plus(x, -((x.getDay() + 6) % 7)); };
  const hm = t => { const [a, b] = String(t).split(":"); return (+a) * 60 + (+b); };
  const mh = m => { m = Math.max(0, Math.min(23 * 60 + 59, m)); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const heure = h => { const [a, b] = h.split(":"); return (+a) + " h" + (b !== "00" ? " " + b : ""); };
  /* mauve (teinte 255°–310°, assez saturé) : réservé aux évaluations, jamais la couleur d'un enseignant */
  const mauve = h => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h || ""); if (!m) return false; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255), M = Math.max(r, g, b), n = Math.min(r, g, b), c = M - n;
    if (c < .18) return false; let t = M === r ? ((g - b) / c) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; t = (t * 60 + 360) % 360; return t >= 255 && t <= 310; };
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || (/[sx]$/.test(s) ? s : s + "s")) : s);
  const SVG = d => '<svg class="ad-i" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = { g:'<path d="m15 6-6 6 6 6"/>', d:'<path d="m9 6 6 6-6 6"/>', nv:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>',
    an:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', re:'<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    oeil:'<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9 6-.3.9-1.3 2.5-3 3.9M6.6 7.7C4.6 9 3.3 11 3 12c.5 1.5 4 6 9 6 1.5 0 2.9-.4 4.1-1"/>',
    sem:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', pl:'<path d="M4 6h16M4 12h10M4 18h7"/><path d="m17 15 3 3-3 3"/>' };
  const leger = () => document.documentElement.classList.contains("leger") || !!(document.body && document.body.classList.contains("leger"));
  const cx = () => window.ACCES && ACCES._cx;
  const regl = () => (window.ACCES_ADMIN && ACCES_ADMIN.regl && ACCES_ADMIN.regl()) || null;
  const marquer = () => { try { cx().marquer(); } catch(e){} };

  let Z = null, D = null, B0 = "", G = "", BASE = lundi(new Date()), ETAT = "", ERR = "", SEL = new Set(), CLIP = [], SEMCLIP = null, UNDO = [], REDO = [], CIBLE = null, KN = 1, BAN = null;
  const HA = {}; let PUBL = null;   /* PUBL = horaires/eleves.json (public : date, groupes, fichiers) */

  /* ---------- données ---------- */
  const kDe = e => (e._k = e._k || KN++);
  function normaliser(H){
    H = H || {}; const o = { maj:H.maj || iso(new Date()), source:H.source || "Administration", groupes:Object.assign({}, H.groupes || {}), profs:Object.assign({}, H.profs || {}), horaire:{} };
    if (!Object.keys(o.profs).length) o.profs = JSON.parse(JSON.stringify(PROFS_DEF));
    for (const k in o.profs) { const c = o.profs[k].compte; o.profs[k] = { nom:o.profs[k].nom, complet:o.profs[k].complet || o.profs[k].nom, couleur:o.profs[k].couleur || "#5b8def" }; if (c) o.profs[k].compte = c; }
    o.etiquettes = JSON.parse(JSON.stringify(H.etiquettes && typeof H.etiquettes === "object" ? H.etiquettes : ETQ_DEF));
    o.heures = H.heures && typeof H.heures === "object" ? JSON.parse(JSON.stringify(H.heures)) : {};   /* 1er déc. : heures prévues par module (saisies par Jeremy), fichier des enseignants seulement */
    o.fini = H.fini && typeof H.fini === "object" ? JSON.parse(JSON.stringify(H.fini)) : {};   /* 2 déc. : compétences déclarées terminées par l'enseignant { groupe:{ module:date } } (badges de Mon accès) */
    o.avisEl = H.avisEl && typeof H.avisEl === "object" ? JSON.parse(JSON.stringify(H.avisEl)) : {};   /* avis aux élèves (changements des 7 prochains jours), copiés dans le fichier du groupe */
    o.calendrier = Array.isArray(H.calendrier) ? JSON.parse(JSON.stringify(H.calendrier)) : [];   /* 1er déc. : calendrier scolaire commun (jours répétés dans chaque groupe à la publication, cal:true) */
    for (const g in (H.horaire || {})) { o.horaire[g] = (H.horaire[g] || []).filter(e => !e.cal).map(e => { const x = Object.assign({}, e); delete x._k; kDe(x);
      const L = Array.isArray(x.et) ? x.et.slice() : []; if (x.examen){ if (!L.includes("examen")) L.push("examen"); if (!o.etiquettes.examen) o.etiquettes.examen = Object.assign({}, ETQ_DEF.examen); } delete x.examen;   /* ancien champ « examen » → étiquette Examen */
      if (L.length) x.et = L; else delete x.et; return x; }); if (!o.groupes[g]) o.groupes[g] = { nom:g }; }
    for (const g in o.groupes) { o.groupes[g] = { nom:o.groupes[g].nom || g }; if (!o.horaire[g]) o.horaire[g] = []; }
    return o; }
  /* entrée propre (ordre des champs de horaire-outlook.py : d, de, a, examen, note, type, module, prof, code, local, soir; + et, etx (30 nov.)).
     « examen:true » encore écrit avec l'étiquette Examen : les anciennes copies de l'horaire (cache) l'affichent toujours. */
  function propre(e){ const x = { d:e.d, de:e.de, a:e.a }, L = (e.et || []).filter(k => D && D.etiquettes[k]);
    if (L.includes("examen")) x.examen = true; if (e.note) x.note = e.note; x.type = e.type; x.module = e.module;
    if (L.length) x.et = L; if (e.etx) x.etx = e.etx; if (e.av && e.etx) x.av = 1;
    if (e.type === "cours") { x.prof = e.prof || null; if (e.code) x.code = e.code; if (e.local) x.local = e.local; }
    if (e.de >= "17:00") x.soir = true; return x; }
  const trier = L => L.sort((a, b) => a.d.localeCompare(b.d) || a.de.localeCompare(b.de));
  function exporter(maj, source){ const o = { maj:maj || D.maj, source:source || D.source, groupes:{}, profs:{}, etiquettes:JSON.parse(JSON.stringify(D.etiquettes)), calendrier:JSON.parse(JSON.stringify(D.calendrier || [])), heures:JSON.parse(JSON.stringify(D.heures || {})), fini:JSON.parse(JSON.stringify(D.fini || {})), avisEl:JSON.parse(JSON.stringify(D.avisEl || {})), horaire:{} };
    for (const g in D.groupes) o.groupes[g] = { nom:D.groupes[g].nom };
    for (const k in D.profs) { o.profs[k] = { nom:D.profs[k].nom, complet:D.profs[k].complet, couleur:D.profs[k].couleur }; if (D.profs[k].compte) o.profs[k].compte = D.profs[k].compte; }
    for (const g in D.groupes) o.horaire[g] = trier((D.horaire[g] || []).map(propre));
    return o; }
  const signature = () => JSON.stringify(Object.assign(exporter("", ""), { maj:"", source:"" }));
  /* nombre de changements (pour la barre « à publier ») : cours ajoutés / retirés / modifiés + groupes et enseignants */
  /* 1er déc. (Jeremy : « le compte de Sylvain est fait, le lien avec l'horaire se fait-il tout seul ? ») : si les enseignants qui doivent recevoir
     l'horaire (comptes liés) ne sont plus ceux du fichier en ligne, il y a un changement à publier, même sans cours modifié */
  let CLES0 = null;
  const comptesAct = () => (cx() && cx().brouillon && cx().brouillon()) ? cx().brouillon().comptes : ((ACCES.data && ACCES.data.comptes) || {});
  function clesChangees(){ if (!D || !CLES0) return false; try { return idsEnseignants(comptesAct()).sort().join() !== CLES0; } catch(e){ return false; } }
  function nChang(){ if (!D || !B0) return 0; return nChangH() + (clesChangees() ? 1 : 0) + (sansCompetences() ? 1 : 0); }
  /* 2 déc. : horaires/eleves.json publié avant les badges de compétence (pas de « m ») : « Publier » le refait une fois, sans rien changer à l'horaire */
  function sansCompetences(){ const G = PUBL && PUBL.groupes; if (!G || !Object.keys(G).length || !D.horaire) return false;
    return Object.keys(G).some(g => (!G[g].m || G[g].mv !== 2) && (D.horaire[g] || []).some(e => e.type === "cours" && e.module)); }   /* mv 2 : regroupé par nom */
  function nChangH(){ const a = JSON.parse(signature()), b = JSON.parse(B0); if (JSON.stringify(a) === B0) return 0;
    let n = 0; const J = x => JSON.stringify(x);
    for (const g of new Set([...Object.keys(a.horaire), ...Object.keys(b.horaire)])) { const M = new Map(); (b.horaire[g] || []).forEach(e => M.set(J(e), (M.get(J(e)) || 0) + 1));
      let plusN = 0; (a.horaire[g] || []).forEach(e => { const k = J(e); if (M.get(k)) M.set(k, M.get(k) - 1); else plusN++; });
      let moinsN = 0; M.forEach(v => moinsN += v); n += Math.max(plusN, moinsN); }
    if (J(a.heures || {}) !== J(b.heures || {})) n++;
    if (J(a.calendrier || []) !== J(b.calendrier || [])) n += Math.max(1, Math.abs((a.calendrier || []).length - (b.calendrier || []).length));
    for (const k of ["groupes", "profs", "etiquettes"]) for (const x of new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])) if (J((a[k] || {})[x]) !== J((b[k] || {})[x])) n++;
    return Math.max(1, n); }

  /* ---------- règles de horaire-outlook.py ---------- */
  const cleGroupe = t => { const a = String(t || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = /(\d{4}PLC)/.exec(a); return m ? m[1] : a; };
  function comptesEleves(g, C, R){ const ex = ((R && R.horaireComptes) || {})[g];
    if (Array.isArray(ex)) return ex.filter(i => C[i] && C[i].eleve && C[i].pub);
    const k = cleGroupe(g); return Object.keys(C).filter(i => C[i].eleve && C[i].pub && (cleGroupe(i) === k || cleGroupe(C[i].nom) === k)); }
  function compteProf(k, C){   /* 1er déc. : compte lié à la main (carte « Enseignants et comptes »), sinon COMPTE_DE (premier identifiant qui existe), sinon un compte enseignant au même nom complet */
    const pl = D && D.profs[k] && D.profs[k].compte; if (pl) return pl === "-" ? null : (C[pl] && !C[pl].eleve ? pl : null);
    const L = COMPTE_DE[k]; if (L) return L.find(i => C[i] && PROFS_COMPTES.includes(i) && !C[i].eleve) || null;
    const p = D.profs[k]; if (!p) return null; const n = sansAcc(p.complet);
    return Object.keys(C).find(i => !C[i].eleve && C[i].pub && sansAcc(C[i].nom) === n) || null; }
  function idsEnseignants(C){ const S = new Set(Object.keys(C).filter(i => !C[i].eleve && C[i].pub && PROFS_COMPTES.includes(i)));
    for (const k in D.profs) { const i = compteProf(k, C); if (i && C[i].pub) S.add(i); }
    try { const s = ACCES.session; if (s && s.admin && C[s.id] && C[s.id].pub) S.add(s.id); } catch(e){}
    return [...S]; }
  /* élève : sans note ni examen; étiquettes « enseignants seulement » retirées des cours ET des définitions; court texte seulement s'il reste une étiquette visible */
  function versionEleve(out, g){ const E = out.etiquettes || {}, vis = Object.keys(E).filter(k => E[k].el === true);
    const L = out.horaire[g].map(e => { const x = Object.assign({}, e); delete x.note; delete x.examen; delete x.av;
      const et = (x.et || []).filter(k => vis.includes(k)); if (et.length) x.et = et; else { delete x.et; delete x.etx; } return x; });
    const vus = new Set(L.map(e => e.prof).filter(Boolean)), profs = {};
    for (const k in out.profs) if (vus.has(k)) profs[k] = { nom:out.profs[k].nom, couleur:out.profs[k].couleur };
    const etiquettes = {}; vis.forEach(k => etiquettes[k] = { nom:E[k].nom, c:E[k].c, el:true });
    const a0 = iso(aujd()), avis = (((out.avisEl || {})[g]) || []).filter(x => x.jusqu >= a0).map(x => ({ id:x.id, t:x.t }));
    return { maj:out.maj, source:out.source, eleve:true, groupes:{ [g]:out.groupes[g] }, profs, etiquettes, avis, horaire:{ [g]:L } }; }
  const plageSrv = (de, a) => de >= "17:00" ? "soir" : de < "12:00" ? (a > "13:00" ? "jour" : "am") : "pm";
  function lignesProf(out, C){ const cpt = {}; for (const k in out.profs) cpt[k] = compteProf(k, C);
    const R = []; for (const g in out.horaire) { const L = out.horaire[g], off = new Set(L.filter(e => e.type === "conge" || e.type === "pedago").map(e => e.d));
      L.forEach(e => { if (e.type !== "cours" || off.has(e.d) || !cpt[e.prof] || (e.et || []).includes("annule")) return;   /* cours annulé : pas d'avis */ R.push({ g, d:e.d, p:plageSrv(e.de, e.a), de:e.de, a:e.a, e:cpt[e.prof] }); }); }
    const vus = new Map(); R.sort((x, y) => (x.g + x.d + x.de + x.p + x.a + x.e).localeCompare(y.g + y.d + y.de + y.p + y.a + y.e)).forEach(r => { const k = r.g + "|" + r.d + "|" + r.de; if (!vus.has(k)) vus.set(k, r); });
    return [...vus.values()]; }
  let LIGNES = null, AVN = 0;
  /* « aujourd'hui » (window.mpHoraireJour = date simulée, tests) */
  const aujd = () => window.mpHoraireJour ? dt(window.mpHoraireJour) : new Date();
  /* 4 déc. (Jeremy : « dans l'horaire des groupes, changer la matière sans aviser les autres, mais que ça change pour eux aussi ») :
     « Modifier » → « Changement discret » (coché) : la case modifiée (avant et après) ne donne aucun avis aux élèves à « Publier ». */
  const MUETS = new Set();
  /* 22 déc. (Jeremy : « qu'ils ne soient pas avisés svp, à part si on coche Aviser ») : par défaut, AUCUN avis aux élèves; seule une case cochée
     « Aviser les élèves » (fenêtre Ajouter / Modifier / Dupliquer) avise, pour ces cours-là. Copier-coller, glisser, supprimer : pas d'avis. */
  const AVIS = new Set();
  function avisChangements(B, out, g){
    const a0 = iso(aujd()), a7 = iso(plus(aujd(), 7)), fen = x => x.d >= a0 && x.d <= a7 && x.type !== "libre" && AVIS.has(g + "|" + x.d + "|" + x.de), E = out.etiquettes || {}, vis = k => !!(E[k] && E[k].el === true);
    const O = (((B.horaire || {})[g]) || []).concat(calDeploie(g, B.calendrier || []).map(propre)).filter(fen), N = out.horaire[g].filter(fen);
    const jr = d => { const x = dt(d); return JL[(x.getDay() + 6) % 7] + " " + x.getDate() + " " + MC[x.getMonth()]; }, ann = x => (x.et || []).includes("annule");
    const T = [], vuO = new Set(), resteN = [];
    N.forEach(n => { const j = O.findIndex((x, k) => !vuO.has(k) && x.d === n.d && x.module === n.module); if (j < 0) return resteN.push(n); vuO.add(j); const x = O[j], q = n.module + " (" + jr(n.d) + ")";
      if (ann(n) && !ann(x)) return T.push(q + " : cours annulé."); if (ann(x) && !ann(n)) T.push(q + " : finalement maintenu.");
      if (x.de !== n.de || x.a !== n.a) T.push(q + " : maintenant de " + heure(n.de) + " à " + heure(n.a) + ".");
      if ((x.local || "") !== (n.local || "")) T.push(q + " : " + (n.local ? "change de local (" + n.local + ")" : "local à confirmer") + ".");
      if (n.type === "cours" && (x.prof || "") !== (n.prof || "")) T.push(q + " : changement d'enseignant.");
      const nv = (n.et || []).filter(k => vis(k) && k !== "annule" && !(x.et || []).includes(k)); if (nv.length) T.push(q + " : " + nv.map(k => E[k].nom).join(", ") + (n.etx ? " (" + String(n.etx).replace(/\*\*|==|\[\/?(?:rouge|bleu|vert|orange|fjaune|fvert|frose|fbleu)\]/g, "") + ")" : "") + "."); });
    const resteO = O.filter((x, k) => !vuO.has(k));
    resteN.forEach(n => { if (ann(n)) return; const j = resteO.findIndex(x => x.module === n.module && n.type === "cours");
      if (j >= 0){ const x = resteO.splice(j, 1)[0]; return T.push(n.module + " : déplacé du " + jr(x.d) + " au " + jr(n.d) + " à " + heure(n.de) + "."); }
      T.push(n.type === "conge" || n.type === "pedago" ? jr(n.d) + " : " + n.module + " (pas de cours)." : "Nouveau : " + n.module + " le " + jr(n.d) + " à " + heure(n.de) + "."); });
    resteO.forEach(x => T.push(x.type === "conge" || x.type === "pedago" ? jr(x.d) + " : finalement pas de " + x.module.toLowerCase() + "." : x.module + " (" + jr(x.d) + ") : retiré de l'horaire."));
    return T.slice(0, 12); }
  /* 23 déc. : jours sans école (→ magasin fermé) : au moins un groupe a un congé ou une pédagogique ce jour-là et AUCUN groupe n'a de cours de jour
     (Jeremy : « le 6 janvier c'est pédagogique et le magasin est fermé »; un groupe sans rien d'inscrit ne bloque pas) */
  function joursSansEcole(Hm, a0){ const off = new Set(), cours = new Set();
    for (const g in Hm || {}) (Hm[g] || []).forEach(e => { if (!e.d || e.d < a0) return; if (e.type === "conge" || e.type === "pedago") off.add(e.d); else if ((e.type === "cours" || e.type === "autre") && !(e.de >= "16:30")) cours.add(e.d); });
    return [...off].filter(d => !cours.has(d)).sort(); }
  /* dans le Portail d'un administrateur : si la liste publiée n'est plus à jour (nouvelle règle, horaire changé ailleurs), on la réenregistre tout seul, une fois */
  async function verifierSansEcole(){ try { if (!document.documentElement.classList.contains("seulH") || !D) return; const a0 = iso(plus(aujd(), -1));
      const veut = joursSansEcole(exporter(iso(new Date()), "Administration").horaire, a0).join(), F = await (await fetch("horaires/fermetures.json", { cache:"no-cache" })).json(), a = ((F && F.S) || []).filter(d => d >= a0).join();
      if (veut !== a && !ENR && !nChang()) enregistrer(); } catch(e){} }
  async function preparer(C, R){   /* appelé par « Publier » (acces.js) : { fichier:texte } */
    const out = exporter(iso(new Date()), "Administration"), ids = idsEnseignants(C), f = {}, liste = {}; IDS_PUB = ids.slice().sort().join();
    for (const g in out.horaire) out.horaire[g] = trier(out.horaire[g].concat(calDeploie(g, out.calendrier).map(propre).map(x => Object.assign(x, { cal:true }))));
    /* 1er déc. (Jeremy : « avis aux élèves quand leur horaire change cette semaine ») : changements des 7 prochains jours depuis la dernière version publiée */
    let B = null; try { B = JSON.parse(B0); } catch(e){} AVN = 0;
    if (B){ const a0 = iso(aujd()), a7 = iso(plus(aujd(), 7)); D.avisEl = D.avisEl || {};
      AVT = {};
      for (const g in out.horaire){ const T = avisChangements(B, out, g); if (T.length) AVT[g] = T; const vieux = (D.avisEl[g] || []).filter(x => x.jusqu >= a0);
        D.avisEl[g] = vieux.concat(T.map((t, i) => ({ id:g + "-" + Date.now().toString(36) + i, t, jusqu:a7 }))).slice(-15); if (!D.avisEl[g].length) delete D.avisEl[g]; AVN += T.length; }
      out.avisEl = JSON.parse(JSON.stringify(D.avisEl)); }
    f[F_ENS] = JSON.stringify(await cx().proteger(out, ids, C));
    for (const g of Object.keys(out.groupes).sort()) { const el = comptesEleves(g, C, R || regl()), nf = "groupe-" + g.replace(/[^A-Za-z0-9]/g, "") + ".chiffre.json";
      f["horaires/" + nf] = JSON.stringify(await cx().proteger(versionEleve(out, g), ids.concat(el.filter(i => !ids.includes(i))), C));
      liste[g] = { nom:out.groupes[g].nom, f:"horaires/" + nf };
      /* 2 déc. (Jeremy : « badges par compétence : la matière finie, il reçoit le badge, échec ou pas ») : compétences du groupe et date du dernier cours
         (public, niveau groupe seulement : aucun élève, aucune note). Mon accès (carte.html) donne le badge quand la date est passée. */
      { const M = new Map(), FI = (out.fini || {})[g] || {}, nm = t => String(t || "").trim().toLowerCase().replace(/\s+/g, " ");
        /* 2 déc. (Jeremy : « il n'y en a pas à l'horaire, c'est écrit Notions d'énergie ») : regroupé par NOM du module, pas par code
           (un cours de « Notions d'énergie » portait le code de « Chantier organisme » et repoussait son badge) */
        (out.horaire[g] || []).forEach(e => { if (e.type !== "cours" || e.cal || (e.et || []).includes("annule") || !e.module) return; const k = nm(e.module), x = M.get(k);
          if (!x) M.set(k, { c:String(e.code || ""), n:String(e.module).slice(0, 80), f:e.d, ks:new Set([cleMod(e)]) }); else { if (e.d > x.f) x.f = e.d; x.ks.add(cleMod(e)); } });
        M.forEach(x => { const d = [...x.ks].map(k => FI[k]).filter(Boolean).sort()[0]; if (d) { if (d < x.f) x.f = d; x.t = 1; } delete x.ks; });   /* « Marquer terminée » = badge tout de suite */
        if (M.size) { liste[g].m = [...M.values()].sort((a, b) => a.f.localeCompare(b.f)); liste[g].mv = 2; } } }
    f["horaires/eleves.json"] = JSON.stringify({ v:1, maj:out.maj, groupes:liste }); LISTE_PUB = liste;
    { const a0 = iso(plus(aujd(), -1)); /* 23 déc. : S = jours sans école (chaque groupe a un congé ou une pédagogique, aucun cours de jour) → magasin fermé */
      const S = joursSansEcole(out.horaire, a0);
      f["horaires/fermetures.json"] = JSON.stringify({ v:1, L:(out.calendrier || []).filter(c => c.type === "tempete" && c.d >= a0).map(c => ({ d:c.d, nom:c.nom || "", rep:c.rep || {}, sauf:c.sauf || [] })), S }); }
    LIGNES = { maj:out.maj, L:lignesProf(out, C) }; D.maj = out.maj; D.source = out.source;
    F_HOR = f; return f; }
  let IDS_PUB = null;
  /* 21 déc. (Jeremy : « modifier l'horaire sans publier »; administrateurs seulement) : « Enregistrer » = mêmes fichiers chiffrés qu'à « Publier »,
     écrits dans Supabase (outils/horaire-base.sql); js/horaire-base.js les lit partout avant ceux du site. « Publier » les y écrit aussi (base toujours à jour). */
  let F_HOR = null, VIA_BASE = false, ENR = false;
  const versBase = (f, c) => { const h = {}; for (const k in f) if (/^horaires\//.test(k)) h[k] = f[k]; return haRpc("horaire_fichiers_ecrire", Object.assign({}, c, { p_fichiers:h })); };
  /* 22 déc. (Jeremy : « la modification d'horaire c'est pas encore direct ») : dans le Portail (index.html?seul=horaire), chaque changement
     s'enregistre tout seul après 1,5 s sans autre changement : pas de bouton à penser. */
  let AUTO_N = -1, AUTO_T = 0;
  if (document.documentElement.classList.contains("seulH")) setInterval(() => { if (ENR || !D) return; let n = 0; try { n = nChang(); } catch(e){ return; }
    if (!n) { AUTO_N = -1; return; } if (n !== AUTO_N) { AUTO_N = n; AUTO_T = Date.now(); return; }
    if (Date.now() - AUTO_T >= 1500 && !document.querySelector("#accesBox>.ad-tiroir")) { AUTO_N = -1; enregistrer(); } }, 500);
  async function enregistrer(){
    if (ENR) return; const c = haCle(), A = window.ACCES_ADMIN, C = A && A.brouillon && (A.brouillon() || {}).comptes;
    if (!c.p_ens || !c.p_jeton) { BAN = { t:"Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), puis reviens enregistrer.", c:"en" }; return dessiner(); }
    if (!C) { BAN = { t:"Les comptes ne sont pas encore chargés : réessaie dans un instant.", c:"en" }; return dessiner(); }
    ENR = true; dessiner(); const av0 = JSON.stringify(D.avisEl || null), m0 = D.maj, s0 = D.source; let r;
    try { const f = await preparer(C, A.regl ? A.regl() : null); r = await versBase(f, c); } catch(e){ r = { err:e.message }; }
    if (typeof r !== "number" || r < 1) { D.avisEl = JSON.parse(av0) || undefined; if (!D.avisEl) delete D.avisEl; D.maj = m0; D.source = s0; F_HOR = null; LIGNES = null; IDS_PUB = null; LISTE_PUB = null; ENR = false;
      BAN = { t:r && r.absent ? "Pas encore installé dans Supabase : exécute outils/horaire-base.sql une fois, puis réessaie. Rien n'a changé en ligne." : r === -1 ? "Refusé : réservé à un administrateur (ouvre « Portail » sur cet appareil)." : "Pas enregistré" + (r && r.err ? " : " + r.err : "") + ". Rien n'a changé en ligne.", c:"err" }; return dessiner(); }
    const OK = "Horaire enregistré : les élèves et les enseignants le voient maintenant, sans publier";
    window.mpHoraireBase && mpHoraireBase.oublier(); VIA_BASE = true; const pf = fait(); ENR = false; BAN = { t:OK + ".", c:"ok" }; dessiner();   /* fait() : point de départ tout de suite, puis les avis (réseau) */
    try { if (parent !== window) parent.postMessage({ mp:"horaire-enregistre" }, location.origin); } catch(e){}
    try { await pf; } catch(e){} VIA_BASE = false;
    if (BAN && BAN.t) BAN.t = BAN.t.replace(/^Horaire publié/, OK); dessiner(); }
  let LISTE_PUB = null;
  async function fait(){ if (IDS_PUB != null) CLES0 = IDS_PUB; if (LISTE_PUB) { PUBL = Object.assign(PUBL || {}, { groupes:LISTE_PUB }); LISTE_PUB = null; }   /* après la publication : nouveau point de départ, puis l'horaire des avis au serveur */
    B0 = signature(); AVIS.clear(); if (PUBL && LIGNES) PUBL.maj = LIGNES.maj; Object.keys(D.groupes).forEach(g => { try { cx().oublierProtege("horaires/groupe-" + g.replace(/[^A-Za-z0-9]/g, "") + ".chiffre.json"); } catch(e){} });
    try { cx().oublierProtege(F_ENS); } catch(e){}
    if (!VIA_BASE && F_HOR) { const c0 = haCle(); if (c0.p_ens && c0.p_jeton) try { await versBase(F_HOR, c0); window.mpHoraireBase && mpHoraireBase.oublier(); } catch(e){} }   /* 21 déc. */
    F_HOR = null;
    if (LIGNES) { const c = haCle(); if (c.p_ens && c.p_jeton) {
      try { const r = await haRpc("horaire_prof_remplacer", Object.assign(c, { p_maj:LIGNES.maj, p_lignes:LIGNES.L }));
        BAN = r && r.absent ? { t:"Horaire publié. Avis au prof : installe outils/horaire-prof-charger.sql dans Supabase pour qu'ils suivent ce nouvel horaire.", c:"en" }
          : typeof r === "number" ? { t:"Horaire publié" + (AVN ? " (" + pl(AVN, "avis") + " aux élèves)" : "") + ". Avis au prof : " + pl(r, "cours chargé") + " au serveur.", c:"ok" } : { t:"Horaire publié, mais l'horaire des avis n'a pas été chargé (réservé à l'administrateur).", c:"err" };
        HA.lu = 0; HA.etat = null; } catch(e){ BAN = { t:"Horaire publié, mais l'horaire des avis n'a pas été chargé : " + e.message, c:"err" }; } }
      else BAN = { t:"Horaire publié. Ouvre « Portail » sur cet appareil (clé d'approbation) pour que les avis suivent aussi ce nouvel horaire.", c:"en" }; }
    await tempeteAviser();
    await coursAviser();
    await horaireAviser();
    if (Z && Z.isConnected) dessiner(); }
  /* 1er déc. (Jeremy : « la tempête devrait déclencher une notif aux élèves ») : après « Publier », chaque journée « Fermeture (tempête) »
     d'aujourd'hui à 14 jours → avis aux élèves et aux enseignants (outils/tempete-avis.sql). Le serveur n'avise qu'une fois par journée. */
  /* 2 déc. (Jeremy : « envoyer une remarque à mes élèves, genre apportez votre calculatrice », relié à l'étiquette) : cours avec « Aviser les élèves »
     (av), une précision et une étiquette visible par les élèves, d'aujourd'hui à 14 jours → message au groupe (outils/messages.sql), une seule fois par
     cours et par texte (localStorage.mpAvisEnv sur cet appareil). */
  async function coursAviser(){
    const a0 = iso(aujd()), a14 = iso(plus(aujd(), 14)), E = D.etiquettes || {}; let ENV = {}; try { ENV = JSON.parse(localStorage.getItem("mpAvisEnv") || "{}"); } catch(e){}
    const A = []; for (const g in D.horaire) for (const e of D.horaire[g]) if (e.av && e.etx && e.d >= a0 && e.d <= a14 && (e.et || []).some(k => E[k] && E[k].el === true)) { const cle = g + "|" + e.d + "|" + e.de + "|" + e.etx; if (!ENV[cle]) A.push({ g, e, cle }); }
    if (!A.length) return; const c = haCle();
    if (!c.p_ens || !c.p_jeton) { BAN = { t:(BAN && BAN.c === "ok" ? BAN.t + " " : "") + "Avis aux élèves pas envoyé : ouvre « Portail » sur cet appareil (clé d'approbation), puis publie de nouveau.", c:"en" }; return; }
    let n = 0, err = "";
    for (const x of A) { const j = new Date(x.e.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }), h = x.e.de.replace(":", " h ").replace(/ h 00$/, " h");
      const texte = (x.e.d === a0 ? "Aujourd'hui" : j.charAt(0).toUpperCase() + j.slice(1)) + ", " + h + " (" + (x.e.module || "cours") + ") : " + String(x.e.etx).replace(/\*\*|==|\[\/?(?:rouge|bleu|vert|orange|fjaune|fvert|frose|fbleu)\]/g, ""), jours = Math.round((new Date(x.e.d + "T12:00") - new Date(a0 + "T12:00")) / 864e5) + 1;
      try { const r = await haRpc("message_envoyer", Object.assign({}, c, { p_groupe:x.g, p_texte:texte.slice(0, 240), p_jours:Math.min(14, Math.max(1, jours)) }));
        if (r && r.absent) { err = "installe outils/messages.sql dans Supabase"; break; } if (r && r.ok) { ENV[x.cle] = x.e.d; n++; } else err = "le serveur a refusé l'avis" + (r && r.err === "trop" ? " (trop d'avis aujourd'hui)" : ""); }
      catch(e){ err = e.message; } }
    for (const k in ENV) if (ENV[k] < a0) delete ENV[k]; try { localStorage.setItem("mpAvisEnv", JSON.stringify(ENV)); } catch(e){}
    const t0 = BAN && BAN.c === "ok" ? BAN.t + " " : "";
    BAN = err ? { t:t0 + (n ? pl(n, "avis") + " envoyé(s) aux élèves; " : "") + "avis non envoyé : " + err + ".", c:"err" } : { t:t0 + pl(n, "avis") + " envoyé(s) aux cellulaires des élèves.", c:"ok" }; }
  /* 4 déc. (Jeremy : « fais la même chose pour les rendez-vous et les changements d'horaire, avec leur propre icône ») : les changements de la semaine
     (avisChangements, faits à « Publier ») partent aussi en message au groupe, commençant par « Changement d'horaire : » : Mon accès les reçoit
     avec l'icône de l'horaire. Un seul message par groupe et par publication. */
  let AVT = {};
  async function horaireAviser(){ const G = Object.keys(AVT); if (!G.length) return; const c = haCle(); if (!c.p_ens || !c.p_jeton) return; let n = 0;
    for (const g of G) { let t = "Changement d'horaire : " + AVT[g].join(" "); if (t.length > 240) t = t.slice(0, 220).replace(/\s+\S*$/, "") + "… (voir ton horaire)";
      try { const r = await haRpc("message_envoyer", Object.assign({}, c, { p_groupe:g, p_texte:t, p_jours:7 })); if (r && r.ok) n++; } catch(e){} }
    AVT = {}; if (n && BAN && BAN.c === "ok") BAN = { t:BAN.t + " Changement d'horaire envoyé à " + pl(n, "groupe") + ".", c:"ok" }; }
  async function tempeteAviser(){
    const a0 = iso(aujd()), a14 = iso(plus(aujd(), 14)), L = (D.calendrier || []).filter(c => c.type === "tempete" && c.d >= a0 && c.d <= a14); if (!L.length) return;
    const c = haCle(); if (!c.p_ens || !c.p_jeton) { BAN = { t:"Fermeture publiée, mais l'avis n'est pas parti : ouvre « Portail » sur cet appareil (clé d'approbation), puis publie de nouveau.", c:"en" }; return; }
    let n = 0, deja = 0, err = "";
    for (const f of L) { const j = new Date(f.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" });
      const texte = "Le centre est fermé " + (f.d === a0 ? "aujourd'hui, " : "le ") + j + " (" + (f.nom || "tempête") + "). Ouvre Mon accès pour la date de reprise de ton groupe.";
      try { const r = await haRpc("tempete_aviser", Object.assign({}, c, { p_jour:f.d, p_texte:texte.slice(0, 200) }));
        if (r && r.absent) { err = "installe outils/tempete-avis.sql dans Supabase pour envoyer l'avis"; break; } if (r && r.ok) { if (r.deja) deja++; else n++; } else err = "le serveur a refusé l'avis"; }
      catch(e){ err = e.message; } }
    const t0 = BAN && BAN.c === "ok" ? BAN.t + " " : "";
    BAN = err ? { t:t0 + "Fermeture publiée, mais avis non envoyé : " + err + ".", c:"err" } : { t:t0 + "Fermeture publiée. " + (n ? "Avis envoyé aux élèves et aux enseignants." : "") + (deja ? " L'avis avait déjà été envoyé pour " + pl(deja, "journée") + "." : ""), c:"ok" }; }

  /* ---------- avis au prof selon l'horaire (Supabase, outils/horaire-avis.sql) : venu de Site ---------- */
  const haCle = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(e){} return { p_ens:id, p_jeton:j }; };
  const haRpc = (f, a) => fetch(SUPA + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a), cache:"no-store" })
    .then(r => r.status === 404 ? { absent:true } : r.ok ? r.json() : Promise.reject(new Error("Supabase ne répond pas")));
  const jl = d => new Date(d + "T12:00").toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" });
  const haTexte = () => { if (HA.absent) return "Pas encore installé dans Supabase (outils/horaire-avis.sql)."; if (HA.sansCle) return "Ouvre d'abord « Portail » sur cet appareil (clé d'approbation), puis reviens.";
    if (HA.err) return HA.err; if (!HA.etat) return "…";
    return (HA.etat.maj ? "Horaire du serveur mis à jour le " + jl(HA.etat.maj) + " (" + HA.etat.n + " cours)" : "Horaire pas encore chargé sur le serveur") + ". Hors cours, ou si le prof n'a pas de compte : comme avant."; };

  /* ---------- calendrier scolaire commun (1er déc.; Jeremy : « congés, fériés, pédagos entrés une fois, pour tous les groupes; un groupe peut avoir une exception ») ----------
     D.calendrier = [{ d, a?, type:"conge"|"ferie"|"pedago", nom?, sauf:[groupes] }] : à la publication, une journée (8 h – 16 h 20, cal:true) par jour ouvrable dans chaque groupe
     (sauf les exceptions); à la lecture, ces journées sont retirées (elles reviennent du calendrier). */
  const CAL_NOM = { conge:"Congé", ferie:"Férié", pedago:"Pédagogique", tempete:"Fermeture (tempête)" };
  /* 1er déc. (Jeremy : « fermer une journée en cas de tempête, reprise des heures le : »; « entre les groupes, les journées peuvent ne pas être reprises à la même date ») :
     type « tempete » = une seule journée, tous les groupes; c.rep = { groupe: date de reprise }. À l'enregistrement, les cours du groupe ce jour-là sont copiés à sa date de reprise.
     À « Publier » : avis de changement aux élèves + horaires/fermetures.json (public, sans nom) pour l'animation de tempête (js/tempete.js). */
  const jrep = d => { const x = dt(d); return ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."][x.getDay()] + " " + x.getDate() + " " + MC[x.getMonth()]; };
  const calNom = (c, g) => (c.nom || CAL_NOM[c.type] || "Congé") + (c.type === "tempete" ? (c.rep && c.rep[g] ? " · reprise le " + jrep(c.rep[g]) : " · reprise à confirmer") : "");
  function calJours(c){ const R = []; let x = dt(c.d); const fin = c.a && c.a > c.d ? c.a : c.d; for (let i = 0; i < 400 && iso(x) <= fin; i++, x = plus(x, 1)) if (x.getDay() && x.getDay() !== 6) R.push(iso(x)); return R; }
  function calDeploie(g, L){ const R = []; (L || D.calendrier || []).forEach((c, i) => { if ((c.sauf || []).includes(g)) return;
    calJours(c).forEach(d => R.push({ d, de:"08:30", a:"16:20", type:c.type === "pedago" ? "pedago" : "conge", module:calNom(c, g), _cal:i })); }); return R; }
  const calPour = (g, d) => calDeploie(g).filter(e => e.d === d);
  function calJour(i){ const c = i == null ? { d:iso(BASE), type:"conge", nom:"", sauf:[] } : D.calendrier[i]; if (!c) return;
    tiroir(i == null ? "Ajouter au calendrier scolaire" : "Calendrier scolaire", (z, fermer) => {
      z.innerHTML = '<p class="sous">Entré une fois, pour tous les groupes. Décoche un groupe pour lui faire une exception.</p>'
        + '<div class="cl-chp"><span>Type</span><div class="hs-types">' + Object.keys(CAL_NOM).map(k => '<label><input type="radio" name="hcT" value="' + k + '"' + (c.type === k ? ' checked' : '') + '><span>' + CAL_NOM[k] + '</span></label>').join("") + '</div></div>'
        + '<div class="hs-l2"><label class="cl-chp"><span>Du</span><input type="date" id="hcD" value="' + esc(c.d) + '"></label><label class="cl-chp"><span>Au (facultatif)</span><input type="date" id="hcA" value="' + esc(c.a || "") + '"></label></div>'
        + '<label class="cl-chp"><span>Nom (facultatif)</span><input id="hcN" maxlength="40" autocomplete="off" value="' + esc(c.nom || "") + '" placeholder="ex. Congé des fêtes"></label>'
        + '<div class="cl-chp hs-rep"><span>Reprise des heures le</span><div class="hs-repl">' + Object.keys(D.groupes).sort().map(g => '<div class="hs-rl"><b>' + esc(D.groupes[g].nom) + '</b><input type="date" data-rep="' + esc(g) + '" value="' + esc((c.rep || {})[g] || "") + '"' + ((c.rep || {})[g] ? '' : ' disabled') + '><label class="hs-ac"><input type="checkbox" data-acf="' + esc(g) + '"' + ((c.rep || {})[g] ? '' : ' checked') + '><span>À confirmer</span></label></div>').join("") + '</div></div>'
        + '<div class="cl-chp"><span>Groupes</span><div class="hs-jrs">' + Object.keys(D.groupes).sort().map(g => '<label><input type="checkbox" value="' + esc(g) + '"' + ((c.sauf || []).includes(g) ? '' : ' checked') + '><span>' + esc(D.groupes[g].nom) + '</span></label>').join("") + '</div></div>'
        + '<p class="cl-err" hidden></p><div class="cl-pied">' + (i == null ? '' : '<button type="button" class="cl-b hs-sup" data-sup>Effacer</button>') + '<span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>' + (i == null ? 'Ajouter' : 'Enregistrer') + '</button></div>';
      const q = s2 => z.querySelector(s2), err = m => { const p0 = q(".cl-err"); p0.textContent = m; p0.hidden = !m; };
      const typeSel = () => (z.querySelector("input[name=hcT]:checked") || {}).value || "conge";
      const majType = () => { const t = ((z.querySelector("input[name=hcT]:checked") || {}).value) === "tempete"; q(".hs-rep").hidden = !t; q("#hcA").closest("label").hidden = t; q("#hcN").placeholder = t ? "ex. Centre fermé (tempête hivernale)" : "ex. Congé des fêtes"; };
      z.querySelectorAll("input[name=hcT]").forEach(x => x.onchange = majType); majType();
      q("[data-x]").onclick = fermer;
      z.querySelectorAll("[data-mch]").forEach(b => b.onclick = () => { const i = q("#hsMod"); i.value = b.dataset.mch; z.querySelectorAll("[data-mch]").forEach(y => y.classList.toggle("on", y === b));
        const co = (D.horaire[G] || []).find(y => y.module === b.dataset.mch && y.code); if (co && q("#hsCode")) q("#hsCode").value = co.code; });   /* le code suit la matière choisie */
      const sup = q("[data-sup]"); if (sup) sup.onclick = () => confirmer(sup, "Toucher encore pour effacer", () => { avant(); D.calendrier.splice(i, 1); fermer(); apres("Retiré du calendrier scolaire."); });
      z.querySelectorAll("[data-acf]").forEach(x => x.onchange = () => { const dI = z.querySelector('[data-rep="' + CSS.escape(x.dataset.acf) + '"]'); dI.disabled = x.checked; if (x.checked) dI.value = ""; else dI.focus(); });
      /* 1er déc. (Jeremy : « il faut tenir 20 secondes pour déclencher une journée tempête et éviter d'envoyer l'avis pour rien ») */
      const ok = q("[data-ok]"), okTxt = ok.textContent, MAINT = window.__mpMaintien || 20000; let tMaint = 0, t0 = 0;
      const lacher = () => { if (!tMaint) return; clearInterval(tMaint); tMaint = 0; ok.classList.remove("hs-tient"); ok.style.removeProperty("--p"); ok.textContent = typeSel() === "tempete" ? "Maintenir 20 s pour fermer" : okTxt; };
      const tenir = ev => { if (typeSel() !== "tempete" || tMaint) return; if (ev) ev.preventDefault(); err(""); if (!enregistrer(true)) return;
        t0 = Date.now(); ok.classList.add("hs-tient"); tMaint = setInterval(() => { const f = Math.min(1, (Date.now() - t0) / MAINT); ok.style.setProperty("--p", (f * 100).toFixed(1) + "%");
          ok.textContent = "Maintiens… " + Math.ceil((MAINT - (Date.now() - t0)) / 1000) + " s"; if (f >= 1) { clearInterval(tMaint); tMaint = 0; enregistrer(); } }, 50); };
      ok.addEventListener("pointerdown", tenir); ["pointerup", "pointerleave", "pointercancel"].forEach(t => ok.addEventListener(t, lacher));
      ok.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) tenir(e); }); ok.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") lacher(); });
      ok.addEventListener("contextmenu", e => e.preventDefault());
      const majOk = () => { ok.textContent = typeSel() === "tempete" ? "Maintenir 20 s pour fermer" : okTxt; ok.classList.toggle("hs-maint", typeSel() === "tempete"); };
      z.querySelectorAll("input[name=hcT]").forEach(x => x.addEventListener("change", majOk)); majOk();
      ok.onclick = () => { if (typeSel() !== "tempete") enregistrer(); };
      function enregistrer(essai){ const d = q("#hcD").value, a = q("#hcA").value; if (!d) return err("Choisis la date.");
        if (a && a < d) return err("La fin doit venir après le début."); if (a && calJours({ d, a }).length > 60) return err("Plus de 60 jours : entre plutôt plusieurs périodes.");
        const n = { d, type:(z.querySelector("input[name=hcT]:checked") || {}).value || "conge" }; if (a && a > d) n.a = a; const nom = q("#hcN").value.trim(); if (nom) n.nom = nom;
        const sauf = [...z.querySelectorAll(".hs-jrs input")].filter(x => !x.checked).map(x => x.value); if (sauf.length) n.sauf = sauf;
        let copie = 0; const occ = [];
        if (n.type === "tempete") { delete n.a; if (calJours(n).length !== 1) return err("Choisis un jour de semaine.");
          const rep = {}; let manque = "";
          z.querySelectorAll("[data-rep]").forEach(x => { const g = x.dataset.rep; if (sauf.includes(g)) return; if (x.value) rep[g] = x.value; else if (!z.querySelector('[data-acf="' + CSS.escape(g) + '"]').checked) manque = manque || D.groupes[g].nom; });
          if (manque) return err("Reprise de " + manque + " : choisis une date ou coche « À confirmer ».");
          for (const g in rep) { if (rep[g] <= n.d) return err("La reprise de " + D.groupes[g].nom + " doit venir après la fermeture."); if (!calJours({ d:rep[g] }).length) return err("La reprise de " + D.groupes[g].nom + " tombe une fin de semaine."); }
          if (Object.keys(rep).length) n.rep = rep;
          const ancien = i == null ? {} : (D.calendrier[i].rep || {});
          if (essai) return true;
          avant();
          for (const g in rep) { if (ancien[g] === rep[g] || !D.horaire[g]) continue;   /* déjà copié à cette date */
            const L = D.horaire[g].filter(e => e.d === n.d && e.type === "cours"); if (!L.length) continue;
            if (D.horaire[g].some(e => e.d === rep[g] && e.type === "cours")) { occ.push(D.groupes[g].nom); continue; }   /* reprise déjà occupée : on ne touche à rien */
            L.forEach(e => D.horaire[g].push(Object.assign(JSON.parse(JSON.stringify(e)), { d:rep[g] }))); copie += L.length; } }
        else { if (essai) return true; avant(); }
        if (i == null) D.calendrier.push(n); else D.calendrier[i] = n; D.calendrier.sort((x, y) => x.d.localeCompare(y.d)); fermer();
        apres(n.type === "tempete" ? "Journée fermée pour " + pl(Object.keys(D.groupes).length - sauf.length, "groupe") + (copie ? " · " + pl(copie, "cours") + " copié(s) à la reprise" : "") + (occ.length ? " · reprise déjà occupée (rien copié) : " + occ.join(", ") : "") + ". Touche « Publier » pour aviser."
          : i == null ? "Ajouté au calendrier : " + pl(calJours(n).length, "jour") + " pour " + pl(Object.keys(D.groupes).length - sauf.length, "groupe") + "." : "Calendrier modifié."); return true; }
    }); }
  /* ---------- heures par module (1er déc.; Jeremy : « heures prévues saisies par moi; n'invente pas les heures du programme ») ----------
     heures d'un cours = durée moins les pauses du Pavillon (9 h 30, 10 h 35, dîner, 14 h, 15 h 05); cours annulés exclus. Enseignants seulement (jamais dans le fichier des élèves). */
  const PAUSES = [["09:30", "09:35"], ["10:35", "10:50"], ["11:50", "13:00"], ["14:00", "14:05"], ["15:05", "15:20"]];
  const duree = e => { let m = hm(e.a) - hm(e.de); PAUSES.forEach(([x, y]) => { m -= Math.max(0, Math.min(hm(e.a), hm(y)) - Math.max(hm(e.de), hm(x))); }); return Math.max(0, m) / 60; };
  const hTxt = h => (Math.round(h * 10) / 10).toLocaleString("fr-CA") + " h";
  const cleMod = e => e.code || e.module;
  function heuresCarte(){ const auj = iso(aujd()), P = (D.heures[G] || {}), M = new Map(), FI = (D.fini || {})[G] || {};
    liste().forEach(e => { if (e.type !== "cours" || (e.et || []).includes("annule")) return; const k = cleMod(e), x = M.get(k) || { k, nom:e.module, code:e.code || "", fait:0, tot:0 }; const h = duree(e); x.tot += h; if (e.d <= auj) x.fait += h; M.set(k, x); });
    Object.keys(P).forEach(k => { if (!M.has(k)) M.set(k, { k, nom:k, code:"", fait:0, tot:0 }); });
    const L = [...M.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    return '<div class="ad-carte hs-reg hs-etqs hs-hrs"><h3>Heures par module · ' + esc((D.groupes[G] || {}).nom || G) + '</h3>' + (L.length ? '<div class="hs-ht"><div class="hs-hl hs-hh"><span>Module</span><span>Prévues</span><span>Faites</span><span>Planifiées</span><span></span></div>'
      + L.map(x => { const pv = +P[x.k] || 0, man = pv ? pv - x.tot : 0, pc = pv ? Math.min(100, Math.round(100 * x.fait / pv)) : 0;
        return '<div class="hs-hl" data-hk="' + esc(x.k) + '"><span><b>' + esc(x.nom) + '</b>' + (x.code ? '<small>' + esc(x.code) + '</small>' : '') + '<i class="hs-hb"><i style="width:' + pc + '%"></i></i></span>'
          + '<span><input type="number" min="0" max="2000" step="1" inputmode="numeric" value="' + (pv || "") + '" data-hp="' + esc(x.k) + '" aria-label="Heures prévues pour ' + esc(x.nom) + '" placeholder="—"></span><span>' + hTxt(x.fait) + '</span><span>' + hTxt(x.tot) + '</span>'
          + '<span class="' + (man > 0.05 ? 'hs-hm' : man < -0.05 ? 'hs-hp' : '') + '">' + (!pv ? '' : man > 0.05 ? 'Il manque ' + hTxt(man) : man < -0.05 ? hTxt(-man) + ' de trop' : 'Complet')
          + '<button type="button" class="hs-fin' + (FI[x.k] ? ' on' : '') + '" data-hfin="' + esc(x.k) + '" aria-pressed="' + !!FI[x.k] + '" title="Les élèves reçoivent le badge de cette compétence dans Mon accès">' + (FI[x.k] ? 'Terminée' : 'Marquer terminée') + '</button></span></div>'; }).join("") + '</div>'
      : '<p class="sous">Aucun cours dans ce groupe pour l\'instant.</p>') + '<p class="sous">Entre les heures prévues de chaque module : « Planifiées » compte tous ses cours de l\'horaire du groupe (sans les pauses ni les cours annulés), « Faites » ceux jusqu\'à aujourd\'hui. Enseignants seulement. « Marquer terminée » donne tout de suite le badge de la compétence aux élèves (Mon accès), même s\'il reste des cours à l\'horaire.</p></div>'; }
  function calCarte(){ const auj = iso(aujd()),   /* 4 déc. : même « aujourd'hui » que le reste (date simulée des tests) */ L = (D.calendrier || []).map((c, i) => [c, i]).filter(([c]) => (c.a || c.d) >= auj), fj = d => { const x = dt(d); return ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."][x.getDay()] + " " + x.getDate() + " " + MC[x.getMonth()]; };
    return '<div class="ad-carte hs-reg hs-etqs hs-calr"><h3>Calendrier scolaire</h3><div class="hs-call">' + (L.length ? L.map(([c, i]) => '<button type="button" data-calj="' + i + '"><b>' + fj(c.d) + (c.a && c.a > c.d ? ' au ' + fj(c.a) : '') + '</b><span>' + esc((c.nom || CAL_NOM[c.type]) + (c.type === "tempete" ? " · " + (Object.keys(c.rep || {}).length ? "reprise : " + Object.keys(c.rep).map(g => (D.groupes[g] || { nom:g }).nom + " le " + jrep(c.rep[g])).join(", ") : "reprise à confirmer") : "")) + ((c.sauf || []).length ? ' · sauf ' + esc(c.sauf.map(g => (D.groupes[g] || { nom:g }).nom).join(", ")) : '') + '</span></button>').join("") : '<p class="sous">Aucun congé, férié ou pédagogique à venir.</p>')
      + '<button type="button" class="hs-etn" data-a="calnv">' + SVG(ICO.nv) + 'Ajouter un jour ou une période</button></div><p class="sous">Congés, fériés et journées pédagogiques communs à tous les groupes (affichés dans l\'horaire de chacun).</p></div>'; }

  /* ---------- importer un horaire (Outlook .ics, Excel enregistré en .csv) : lu sur cet appareil, rien n'est envoyé (1er déc.) ----------
     Même lecture des titres que outils/horaire-outlook.py (analyser) : module + code « 307 538 » + « local R-xxxx » + prof reconnu par son nom complet; (notes), « examen ». */
  function analyser(titre){ let t = String(titre || "").trim(), note = null; const m = /\(([^)]*)\)/.exec(t);
    if (m){ note = m[1].trim(); t = (t.slice(0, m.index) + t.slice(m.index + m[0].length)).trim(); }
    const e = {}; if (note){ if (/examen/i.test(note)) e.et = ["examen"]; if (!/^examen$/i.test(note)) e.note = note; }
    const bas = sansAcc(t);
    if (bas.startsWith("plage verte")) return Object.assign(e, { type:"plage", module:"Plage verte" });
    if (bas.startsWith("conge") || bas.startsWith("ferie")) return Object.assign(e, { type:"conge", module:bas.startsWith("ferie") ? "Férié" : "Congé" });
    if (bas.startsWith("pedagogique")) return Object.assign(e, { type:"pedago", module:"Pédagogique" });
    if (bas === "libre") return Object.assign(e, { type:"libre", module:"Libre" });
    if (bas.startsWith("mathematique")) return Object.assign(e, { type:"autre", module:t });
    let prof = null; for (const k in D.profs){ const n = sansAcc(D.profs[k].complet || D.profs[k].nom), i = sansAcc(t).indexOf(n); if (n && i >= 0){ prof = k; t = (t.slice(0, i) + t.slice(i + n.length)).trim(); break; } }
    let r = /\blocal\s+(R-\d+)/i.exec(t), loc = null; if (r){ loc = r[1].toUpperCase(); t = (t.slice(0, r.index) + t.slice(r.index + r[0].length)).trim(); }
    let code = null; r = /\b(\d{3})\s?(\d{3})\b/.exec(t); if (r){ code = r[1] + " " + r[2]; t = (t.slice(0, r.index) + t.slice(r.index + r[0].length)).trim(); }
    Object.assign(e, { type:"cours", module:t.replace(/\s+/g, " ").trim().replace(/^[\s\-·]+|[\s\-·]+$/g, ""), prof }); if (code) e.code = code; if (loc) e.local = loc; return e; }
  const hhmm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  function lireIcs(txt){
    const L = txt.replace(/\r?\n[ \t]/g, "").split(/\r?\n/), ev = []; let cur = null;
    for (const l of L){ if (l === "BEGIN:VEVENT") cur = {}; else if (l === "END:VEVENT"){ if (cur) ev.push(cur); cur = null; }
      else if (cur){ const i = l.indexOf(":"); if (i < 0) continue; const k = l.slice(0, i), v = l.slice(i + 1), nom = k.split(";")[0].toUpperCase();
        if (nom === "EXDATE") (cur.ex = cur.ex || []).push(...v.split(",")); else if (!cur[nom]) cur[nom] = v; } }
    const quand = v => { const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d*(Z)?)?/.exec(v || ""); if (!m) return null; if (!m[4]) return { d:m[1] + "-" + m[2] + "-" + m[3], h:null };
      if (m[6]){ const x = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return { d:iso(x), h:hhmm(x) }; } return { d:m[1] + "-" + m[2] + "-" + m[3], h:m[4] + ":" + m[5] }; };
    const R = []; let saut = 0;
    ev.forEach(o => { const a = quand(o.DTSTART), b = quand(o.DTEND) || a; if (!a) { saut++; return; } const titre = String(o.SUMMARY || "").replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
      const de = a.h || "08:00", fin = b.h && b.d === a.d ? b.h : (a.h ? mh(hm(a.h) + 60) : "16:20"), ex = new Set((o.ex || []).map(x => (quand(x) || {}).d));
      let jours = [a.d];
      if (o.RRULE){ const P = Object.fromEntries(o.RRULE.split(";").map(x => x.split("="))), f = P.FREQ, n = +P.INTERVAL || 1, c = +P.COUNT || 0, u = P.UNTIL ? quand(P.UNTIL).d : iso(plus(dt(a.d), 366));
        if (f !== "WEEKLY" && f !== "DAILY") { saut++; return; }
        const BY = (P.BYDAY || "").split(",").filter(Boolean).map(x => ["SU", "MO", "TU", "WE", "TH", "FR", "SA"].indexOf(x.slice(-2))); jours = [];
        for (let x = dt(a.d), k = 0; iso(x) <= u && k < 800 && !(c && jours.length >= c); x = plus(x, 1), k++){
          const sem = Math.floor((lundi(x) - lundi(dt(a.d))) / (7 * 864e5)), ok = f === "DAILY" ? k % n === 0 : sem % n === 0 && (BY.length ? BY.includes(x.getDay()) : x.getDay() === dt(a.d).getDay());
          if (ok) jours.push(iso(x)); } }
      jours.filter(d => !ex.has(d)).forEach(d => { const x = dt(d); if (x.getDay() && x.getDay() !== 6) R.push({ d, de, a:fin > de ? fin : mh(hm(de) + 60), titre }); }); });
    return { R, saut }; }
  function lireCsv(txt){
    const t = txt.replace(/^\uFEFF/, ""), l0 = t.split(/\r?\n/)[0] || "", sep = [";", "\t", ","].sort((x, y) => l0.split(y).length - l0.split(x).length)[0];
    const rangs = []; let r = [], v = "", q = false;
    for (let i = 0; i < t.length; i++){ const c = t[i];
      if (q){ if (c === '"'){ if (t[i + 1] === '"'){ v += '"'; i++; } else q = false; } else v += c; continue; }
      if (c === '"') q = true; else if (c === sep){ r.push(v); v = ""; } else if (c === "\n" || c === "\r"){ if (c === "\r" && t[i + 1] === "\n") i++; r.push(v); rangs.push(r); r = []; v = ""; } else v += c; }
    if (v || r.length){ r.push(v); rangs.push(r); }
    const H = (rangs.shift() || []).map(x => sansAcc(x)), col = re => H.findIndex(x => re.test(x));
    const cT = col(/^(titre|objet|sujet|subject|cours|module|description)$/), cD = col(/^(date|jour|date de debut|start date)$/), cDe = col(/^(debut|heure de debut|start time|heure debut|de)$/), cA = col(/^(fin|heure de fin|end time|heure fin|a)$/), cG = col(/^groupe$/);
    if (cT < 0 || (cD < 0 && cDe < 0)) throw new Error("Colonnes introuvables : il faut au moins « Titre » (ou Objet) et « Date » (ou Date de début), « Début », « Fin ».");
    const date = s0 => { s0 = String(s0 || "").trim(); let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s0); if (m) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
      m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s0); if (m){ let j = +m[1], mo = +m[2]; if (mo > 12 && j <= 12) [j, mo] = [mo, j]; return m[3] + "-" + String(mo).padStart(2, "0") + "-" + String(j).padStart(2, "0"); } return null; };
    const heureDe = s0 => { const m = /(\d{1,2})\s*(?::|h)\s*(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?/i.exec(String(s0 || "")); if (!m) return null; let h = +m[1]; const ap = (m[3] || "").toLowerCase();
      if (ap.startsWith("p") && h < 12) h += 12; if (ap.startsWith("a") && h === 12) h = 0; return String(h).padStart(2, "0") + ":" + (m[2] || "00"); };
    const R = []; let saut = 0;
    rangs.forEach(x => { if (!x.some(y => String(y).trim())) return; const titre = String(x[cT] || "").trim(), brut = cD >= 0 ? x[cD] : x[cDe], d = date(brut);
      const de = heureDe(cDe >= 0 && cDe !== cD ? x[cDe] : String(brut).slice(10)) || "08:00", a = heureDe(cA >= 0 ? x[cA] : "") || mh(hm(de) + 180);
      if (!d || !titre) { saut++; return; } R.push({ d, de, a:a > de ? a : mh(hm(de) + 60), titre, g:cG >= 0 ? String(x[cG] || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase() : "" }); });
    return { R, saut }; }
  function importer(){ const i = document.createElement("input"); i.type = "file"; i.accept = ".ics,.csv,.txt,text/calendar,text/csv"; i.style.display = "none"; document.body.appendChild(i);
    i.onchange = async () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; if (f.size > 5e6) return toast("Fichier trop gros (plus de 5 Mo).");
      if (/\.xlsx?$/i.test(f.name)) return toast("Dans Excel : Fichier → Enregistrer sous → CSV, puis importe ce fichier.");
      let res; try { const txt = await f.text(); res = /BEGIN:VCALENDAR/.test(txt) ? lireIcs(txt) : lireCsv(txt); } catch(e){ return toast("Lecture impossible : " + e.message); }
      apercuImport(f.name, res); };
    i.click(); }
  function apercuImport(nom, res){ const R = res.R.map(r => Object.assign({ d:r.d, de:r.de, a:r.a, g:r.g }, analyser(r.titre))).filter(e => e.module), parG = R.some(e => e.g && D.groupes[e.g]);
    if (!R.length) return toast("Aucun cours lisible dans « " + nom + " ».");
    R.sort((x, y) => x.d.localeCompare(y.d) || x.de.localeCompare(y.de)); const d0 = R[0].d, d1 = R[R.length - 1].d, sansProf = R.filter(e => e.type === "cours" && !e.prof).length;
    tiroir("Importer « " + nom + " »", (z, fermer) => {
      z.innerHTML = '<p class="sous"><b>' + pl(R.length, "plage") + '</b> du ' + jl(d0) + ' au ' + jl(d1) + (res.saut ? ' · ' + res.saut + ' ignorée' + (res.saut > 1 ? 's' : '') + ' (répétition non prise en charge ou date illisible)' : '') + (sansProf ? ' · ' + sansProf + ' cours sans enseignant reconnu (Non assigné)' : '') + '. Lu sur cet appareil : rien n\'est envoyé.</p>'
        + '<label class="cl-chp"><span>Dans le groupe</span><select id="hiG">' + (parG ? '<option value="*">Selon la colonne « Groupe » du fichier</option>' : '') + Object.keys(D.groupes).sort().map(g => '<option value="' + esc(g) + '"' + (!parG && g === G ? ' selected' : '') + '>' + esc(D.groupes[g].nom + " · " + g) + '</option>').join("") + '</select></label>'
        + '<div class="cl-chp"><span>Cours déjà là</span><div class="hs-types"><label><input type="radio" name="hiM" value="a" checked><span>Garder (même jour et même heure : sauté)</span></label><label><input type="radio" name="hiM" value="r"><span>Remplacer les jours importés</span></label></div></div>'
        + '<div class="hs-ap">' + R.slice(0, 40).map(e => '<div><b>' + esc(e.d) + '</b><span>' + heure(e.de) + ' – ' + heure(e.a) + '</span><span>' + esc(e.module) + (e.code ? ' · ' + esc(e.code) : '') + (e.local ? ' · ' + esc(e.local) : '') + '</span><span>' + (e.type === "cours" ? (e.prof ? esc(D.profs[e.prof].nom) : '<em>Non assigné</em>') : esc(TYPES.find(t => t[0] === e.type)[1])) + '</span></div>').join("") + (R.length > 40 ? '<p class="sous">… et ' + (R.length - 40) + ' autres.</p>' : '') + '</div>'
        + '<div class="cl-pied"><span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Ajouter au brouillon</button></div>';
      z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = () => { const cible = z.querySelector("#hiG").value, rem = (z.querySelector("input[name=hiM]:checked") || {}).value === "r";
        avant(); let n = 0, saut = 0; const jours = {};
        R.forEach(e => { const g = cible === "*" ? (D.groupes[e.g] ? e.g : null) : cible; if (!g) { saut++; return; } (jours[g] = jours[g] || new Set()).add(e.d); });
        if (rem) for (const g in jours) D.horaire[g] = D.horaire[g].filter(x => !jours[g].has(x.d));
        R.forEach(e => { const g = cible === "*" ? (D.groupes[e.g] ? e.g : null) : cible; if (!g) return; const L = D.horaire[g];
          if (L.some(x => x.d === e.d && x.de === e.de)) { saut++; return; } const x = Object.assign({}, e); delete x.g; if (x.prof === null && x.type !== "cours") delete x.prof; if (x.de >= "17:00") x.soir = true; kDe(x); L.push(x); n++; });
        if (cible !== "*") { G = cible; BASE = lundi(dt(d0)); } fermer(); apres(pl(n, "plage importée", "plages importées") + (saut ? " · " + saut + " sautée" + (saut > 1 ? "s" : "") : "") + " : vérifie, puis « Publier »."); };
    }); }

  /* ---------- remplacement en un geste (1er déc.) : tous les cours d'un enseignant sur une période → le suppléant, étiquette « Suppléant »; Ctrl+Z annule ---------- */
  function remplacer(){ const P = Object.keys(D.profs), GS = Object.keys(D.groupes).sort(), opt = (k, sel) => '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(D.profs[k].complet || D.profs[k].nom) + '</option>';
    tiroir("Remplacer un enseignant", (z, fermer) => {
      z.innerHTML = '<div class="hs-l2"><label class="cl-chp"><span>Absent</span><select id="hrX">' + P.map(k => opt(k, P[0])).join("") + '</select></label><label class="cl-chp"><span>Remplacé par</span><select id="hrY">' + P.map(k => opt(k, P[1] || P[0])).join("") + '<option value="">Non assigné</option></select></label></div>'
        + '<div class="hs-l2"><label class="cl-chp"><span>Du</span><input type="date" id="hrD" value="' + iso(BASE) + '"></label><label class="cl-chp"><span>Au</span><input type="date" id="hrA" value="' + iso(plus(BASE, 4)) + '"></label></div>'
        + '<div class="cl-chp"><span>Groupes</span><div class="hs-jrs">' + GS.map(g => '<label><input type="checkbox" value="' + esc(g) + '" checked><span>' + esc(D.groupes[g].nom) + '</span></label>').join("") + '</div></div>'
        + '<p class="cl-err" hidden></p><div class="cl-pied"><span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Remplacer</button></div>';
      const q = s2 => z.querySelector(s2), err = m => { const p0 = q(".cl-err"); p0.textContent = m; p0.hidden = !m; };
      const vises = () => { const x = q("#hrX").value, d = q("#hrD").value, a = q("#hrA").value || d, gs = [...z.querySelectorAll(".hs-jrs input:checked")].map(i => i.value);
        return gs.flatMap(g => D.horaire[g].filter(e => e.type === "cours" && e.prof === x && e.d >= d && e.d <= a)); };
      const maj = () => { const n = vises().length; q("[data-ok]").textContent = "Remplacer (" + pl(n, "cours") + ")"; q("[data-ok]").disabled = !n; };
      z.querySelectorAll("select, input").forEach(i => i.oninput = i.onchange = maj); maj();
      q("[data-x]").onclick = fermer;
      q("[data-ok]").onclick = () => { const x = q("#hrX").value, y = q("#hrY").value || null; if (x === y) return err("Choisis un autre enseignant pour remplacer.");
        if (!q("#hrD").value || (q("#hrA").value && q("#hrA").value < q("#hrD").value)) return err("Vérifie les dates."); const L = vises(); if (!L.length) return;
        avant(); L.forEach(e => { e.prof = y; if (D.etiquettes.suppleant){ e.et = (e.et || []).filter(k => k !== "suppleant").concat("suppleant"); } });
        fermer(); apres(pl(L.length, "cours remplacé", "cours remplacés") + " : " + D.profs[x].nom + " → " + (y ? D.profs[y].nom : "Non assigné") + " (Ctrl+Z pour annuler)."); };
    }); }

  /* ---------- imprimer (1er déc.) : groupe ou enseignant, semaine ou mois; Lettre, version claire (@media print, css/admin-sec-horaire.css) ---------- */
  function imprimer(){ const P = Object.keys(D.profs);
    tiroir("Imprimer l'horaire", (z, fermer) => {
      z.innerHTML = '<div class="cl-chp"><span>Horaire de</span><div class="hs-types"><label><input type="radio" name="hpQ" value="g" checked><span>' + esc((D.groupes[G] || {}).nom || G) + '</span></label><label><input type="radio" name="hpQ" value="p"><span>Un enseignant</span></label></div></div>'
        + '<label class="cl-chp" id="hpPL" hidden><span>Enseignant</span><select id="hpP">' + P.map(k => '<option value="' + esc(k) + '">' + esc(D.profs[k].complet || D.profs[k].nom) + '</option>').join("") + '</select></label>'
        + '<div class="cl-chp"><span>Période</span><div class="hs-types"><label><input type="radio" name="hpT" value="s" checked><span>Cette semaine</span></label><label><input type="radio" name="hpT" value="m"><span>Ce mois</span></label></div></div>'
        + '<p class="sous">Format Lettre, à l\'horizontale. Dans la fenêtre d\'impression, choisis « Enregistrer en PDF » pour un fichier.</p>'
        + '<div class="cl-pied"><span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b" data-pdf>Envoyer en PDF</button><button type="button" class="cl-b prim" data-ok>Imprimer</button></div>';
      z.querySelectorAll("input[name=hpQ]").forEach(r => r.onchange = () => { z.querySelector("#hpPL").hidden = r.value !== "p" || !r.checked; });
      z.querySelector("[data-x]").onclick = fermer;
      z.querySelector("[data-ok]").onclick = () => { const qui = (z.querySelector("input[name=hpQ]:checked") || {}).value === "p" ? z.querySelector("#hpP").value : null, mois = (z.querySelector("input[name=hpT]:checked") || {}).value === "m";
        fermer(); setTimeout(() => imprimerFaire(qui, mois), 420); };
      /* 1er déc. : VRAI PDF (js/horaire-pdf.js), version « à partager » (sans notes ni étiquettes réservées aux enseignants) */
      z.querySelector("[data-pdf]").onclick = async () => { const qui = (z.querySelector("input[name=hpQ]:checked") || {}).value === "p" ? z.querySelector("#hpP").value : null, mois = (z.querySelector("input[name=hpT]:checked") || {}).value === "m";
        try { await chargerPdf(); const o = pdfDonnees(qui, mois), u = mpHorairePdf.faire(o); window.__hsPdf = u; const r = await mpHorairePdf.envoyer(u, mpHorairePdf.nomFichier(o.base, o.debut), o.titre); if (r !== "annule"){ fermer(); toast(r === "partage" ? "PDF envoyé." : "PDF téléchargé : " + mpHorairePdf.nomFichier(o.base, o.debut)); } }
        catch(e){ toast("PDF impossible : " + e.message); } };
    }); }
  const chargerPdf = () => window.mpHorairePdf ? Promise.resolve() : new Promise((ok, ko) => { const s2 = document.createElement("script"); s2.src = "js/horaire-pdf.js?v=2"; s2.onload = ok; s2.onerror = () => ko(new Error("réseau")); document.head.appendChild(s2); });
  function pdfDonnees(qui, mois){
    const mi = plus(BASE, 2), d0 = mois ? new Date(mi.getFullYear(), mi.getMonth(), 1, 12) : BASE, d1 = mois ? new Date(mi.getFullYear(), mi.getMonth() + 1, 0, 12) : plus(BASE, 4), D0 = iso(lundi(d0)), D1 = iso(plus(d1, 6));
    const E = [], vu = new Set(), vis = e => (e.et || []).filter(k => D.etiquettes[k] && D.etiquettes[k].el === true && k !== "annule").map(k => D.etiquettes[k].nom), vis2 = e => { const n = vis(e); return n.length && e.etx ? n.concat(e.etx) : n; };
    const GS = qui ? Object.keys(D.horaire).filter(g => D.horaire[g].some(e => e.prof === qui && e.d >= D0 && e.d <= D1)) : [G];
    GS.forEach(g => D.horaire[g].concat(calDeploie(g)).forEach(e => { if (e.d < D0 || e.d > D1 || e.type === "libre") return; const off = e.type === "conge" || e.type === "pedago";
      if (qui && !off && !(e.type === "cours" && e.prof === qui)) return; if (off || e.type === "plage"){ const k = e.d + e.type + e.de; if (vu.has(k)) return; vu.add(k); }
      const p = e.prof && D.profs[e.prof];
      E.push({ d:e.d, de:e.de, a:e.a, module:e.module, local:e.local || "", qui:qui ? D.groupes[g].nom : (p ? p.nom : (e.type === "cours" ? "Non assigné" : "")), c:p ? couleur(e.prof) : e.type === "plage" ? "#2e9e5b" : null, etqs:vis2(e), annule:(e.et || []).includes("annule"), off }); }));
    const MO = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    return { titre:qui ? "Horaire de " + D.profs[qui].nom : "Horaire · " + D.groupes[G].nom + " (" + G + ")", sous:mois ? MO[d0.getMonth()].replace(/^./, c => c.toUpperCase()) + " " + d0.getFullYear() : "Semaine du " + jl(iso(d0)), mois, debut:iso(d0), E, base:qui ? D.profs[qui].nom : D.groupes[G].nom }; }
  function pourImpression(qui){   /* [groupe, entrée] du groupe choisi, ou de l'enseignant dans tous les groupes (+ calendrier de ses groupes) */
    if (!qui) return liste().map(e => [G, e]).concat(Object.keys(D.groupes).length ? [] : []);
    const R = []; for (const g in D.horaire) D.horaire[g].forEach(e => { if (e.prof === qui) R.push([g, e]); });
    return R; }
  function imprimerFaire(qui, mois){
    const dj = iso(BASE), mi = plus(BASE, 2), x0 = mois ? new Date(mi.getFullYear(), mi.getMonth(), 1, 12) : BASE, x1 = mois ? new Date(mi.getFullYear(), mi.getMonth() + 1, 0, 12) : plus(BASE, 4);   /* mois = celui du mercredi de la semaine affichée */
    const E = pourImpression(qui), gsCal = qui ? [...new Set(E.map(x => x[0]))] : [G];
    const du = d => E.filter(([, e]) => e.d === d).concat(gsCal.length ? calPour(gsCal[0], d).map(e => [gsCal[0], e]) : []).sort((a, b) => a[1].de.localeCompare(b[1].de));
    const ligne = ([g, e]) => { const ET = (e.et || []).filter(k => D.etiquettes[k]), an = ET.includes("annule"), p = e.prof && D.profs[e.prof];
      return '<div class="hp-c' + (an ? ' an' : '') + (e._cal != null || e.type === "conge" || e.type === "pedago" ? ' off' : '') + '"' + (p ? ' style="border-left-color:' + couleur(e.prof) + '"' : '') + '><b>' + esc(e.module) + '</b><span>' + heure(e.de) + ' – ' + heure(e.a) + '</span>'
        + ([e.code, e.local].filter(Boolean).length ? '<span>' + esc([e.code, e.local].filter(Boolean).join(" · ")) + '</span>' : '')
        + (e.type === "cours" ? '<span>' + (qui ? esc(D.groupes[g].nom) : p ? esc(p.nom) : 'Non assigné') + '</span>' : '')
        + (ET.length ? '<span class="hp-et">' + ET.map(k => esc(D.etiquettes[k].nom)).join(" · ") + (e.etx ? ' — ' + esc(String(e.etx).replace(/\*\*|==|\[\/?(?:rouge|bleu|vert|orange|fjaune|fvert|frose|fbleu)\]/g, "")) : '') + '</span>' : '') + '</div>'; };
    let h = '<h1>Horaire · ' + esc(qui ? D.profs[qui].complet || D.profs[qui].nom : (D.groupes[G].nom + " (" + G + ")")) + '</h1><p class="hp-s">' + (mois ? ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][x0.getMonth()] + " " + x0.getFullYear() : "Semaine du " + jl(dj)) + ' · imprimé le ' + jl(iso(new Date())) + '</p>';
    if (!mois){ const J = [0, 1, 2, 3, 4].map(i => iso(plus(BASE, i))), soir = J.some(d => du(d).some(([, e]) => caseDe(e) === "soir"));
      h += '<table class="hp-t"><thead><tr><th></th>' + J.map((d, i) => '<th>' + JC[i] + ' ' + dt(d).getDate() + ' ' + MC[dt(d).getMonth()] + '</th>').join("") + '</tr></thead><tbody>'
        + ["am", "pm"].concat(soir ? ["soir"] : []).map(pp => '<tr><th>' + NOMP[pp] + '</th>' + J.map(d => '<td>' + du(d).filter(([, e]) => caseDe(e) === pp).map(ligne).join("") + '</td>').join("") + '</tr>').join("") + '</tbody></table>'; }
    else { let w = lundi(x0); h += '<table class="hp-t hp-m"><thead><tr>' + JC.map(j => '<th>' + j + '</th>').join("") + '</tr></thead><tbody>';
      while (w <= x1){ h += '<tr>' + [0, 1, 2, 3, 4].map(i => { const d = iso(plus(w, i)), hors = dt(d).getMonth() !== x0.getMonth(); return '<td' + (hors ? ' class="hors"' : '') + '><i>' + dt(d).getDate() + '</i>' + (hors ? '' : du(d).map(ligne).join("")) + '</td>'; }).join("") + '</tr>'; w = plus(w, 7); }
      h += '</tbody></table>'; }
    let el = document.getElementById("hsPrint"); if (el) el.remove(); el = document.createElement("div"); el.id = "hsPrint"; el.innerHTML = h; document.body.appendChild(el);
    document.documentElement.classList.add("hs-imprime"); const fin = () => { document.documentElement.classList.remove("hs-imprime"); removeEventListener("afterprint", fin); }; addEventListener("afterprint", fin);
    try { window.print(); } catch(e){} setTimeout(fin, 60000); }

  /* ---------- versions publiées (1er déc.) : commits GitHub de horaires/groupes.chiffre.json → brouillon (rien en ligne avant « Publier ») ---------- */
  const DEPOT = "cfppaplc/bibliotheque";
  const gh = (u, raw) => { let j = ""; try { j = localStorage.getItem("ghJeton") || ""; } catch(e){} return fetch("https://api.github.com/repos/" + DEPOT + u, { cache:"no-store", headers:Object.assign({ Accept:raw ? "application/vnd.github.raw" : "application/vnd.github+json" }, j ? { Authorization:"Bearer " + j } : {}) }); };
  function versions(){
    tiroir("Versions publiées", async (z, fermer) => {
      z.innerHTML = '<p class="sous">Les versions de l\'horaire déjà mises en ligne. Charger une version la met dans le brouillon : rien ne change en ligne avant « Publier » (Ctrl+Z pour revenir).</p><div class="hs-vers"><p class="sous">Chargement…</p></div><div class="cl-pied"><span class="hs-esp"></span><button type="button" class="cl-b" data-x>Fermer</button></div>';
      z.querySelector("[data-x]").onclick = fermer; const V = z.querySelector(".hs-vers");
      let L; try { const r = await gh("/commits?path=" + encodeURIComponent(F_ENS) + "&per_page=20"); if (!r.ok) throw new Error("GitHub " + r.status); L = await r.json(); } catch(e){ V.innerHTML = '<p class="cl-err">Liste impossible : ' + esc(e.message) + '.</p>'; return; }
      if (!Array.isArray(L) || !L.length){ V.innerHTML = '<p class="sous">Aucune version trouvée.</p>'; return; }
      V.innerHTML = L.map((c, i) => { const q = new Date((c.commit && (c.commit.committer || c.commit.author) || {}).date || 0);
        return '<div class="hs-ver"><span><b>' + q.toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }) + ' · ' + q.getHours() + ' h ' + String(q.getMinutes()).padStart(2, "0") + (i === 0 ? ' <em>en ligne</em>' : '') + '</b><small>' + esc(String((c.commit || {}).message || "").split("\n")[0].slice(0, 90)) + '</small></span>'
          + (i === 0 ? '' : '<button type="button" class="cl-b" data-sha="' + esc(c.sha) + '">Charger</button>') + '</div>'; }).join("");
      V.querySelectorAll("[data-sha]").forEach(b => b.onclick = () => confirmer(b, "Remplacer le brouillon ?", async () => { b.disabled = true; b.textContent = "Ouverture…";
        try { const r = await gh("/contents/" + F_ENS + "?ref=" + encodeURIComponent(b.dataset.sha), true); if (!r.ok) throw new Error("GitHub " + r.status);
          const H = await cx().ouvrirProtege(await r.json()); avant(); const g0 = G; D = normaliser(H); if (!D.groupes[g0]) G = Object.keys(D.groupes).sort()[0] || ""; SEL.clear(); fermer(); apres("Version chargée dans le brouillon : touche « Publier » pour la remettre en ligne (Ctrl+Z pour revenir).");
        } catch(e){ b.disabled = false; b.textContent = "Charger"; delete b.dataset.sur; toast("Version impossible à ouvrir : " + e.message); } })); }); }

  /* ---------- annuler / rétablir ---------- */
  function avant(){ UNDO.push(JSON.stringify(D)); if (UNDO.length > 80) UNDO.shift(); REDO = []; }
  function apres(msg){ for (const g in D.horaire) trier(D.horaire[g]); marquer(); dessiner(); if (msg) toast(msg); }
  function annuler(r){ const A = r ? REDO : UNDO, B = r ? UNDO : REDO; if (!A.length) return; B.push(JSON.stringify(D)); D = JSON.parse(A.pop()); if (!D.groupes[G]) G = Object.keys(D.groupes)[0] || "";
    SEL.clear(); marquer(); dessiner(); toast(r ? "Rétabli." : "Annulé."); }

  /* ---------- outils d'affichage ---------- */
  const racine = () => document.getElementById("accesBox") || document.body;
  function toast(t){ const r = racine(); let d = r.querySelector(":scope>.cl-toast"); if (!d){ d = document.createElement("div"); d.className = "cl-toast"; d.setAttribute("role", "status"); r.appendChild(d); }
    d.textContent = t; d.classList.remove("on"); void d.offsetWidth; d.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => d.classList.remove("on"), 3600); }
  const PROFS = () => (D ? D.profs : PROFS_DEF);
  function couleur(k){ const R = regl(), c = R && R.horaireCouleurs && R.horaireCouleurs[k]; return /^#[0-9a-f]{6}$/i.test(c || "") ? c : (PROFS()[k] && PROFS()[k].couleur) || "#5b8def"; }
  const plageDe = e => e.de < "12:00" ? (e.a >= "15:00" ? "jour" : "am") : e.de < "17:00" ? "pm" : "soir";
  const caseDe = e => { const p = plageDe(e); return p === "jour" ? "am" : p; };
  const liste = () => D.horaire[G] || (D.horaire[G] = []);
  const parK = k => liste().find(e => e._k === +k);
  function conflit(e){ if (e.type !== "cours" || !e.prof) return null;
    for (const g in D.horaire) { if (g === G) continue; if (D.horaire[g].some(x => x.d === e.d && x.type === "cours" && x.prof === e.prof && x.de < e.a && e.de < x.a)) return D.groupes[g].nom; } return null; }
  function tiroir(titre, remplir){ const B = racine(); B.querySelectorAll(":scope>.ad-voile,:scope>.ad-tiroir").forEach(e => e.remove());
    B.insertAdjacentHTML("beforeend", '<div class="ad-voile"></div><aside class="ad-tiroir cl-tir hs-tir" role="dialog" aria-label="' + esc(titre) + '"><div class="ad-th"><h2>' + esc(titre) + '</h2><button type="button" class="ad-tf" aria-label="Fermer">' + SVG(ICO.x) + '</button></div><div class="ad-tl"></div></aside>');
    const v = B.querySelector(":scope>.ad-voile"), t = B.querySelector(":scope>.ad-tiroir");
    const fermer = () => { if (!t.isConnected || t.dataset.ferme) return; t.dataset.ferme = "1"; v.classList.remove("on"); t.classList.remove("on"); setTimeout(() => { v.remove(); t.remove(); }, 400); removeEventListener("keydown", ech, true); };
    const ech = e => { if (e.key === "Escape"){ e.stopPropagation(); fermer(); } }; addEventListener("keydown", ech, true);
    v.onclick = fermer; t.querySelector(".ad-tf").onclick = fermer; remplir(t.querySelector(".ad-tl"), fermer);
    requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add("on"); t.classList.add("on"); const i = t.querySelector("input,select"); if (i && !matchMedia("(pointer:coarse)").matches) i.focus(); }));
    return fermer; }
  const confirmer = (b, t, f) => { if (!b.dataset.sur){ b.dataset.sur = "1"; b.dataset.av = b.innerHTML; b.classList.add("cl-rouge"); b.textContent = t; setTimeout(() => { if (b.isConnected && b.dataset.sur){ delete b.dataset.sur; b.innerHTML = b.dataset.av; b.classList.remove("cl-rouge"); } }, 5000); return; } f(); };

  /* 1er déc. (Jeremy : « dès que je crée un groupe, il devrait apparaître un horaire vide ») :
     chaque groupe de la Gestion de classe (les miens, pas ceux d'un collègue qui me les partage) a son horaire, vide au départ */
  const codeG = g => String(g || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  function ajouterGroupe(g){ const c = codeG(g); if (!c || !D || D.groupes[c]) return false; D.groupes[c] = { nom:c }; D.horaire[c] = D.horaire[c] || []; return true; }
  let ECL = null;
  async function groupesClasse(){ const CL = window.CLASSE; if (!CL || !D) return;
    try { await Promise.race([CL.pret(), new Promise(r => setTimeout(r, 8000))]); (await CL.groupes()).forEach(x => { if (x && x.g && x.g !== "À classer" && !x.hote) ajouterGroupe(x.g); }); } catch(e){}
    if (!ECL && CL.surChangement) ECL = CL.surChangement(ev => { if (ev && ev.g && /^(creer|renommer)$/.test(ev.quoi || "") && ajouterGroupe(ev.g) && Z && Z.isConnected) dessiner(); }); }
  /* ---------- vue ---------- */
  /* chargement du brouillon (aussi sans dessiner : acces.js l'appelle à « Publier » quand des comptes d'enseignants ont changé) */
  let CHARGE = null;
  function charger(){ if (D) return Promise.resolve(true); if (CHARGE) return CHARGE;
    CHARGE = (async () => { ETAT = "charge";
      let H = null; ERR = ""; try { H = await ACCES.lireProtege(F_ENS); } catch(e){ if (!/introuvable/.test(e.message)) { ERR = e.message.replace(/^./, c => c.toUpperCase()); } }
      if (ERR) { ETAT = ""; return false; }
      try { const P = await fetch(F_ENS + "?t=" + Date.now(), { cache:"no-store" }).then(r => r.ok ? r.json() : null); CLES0 = P && P.cles ? Object.keys(P.cles).sort().join() : null; } catch(e){ CLES0 = null; }
      if (!PUBL) try { PUBL = await fetch("horaires/eleves.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : {}); } catch(e){ PUBL = {}; }   /* 2 déc. : sansCompetences() */
      D = normaliser(H); await groupesClasse(); B0 = signature(); G = Object.keys(D.groupes).sort()[0] || ""; ETAT = "";
      try { G = (sessionStorage.getItem("hsGroupe") && D.groupes[sessionStorage.getItem("hsGroupe")]) ? sessionStorage.getItem("hsGroupe") : G; } catch(e){}
      try { cx().horaire({ n:nChang, prep:preparer, fait }); } catch(e){} setTimeout(verifierSansEcole, 3000); return true; })().finally(() => { CHARGE = null; });
    return CHARGE; }
  async function vue(z){
    Z = z; z.classList.add("hs-z");
    if (!D) { z.innerHTML = '<p class="cl-vide">Chargement de l\'horaire…</p>'; await charger(); if (Z !== z) return; }
    if (!D) return ERR ? dessinerErr() : undefined;
    dessiner(true); }
  /* horaire illisible sur cet appareil (pas de clé) : message + réglages quand même */
  function dessinerErr(){ if (!Z || !Z.isConnected) return;
    Z.innerHTML = '<div class="hs"><div class="ad-carte hs-err"><h3>L\'horaire n\'a pas pu s\'ouvrir</h3><p class="sous">' + esc(ERR) + '. Il faut être connecté comme administrateur, avec une clé de l\'horaire (horaires/groupes.chiffre.json).</p></div>' + reglages() + '</div>';
    lier(); }
  function dessiner(neuf){
    if (!Z || !Z.isConnected || !D) return;
    const GS = Object.keys(D.groupes).sort(), d0 = BASE, d4 = plus(d0, 4);
    const etiq = d0.getMonth() === d4.getMonth() ? d0.getDate() + " au " + d4.getDate() + " " + MC[d4.getMonth()] : d0.getDate() + " " + MC[d0.getMonth()] + " au " + d4.getDate() + " " + MC[d4.getMonth()];
    Z.innerHTML = '<div class="hs' + (neuf && !leger() ? ' hs-entre' : '') + '">'
      + '<div class="hs-tete"><div class="hs-grp"><span class="cl-etq">Groupe</span>'
      + (GS.length ? '<div class="hs-seg" role="tablist" aria-label="Groupe">' + GS.map(g => '<button type="button" role="tab" data-g="' + esc(g) + '" aria-selected="' + (g === G) + '"' + (g === G ? ' class="on"' : '') + '>' + esc(D.groupes[g].nom) + '<i>' + esc(g) + '</i></button>').join("") + '</div>'
        + '<select class="hs-sel" aria-label="Groupe">' + GS.map(g => '<option value="' + esc(g) + '"' + (g === G ? ' selected' : '') + '>' + esc(D.groupes[g].nom + " · " + g) + '</option>').join("") + '</select>' : '<span class="sous">Aucun groupe pour l\'instant.</span>')
      + '</div><button type="button" class="cl-b hs-nv" data-a="nvg">' + SVG(ICO.nv) + '<span>Nouveau groupe</span></button></div>'
      + (BAN ? '<div class="cl-ban ' + BAN.c + '" role="status"><span>' + esc(BAN.t) + '</span><button type="button" class="cl-b" data-a="ban">OK</button></div>' : '')
      + (G ? '<div class="ad-carte hs-cal"><div class="hs-bar"><div class="hs-nav"><button type="button" class="hs-ic" data-a="prec" aria-label="Semaine précédente">' + SVG(ICO.g) + '</button>'
        + '<label class="hs-et"><b>' + etiq + ' ' + d4.getFullYear() + '</b><span>Choisir une date</span><input type="date" data-a="date" aria-label="Aller à une date" value="' + iso(d0) + '"></label>'
        + '<button type="button" class="hs-ic" data-a="suiv" aria-label="Semaine suivante">' + SVG(ICO.d) + '</button><button type="button" class="cl-b hs-auj" data-a="auj">Aujourd\'hui</button></div>'
        + '<div class="hs-act"><button type="button" class="hs-ic" data-a="annuler" aria-label="Annuler (Ctrl+Z)" title="Annuler (Ctrl+Z)"' + (UNDO.length ? '' : ' disabled') + '>' + SVG(ICO.an) + '</button>'
        + '<button type="button" class="hs-ic" data-a="retablir" aria-label="Rétablir (Ctrl+Maj+Z)" title="Rétablir (Ctrl+Maj+Z)"' + (REDO.length ? '' : ' disabled') + '>' + SVG(ICO.re) + '</button>'
        + '<button type="button" class="cl-b" data-a="semaine" aria-haspopup="menu">' + SVG(ICO.sem) + '<span>Semaine</span></button>' + (() => { const n = nChang(); return '<button type="button" class="cl-b hs-enrb' + (n || ENR ? ' on' : '') + '" data-a="enreg" title="' + (n ? 'Les élèves et les enseignants le voient tout de suite, sans publier' : 'L\'horaire en ligne est à jour') + '"' + (ENR || !n ? ' disabled' : '') + '>' + (ENR ? 'Enregistrement…' : n ? 'Enregistrer <i>' + n + '</i>' : 'Enregistré') + '</button>'; })() + '</div></div>'
        + semaine() + '<p class="hs-aide">Touche une case pour ajouter un cours, un cours pour le modifier. Glisse un cours pour le déplacer (Maj ou Alt en lâchant : le copier; au doigt : appui long). Tire le bas d\'un cours pour changer sa fin. Ctrl+C, Ctrl+V, Suppr, Ctrl+Z.</p></div>' : '')
      + reglages() + '</div>';
    lier(); }
  function semaine(){
    const jours = [0, 1, 2, 3, 4].map(i => iso(plus(BASE, i))), auj = iso(new Date()), L = liste();
    return '<div class="hs-sem">' + jours.map((d, i) => { const E = L.filter(e => e.d === d).concat(calPour(G, d)), off = E.find(e => (e.type === "conge" || e.type === "pedago") && plageDe(e) === "jour"), x = dt(d);
      return '<div class="hs-j' + (d === auj ? ' auj' : '') + (off ? ' off' : '') + '" data-d="' + d + '"><div class="hs-jt"><b>' + JC[i] + '</b><span>' + x.getDate() + ' ' + MC[x.getMonth()] + '</span></div>'
        + ["am", "pm", "soir"].map(p => { const C = E.filter(e => caseDe(e) === p);
          return '<div class="hs-case' + (p === "soir" ? ' soir' : '') + (C.length ? '' : ' vide') + (CIBLE && CIBLE.d === d && CIBLE.p === p ? ' act' : '') + '" data-d="' + d + '" data-p="' + p + '" tabindex="0" role="button" aria-label="' + JL[i] + ' ' + x.getDate() + ', ' + NOMP[p] + (C.length ? '' : ' : ajouter un cours') + '"><span class="hs-pl">' + NOMP[p] + '</span>'
            + C.map(carte).join("") + '<span class="hs-plus" aria-hidden="true">' + SVG(ICO.nv) + '</span></div>'; }).join("") + '</div>'; }).join("") + '</div>'; }
  function carte(e){ if (e._cal != null) return '<div class="hs-c t-' + e.type + ' hs-calc" data-cal="' + e._cal + '" tabindex="0" role="button" aria-label="' + esc(e.module) + ', calendrier scolaire"><b>' + esc(e.module) + '</b><span>Calendrier scolaire</span></div>';
    const p = e.prof && D.profs[e.prof], c = p ? couleur(e.prof) : "", cf = conflit(e), l2 = [e.code, e.local].filter(Boolean).join(" · ");
    const ET = (e.et || []).filter(k => D.etiquettes[k]);
    return '<div class="hs-c t-' + e.type + (e.type === "cours" && !p ? ' na' : '') + (ET.includes("annule") ? ' annule' : '') + (SEL.has(e._k) ? ' sel' : '') + (cf ? ' conf' : '') + '" data-k="' + e._k + '" tabindex="0" role="button" aria-label="' + esc(e.module + ", " + heure(e.de) + " à " + heure(e.a)) + '"' + (p ? ' style="--p:' + c + ';--pa:' + c + '2e"' : '') + '>'
      + '<b>' + esc(e.module) + '</b>' + (ET.length || e.etx ? '<span class="hs-et">' + ET.map(k => '<i style="--e:' + D.etiquettes[k].c + '">' + esc(D.etiquettes[k].nom) + '</i>').join("") + (e.etx ? '<em>' + esc(e.etx).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/==(.+?)==/g, "<mark>$1</mark>").replace(/\[(rouge|bleu|vert|orange)\](.+?)\[\/\1\]/g, '<span class="etx-$1">$2</span>').replace(/\[(fjaune|fvert|frose|fbleu)\](.+?)\[\/\1\]/g, '<mark class="etx-$1">$2</mark>') + '</em>' : '') + '</span>' : '') + '<span class="hs-h">' + heure(e.de) + ' – ' + heure(e.a) + (plageDe(e) === "jour" ? ' · journée' : '') + '</span>'
      + (l2 ? '<span>' + esc(l2) + '</span>' : '') + (e.type === "cours" ? '<span class="hs-pr"><i></i>' + (p ? esc(p.nom) : 'Non assigné') + '</span>' : '')
      + (e.note ? '<span class="hs-n">' + esc(e.note) + '</span>' : '') + (cf ? '<span class="hs-cf">Aussi en ' + esc(cf) + ' à cette heure</span>' : '')
      + '<i class="hs-poig" data-fin="' + e._k + '" aria-hidden="true"></i></div>'; }
  /* 1er déc. (Jeremy : « lier un nom de l'horaire à un compte ») : chaque enseignant de l'horaire → son compte Métier+
     (reçoit l'horaire chiffré et les avis selon l'horaire). Automatique = même identifiant connu ou même nom complet. */
  /* 4 déc. (Jeremy : « améliore l'onglet horaire de l'admin, les cases en bas de la grille ») : une seule carte « Enseignants »
     (couleur + compte sur la même ligne), les cartes larges d'abord (heures, calendrier, étiquettes), cartes non étirées, outils regroupés. */
  function comptesSel(k, C, ens){ const p = D.profs[k], v = p.compte || "", sv = p.compte; delete p.compte; const a = compteProf(k, C); if (sv) p.compte = sv;
    return '<select data-hcpt="' + esc(k) + '" aria-label="Compte de ' + esc(p.complet || p.nom) + '"><option value=""' + (v ? '' : ' selected') + '>Automatique · ' + esc(a ? (C[a].nom || a) : "aucun compte") + '</option>'
      + ens.map(i => '<option value="' + esc(i) + '"' + (v === i ? ' selected' : '') + '>' + esc(C[i].nom || i) + '</option>').join("")
      + '<option value="-"' + (v === "-" ? ' selected' : '') + '>Aucun compte</option></select>'; }
  function ensCarte(C, R){ const P = PROFS(), ens = Object.keys(C).filter(i => C[i] && !C[i].eleve && C[i].pub && i !== "claude.assistant").sort((x, y) => String(C[x].nom || x).localeCompare(String(C[y].nom || y), "fr"));
    const K = Object.keys(P).sort((x, y) => String(P[x].nom).localeCompare(String(P[y].nom), "fr"));
    return '<div class="ad-carte hs-reg hs-ens"><h3>Enseignants</h3>' + (D ? '<div class="hs-eh"><span>Couleur</span><span>Nom dans l\'horaire</span><span>Compte Métier+</span></div>' : '')
      + K.map(k => '<div class="hs-el"><label class="hs-col"><input type="color" value="' + couleur(k) + '" data-hc="' + esc(k) + '" aria-label="Couleur de ' + esc(P[k].nom) + '"></label>'
        + '<b>' + esc(P[k].complet || P[k].nom) + '</b>' + (D && D.profs[k] ? comptesSel(k, C, ens) : '<span></span>') + '</div>').join("")
      + '<div class="hs-ep">' + (R.horaireCouleurs ? '<button type="button" class="cl-b" data-a="hcraz">Couleurs par défaut</button>' : '')
      + '<p class="sous">Pas de mauve : il est réservé aux évaluations.' + (D ? ' Le compte lié reçoit l\'horaire et les avis de ses cours; un nouveau compte du même nom est relié tout seul. Change un lien, puis « Publier ».' : '') + '</p></div></div>'; }
  function reglages(){
    const R = regl() || {}, C = (cx() && cx().brouillon && cx().brouillon()) ? cx().brouillon().comptes : ((ACCES.data && ACCES.data.comptes) || {});
    const GR = D ? D.groupes : Object.fromEntries(Object.entries((PUBL && PUBL.groupes) || {}).map(([g, o]) => [g, { nom:o.nom }]));
    const rel = Object.keys(GR).sort().map(g => GR[g].nom + " : " + (comptesEleves(g, C, R).join(", ") || "aucun compte de groupe")).join(" · ");
    const seg = (a, on, t) => '<button type="button" class="abtn' + (on ? ' prim' : '') + '" data-a="' + a + '"' + (t ? ' disabled' : '') + '>';
    return '<div class="hs-regs">'
      + (D && G ? heuresCarte() : '') + (D ? calCarte() : '')
      + (D ? '<div class="ad-carte hs-reg hs-etqs"><h3>Étiquettes</h3><div class="hs-etl">' + Object.keys(D.etiquettes).map(k => { const t = D.etiquettes[k];
          return '<button type="button" data-etq="' + esc(k) + '" style="--e:' + esc(t.c) + '"><i></i>' + esc(t.nom) + (t.el ? '' : SVG(ICO.oeil)) + '</button>'; }).join("")
        + '<button type="button" class="hs-etn" data-a="etqnv">' + SVG(ICO.nv) + 'Nouvelle étiquette</button></div><p class="sous">Touche une étiquette pour la renommer, changer sa couleur ou l\'effacer. Œil barré : enseignants seulement (jamais dans l\'horaire des élèves).</p></div>' : '')
      + ensCarte(C, R)
      + '<div class="hs-col2"><div class="ad-carte hs-reg"><h3>Qui voit quoi</h3><p class="sous hs-maj">' + (PUBL && PUBL.maj ? "Horaire en ligne : mis à jour le " + jl(PUBL.maj) + "." : "…") + '</p>'
      + '<div class="hs-r"><span>Avis au prof selon l\'horaire</span><div class="as-seg">' + seg("ha1", HA.etat ? HA.etat.actif !== false : false, !HA.etat) + 'Activé</button>' + seg("ha0", HA.etat ? HA.etat.actif === false : false, !HA.etat) + 'Désactivé</button></div></div>'
      + '<p class="sous" id="haTxt">' + esc(haTexte()) + '</p>'
      + '<div class="hs-r"><span>Les élèves voient l\'horaire de leur groupe</span><div class="as-seg">' + seg("hel1", R.horaireEleves !== false) + 'Activé</button>' + seg("hel0", R.horaireEleves === false) + 'Désactivé</button></div></div>'
      + '<p class="sous">Groupes reliés — ' + esc(rel || "aucun groupe") + '. Les élèves voient leur groupe seulement, sans les notes des enseignants.</p></div>'
      + '<div class="ad-carte hs-reg hs-outils"><h3>Outils</h3>'
      + (D ? '<button type="button" class="hs-out" data-a="versions">' + SVG(ICO.an) + '<span><b>Versions publiées</b><small>Revenir à un horaire déjà mis en ligne (il revient dans le brouillon).</small></span></button>' : '')
      + '<button type="button" class="hs-out" data-a="planif">' + SVG(ICO.pl) + '<span><b>Planification de la tâche</b><small>Répartir les heures des modules et des enseignants sur l\'année (nouvel onglet).</small></span></button></div></div></div>'; }

  /* ---------- événements ---------- */
  function lier(){
    const q = s => Z.querySelector(s);
    Z.querySelectorAll(".hs-seg [data-g]").forEach(b => b.onclick = () => choisir(b.dataset.g));
    if (q(".hs-sel")) q(".hs-sel").onchange = e => choisir(e.target.value);
    const ACT = { enreg:enregistrer, nvg:nouveauGroupe, ban:() => { BAN = null; dessiner(); }, prec:() => { BASE = plus(BASE, -7); dessiner(); }, suiv:() => { BASE = plus(BASE, 7); dessiner(); },
      auj:() => { BASE = lundi(new Date()); dessiner(); }, annuler:() => annuler(false), retablir:() => annuler(true),
      hcraz:() => { const R = regl(); if (R){ delete R.horaireCouleurs; marquer(); redess(); } }, planif:() => window.open("horaire.html", "_blank", "noopener"),
      hel1:() => { const R = regl(); if (R){ delete R.horaireEleves; marquer(); redess(); } }, hel0:() => { const R = regl(); if (R){ R.horaireEleves = false; marquer(); redess(); } },
      ha1:() => avis(true), ha0:() => avis(false), etqnv:() => etiquette(null), calnv:() => calJour(null), versions };
    Z.querySelectorAll("[data-calj]").forEach(b => b.onclick = () => calJour(+b.dataset.calj));
    Z.querySelectorAll("[data-hp]").forEach(i => i.onchange = () => { const v = Math.max(0, Math.min(2000, Math.round(+i.value || 0))); avant(); D.heures[G] = D.heures[G] || {};
      if (v) D.heures[G][i.dataset.hp] = v; else delete D.heures[G][i.dataset.hp]; if (!Object.keys(D.heures[G]).length) delete D.heures[G]; apres(); });
    Z.querySelectorAll("[data-hfin]").forEach(b => b.onclick = () => { const k = b.dataset.hfin; avant(); D.fini = D.fini || {}; D.fini[G] = D.fini[G] || {};
      if (D.fini[G][k]) delete D.fini[G][k]; else D.fini[G][k] = iso(aujd()); if (!Object.keys(D.fini[G]).length) delete D.fini[G]; apres(); });   /* 2 déc. */
    Z.querySelectorAll("[data-etq]").forEach(b => b.onclick = () => etiquette(b.dataset.etq));
    Z.querySelectorAll("[data-a]").forEach(b => { const a = b.dataset.a;
      if (a === "date") b.onchange = () => { if (b.value){ BASE = lundi(dt(b.value)); dessiner(); } };
      else if (a === "semaine") b.onclick = () => menuSemaine(b);
      else if (ACT[a]) b.onclick = () => ACT[a](); });
    Z.querySelectorAll("[data-hcpt]").forEach(i => i.onchange = () => { const k = i.dataset.hcpt; if (!D.profs[k]) return; avant(); if (i.value) D.profs[k].compte = i.value; else delete D.profs[k].compte; apres("Compte de " + D.profs[k].nom + " : " + (i.options[i.selectedIndex].text) + "."); });
    Z.querySelectorAll("[data-hc]").forEach(i => i.onchange = () => { const R = regl(); if (!R) return; if (mauve(i.value)){ toast("Pas de mauve : il est réservé aux évaluations."); return redess(); } R.horaireCouleurs = Object.assign({}, R.horaireCouleurs, { [i.dataset.hc]:i.value }); marquer(); redess(); });
    const S = q(".hs-sem"); if (S) { S.addEventListener("click", clic); S.addEventListener("contextmenu", e => { if (e.target.closest(".hs-c")) e.preventDefault(); }); S.addEventListener("dblclick", e => { const c = e.target.closest(".hs-c:not(.hs-calc)"); if (c) { fermerMenu(); editer(parK(c.dataset.k)); } });
      S.addEventListener("pointerdown", pDown); S.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { const t = e.target.closest(".hs-c,.hs-case"); if (t && t === e.target){ e.preventDefault(); t.click(); } } });
      S.addEventListener("pointerover", e => { const c = e.target.closest(".hs-case"); if (c) CIBLE = { d:c.dataset.d, p:c.dataset.p }; }); }
    if (!PUBL){ PUBL = {}; fetch("horaires/eleves.json", { cache:"no-cache" }).then(r => r.ok ? r.json() : null).then(o => { if (o){ PUBL = o; D ? dessiner() : ERR && dessinerErr(); } }).catch(() => {}); }
    if (!HA.lu){ HA.lu = 1; const c = haCle(); if (!c.p_ens || !c.p_jeton) HA.sansCle = true;
      else haRpc("horaire_avis_etat", c).then(o => { if (o && o.absent) HA.absent = true; else if (!o) HA.err = "Réservé à un administrateur."; else HA.etat = o; redess(); }).catch(e => { HA.err = e.message; redess(); }); } }
  const redess = () => D ? dessiner() : dessinerErr();
  function avis(v){ if (!HA.etat) return; const av = HA.etat.actif; if (v === (av !== false)) return; HA.etat.actif = v; HA.err = null; redess();
    haRpc("horaire_avis_regler", Object.assign(haCle(), { p_actif:v })).then(ok => { if (ok !== true){ HA.etat.actif = av; HA.err = "Pas enregistré (réservé à un administrateur)."; redess(); } })
      .catch(e => { HA.etat.actif = av; HA.err = "Pas enregistré : " + e.message; redess(); }); }
  function choisir(g){ if (!D.groupes[g]) return; G = g; SEL.clear(); try { sessionStorage.setItem("hsGroupe", g); } catch(e){} dessiner(); }

  let SANS_CLIC = 0;
  function clic(e){
    if (Date.now() < SANS_CLIC) return;
    const c = e.target.closest(".hs-c"), k = e.target.closest(".hs-case");
    if (c && c.dataset.cal != null){ fermerMenu(); return calJour(+c.dataset.cal); }
    if (c){ const id = +c.dataset.k;
      if (e.ctrlKey || e.metaKey || e.shiftKey){ SEL.has(id) ? SEL.delete(id) : SEL.add(id); c.classList.toggle("sel", SEL.has(id)); fermerMenu(); return; }
      SEL.clear(); SEL.add(id); Z.querySelectorAll(".hs-c.sel").forEach(x => x.classList.toggle("sel", x === c)); c.classList.add("sel"); menuCours(c, parK(id)); return; }
    if (k){ CIBLE = { d:k.dataset.d, p:k.dataset.p }; Z.querySelectorAll(".hs-case.act").forEach(x => x.classList.remove("act")); k.classList.add("act");
      SEL.clear(); Z.querySelectorAll(".hs-c.sel").forEach(x => x.classList.remove("sel"));
      if (CLIP.length) menu(k, [["Ajouter un cours", () => editer(null, CIBLE)], ["Coller ici (" + pl(CLIP.length, "cours") + ")", () => coller(CIBLE)]]);
      else editer(null, CIBLE); } }

  /* ---------- petits menus ---------- */
  function fermerMenu(){ document.querySelectorAll(".hs-menu").forEach(m => { m.classList.remove("on"); setTimeout(() => m.remove(), 180); }); }
  function menu(ancre, items){ fermerMenu(); const r = ancre.getBoundingClientRect(), m = document.createElement("div"); m.className = "hs-menu"; m.setAttribute("role", "menu");
    m.innerHTML = items.map(([t, , cls], i) => '<button type="button" role="menuitem" data-i="' + i + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(t) + '</button>').join("");
    racine().appendChild(m);
    const w = m.offsetWidth, h = m.offsetHeight, x = Math.max(8, Math.min(innerWidth - w - 8, r.left + Math.min(r.width / 2, 40))), y = r.bottom + 6 + h < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6);
    m.style.left = x + "px"; m.style.top = y + "px";
    m.querySelectorAll("button").forEach(b => b.onclick = ev => { ev.stopPropagation(); const it = items[+b.dataset.i]; if (it[2] === "dang" && !b.dataset.sur) return confirmer(b, "Toucher encore pour confirmer", () => { fermerMenu(); it[1](); }); fermerMenu(); it[1](); });
    requestAnimationFrame(() => m.classList.add("on"));
    const loin = ev => { if (!m.isConnected) return document.removeEventListener("pointerdown", loin, true); if (!m.contains(ev.target)){ document.removeEventListener("pointerdown", loin, true); fermerMenu(); } };
    setTimeout(() => document.addEventListener("pointerdown", loin, true), 0);
    const sc = Z.closest(".ad-scene"); if (sc) sc.addEventListener("scroll", fermerMenu, { once:true, passive:true });
    const b0 = m.querySelector("button"); if (b0 && !matchMedia("(pointer:coarse)").matches) b0.focus(); }
  function menuCours(c, e){ if (!e) return;
    menu(c, [["Modifier", () => editer(e)], ["Copier", () => copier([e])], ["Dupliquer", () => editer(e, null, true)], ["Supprimer", () => supprimer([e]), "dang"]]); }
  function menuSemaine(b){ const n = liste().filter(e => e.d >= iso(BASE) && e.d <= iso(plus(BASE, 4))).length;
    menu(b, [["Copier cette semaine (" + pl(n, "cours") + ")", () => { SEMCLIP = { g:G, de:iso(BASE), L:liste().filter(e => e.d >= iso(BASE) && e.d <= iso(plus(BASE, 4))).map(propre) }; toast("Semaine copiée : va à une autre semaine, puis « Coller la semaine ici »."); }]]
      .concat(SEMCLIP ? [["Coller la semaine copiée ici", collerSemaine]] : []).concat([["Remplacer un enseignant…", remplacer], ["Imprimer…", imprimer], ["Importer un fichier (Outlook .ics, Excel .csv)", importer], ["Calendrier scolaire : ajouter un jour", () => calJour(null)]]).concat(n ? [["Vider cette semaine", () => { avant(); const a = iso(BASE), z = iso(plus(BASE, 4)); D.horaire[G] = liste().filter(e => e.d < a || e.d > z); SEL.clear(); apres(pl(n, "cours retiré", "cours retirés") + " (Ctrl+Z pour annuler)."); }, "dang"]] : [])); }

  /* ---------- copier / coller / supprimer ---------- */
  function copier(L){ CLIP = L.map(e => Object.assign({}, propre(e))); toast(pl(CLIP.length, "cours copié", "cours copiés") + " : touche une case, puis « Coller ici » (ou Ctrl+V)."); }
  const ecart = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
  function joursOuvr(d, n){ let x = dt(d), k = 0; const s = Math.sign(n); while (k < Math.abs(n)) { x = plus(x, s); if (x.getDay() !== 0 && x.getDay() !== 6) k++; } return iso(x); }
  function versCase(e, d, p){ const x = Object.assign({}, e); x.d = d; const p0 = caseDe(e);
    if (p && p !== p0){ const [s0, f0] = PL[p0], [s1, f1] = PL[p]; if (e.a === f0 && Math.abs(hm(e.de) - hm(s0)) <= 60) { x.de = s1; x.a = f1; }   /* bloc entier (même commencé à 8 h) → bloc entier */
      else { const dec = hm(s1) - hm(s0); x.de = mh(hm(e.de) + dec); x.a = mh(hm(e.a) + dec); if (p !== "soir" && x.a > f1) x.a = f1; if (x.a <= x.de) x.a = mh(hm(x.de) + 60); } }
    if (x.de >= "17:00") x.soir = true; else delete x.soir; delete x._k; return x; }
  function coller(cb){ if (!CLIP.length || !cb) return; avant(); const L = CLIP.slice().sort((a, b) => a.d.localeCompare(b.d) || a.de.localeCompare(b.de)), une = new Set(L.map(caseDe)).size === 1, d0 = L[0].d;
    const jo = d => { let n = 0, x = dt(d0); while (iso(x) < d){ x = plus(x, 1); if (x.getDay() && x.getDay() !== 6) n++; } return n; };
    const nv = L.map(e => { const x = versCase(e, joursOuvr(cb.d, jo(e.d)), une ? cb.p : null); kDe(x); return x; });
    liste().push(...nv); SEL = new Set(nv.map(x => x._k)); apres(pl(nv.length, "cours collé", "cours collés") + "."); }
  function collerSemaine(){ if (!SEMCLIP) return; const dec = ecart(SEMCLIP.de, iso(BASE)); if (!dec && SEMCLIP.g === G) return toast("C'est la même semaine : va à une autre semaine d'abord.");
    avant(); let n = 0, saut = 0; const L = liste();
    SEMCLIP.L.forEach(e => { const d = iso(plus(dt(e.d), dec)); if (L.some(x => x.d === d && x.de === e.de)) { saut++; return; } const x = Object.assign({}, e, { d }); kDe(x); L.push(x); n++; });
    apres(pl(n, "cours collé", "cours collés") + (saut ? " · " + saut + " déjà à cette heure (gardés)" : "") + "."); }
  function supprimer(L){ if (!L.length) return; avant(); const S = new Set(L.map(e => e._k)); D.horaire[G] = liste().filter(e => !S.has(e._k)); SEL.clear(); apres(pl(L.length, "cours supprimé", "cours supprimés") + " (Ctrl+Z pour annuler)."); }

  /* ---------- clavier ---------- */
  document.addEventListener("keydown", e => {
    if (!Z || !Z.isConnected || !D || !Z.offsetParent || document.querySelector(".ad-tiroir.on")) return;
    const t = e.target; if (t && (t.closest && t.closest("input,textarea,select,[contenteditable]"))) return;
    const m = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (m && k === "z"){ e.preventDefault(); annuler(e.shiftKey); }
    else if (m && k === "y"){ e.preventDefault(); annuler(true); }
    else if (m && k === "c" && SEL.size){ e.preventDefault(); copier(liste().filter(x => SEL.has(x._k))); }
    else if (m && k === "v" && CLIP.length && CIBLE){ e.preventDefault(); fermerMenu(); coller(CIBLE); }
    else if ((e.key === "Delete" || e.key === "Backspace") && SEL.size){ e.preventDefault(); fermerMenu(); supprimer(liste().filter(x => SEL.has(x._k))); }
    else if (e.key === "Escape" && (SEL.size || document.querySelector(".hs-menu"))){ e.stopImmediatePropagation(); fermerMenu(); SEL.clear(); Z.querySelectorAll(".hs-c.sel").forEach(x => x.classList.remove("sel")); } }, true);

  /* ---------- glisser-déposer (souris : après 5 px; doigt : appui long) et poignée de fin ---------- */
  let DR = null;
  document.addEventListener("touchmove", e => { if (DR && DR.actif) e.preventDefault(); }, { passive:false });
  function pDown(e){
    if (e.button > 0 || DR) return; const poi = e.target.closest(".hs-poig"), c = e.target.closest(".hs-c"); if (!c) return;
    if (c.dataset.cal != null) return; const ent = parK(c.dataset.k); if (!ent) return;
    DR = { c, e:ent, x:e.clientX, y:e.clientY, id:e.pointerId, tact:e.pointerType !== "mouse", poi:!!poi, actif:false };
    if (poi){ e.preventDefault(); e.stopPropagation(); DR.actif = true; DR.a0 = ent.a; c.classList.add("hs-tire"); try { c.setPointerCapture(e.pointerId); } catch(x){} }
    else if (DR.tact) DR.t = setTimeout(() => { if (DR && !DR.actif) { DR.arme = true; c.classList.add("hs-leve"); if (navigator.vibrate) try { navigator.vibrate(12); } catch(x){} } }, 380);
    addEventListener("pointermove", pMove, { passive:false }); addEventListener("pointerup", pUp); addEventListener("pointercancel", pFin); }
  function pMove(e){
    if (!DR || e.pointerId !== DR.id) return; const dx = e.clientX - DR.x, dy = e.clientY - DR.y, dist = Math.hypot(dx, dy);
    if (DR.poi){ e.preventDefault(); const L = FINS.filter(f => f > DR.e.de), i0 = Math.max(0, L.indexOf(DR.a0)), i = Math.max(0, Math.min(L.length - 1, i0 + Math.round(dy / 22)));
      const a = L.indexOf(DR.a0) < 0 && Math.round(dy / 22) === 0 ? DR.a0 : L[i]; DR.fin = a; const h = DR.c.querySelector(".hs-h"); if (h) h.textContent = heure(DR.e.de) + " – " + heure(a); return; }
    if (!DR.actif){ if (DR.tact && !DR.arme){ if (dist > 8){ clearTimeout(DR.t); pFin(); } return; } if (!DR.tact && dist < 5) return; demarrer(e); }
    e.preventDefault(); const g = DR.g; g.style.transform = "translate(" + (e.clientX - DR.ox) + "px," + (e.clientY - DR.oy) + "px) rotate(1.5deg)";
    const cop = !DR.tact && (e.altKey || e.shiftKey); g.classList.toggle("cop", cop); DR.cop = cop;
    const el = document.elementFromPoint(e.clientX, e.clientY), k = el && el.closest && el.closest(".hs-sem .hs-case");
    if (DR.cible !== k){ if (DR.cible) DR.cible.classList.remove("hs-cible"); DR.cible = k; if (k) k.classList.add("hs-cible"); }
    const sc = Z.closest(".ad-scene") || document.scrollingElement, r = sc.getBoundingClientRect ? sc.getBoundingClientRect() : { top:0, bottom:innerHeight };
    if (e.clientY < r.top + 50) sc.scrollTop -= 14; else if (e.clientY > Math.min(innerHeight, r.bottom) - 50) sc.scrollTop += 14; }
  function demarrer(e){ const c = DR.c, r = c.getBoundingClientRect(); DR.actif = true; fermerMenu(); clearTimeout(DR.t);
    const g = c.cloneNode(true); g.classList.add("hs-fant"); g.classList.remove("sel", "hs-leve"); g.style.width = r.width + "px"; g.style.left = "0px"; g.style.top = "0px";
    DR.ox = e.clientX - r.left; DR.oy = e.clientY - r.top; g.style.transform = "translate(" + r.left + "px," + r.top + "px)"; racine().appendChild(g); DR.g = g;
    c.classList.add("hs-src"); document.documentElement.classList.add("hs-glisse"); try { c.setPointerCapture(e.pointerId); } catch(x){} }
  function pUp(e){ if (!DR || e.pointerId !== DR.id) return; const R = DR;
    if (R.poi){ pFin(); SANS_CLIC = Date.now() + 350; if (R.fin && R.fin !== R.a0){ avant(); R.e.a = R.fin; apres("Fin : " + heure(R.fin) + "."); } else dessiner(); return; }
    if (R.actif){ SANS_CLIC = Date.now() + 350; const k = R.cible, cop = R.cop || e.altKey || e.shiftKey; pFin();
      if (k && (k.dataset.d !== R.e.d || k.dataset.p !== caseDe(R.e) || cop)){ avant(); const x = versCase(R.e, k.dataset.d, k.dataset.p);
        if (cop){ kDe(x); liste().push(x); SEL = new Set([x._k]); apres("Cours copié."); }
        else { const i = liste().indexOf(R.e); Object.keys(R.e).forEach(q => { if (q !== "_k") delete R.e[q]; }); Object.assign(R.e, x, { _k:R.e._k }); if (i < 0) liste().push(R.e); SEL = new Set([R.e._k]); apres("Cours déplacé."); }
        const n = Z.querySelector('.hs-c[data-k="' + [...SEL][0] + '"]'); if (n && !leger()) n.classList.add("hs-pose"); }
      return; }
    if (R.arme){ pFin(); SANS_CLIC = Date.now() + 350; SEL = new Set([R.e._k]); const c = Z.querySelector('.hs-c[data-k="' + R.e._k + '"]') || R.c; c.classList.add("sel"); menuCours(c, R.e); return; }
    pFin(); }
  function pFin(){ if (!DR) return; clearTimeout(DR.t); if (DR.g) DR.g.remove(); if (DR.cible) DR.cible.classList.remove("hs-cible"); DR.c.classList.remove("hs-src", "hs-leve", "hs-tire");
    document.documentElement.classList.remove("hs-glisse"); removeEventListener("pointermove", pMove); removeEventListener("pointerup", pUp); removeEventListener("pointercancel", pFin); DR = null; }

  /* ---------- ajouter / modifier un cours ---------- */
  function editer(e, cb, dupl){
    const neuf = !e, d = e ? e.d : cb.d, p = e ? caseDe(e) : cb.p, x = e ? Object.assign({}, e) : { d, de:PL[p][0], a:PL[p][1], type:"cours", module:"", prof:null };
    const mods = [...new Set(Object.values(D.horaire).flat().filter(y => y.type === "cours" || y.type === "autre").map(y => y.module))].sort((a, b) => a.localeCompare(b, "fr"));
    /* 4 déc. (Jeremy : « ça pourrait me suggérer d'autres matières déjà dans cet horaire ») : matières du groupe, les plus fréquentes d'abord, à toucher */
    const fq = new Map(); (D.horaire[G] || []).forEach(y => { if (y.type === "cours" && y.module) fq.set(y.module, (fq.get(y.module) || 0) + 1); });
    const modsG = [...fq.keys()].sort((a, b) => fq.get(b) - fq.get(a) || a.localeCompare(b, "fr")).slice(0, 12);
    const wd = (dt(d).getDay() + 6) % 7;
    tiroir(dupl ? "Dupliquer" : neuf ? "Ajouter un cours" : "Modifier le cours", (z, fermer) => {
      z.innerHTML = '<div class="cl-chp"><span>Type</span><div class="hs-types" role="radiogroup" aria-label="Type">' + TYPES.map(([k, t]) => '<label><input type="radio" name="hsT" value="' + k + '"' + (x.type === k ? ' checked' : '') + '><span>' + t + '</span></label>').join("") + '</div></div>'
        + '<label class="cl-chp hs-f-mod"><span>Module ou titre</span><input id="hsMod" list="hsMods" autocomplete="off" value="' + esc(x.module) + '" placeholder="ex. Raccordement d\'appareils"><datalist id="hsMods">' + mods.map(m => '<option value="' + esc(m) + '">').join("") + '</datalist></label>'
        + (modsG.length ? '<div class="hs-mchips" role="group" aria-label="Matières de cet horaire"><small>Matières de cet horaire</small>' + modsG.map(m => '<button type="button" data-mch="' + esc(m) + '"' + (m === x.module ? ' class="on"' : '') + '>' + esc(m) + '</button>').join("") + '</div>' : '')
        + '<div class="hs-l3"><label class="cl-chp"><span>Date</span><input type="date" id="hsD" value="' + esc(x.d) + '"></label><label class="cl-chp"><span>Début</span><input type="time" id="hsDe" step="300" value="' + esc(x.de) + '"></label><label class="cl-chp"><span>Fin</span><input type="time" id="hsA" step="300" value="' + esc(x.a) + '"></label></div>'
        + '<div class="hs-l2 hs-f-c"><label class="cl-chp"><span>Code</span><input id="hsCode" inputmode="numeric" autocomplete="off" value="' + esc(x.code || "") + '" placeholder="307 538"></label><label class="cl-chp"><span>Local</span><input id="hsLoc" autocomplete="off" autocapitalize="characters" value="' + esc(x.local || "") + '" placeholder="R-1234"></label></div>'
        + '<label class="cl-chp hs-f-c"><span>Enseignant</span><select id="hsProf"><option value="">Non assigné</option>' + Object.keys(D.profs).map(k => '<option value="' + esc(k) + '"' + (x.prof === k ? ' selected' : '') + '>' + esc(D.profs[k].complet || D.profs[k].nom) + '</option>').join("") + '<option value="+">+ Ajouter un enseignant…</option></select></label>'
        + '<div class="hs-np" hidden><div class="hs-l2"><label class="cl-chp"><span>Prénom affiché</span><input id="hsNpN" autocomplete="off" placeholder="Sylvain"></label><label class="cl-chp"><span>Nom complet</span><input id="hsNpC" autocomplete="off" placeholder="Sylvain Gagné"></label></div><label class="cl-chp hs-npc"><span>Couleur</span><input type="color" id="hsNpK" value="#4a9b3a"></label></div>'
        + '<label class="cl-chp"><span>Note (enseignants seulement, jamais aux élèves)</span><input id="hsNote" autocomplete="off" value="' + esc(x.note || "") + '"></label>'
        + '<div class="cl-chp"><span>Étiquettes <small>(œil barré = enseignants seulement)</small></span><div class="hs-ets">' + Object.keys(D.etiquettes).map(k => { const t = D.etiquettes[k];
            return '<label><input type="checkbox" value="' + esc(k) + '"' + ((x.et || []).includes(k) ? ' checked' : '') + '><span style="--e:' + esc(t.c) + '"><i></i>' + esc(t.nom) + (t.el ? '' : SVG(ICO.oeil)) + '</span></label>'; }).join("") + '</div></div>'
        + '<label class="cl-chp"><span>Précision (facultatif)</span><span class="hs-etb" role="toolbar" aria-label="Mise en forme de la précision"><span class="hs-etg">Surligner</span><button type="button" data-f="fjaune" class="hs-sw etx-fjaune" aria-label="Surligner en jaune"></button><button type="button" data-f="fvert" class="hs-sw etx-fvert" aria-label="Surligner en vert"></button><button type="button" data-f="frose" class="hs-sw etx-frose" aria-label="Surligner en rose"></button><button type="button" data-f="fbleu" class="hs-sw etx-fbleu" aria-label="Surligner en bleu"></button><span class="hs-etg">Texte</span><button type="button" data-f="**" title="Gras"><b>Gras</b></button><button type="button" data-f="rouge" class="etx-rouge" aria-label="Rouge">●</button><button type="button" data-f="orange" class="etx-orange" aria-label="Orange">●</button><button type="button" data-f="vert" class="etx-vert" aria-label="Vert">●</button><button type="button" data-f="bleu" class="etx-bleu" aria-label="Bleu">●</button><button type="button" data-f="x" title="Enlever la mise en forme">Effacer</button></span><textarea id="hsEtx" rows="2" autocomplete="off" placeholder="ex. Apporter : calculatrice">' + esc(x.etx || "") + '</textarea><span class="hs-etp" aria-live="polite"></span></label>'
        + '<div class="cl-ck hs-ck"><label><input type="checkbox" id="hsAv"' + (x.av ? ' checked' : '') + '><span>Aviser les élèves sur leur cellulaire <small>(à « Publier », une seule fois; il faut une précision)</small></span></label></div>'
        + '<div class="cl-ck hs-ck"><label><input type="checkbox" id="hsAvis"><span>Aviser les élèves <small>(sinon l\'horaire change sans avis; seulement pour les 7 prochains jours)</small></span></label></div>'
        + '<div class="cl-ck hs-ck"><label><input type="checkbox" id="hsSoir"' + (x.de >= "17:00" ? ' checked' : '') + ' disabled><span>Cours du soir <small>(dès 17 h, automatique)</small></span></label></div>'
        + '<details class="hs-rep' + (dupl ? ' hs-dupl' : '') + '"' + (dupl ? ' open' : '') + '><summary>' + (dupl ? 'Dupliquer aux dates' : 'Copier sur d\'autres jours, répéter chaque semaine') + '</summary>'
        + '<div class="cl-chp"><span>Aussi ces jours-là (même semaine)</span><div class="hs-jrs">' + JC.map((j, i) => '<label><input type="checkbox" value="' + i + '"' + (i === wd ? ' disabled' : '') + '><span>' + j + '</span></label>').join("") + '</div></div>'
        + '<label class="cl-chp"><span>Répéter chaque semaine jusqu\'au</span><input type="date" id="hsJusq" min="' + esc(d) + '"></label>'
        + '<div class="cl-chp"><span>Ou à des dates précises (une ou plusieurs)</span><input type="date" id="hsAj"><span class="hs-dtl"></span></div></details>'   /* 22 déc. (Jeremy : « dans dupliquer aucun moyen de changer la date ») */
        + '<p class="cl-err" hidden></p><div class="cl-pied">' + (neuf || dupl ? '' : '<button type="button" class="cl-b hs-sup" data-sup>Supprimer</button>') + '<span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>' + (dupl ? 'Dupliquer' : neuf ? 'Ajouter' : 'Enregistrer') + '</button></div>';
      const q = s => z.querySelector(s), err = t => { const p0 = q(".cl-err"); p0.textContent = t; p0.hidden = !t; };
      const typ = () => (z.querySelector('input[name=hsT]:checked') || {}).value || "cours";
      const maj = (chg) => { const t = typ(); z.querySelectorAll(".hs-f-c").forEach(n => n.hidden = t !== "cours"); q(".hs-np").hidden = t !== "cours" || q("#hsProf").value !== "+";
        if (chg && MOD_DEF[t] && (!q("#hsMod").value || Object.values(MOD_DEF).includes(q("#hsMod").value) || q("#hsMod").value === "Férié")) q("#hsMod").value = MOD_DEF[t];
        if (chg && (t === "conge" || t === "pedago")) { q("#hsDe").value = "08:30"; q("#hsA").value = "16:20"; }
        q("#hsSoir").checked = q("#hsDe").value >= "17:00"; };
      z.querySelectorAll("input[name=hsT]").forEach(r => r.onchange = () => maj(true)); q("#hsProf").onchange = () => maj(); q("#hsDe").oninput = () => maj(); maj();
      /* 21 déc. : barre de mise en forme de la précision (entoure le texte choisi) + aperçu */
      { const ta = z.querySelector("#hsEtx"), ap = z.querySelector(".hs-etp"), H = v => esc(v).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/==(.+?)==/g, "<mark>$1</mark>").replace(/\[(rouge|bleu|vert|orange)\](.+?)\[\/\1\]/g, '<span class="etx-$1">$2</span>').replace(/\[(fjaune|fvert|frose|fbleu)\](.+?)\[\/\1\]/g, '<mark class="etx-$1">$2</mark>');
        const maj = () => { if (ap) { const v = ta.value.trim(); ap.innerHTML = /\*\*|==|\[(rouge|bleu|vert|orange)\]/.test(v) ? "Aperçu : " + H(v) : ""; } };
        if (ta) { ta.addEventListener("input", maj); maj();
          z.querySelector(".hs-etb").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; const f = b.dataset.f, a0 = ta.selectionStart, a1 = ta.selectionEnd, v = ta.value;
            if (f === "x") { ta.value = v.replace(/\*\*|==|\[\/?(?:rouge|bleu|vert|orange|fjaune|fvert|frose|fbleu)\]/g, ""); maj(); ta.focus(); return; }
            const sel = v.slice(a0, a1) || "texte", [o, c] = f === "==" || f === "**" ? [f, f] : ["[" + f + "]", "[/" + f + "]"];
            ta.value = v.slice(0, a0) + o + sel + c + v.slice(a1); ta.focus(); ta.setSelectionRange(a0 + o.length, a0 + o.length + sel.length); maj(); }; } }
      { const aj = z.querySelector("#hsAj"), tl = z.querySelector(".hs-dtl"); if (aj && tl) aj.onchange = () => { const v = aj.value; if (!v || tl.querySelector('[data-dt="' + v + '"]')) return;
          const b = document.createElement("button"); b.type = "button"; b.className = "hs-dt"; b.dataset.dt = v; b.title = "Retirer"; b.textContent = dt(v).toLocaleDateString("fr-CA", { weekday:"short", day:"numeric", month:"short" }) + " ×"; b.onclick = () => b.remove(); tl.appendChild(b); aj.value = ""; }; }
      if (dupl) z.querySelectorAll(".hs-types input, #hsMod, #hsD, #hsDe, #hsA, #hsCode, #hsLoc, #hsProf, #hsNote, .hs-ets input, #hsEtx, #hsAv, .hs-etb button").forEach(n => n.disabled = true);
      q("[data-x]").onclick = fermer;
      z.querySelectorAll("[data-mch]").forEach(b => b.onclick = () => { const i = q("#hsMod"); i.value = b.dataset.mch; z.querySelectorAll("[data-mch]").forEach(y => y.classList.toggle("on", y === b));
        const co = (D.horaire[G] || []).find(y => y.module === b.dataset.mch && y.code); if (co && q("#hsCode")) q("#hsCode").value = co.code; });   /* le code suit la matière choisie */
      const sup = q("[data-sup]"); if (sup) sup.onclick = () => confirmer(sup, "Toucher encore pour supprimer", () => { fermer(); supprimer([e]); });
      q("[data-ok]").onclick = () => {
        const t = typ(), n = { d:q("#hsD").value, de:q("#hsDe").value, a:q("#hsA").value, type:t, module:q("#hsMod").value.trim().replace(/\s+/g, " ") };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(n.d)) return err("Choisis la date.");
        if (!/^\d\d:\d\d$/.test(n.de) || !/^\d\d:\d\d$/.test(n.a) || n.a <= n.de) return err("La fin doit venir après le début.");
        if (!n.module) { if (MOD_DEF[t]) n.module = MOD_DEF[t]; else return err("Écris le module ou le titre."); }
        const no = q("#hsNote").value.trim(); if (no) n.note = no;
        const et = [...z.querySelectorAll(".hs-ets input:checked")].map(i => i.value); if (et.length) n.et = et; const tx = q("#hsEtx").value.trim().replace(/\s+/g, " "); if (tx) n.etx = tx;   /* 21 déc. (Jeremy) : plus de limite de 60 caractères pour la précision */ if (tx && q("#hsAv").checked) n.av = 1;   /* 2 déc. (Jeremy) : avis aux élèves relié à l'étiquette */
        if (t === "cours"){ let pr = q("#hsProf").value;
          if (pr === "+"){ const nn = q("#hsNpN").value.trim(), nc = q("#hsNpC").value.trim() || nn; if (!nn) return err("Écris le prénom du nouvel enseignant.");
            let k = sansAcc(nn).replace(/[^a-z0-9]/g, "") || "prof"; while (D.profs[k] && sansAcc(D.profs[k].complet) !== sansAcc(nc)) k += "2";
            if (mauve(q("#hsNpK").value)) return err("Choisis une autre couleur que le mauve (réservé aux évaluations).");
            pr = k; n._np = { k, p:{ nom:nn, complet:nc, couleur:q("#hsNpK").value } }; }
          n.prof = pr || null; const co = q("#hsCode").value.replace(/\D/g, ""); if (co){ if (co.length !== 6) return err("Le code a 6 chiffres (ex. 307 538)."); n.code = co.slice(0, 3) + " " + co.slice(3); }
          const lo = q("#hsLoc").value.trim().toUpperCase().replace(/^R\s*-?\s*/, "R-"); if (lo) n.local = lo; }
        if (n.de >= "17:00") n.soir = true;
        const jrs = [...z.querySelectorAll(".hs-jrs input:checked")].map(i => +i.value), jusq = q("#hsJusq").value, DTS = [...z.querySelectorAll(".hs-dtl [data-dt]")].map(b => b.dataset.dt);
        if (q("#hsAj").value && !DTS.includes(q("#hsAj").value)) DTS.push(q("#hsAj").value);
        if (dupl && !jrs.length && !jusq && !DTS.length) return err(dupl ? "Choisis au moins une date." : "Choisis des jours, une date précise ou une date de fin.");
        const AV = !!(q("#hsAvis") && q("#hsAvis").checked), avk = y => { if (AV && y) AVIS.add(G + "|" + y.d + "|" + y.de); };
        if (!neuf && !dupl) { avk(x); avk(n); } if (neuf) avk(n);
        avant();
        if (n._np){ D.profs[n._np.k] = n._np.p; delete n._np; }
        const L = liste(); let base;
        if (dupl) base = e; else if (neuf){ base = n; kDe(base); L.push(base); } else { base = e; Object.keys(e).forEach(k => { if (k !== "_k") delete e[k]; }); Object.assign(e, n); }
        const ref = propre(base), lun = lundi(dt(ref.d)), wd0 = (dt(ref.d).getDay() + 6) % 7, jours = [wd0].concat(jrs.filter(i => i !== wd0));
        let nc = 0, saut = 0;
        for (let w = 0; w < 60; w++){ const L2 = lundi(plus(lun, 7 * w)); if (w && (!jusq || iso(L2) > jusq)) break;
          for (const j of jours){ const dd = iso(plus(L2, j)); if (dd === ref.d || (jusq && w && dd > jusq)) continue;
            if (L.some(y => y.d === dd && y.de === ref.de)) { saut++; continue; } const y = Object.assign({}, ref, { d:dd }); kDe(y); L.push(y); avk(y); nc++; } }
        for (const dd of DTS){ if (!/^\d{4}-\d\d-\d\d$/.test(dd) || dd === ref.d) continue; if (L.some(y => y.d === dd && y.de === ref.de)) { saut++; continue; } const y = Object.assign({}, ref, { d:dd }); kDe(y); L.push(y); avk(y); nc++; }
        SEL = new Set([base._k]); fermer();
        apres((dupl ? "" : neuf ? "Cours ajouté" : "Cours modifié") + (nc ? (dupl ? "" : " + ") + pl(nc, "copie") : (dupl ? "Aucune copie" : "")) + (saut ? " · " + saut + " jour" + (saut > 1 ? "s" : "") + " déjà pris à cette heure (gardés)" : "") + "."); };
    }); }

  /* ---------- étiquettes : créer, renommer, recolorer, effacer (dans le brouillon, annulables) ---------- */
  function etiquette(id){ const t = id ? D.etiquettes[id] : { nom:"", c:PALETTE[0], el:true }, ex = id === "examen";
    const nb = id ? Object.values(D.horaire).flat().filter(e => (e.et || []).includes(id)).length : 0;
    tiroir(id ? "Étiquette" : "Nouvelle étiquette", (z, fermer) => {
      z.innerHTML = '<label class="cl-chp"><span>Nom</span><input id="heN" maxlength="30" autocomplete="off" value="' + esc(t.nom) + '" placeholder="ex. Apporter"></label>'
        + '<div class="cl-chp"><span>Couleur</span>' + (ex ? '<p class="sous">Examen reste mauve (couleur des évaluations).</p>'
          : '<div class="hs-pal" role="radiogroup" aria-label="Couleur">' + PALETTE.map(c => '<label><input type="radio" name="heC" value="' + c + '"' + (c === t.c ? ' checked' : '') + '><span style="--e:' + c + '" aria-label="' + c + '"></span></label>').join("") + '</div>') + '</div>'
        + '<div class="cl-chp"><span>Visible par les élèves</span><div class="hs-types"><label><input type="radio" name="heV" value="1"' + (t.el ? ' checked' : '') + '><span>Oui</span></label><label><input type="radio" name="heV" value="0"' + (t.el ? '' : ' checked') + '><span>Non, enseignants seulement</span></label></div></div>'
        + (id ? '<p class="sous">Sur ' + pl(nb, "cours") + '.</p>' : '')
        + '<p class="cl-err" hidden></p><div class="cl-pied">' + (id ? '<button type="button" class="cl-b hs-sup" data-sup>Effacer</button>' : '') + '<span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>' + (id ? 'Enregistrer' : 'Créer') + '</button></div>';
      const q = s => z.querySelector(s), err = m => { const p = q(".cl-err"); p.textContent = m; p.hidden = !m; };
      q("[data-x]").onclick = fermer;
      z.querySelectorAll("[data-mch]").forEach(b => b.onclick = () => { const i = q("#hsMod"); i.value = b.dataset.mch; z.querySelectorAll("[data-mch]").forEach(y => y.classList.toggle("on", y === b));
        const co = (D.horaire[G] || []).find(y => y.module === b.dataset.mch && y.code); if (co && q("#hsCode")) q("#hsCode").value = co.code; });   /* le code suit la matière choisie */
      const sup = q("[data-sup]"); if (sup) sup.onclick = () => confirmer(sup, nb ? "Retirer de " + pl(nb, "cours") + " ?" : "Toucher encore pour effacer", () => {
        avant(); delete D.etiquettes[id]; Object.values(D.horaire).flat().forEach(e => { if (e.et){ e.et = e.et.filter(k => k !== id); if (!e.et.length){ delete e.et; delete e.etx; } } }); fermer(); apres("Étiquette effacée (Ctrl+Z pour annuler)."); });
      q("[data-ok]").onclick = () => { const nom = q("#heN").value.trim().replace(/\s+/g, " "); if (!nom) return err("Écris le nom de l'étiquette.");
        if (Object.keys(D.etiquettes).some(k => k !== id && sansAcc(D.etiquettes[k].nom) === sansAcc(nom))) return err("Cette étiquette existe déjà.");
        const c = ex ? MAUVE : ((z.querySelector("input[name=heC]:checked") || {}).value || PALETTE[0]), el = (z.querySelector("input[name=heV]:checked") || {}).value === "1";
        avant(); let k = id; if (!k){ k = sansAcc(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "etiquette"; while (D.etiquettes[k]) k += "2"; }
        D.etiquettes[k] = { nom, c, el }; fermer(); apres(id ? "Étiquette modifiée." : "Étiquette « " + nom + " » créée : choisis-la dans un cours."); };
    }); }

  function nouveauGroupe(){
    tiroir("Nouveau groupe", (z, fermer) => {
      z.innerHTML = '<p class="sous">Le groupe de l\'horaire. Ses élèves le verront quand leur compte de groupe sera relié (Gestion de classe, cartes activées).</p>'
        + '<label class="cl-chp"><span>Code du groupe</span><input id="hsNg" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="2608PLC1"></label>'
        + '<label class="cl-chp"><span>Nom</span><input id="hsNn" maxlength="30" autocomplete="off" placeholder="DEP 1"></label>'
        + '<p class="cl-err" hidden></p><div class="cl-pied"><span class="hs-esp"></span><button type="button" class="cl-b" data-x>Annuler</button><button type="button" class="cl-b prim" data-ok>Créer le groupe</button></div>';
      const q = s => z.querySelector(s), err = t => { const p = q(".cl-err"); p.textContent = t; p.hidden = !t; };
      q("[data-x]").onclick = fermer;
      q("[data-ok]").onclick = () => { const g = q("#hsNg").value.replace(/[^A-Za-z0-9]/g, "").toUpperCase(), nom = q("#hsNn").value.trim() || g;
        if (g.length < 4) return err("Écris le code du groupe (ex. 2608PLC1).");
        const meme = Object.keys(D.groupes).find(x => x === g); if (meme) return err("Ce groupe existe déjà.");
        avant(); D.groupes[g] = { nom }; D.horaire[g] = []; G = g; fermer(); apres("Groupe « " + nom + " » créé : ajoute ses cours."); };
    }); }

  /* 22 déc. : appel du Portail (cours touché longtemps) : bon groupe, bonne semaine, menu du cours ouvert */
  function cibler(g, d, de){ if (!D) return false; if (D.groupes && D.groupes[g]) G = g; BASE = lundi(dt(d)); dessiner();
    const e = (D.horaire[G] || []).find(x => x.d === d && (!de || x.de === de)); if (!e) return false;
    const c = Z && Z.querySelector('.hs-c[data-k="' + kDe(e) + '"]'); if (!c) return false;
    SEL = new Set([e._k]); c.classList.add("sel"); try { c.scrollIntoView({ block:"center" }); } catch(x){} setTimeout(() => menuCours(c, e), 250); return true; }
  /* 22 déc. (Jeremy : « ça m'amène à un deuxième horaire ») : actions demandées par le Portail (appui long sur SON horaire) */
  function action(a, m){ if (!D) return false; if (m.g && D.groupes && D.groupes[m.g]) G = m.g; if (m.d) BASE = lundi(dt(m.d)); dessiner();
    const e = m.de ? (D.horaire[G] || []).find(x => x.d === m.d && x.de === m.de) : null;
    if (a === "modifier" && e) editer(e); else if (a === "dupliquer" && e) editer(e, null, true); else if (a === "copier" && e) copier([e]); else if (a === "supprimer" && e) supprimer([e]);
    else if (a === "ajouter" && m.d) editer(null, { d:m.d, p:m.p || "am" }); else if (a === "remplacer") remplacer(); else if (a === "coller" && m.d && CLIP.length) coller({ d:m.d, p:m.p || (e ? caseDe(e) : "am") }); else return false; return true; }
  return { vue, assurer:charger, cibler, action, aClip:() => CLIP.length > 0, _muets:MUETS, _avis:AVIS, _etat:() => ({ D, B0, G, n:nChang(), CLIP:CLIP.length, UNDO:UNDO.length }), _preparer:preparer, _sansComp:() => { const G = PUBL && PUBL.groupes; return G && Object.values(G).every(o => o.m && o.mv === 2) ? "deja" : sansCompetences(); }, _lignes:() => LIGNES, _tempeteAviser:async () => { BAN = null; await tempeteAviser(); return BAN; }, _coursAviser:async () => { BAN = null; await coursAviser(); return BAN; } };
})();
