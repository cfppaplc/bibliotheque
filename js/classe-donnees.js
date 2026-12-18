/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — classe-donnees.js (30 nov.)
   Données de la Gestion de classe : groupes, élèves, équipes, enseignants partagés, locaux, codes, cartes,
   synchronisation chiffrée du registre. Logique SORTIE de passeport.html (registre de formation) sans changer
   le stockage : localStorage.passeportOutils ({el, val, grp, vus, mv}), sorte « passeport » du coffre,
   rangée publique metier+|partage-passeport|<compte>, synchro SYNC("passeport") (passSyncEnv, syncSec:passeport).
   Jeremy (30 nov.) : « Gestion de classe » devient une vraie section du panneau d'administration.

   API (window.CLASSE, asynchrone; détail et exemples : en-tête ci-dessous) :
     pret()                         session, comptes, partages, groupes partagés, synchro du coffre (une seule fois)
     admin() / moi()                droits (admin ou chef de groupe) / compte connecté (synchrones)
     groupes()                      [{g, nb, enseignants, hote, locaux, prog, dep}]
     eleves(g) / eleve(id)          [{id, p, c, k, eq, g, cfa?}] (copies; p = prénom, navigateur seulement)
     creerGroupe(g, {enseignants, choisir})   ajouterEleves(g, liste)   modifierEleve(id, {p, g, eq, k})
     retirerEleve(id)   effacerGroupe(g)   apercuRenommer(a, n) / renommerGroupe(a, n)   (30 nov. : code corrigé, fusion si n existe)   equipes(g) / placerEquipes(g, {id:n})
     enseignants(g) / partager(g, comptes)   locaux(g) / reglerLocaux(g, L)   etiquettes(g, format)
     elevesCartes(g)   activerCartes(groupes, {etape})   cleCarte()   comptes()
     formations()   registre(g)   signature(eid, oid)   formation(eid, oid, "demo"|"valider"|"retirer")   (30 nov., section native)
     surChangement(fn) → off        fn({quoi, g, ids})
   Une seule instance par onglet : un cadre de même origine réutilise celle de son parent (charger ce script
   dans la page du haut avant de créer un cadre passeport.html). CLASSE._ = fonctions internes pour passeport.html.
   Loi 25 : aucune donnée nouvelle; prénoms seulement, publiés chiffrés avec la clé de la carte (comme avant). */
(function(){
  "use strict";
  /* une seule instance par onglet : sinon deux copies en mémoire du registre s'écraseraient l'une l'autre */
  try { for (let w = window.parent; w && w !== window; w = w.parent){ if (w.CLASSE && w.CLASSE.__inst){ window.CLASSE = w.CLASSE; return; } if (w === w.parent) break; } } catch(e){}
  if (window.CLASSE && window.CLASSE.__inst) return;

  const sansAcc = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  /* prénom : un mot (+ une initiale facultative), jamais un nom complet (Loi 25) */
  function prenom(v){ const m = String(v || "").trim().split(/\s+/); let p = (m[0] || "").replace(/[^\p{L}'-]/gu, "").slice(0, 16);
    p = p.replace(/(^|['-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase());   /* 1er déc. (Jeremy) : majuscule au début (et après le trait d'union) */
    if (m[1] && /^\p{L}\.?$/u.test(m[1])) p += " " + m[1][0].toUpperCase() + "."; return p; }
  const moi = () => window.__moi;

  /* ================= Partage (15 nov.) : liste publique (des identifiants de comptes, aucune donnée d'élève), gardée dans une rangée
     du coffre que seul l'enseignant peut réécrire (jeton gardé dans sa sorte « passeport »). ================= */
  const PARTAGE = (() => {
    const API = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLEAPI = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
    const id = async ens => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|partage-passeport|" + ens)))].map(b => b.toString(16).padStart(2, "0")).join("");
    const rpc = async (f, a) => { const r = await fetch(API + f, { method:"POST", signal:(self.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(20000) : undefined, headers:{ apikey:CLEAPI, "Content-Type":"application/json" }, body:JSON.stringify(a) }); if (!r.ok) throw new Error("coffre " + r.status); return r.json(); };
    async function lire(ens){ try { const r = await rpc("coffre_lire", { p_id:await id(ens) }), row = r && r[0]; const v = row && row.data ? JSON.parse(row.data) : {}; return { ok:true, grp:v.grp || [], part:v.part || {}, codes:v.codes || null, noms:v.noms || {}, suivi:v.suivi || [], formes:v.formes || {} }; } catch(e){ return { ok:false, grp:[], part:{}, codes:null, suivi:[], formes:{} }; } }
    async function ecrire(ens, o){
      if (o.codes === undefined){ const c = await lire(ens); if (!c.ok) throw new Error("coffre illisible"); o = Object.assign({}, o, { codes:c.codes, noms:c.noms }); }   /* 1er déc. : changer le partage n'efface plus les codes publiés des élèves */
      let j = localStorage.getItem("passPartageJeton");
      if (!j){ j = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))); localStorage.setItem("passPartageJeton", j); }
      if (await rpc("coffre_ecrire", { p_id:await id(ens), p_jeton:j, p_env:"public", p_data:JSON.stringify({ grp:o.grp, part:o.part, codes:o.codes || null, noms:o.noms || {}, suivi:o.suivi || suivis(), formes:formesPub(), t:Date.now() }) }) !== true) throw new Error("refus");
    }
    return { lire, ecrire };
  })();

  /* suivi des sorties : seulement pour les outils choisis (les plus chers); 14 nov. : sorties retirées (SORTIES = true pour les remettre) */
  const SUIVI_DEF = ["sertisseuse", "fileteuse"], SORTIES = false;
  const suivis = () => { if (!SORTIES) return []; try { const s = JSON.parse(localStorage.getItem("passSuivi") || "null"); return Array.isArray(s) ? s : SUIVI_DEF; } catch(e){ return SUIVI_DEF; } };

  /* ================= Registre ================= */
  const CLE = "passeportOutils", CLE_J = "passPartageJeton";
  function lireD(){ try { const d = JSON.parse(localStorage.getItem(CLE) || "null"); if (d && d.el) return d; } catch(e) {} return { el:{}, val:{}, grp:{}, vus:{}, mv:{} }; }
  let D = lireD();
  /* écoute : l'interface se redessine quand les données changent (ici ou par la synchro) */
  const ECOUTE = new Set();
  function signaler(quoi, x){ const ev = Object.assign({ quoi }, x || {}); ECOUTE.forEach(f => { try { f(ev); } catch(e){} }); }
  const sauver = () => { localStorage.setItem(CLE, JSON.stringify(D)); clearTimeout(sauver.p); sauver.p = setTimeout(() => { publierGrp(); envoyerSync(); }, 1500); signaler("sauver"); };

  /* liste publique des groupes (pour les boutons de l'élève) + partage, réécrite quand les groupes changent */
  async function publierGrp(){
    /* 27 nov. (élève : « Code inconnu » au magasin) : on publiait les codes AVANT d'avoir reçu le registre du coffre. Un appareil en retard
       (ou vide) effaçait alors les codes des élèves ajoutés ailleurs. On attend la première synchronisation, et jamais un registre vide. */
    if (!moi() || !window.__syncOk || !Object.values(D.el).some(e => !e.x && e.c)) return; const L = groupes().filter(g => g !== "À classer"), C = codesPub(L), sig = Object.values(D.el).filter(e => !e.x && e.c && e.k).map(e => e.c + e.k + prenomCarte(e.p)).sort().join(),
      k = JSON.stringify(["n1", L, PART, C, suivis(), formesPub(), sig]);   /* 27 nov. : « n1 » = republier une fois avec les prénoms chiffrés (noms), oubliés à l'écriture */
    if (window.ADMIN) cartesPub().catch(() => {});   /* a sa propre mémoire : seulement les cartes nouvelles ou changées */
    if (localStorage.getItem("passGrpPub") === k) return;
    /* 1er déc. (Jeremy : « Michel et Sylvain sont liés au groupe 2508PLC1 et ne peuvent ni approuver ni voir les signalements ») : la liste publiée
       avait part:{} — un appareil avec un partage vide ou périmé (lecture ratée) réécrivait la rangée et effaçait les enseignants partagés.
       Le partage en ligne fait foi (partage() l'écrit avant d'appeler ceci) : on le relit et on ne publie rien si la lecture échoue. */
    const S = await PARTAGE.lire(moi()); if (!S.ok) return; PART = S.part;
    try { await PARTAGE.ecrire(moi(), { grp:L, part:PART, codes:C, noms:await nomsPub() }); localStorage.setItem("passGrpPub", k); } catch(e) {}
  }
  /* 25 nov. (Jeremy : « les élèves écrivent leur code pour voir leur carte ») : code à 5 chiffres → sa carte (une rangée par élève, jamais de liste). */
  async function cartesPub(){ if (!window.ELEVE_CARTES) return;
    const faits = (() => { try { return JSON.parse(localStorage.getItem("passCartesPub") || "{}"); } catch(e){ return {}; } })();
    for (const e of Object.values(D.el)) { if (e.x || !e.c || !e.k) continue; const sig = "v2|" + e.k + "|" + ELEVE_CARTES.prenomN(e.p) + "|" + (e.g || "");   /* v2 (27 nov.) : republie toutes les cartes avec le prénom exigé */ if (faits[e.c] === sig) continue;
      if (await ELEVE_CARTES.publierCode(e).catch(() => false)) faits[e.c] = sig; }
    try { localStorage.setItem("passCartesPub", JSON.stringify(faits)); } catch(e){} }
  /* 25 nov. : le prénom est publié CHIFFRÉ avec la clé de la carte de l'élève (code + clé du collant) : seul celui qui scanne la carte peut le lire. */
  const prenomCarte = p => String(p || "").trim().split(/\s+/)[0].slice(0, 20);
  async function nomsPub(){ const N = {}, te = new TextEncoder();
    for (const e of Object.values(D.el)) { if (e.x || !e.c || !e.k || !prenomCarte(e.p)) continue;
      try { const cle = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("metier+|carte|" + e.c + "|" + e.k)), "AES-GCM", false, ["encrypt"]);
        const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv }, cle, te.encode(prenomCarte(e.p))));
        N[e.c] = btoa(String.fromCharCode(...iv, ...ct)); } catch(x) {} }
    return N; }
  /* démonstration (14 nov.) : une signature d'élève devient « formé » seulement quand l'enseignant a vu les manipulations */
  const forme = v => !!(v && v.d && (v.m || !v.s)), aDemo = v => !!(v && v.d && v.s && !v.m);
  /* codes des élèves déjà formés, par outil (numéros seulement) : l'élève formé ne refait pas la formation sur un autre appareil */
  const formesPub = () => { const F = {}; for (const k in D.val){ const v = D.val[k]; if (!forme(v)) continue; const [eid, oid] = k.split("|"), e = D.el[eid];
    if (e && !e.x && e.c) (F[oid] = F[oid] || []).push(e.c); } for (const o in F) F[o].sort(); return F; };
  /* codes des élèves (14 nov.; 5 chiffres depuis le 25 nov.) : seuls les numéros sont publics, jamais les prénoms */
  const codesPub = L => { const C = {}; L.forEach(g => C[g] = []); Object.values(D.el).forEach(e => { if (!e.x && e.c && C[e.g]) C[e.g].push(e.c); }); return C; };
  function codeLibre(){ const pris = new Set(Object.values(D.el).filter(e => !e.x && e.c).map(e => e.c));
    for (let i = 0; i < 5000; i++){ const c = String(10000 + Math.floor(Math.random() * 90000)); if (!pris.has(c)) return c; } return ""; }
  /* 25 nov. (Jeremy : « des codes à 5 chiffres », tout changer) : le nouveau code se calcule à partir de l'identifiant de l'élève :
     chaque appareil obtient le même code, sans conflit de synchronisation. */
  function codes5(){ const L = Object.entries(D.el).filter(([, e]) => !e.x && e.c && String(e.c).length < 5).sort((a, b) => a[0].localeCompare(b[0])); if (!L.length) return false;
    const pris = new Set(Object.values(D.el).filter(e => !e.x && e.c && String(e.c).length === 5).map(e => e.c));
    for (const [id, e] of L){ let h = 2166136261; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      let n = h % 90000; while (pris.has(String(10000 + n))) n = (n + 7919) % 90000; e.c = String(10000 + n); pris.add(e.c); e.t = Date.now(); }
    return true; }
  /* 25 nov. : clé de la carte étudiante (6 caractères, sans lettres qui se confondent) : collant « MP-12345-K7Q9X2 » */
  function cleCarte(){ const A = "ACDEFGHJKLMNPQRTUVWXY3479", r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map(x => A[x % A.length]).join(""); }
  const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  /* code et clé manquants (et codes à moins de 5 chiffres, administrateur) : fait à chaque affichage du registre (dessiner) */
  function migrer(){ let mig = window.ADMIN ? codes5() : false; Object.values(D.el).forEach(e => { if (!e.x && !e.c){ e.c = codeLibre(); e.t = Date.now(); mig = true; } if (!e.x && !e.k){ e.k = cleCarte(); e.t = Date.now(); mig = true; } }); if (mig) sauver(); return mig; }
  /* enseignant régulier : seulement les groupes qui lui sont assignés (partagés par l'administrateur), 15 nov. */
  const groupes = () => Object.keys(D.grp).filter(g => D.grp[g] && !D.grp[g].x && (window.ADMIN !== false || HOTES[g])).sort((a, b) => a.localeCompare(b, "fr"));
  const eleves = g => Object.entries(D.el).filter(([, e]) => !e.x && e.g === g).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => a.p.localeCompare(b.p, "fr"));
  /* fusion de deux appareils : élément par élément, le plus récent gagne (t) */
  function fusion(a, b){ const A = JSON.parse(a || "null") || { el:{}, val:{}, grp:{}, vus:{}, mv:{} }, B = JSON.parse(b || "null") || { el:{}, val:{}, grp:{}, vus:{}, mv:{} };
    for (const k of ["el", "val", "grp", "vus", "mv"]){ A[k] = A[k] || {}; const y = B[k] || {};
      for (const i in y){ const x = A[k][i]; if (!x || (typeof y[i] === "object" ? (y[i].t || 0) > (x.t || 0) : y[i] > x)) A[k][i] = y[i]; } }
    return JSON.stringify(A); }
  /* groupe d'une signature : celui écrit par l'élève s'il existe; sinon le seul groupe où ce prénom est déjà; sinon « À classer » */
  function groupeDe(g, p){
    const gs = groupes(), k = sansAcc(g).replace(/\s+/g, ""); const t = gs.find(x => sansAcc(x).replace(/\s+/g, "") === k); if (t) return t;
    /* 30 nov. : groupe renommé (code corrigé) : une signature qui porte encore l'ancien code va dans le nouveau groupe */
    { const v = Object.keys(D.grp).find(x => D.grp[x] && D.grp[x].x && D.grp[x].vers && sansAcc(x).replace(/\s+/g, "") === k); if (v){ let n = D.grp[v].vers, i = 0; while (D.grp[n] && D.grp[n].x && D.grp[n].vers && i++ < 9) n = D.grp[n].vers; return n; } }
    if (g && g.trim()) return g.trim();
    const kp = sansAcc(p), ou = [...new Set(Object.values(D.el).filter(e => !e.x && sansAcc(e.p) === kp).map(e => e.g))];
    return ou.length === 1 ? ou[0] : "À classer"; }
  function trouverEleve(p, g){
    const k = sansAcc(p); const t = Object.entries(D.el).find(([, e]) => !e.x && e.g === g && sansAcc(e.p) === k);
    if (t) return t[0]; const id = nid(); D.el[id] = { p, g, c:codeLibre(), k:cleCarte(), t:Date.now() };
    if (!D.grp[g]) D.grp[g] = { t:Date.now() }; return id; }

  /* signatures déposées par les élèves (chiffrées pour ma clé) : places passeport|<moi>|0, 1, 2…; aussi les morceaux de registre des collègues.
     Renvoie null (déjà en cours ou sans session) ou { neufs, mvts, g } (g = groupe de la 1re signature, pour l'affichage). */
  let RELEVE = false;
  async function releve(){
    if (RELEVE) return null; RELEVE = true; let n = 0, vides = 0, neufs = 0, mvts = 0, g1 = "";
    try {
      const s = await COFFRE.session(); if (!s) return null;
      for (let i = 0; i < 400 && vides < 6; i++){
        const nom = "passeport|" + s.id + "|" + i; let x = null;
        try { x = await COFFRE.prendre(nom); } catch(e) { x = null; }
        if (!x){ vides++; continue; } vides = 0; n++;
        if (x.k === "cle" || x.k === "sync"){ const R = await SY.recevoir(s.id, x); if (R.garder) continue; if (R.ok && appliquerSync(R.ok, x.de)) neufs++; try { await COFFRE.jeter(nom); } catch(e) {} continue; }
        if (!D.vus[x.uid] && x.k){ /* sortie ou retour d'un outil */
          const pc = x.c && Object.entries(D.el).find(([, e]) => !e.x && e.c === x.c);
          const g = pc ? pc[1].g : groupeDe(x.g, prenom(x.p)), eid = pc ? pc[0] : trouverEleve(prenom(x.p) || "Élève " + (x.c || ""), g);
          D.mv = D.mv || {}; D.mv[x.uid] = { e:eid, o:x.o, k:x.k === "retour" ? "retour" : "sortie", d:x.t, t:Date.now() };
          D.vus[x.uid] = Date.now(); mvts++;
        } else if (!D.vus[x.uid]){
          const parCode = x.c && (Object.entries(D.el).find(([, e]) => !e.x && e.c === x.c && e.g === x.g) || Object.entries(D.el).find(([, e]) => !e.x && e.c === x.c));
          const g = parCode ? parCode[1].g : groupeDe(x.g, prenom(x.p)), eid = parCode ? parCode[0] : trouverEleve(prenom(x.p) || "Élève " + (x.c || ""), g), k = eid + "|" + x.o, v = D.val[k];
          if (!v || !v.d || v.d < x.t){ D.val[k] = { d:x.t, s:x.s, n:x.n, m:v && v.m || undefined, t:Math.max(x.t || 0, (v && v.t || 0) + 1) }; neufs++; }
          D.vus[x.uid] = Date.now();
          if (!g1) g1 = g;
        }
        try { await COFFRE.jeter(nom); } catch(e) {}
      }
      if (neufs || mvts){ sauver(); signaler("releve", { neufs, mvts }); }
      return { neufs, mvts, g:g1 };
    } finally { RELEVE = false; }
  }

  /* ================= Synchronisation avec les collègues (15 nov., « ça doit être pareil ») : sync-partage.js.
     Les codes des élèves sont ceux de l'enseignant qui a partagé le groupe (HOTES = groupes qu'on m'a partagés → son compte). ================= */
  const SY = SYNC("passeport"), ENV = "passSyncEnv";
  let HOTES = {}, PART = {}, COMPTES = {};   /* PART = { groupe: [comptes des collègues] } */
  const amisDe = g => [...new Set([...(PART[g] || []), ...(HOTES[g] ? [HOTES[g]] : [])])].filter(id => id !== moi() && COMPTES[id] && COMPTES[id].pub);
  const lireEnv = () => { try { return JSON.parse(localStorage.getItem(ENV) || "{}"); } catch(e){ return {}; } };
  let SYNC_EN = false;
  async function envoyerSync(){
    const m = moi(); if (!m || SYNC_EN) return; SYNC_EN = true;
    try {
      const E = lireEnv(), amis = {}; Object.keys(D.grp).forEach(g => amisDe(g).forEach(a => (amis[a] = amis[a] || []).push(g)));
      for (const a in amis){ const G = new Set(amis[a]), e = E[a] = E[a] || {}, lot = [];
        for (const g of G) if (D.grp[g] && (D.grp[g].t || 0) > (e["g:" + g] || 0)) lot.push(["grp", g, D.grp[g]]);
        for (const id in D.el){ const x = D.el[id]; if (!G.has(x.g)) continue;
          if ((x.t || 0) > (e["e:" + id] || 0)) lot.push(["el", id, x]);
          for (const k in D.val) if (k.startsWith(id + "|") && (D.val[k].t || 0) > (e["v:" + k] || 0)) lot.push(["val", k, D.val[k]]); }
        for (let i = 0; i < lot.length; i += 30){ const P = { grp:{}, el:{}, val:{} }, mo = lot.slice(i, i + 30); mo.forEach(([t, k, v]) => P[t][k] = v);
          if (!await SY.envoyer(m, a, COMPTES[a].pub, P)) break;
          mo.forEach(([t, k, v]) => e[(t === "grp" ? "g:" : t === "el" ? "e:" : "v:") + k] = v.t || 0); localStorage.setItem(ENV, JSON.stringify(E)); }
      }
    } catch(e) {} finally { SYNC_EN = false; }
  }
  /* morceau reçu d'un collègue : fusion élément par élément (le plus récent gagne), élèves reconnus par prénom ou code */
  function appliquerSync(P, de){
    const E = lireEnv(), e = E[de] = E[de] || {}; let ch = false;
    const plusNeuf = (a, b) => !a || (b.t || 0) > (a.t || 0);
    for (const g in P.grp || {}){ if (plusNeuf(D.grp[g], P.grp[g])){ D.grp[g] = P.grp[g]; ch = true; } e["g:" + g] = P.grp[g].t || 0; }
    for (const id in P.el || {}){ const x = P.el[id], auteur = HOTES[x.g] === de, proprio = (PART[x.g] || []).includes(de);
      if (!D.el[id] && !x.x){ /* même élève sous un autre identifiant chez moi ? on garde le sien */
        const L = Object.keys(D.el).find(l => { const y = D.el[l]; return !y.x && y.g === x.g && (sansAcc(y.p) === sansAcc(x.p) || (x.c && y.c === x.c)); });
        if (L){ const t = Date.now(); D.el[id] = Object.assign({}, D.el[L]);
          for (const k of Object.keys(D.val)) if (k.startsWith(L + "|")){ const nk = id + k.slice(L.length); if (plusNeuf(D.val[nk], D.val[k])) D.val[nk] = D.val[k]; D.val[k] = { d:0, t }; e["v:" + k] = t; }
          D.el[L] = { x:1, t, g:x.g, p:"" }; e["e:" + L] = t; } }
      const y = D.el[id];
      if (plusNeuf(y, x)){ D.el[id] = Object.assign({}, x); if (proprio && y && y.c) D.el[id].c = y.c; ch = true; }
      else if (auteur && x.c && y.c !== x.c){ y.c = x.c; ch = true; }
      if (auteur && x.c) Object.entries(D.el).forEach(([l, z]) => { if (l !== id && !z.x && z.c === x.c){ z.c = codeLibre(); z.t = Date.now(); } });
      e["e:" + id] = x.t || 0; }
    for (const k in P.val || {}){ if (plusNeuf(D.val[k], P.val[k])){ D.val[k] = P.val[k]; ch = true; } e["v:" + k] = P.val[k].t || 0; }
    localStorage.setItem(ENV, JSON.stringify(E)); return ch;
  }
  /* groupes que des collègues me partagent */
  async function lireHotes(){
    const m = moi(); if (!m) return; const H = {};
    await Promise.all(Object.keys(COMPTES).filter(id => id !== m && !COMPTES[id].eleve).map(async id => { const P = await PARTAGE.lire(id); for (const g in P.part) if ((P.part[g] || []).includes(m)) H[g] = id; }));
    HOTES = H; try { localStorage.setItem("passVisibles", window.ADMIN ? "" : JSON.stringify(Object.keys(H))); } catch(e) {} signaler("hotes"); let n = false; for (const g in H) if (!D.grp[g] || D.grp[g].x){ D.grp[g] = { t:Date.now() }; n = true; } if (n){ sauver(); signaler("hotes"); } else envoyerSync(); }
  /* comptes.json, droits (seul l'administrateur ou un chef de groupe crée ou efface des élèves et des groupes), partages, groupes partagés */
  async function chargerComptes(){
    try { COMPTES = (await (await fetch("comptes.json", { cache:"no-store" })).json()).comptes || {}; } catch(e) {}
    window.ADMIN = !!(moi() && COMPTES[moi()] && (COMPTES[moi()].admin || COMPTES[moi()].chef));   /* 25 nov. : chef de groupe = mêmes droits dans la Gestion d'atelier */
    signaler("droits");
    if (moi()) { const P = await PARTAGE.lire(moi()); if (P.ok) PART = P.part; } publierGrp(); lireHotes();   /* 1er déc. : lecture ratée (réseau lent, TNI) ≠ « aucun partage » */
    signaler("partage");
  }
  /* un groupe (enseignants qui le partagent) : même enregistrement que la fenêtre Partager */
  async function partage(g, L){ const N = JSON.parse(JSON.stringify(PART || {})); if (L.length) N[g] = L; else delete N[g];
    await PARTAGE.ecrire(moi(), { grp:groupes().filter(x => x !== "À classer"), part:N }); PART = N; localStorage.removeItem("passGrpPub"); publierGrp(); envoyerSync(); }
  /* tous les partages d'un coup (fenêtre « Partager avec des collègues » du registre) */
  async function partageTout(N){ await PARTAGE.ecrire(moi(), { grp:groupes().filter(g => g !== "À classer"), part:N }); PART = N; localStorage.removeItem("passGrpPub"); }
  /* synchro du coffre (sorte « passeport »), une seule fois */
  let DEMARRE = null;
  function demarrer(){
    if (DEMARRE) return DEMARRE;
    DEMARRE = COFFRE.demarrer("passeport", { cles:[CLE, CLE_J, "passQrTailles", "passSuivi", SY.cle], fusion:{ [CLE]:fusion }, apres:() => { D = lireD(); signaler("sync"); } })
      .then(() => { window.__syncOk = true; D = lireD(); publierGrp(); signaler("sync"); }).catch(() => {});   /* hors ligne : l'envoi échoue aussi, rien n'est écrasé */
    return DEMARRE;
  }

  /* ================= Opérations (cœur synchrone, utilisé tel quel par passeport.html) ================= */
  const nomGroupe = g => String(g || "").trim().replace(/[<>"]/g, "").slice(0, 20);
  function sCreer(g){ D.grp[g] = { t:Date.now() }; localStorage.setItem("passeportGroupe", g); sauver(); }
  function sAjouter(g, liste){ const L = (Array.isArray(liste) ? liste : String(liste || "").split("\n")).map(prenom), ok = L.filter(p => p.length >= 2);
    const ids = ok.map(p => trouverEleve(p, g)); sauver(); return { ids, ignores:L.filter(p => p.length < 2) }; }
  /* 29 nov. (Jeremy : « il me bloque pour effacer un groupe ») : un groupe peut exister seulement par ses élèves (aucune fiche dans D.grp). */
  function sEffacer(g){ if (!g) return { ok:false, raison:"vide" }; if (HOTES[g]) return { ok:false, raison:"partage", hote:HOTES[g] };
    const t = Date.now(); for (const id in D.el) if (D.el[id].g === g){ D.el[id] = { x:1, t, g, p:"" }; for (const k in D.val) if (k.startsWith(id + "|")) D.val[k] = { d:0, t }; }
    D.grp[g] = { x:1, t }; sauver(); return { ok:true }; }
  /* 30 nov. (Jeremy : groupe « 2609… » créé par erreur, c'est le 2608) : corriger le code d'un groupe. Tout ce qui porte le code suit :
     groupe de chaque élève (équipes, coffre par local, signatures : clés par élève, inchangées), fiche du groupe (locaux), enseignants partagés,
     groupe choisi. Nouveau code déjà pris = FUSION : les élèves rejoignent le groupe existant; prénoms en double signalés, jamais fusionnés.
     L'ancien code garde une fiche effacée { x:1, vers } (synchro des collègues; signature tardive avec l'ancien code → nouveau groupe).
     Codes publiés (codesPub, cartesPub, rangée partage-passeport) : refaits par publierGrp 1,5 s après sauver(), comme toute écriture. */
  const cleG = g => sansAcc(g).replace(/[^a-z0-9]/g, "");
  function sApercuRenommer(a, n){
    a = String(a || ""); n = nomGroupe(n).toUpperCase().replace(/\s+/g, "");
    if (!a || !n) return { ok:false, raison:"vide" };
    if (!/^[A-Z0-9-]{3,20}$/.test(n)) return { ok:false, raison:"format" };
    if (n === a) return { ok:false, raison:"pareil" };
    if (HOTES[a]) return { ok:false, raison:"partage", hote:HOTES[a] };
    const tous = [...new Set([...Object.keys(D.grp).filter(g => D.grp[g] && !D.grp[g].x), ...Object.values(D.el).filter(e => !e.x).map(e => e.g)])];
    const cible = tous.find(g => g !== a && cleG(g) === cleG(n)) || n;
    if (HOTES[cible]) return { ok:false, raison:"partage", hote:HOTES[cible] };
    const de = eleves(a), vers = eleves(cible), fusion = vers.length > 0 || !!(D.grp[cible] && !D.grp[cible].x);
    if (!de.length && !(D.grp[a] && !D.grp[a].x)) return { ok:false, raison:"introuvable" };
    const doublons = []; de.forEach(e => { const m = vers.filter(y => sansAcc(y.p) === sansAcc(e.p)); if (m.length) doublons.push({ p:e.p, ids:[e.id, ...m.map(y => y.id)] }); });
    const eqA = new Set(de.map(e => e.eq).filter(Boolean)), eqC = [...new Set(vers.map(e => e.eq).filter(Boolean))].filter(q => eqA.has(q)).sort((x, y) => x - y);
    const locaux = [...new Set([...atsDe(D.grp, cible), ...atsDe(D.grp, a)])], enseignants = [...new Set([...(PART[cible] || []), ...(PART[a] || [])])];
    return { ok:true, ancien:a, nouveau:cible, fusion, nb:de.length, nbCible:vers.length, doublons, equipesCommunes:eqC, locaux, enseignants,
      changePartage:JSON.stringify((PART[cible] || []).slice().sort()) !== JSON.stringify(enseignants.slice().sort()) || !!PART[a] };
  }
  function sRenommer(a, n){
    const A = sApercuRenommer(a, n); if (!A.ok) return A; const c = A.nouveau, t = Date.now(), ids = [];
    for (const id in D.el){ const e = D.el[id]; if (!e.x && e.g === a){ e.g = c; e.t = t; ids.push(id); } }
    const g0 = D.grp[a] && !D.grp[a].x ? D.grp[a] : {}, g1 = D.grp[c] && !D.grp[c].x ? D.grp[c] : {};
    const x = Object.assign({}, g0, g1, { t }); delete x.x; delete x.vers; delete x.at; if (A.locaux.length) x.ats = A.locaux; else delete x.ats; D.grp[c] = x;
    D.grp[a] = { x:1, t, vers:c };
    try { if (localStorage.getItem("passeportGroupe") === a) localStorage.setItem("passeportGroupe", c); } catch(e){}
    const N = JSON.parse(JSON.stringify(PART || {})); if (A.enseignants.length) N[c] = A.enseignants; delete N[a];
    PART = N; try { localStorage.removeItem("passGrpPub"); } catch(e){}
    sauver(); return Object.assign({}, A, { ids, part:N });
  }
  /* fiche de l'élève (passeport eleveOuvrir) : prénom + groupe; équipe (0 = aucune : son coffre par local est retiré aussi); clé de carte */
  function sModifier(id, ch){ const e = D.el[id]; if (!e || e.x) return { ok:false, raison:"introuvable" }; ch = ch || {}; let fait = false;
    if ("p" in ch){ const p = prenom(ch.p); if (p.length < 2) return { ok:false, raison:"prenom" }; e.p = p; if (ch.g) e.g = ch.g; fait = true; }
    else if (ch.g){ e.g = ch.g; fait = true; }
    if ("eq" in ch){ const n = +ch.eq || 0; e.eq = n || undefined; if (!n) delete e.cfa; fait = true; }
    if (ch.k){ e.k = String(ch.k); fait = true; }
    if (!fait) return { ok:false, raison:"rien" }; e.t = Date.now(); sauver(); return { ok:true }; }
  function sRetirer(id){ const e = D.el[id]; if (!e || e.x) return { ok:false, raison:"introuvable" }; e.x = 1; e.t = Date.now(); sauver(); return { ok:true }; }
  function sEquipes(g, plan){ const ch = []; for (const id in plan || {}){ const e = D.el[id]; if (!e || e.x || e.g !== g) continue; const n = +plan[id] || 0; if ((e.eq || 0) === n) continue;
      e.eq = n || undefined; if (!n) delete e.cfa; e.t = Date.now(); ch.push(id); }
    if (ch.length) sauver(); return { ok:true, changes:ch }; }
  const atsDe = (Gr, g) => { const x = (Gr || {})[g] || {}; return x.ats || (x.at ? [x.at] : []); };
  function sLocaux(g, L){ const x = Object.assign({}, D.grp[g] || {}, { ats:[].concat(L || []), t:Date.now() }); delete x.at; D.grp[g] = x; sauver(); return { ok:true }; }
  /* 30 nov. (section native Gestion de classe › Formations) : mêmes écritures que caseOuvrir de passeport.html (test d'équivalence octet par octet)
     "demo" = compétence démontrée (après la théorie signée), "valider" = validé par l'enseignant (sans signature), "retirer" = formation retirée */
  function sFormation(eid, oid, quoi){ const e = D.el[eid], k = eid + "|" + oid, v = D.val[k]; if (!e || e.x || !oid) return { ok:false, raison:"introuvable" };
    if (quoi === "demo"){ if (!aDemo(v)) return { ok:false, raison:"etat" }; D.val[k] = Object.assign({}, v, { m:Date.now(), t:Date.now() }); }
    else if (quoi === "retirer"){ if (!v || !v.d) return { ok:false, raison:"etat" }; D.val[k] = { d:0, t:Date.now() }; }
    else if (quoi === "valider"){ if (v && v.d) return { ok:false, raison:"etat" }; D.val[k] = { d:Date.now(), m:Date.now(), t:Date.now() }; }
    else return { ok:false, raison:"quoi" };
    sauver(); return { ok:true }; }
  /* liste des formations (outils) : protocoles.json, ou la copie plus récente gardée par l'administrateur (même règle que passeport.html) */
  let PROT = null;
  async function chargerProt(){ let P = { outils:[] };
    try { P = await (await fetch("protocoles.json?t=" + Date.now(), { cache:"no-store" })).json(); } catch(e) {}
    try { const c = JSON.parse(localStorage.getItem("protocolesCache") || "null"); if (c && (c.maj || 0) > (P.maj || 0)) P = c; } catch(e) {}
    if (!P || !Array.isArray(P.outils)) P = { outils:[] }; PROT = P; return P; }
  const DEMO_DEF = ["Faire une utilisation complète de l'outil devant l'enseignant."], demoDe = o => (o && o.demo && o.demo.length) ? o.demo : DEMO_DEF;

  /* ================= API publique ================= */
  const copie = o => JSON.parse(JSON.stringify(o));
  const progDe = g => /PLC/i.test(g) ? "plomberie" : /EGI/i.test(g) ? "egi" : "";
  const depDe = g => { try { if (window.sessionDEP) return sessionDEP(g); } catch(e){} const m = String(g || "").match(/^(\d{2})(\d{2})/); if (!m || +m[2] < 1 || +m[2] > 12) return 0; const d = new Date();
    const ec = (d.getFullYear() - (2000 + +m[1])) * 12 + (d.getMonth() + 1 - +m[2]); return ec < 0 ? 1 : Math.floor(ec / 6) + 1; };
  let PRET = null;
  const T = () => { try { return window.top; } catch(e){ return window; } };
  const API = {
    __inst:true,
    pret(){ if (PRET) return PRET; PRET = (async () => { const s = await COFFRE.session(); if (!window.__moi) window.__moi = s && s.id;
        await Promise.all([chargerComptes(), demarrer()]); migrer(); return { moi:moi(), admin:window.ADMIN }; })(); return PRET; },
    admin:() => window.ADMIN, moi,
    async groupes(){ const nb = {}; Object.values(D.el).forEach(e => { if (!e.x) nb[e.g] = (nb[e.g] || 0) + 1; });
      /* 30 nov. : aussi les groupes qui n'existent que par leurs élèves (sans fiche D.grp), comme la liste de l'ancienne Gestion d'atelier */
      const L = groupes(); if (window.ADMIN !== false) Object.keys(nb).forEach(g => { if (g && !L.includes(g) && !(D.grp[g] && D.grp[g].x)) L.push(g); }); L.sort((a, b) => a.localeCompare(b, "fr"));
      return L.map(g => ({ g, nb:nb[g] || 0, enseignants:(PART[g] || []).slice(), hote:HOTES[g] || null, locaux:atsDe(D.grp, g), prog:progDe(g), dep:depDe(g) })); },
    async eleves(g){ return copie(eleves(g)); },
    async eleve(id){ const e = D.el[id]; return e && !e.x ? copie(Object.assign({ id }, e)) : null; },
    /* 18 déc. : élèves retirés qui avaient une carte (pour désactiver leur carte au serveur); un code repris par un élève actif est exclu */
    async retires(){ const act = new Set(Object.values(D.el).filter(e => !e.x && e.c).map(e => String(e.c)));
      return Object.keys(D.el).filter(id => D.el[id].x && D.el[id].c && D.el[id].k && !act.has(String(D.el[id].c))).map(id => ({ id, c:String(D.el[id].c), k:String(D.el[id].k), g:D.el[id].g || "" })); },
    async creerGroupe(g, o){ o = o || {}; g = nomGroupe(g); if (!g) return { ok:false, raison:"vide" }; sCreer(g); signaler("creer", { g });
      const L = [].concat(o.enseignants || []); let p = null; if (L.length){ try { await partage(g, L); p = true; } catch(e){ p = false; } signaler("partage", { g }); }
      return { ok:true, g, partage:p }; },
    async ajouterEleves(g, liste){ if (!g) return { ok:false, raison:"vide", ids:[], ignores:[] }; const r = sAjouter(g, liste); signaler("ajouter", { g, ids:r.ids }); return Object.assign({ ok:true }, r); },
    async modifierEleve(id, ch){ const g0 = (D.el[id] || {}).g, r = sModifier(id, ch); if (r.ok) signaler("modifier", { g:g0, ids:[id] }); return r; },
    async retirerEleve(id){ const g = (D.el[id] || {}).g, r = sRetirer(id); if (r.ok) signaler("retirer", { g, ids:[id] }); return r; },
    async effacerGroupe(g){ const r = sEffacer(g); if (r.ok) signaler("effacer", { g }); return r; },
    /* 30 nov. : corriger le code d'un groupe (fusion si le nouveau code existe). apercuRenommer n'écrit rien. */
    async apercuRenommer(a, n){ return copie(sApercuRenommer(a, n)); },
    async renommerGroupe(a, n){ const r = sRenommer(a, n); if (!r.ok) return r; let p = null;
      if (r.changePartage){ try { await partageTout(r.part); p = true; } catch(e){ p = false; } }   /* échec : PART est déjà changé, publierGrp le réécrit */
      envoyerSync(); signaler("renommer", { g:r.nouveau, ancien:a, ids:r.ids }); const o = copie(r); delete o.part; o.partage = p; return o; },
    async equipes(g){ const R = {}; eleves(g).forEach(e => { if (e.eq) R[e.id] = e.eq; }); return R; },
    async placerEquipes(g, plan){ const r = sEquipes(g, plan); if (r.changes.length) signaler("equipes", { g, ids:r.changes }); return r; },
    async enseignants(g){ return (PART[g] || []).slice(); },
    async partager(g, L){ await partage(g, [].concat(L || [])); signaler("partage", { g }); return { ok:true }; },
    async locaux(g){ return atsDe(D.grp, g).slice(); },
    async reglerLocaux(g, L){ if (!g) return { ok:false, raison:"vide" }; const r = sLocaux(g, L); signaler("locaux", { g }); return r; },
    async etiquettes(g, format, opt){ const f = API._imprimeur; if (!f) return false; try { return f(g, format, opt) !== false; } catch(e){ return false; } },
    /* formations (30 nov.) : outils à signer, registre du groupe (état de chaque élève pour chaque outil), signature, écriture */
    async formations(){ const P = await chargerProt(); return copie(P.outils.map(o => ({ id:o.id, nom:o.nom, demo:demoDe(o) }))); },
    async registre(g){ const P = PROT || await chargerProt(), O = P.outils;
      return copie({ outils:O.map(o => ({ id:o.id, nom:o.nom, demo:demoDe(o) })), eleves:eleves(g).map(e => ({ id:e.id, p:e.p, c:e.c, eq:e.eq || 0,
        f:Object.fromEntries(O.map(o => { const v = D.val[e.id + "|" + o.id];
          return [o.id, forme(v) ? { etat:"forme", d:v.d, m:v.m || 0, sig:!!(v.s && v.s.length), n:v.n || 0 } : aDemo(v) ? { etat:"demo", d:v.d, sig:true, n:v.n || 0 } : { etat:"" }]; })) })) }); },
    async signature(eid, oid){ const v = D.val[eid + "|" + oid]; return v && v.s && v.s.length ? copie(v.s) : null; },
    async formation(eid, oid, quoi){ const g = (D.el[eid] || {}).g, r = sFormation(eid, oid, quoi); if (r.ok) signaler("formation", { g, ids:[eid] }); return r; },
    async elevesCartes(g){ return Object.values(D.el).filter(e => !e.x && e.g === g && e.c && e.k).map(e => ({ c:String(e.c), k:e.k, p:e.p })); },
    /* activation automatique des cartes (js/admin-sec-classe.js; 29 nov.) : groupes dont un élève n'a pas de carte → CARTE_CX.activerTous (une publication) */
    async activerCartes(gs, o){ const W = T(); if (!W.ACCES || !W.ACCES._cx || !W.CARTE_CX) throw new Error("Ouvre la Gestion de classe depuis l'Administration.");
      const L = (gs && gs.length ? gs : groupes()).map(g => ({ g, eleves:Object.values(D.el).filter(e => !e.x && e.g === g && e.c && e.k).map(e => ({ c:String(e.c), k:e.k, p:e.p })) })).filter(x => x.eleves.length);
      await W.ACCES._cx.charger(); const A = await W.CARTE_CX.aActiver(L); if (!A.length) return { faits:[] };
      return W.CARTE_CX.activerTous(A, o || {}); },
    async cleCarte(){ return cleCarte(); },
    async comptes(){ return COMPTES; },
    surChangement(fn){ ECOUTE.add(fn); return () => ECOUTE.delete(fn); },
    /* internes (passeport.html, outils-atelier.html) : mêmes fonctions que l'ancien code du registre, synchrones */
    _:{ get D(){ return D; }, set D(v){ D = v; }, get PART(){ return PART; }, set PART(v){ PART = v; }, get HOTES(){ return HOTES; }, get COMPTES(){ return COMPTES; }, get ADM(){ return window.ADMIN; },
      CLE, CLE_J, SY, PARTAGE, lireD, sauver, publierGrp, cartesPub, nomsPub, formesPub, codesPub, codeLibre, codes5, cleCarte, nid, migrer, groupes, eleves, fusion, groupeDe, trouverEleve,
      releve, envoyerSync, appliquerSync, lireHotes, chargerComptes, partage, partageTout, demarrer, suivis, SORTIES, SUIVI_DEF, forme, aDemo, prenom, sansAcc, atsDe, nomGroupe,
      creer:sCreer, ajouter:sAjouter, renommer:sRenommer, apercuRenommer:sApercuRenommer, formation:sFormation, chargerProt, demoDe, effacer:sEffacer, modifier:sModifier, retirer:sRetirer, equipes:sEquipes, locaux:sLocaux, signaler }
  };
  window.CLASSE = API;
})();
