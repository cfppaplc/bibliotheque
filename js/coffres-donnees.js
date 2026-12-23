/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — coffres-donnees.js (30 nov.)
   Logique de DONNÉES des coffres, extraite de coffres.html (Jeremy : « Gestion de classe » = vraie section du panneau).
   Aucune interface ici. Même stockage (localStorage.coffresAtelier), même format, même synchro chiffrée
   (COFFRE.demarrer("coffres") + SYNC("coffres") entre collègues) et même rangée publique (metier+|coffres-pub|<compte>).
   Utilisé par coffres.html (vue élève et enseignant), js/coffres-admin.js et Administration → Gestion de classe.

   API publique (asynchrone ; les actions de l'administrateur rendent un brouillon { apercu:[{id,nom,texte}], vide, confirmer() }) :
     pret({releve}) → {moi, admin, chef}       surChangement(fn) → désabonner ; fn(raison, info) : "sauver" | "sync" | "releve" | "partages" | "inventaire"
     atelierCourant() / choisirAtelier(id)
     ateliers()                                 coffres(at?) → état officiel, attribution, contenu, inventaires en attente
     aValider()                                 approuver(id) ; refuser(id, note) ; approuverTousToutLa()
     attribuer(coffreId, {equipe|eleves})       ou attribuer({ id:{equipe, eleves} }) → brouillon
     contenu(coffreId) ; modifierContenu(coffreId, liste) ; modele(at) ; enregistrerModele(at, liste) ; copierModele(at, ids, liste?) → brouillon
     changementEquipe(ids, "rem"|"prise") → brouillon ; remettreEnOrdre(ids) → brouillon ; changerEtat(id, "ok"|"rem"|"prise")
     journal() ; annuler(entree) → brouillon
     locauxACreer() ; creerAteliersDesLocaux(L) → brouillon ; creerAtelier(nom, n) ; renommerAtelier ; ajouterCoffre ; renommerCoffre ; retirerCoffre ; partager(at, L)
     reglages() → {val} ; regler({val:"admin"|"ens"}) ; eleves(at) ; nbEquipes(at) ; releve() ; publier()
   Détail et exemples : /tmp/coffres-api.md (copie dans notes/historique-claude.md, 30 nov.).
   COFFRES._ = fonctions synchrones d'origine (pour coffres.html et coffres-admin.js). Aucune nouvelle donnée d'élève. */
window.COFFRES = (function(){
  "use strict";
  /* 30 nov. : une seule copie vivante par onglet : un cadre de même origine (ex. coffres.html caché pour imprimer les codes QR depuis
     Administration → Gestion de classe) réutilise celle de la page du haut (sinon deux copies de K s'écraseraient) */
  try { for (let w = window.parent; w && w !== window; w = w.parent){ if (w.COFFRES && w.COFFRES.__inst) return w.COFFRES; if (w === w.parent) break; } } catch(e){}
  const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function prenom(v){ const m = String(v || "").trim().split(/\s+/); let p = (m[0] || "").replace(/[^\p{L}'-]/gu, "").slice(0, 16);
    if (m[1] && /^\p{L}\.?$/u.test(m[1])) p += " " + m[1][0].toUpperCase() + "."; return p; }
  /* « 2 x clé à tuyau 14 po » → { q:2, n:"clé à tuyau 14 po" } */
  const lireListe = t => String(t || "").split("\n").map(l => l.trim()).filter(Boolean).slice(0, 80).map(l => { const m = l.match(/^(\d{1,3})\s*[x×]?\s+(.+)$/i); return m ? { q:+m[1], n:m[2].slice(0, 60) } : { q:1, n:l.slice(0, 60) }; });
  const ecrireListe = L => (L || []).map(x => (x.q > 1 ? x.q + " x " : "") + x.n).join("\n");
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);

  /* ---------- rangées publiques (aucune donnée d'élève) ---------- */
  const API = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLEAPI = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const hx = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
  const rpc = async (f, a) => { const r = await fetch(API + f, { method:"POST", signal:(self.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(20000) : undefined, headers:{ apikey:CLEAPI, "Content-Type":"application/json" }, body:JSON.stringify(a) }); if (!r.ok) throw new Error("coffre " + r.status); return r.json(); };
  async function lirePub(cle){ try { const r = await rpc("coffre_lire", { p_id:await hx(cle) }), row = r && r[0]; return row && row.data ? JSON.parse(row.data) : null; } catch(e){ return null; } }
  const PUB = { lire:ens => lirePub("metier+|coffres-pub|" + ens),
    async ecrire(ens, o){ let j = localStorage.getItem("coffresJeton");
      if (!j){ j = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))); localStorage.setItem("coffresJeton", j); }
      if (await rpc("coffre_ecrire", { p_id:await hx("metier+|coffres-pub|" + ens), p_jeton:j, p_env:"public", p_data:JSON.stringify(o) }) !== true) throw new Error("refus"); } };
  /* verrou de session (14 nov.) : rangée publique par coffre et par session; le 1er qui l'écrit la garde (jeton). Contenu : codes et heure seulement. */
  const VERROU = { id:(cid, ses) => hx("metier+|coffre-pris|" + cid + "|" + ses),
    async lire(cid, ses){ try { const r = await rpc("coffre_lire", { p_id:await this.id(cid, ses) }), row = r && r[0]; return row ? JSON.parse(row.data || "{}") : null; } catch(e){ return null; } },
    async prendre(cid, ses, jeton, o){ return (await rpc("coffre_ecrire", { p_id:await this.id(cid, ses), p_jeton:jeton, p_env:"public", p_data:JSON.stringify(o) })) === true; },
    async liberer(cid, ses, jeton){ try { return (await rpc("coffre_effacer", { p_id:await this.id(cid, ses), p_jeton:jeton })) === true; } catch(e){ return false; } } };
  const mesVerrous = () => { try { return JSON.parse(localStorage.getItem("coffresMesVerrous") || "{}"); } catch(e){ return {}; } };
  /* élève : dépôt chiffré pour l'enseignant (coffres|<ens>|n) et pour les collègues de l'atelier partagé */
  async function deposerEleve(ens, obj, P){
    const d = await (await fetch("comptes.json", { cache:"no-store" })).json(), C = d.comptes || {};
    const dep = async (id, pub) => { for (let n = 0; n < 400; n++){ try { await COFFRE.deposer("coffres|" + id + "|" + n, obj, pub); return true; } catch(e){ if (!/refus/.test(e.message)) throw e; } } return false; };
    if (!C[ens] || !(await dep(ens, C[ens].pub))) throw new Error("x");
    for (const id of ((P.part || {})[obj.at] || [])) if (id !== ens && C[id] && C[id].pub && !C[id].eleve){ try { await dep(id, C[id].pub); } catch(e) {} }
    return true; }

  /* ---------- état local ---------- */
  const CLE = "coffresAtelier";
  const vide = () => ({ at:{}, cf:{}, ev:{}, vus:{}, part:{}, reg:{} });   /* reg (29 nov.) : réglages de l'administrateur (qui valide, modèle de contenu par atelier) */
  function lireK(){ try { const d = JSON.parse(localStorage.getItem(CLE) || "null"); if (d && d.cf) return Object.assign(vide(), d); } catch(e) {} return vide(); }
  const K = lireK(), COMPTES = {}, PARTAGES = {};          /* objets stables : rechargés sur place */
  const remplacer = (o, n) => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, n); };
  const recharger = () => remplacer(K, lireK());
  let MOI = null, ADM = false, CHEF = false, SY = null;
  const sy = () => SY || (SY = SYNC("coffres"));
  let atCourant = () => localStorage.getItem("coffresAtelierChoisi") || "";
  const ECOUTE = new Set(); let emisS = 0;
  const emit = (r, i) => ECOUTE.forEach(f => { try { f(r, i); } catch(e) { setTimeout(() => { throw e; }); } });
  const sauver = () => { localStorage.setItem(CLE, JSON.stringify(K)); clearTimeout(sauver.p); sauver.p = setTimeout(() => { publier(); envoyerSync(); }, 1200);
    if (!emisS){ emisS = 1; setTimeout(() => { emisS = 0; emit("sauver"); }, 0); } };

  /* ---------- synchro entre collègues (15 nov.) ---------- */
  const ENV = "coffresSyncEnv";
  const lireEnv = () => { try { return JSON.parse(localStorage.getItem(ENV) || "{}"); } catch(e){ return {}; } };
  function amisCoffres(){ const A = {}, moi = MOI;
    for (const a in K.part) if (K.at[a] && !K.at[a].x) (K.part[a].l || []).forEach(id => { if (id !== moi) (A[id] = A[id] || new Set()); Object.entries(K.cf).forEach(([c, x]) => { if (!x.x && x.at === a && id !== moi) A[id].add(c); }); });
    for (const a in PARTAGES){ const id = PARTAGES[a].de; (A[id] = A[id] || new Set()); Object.keys(PARTAGES[a].cf).forEach(c => A[id].add(c)); }
    return A; }
  let SYNC_EN = false;
  async function envoyerSync(){
    const moi = MOI; if (!moi || SYNC_EN) return; SYNC_EN = true;
    try { const E = lireEnv(), A = amisCoffres();
      for (const a in A){ if (!COMPTES[a] || !COMPTES[a].pub) continue; const e = E[a] = E[a] || {}, lot = Object.entries(K.ev).filter(([u, v]) => A[a].has(v.cf) && (v.t || 0) > (e[u] || 0));
        for (let i = 0; i < lot.length; i += 40){ const m = lot.slice(i, i + 40); if (!await sy().envoyer(moi, a, COMPTES[a].pub, { ev:Object.fromEntries(m) })) break;
          m.forEach(([u, v]) => e[u] = v.t || 0); localStorage.setItem(ENV, JSON.stringify(E)); } }
    } catch(e) {} finally { SYNC_EN = false; }
  }
  function appliquerSync(P, de){ const E = lireEnv(), e = E[de] = E[de] || {}; let n = 0;
    for (const u in P.ev || {}){ const v = P.ev[u], x = K.ev[u]; if (!x || (v.t || 0) > (x.t || 0)){ K.ev[u] = v; if (!x) n++; } e[u] = v.t || 0; }
    /* 29 nov. : la liste changée par un collègue n'est plus appliquée toute seule (proposition à valider) */
    localStorage.setItem(ENV, JSON.stringify(E)); return n; }
  function fusion(a, b){ const A = Object.assign(vide(), JSON.parse(a || "null") || {}), B = JSON.parse(b || "null") || {};
    for (const k of ["at", "cf", "ev", "vus", "part", "reg"]){ const y = B[k] || {}; for (const i in y){ const x = A[k][i]; if (!x || (typeof y[i] === "object" ? (y[i].t || 0) > (x.t || 0) : y[i] > x)) A[k][i] = y[i]; } }
    return JSON.stringify(A); }

  /* ---------- ateliers et coffres ---------- */
  const numCf = n => (String(n || "").match(/\d+/) || [""])[0];
  /* Coffre retiré puis recréé (même atelier, même numéro ou même nom) = même identifiant : son code QR remarche. */
  function nouveauCoffre(at, nom){ const k = numCf(nom), bas = nom.toLowerCase();
    const id = Object.keys(K.cf).find(c => K.cf[c].x && K.cf[c].at === at && (k ? numCf(K.cf[c].nom) === k : (K.cf[c].nom || "").toLowerCase() === bas)) || "c" + nid();
    K.cf[id] = Object.assign({ liste:[], af:{ t:Date.now() } }, K.cf[id], { at, nom, t:Date.now() }); delete K.cf[id].x; return id; }   /* 29 nov. : un coffre neuf n'est attribué à personne */
  const ateliers = () => Object.entries(K.at).filter(([, a]) => !a.x).sort((a, b) => a[1].nom.localeCompare(b[1].nom, "fr"));
  /* coffres affichés : les miens + ceux des ateliers que des collègues partagent avec moi (lecture seule) */
  const coffresDe = at => { const M = Object.entries(K.cf).filter(([, c]) => !c.x && c.at === at).map(([id, c]) => Object.assign({ id, moi:true }, c));
    const S = PARTAGES[at] ? Object.entries(PARTAGES[at].cf).map(([id, c]) => Object.assign({ id, de:PARTAGES[at].de }, avecListe(id, c))) : [];
    return M.concat(S).sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric:true })); };
  const cfsAt = at => Object.entries(K.cf).filter(([, c]) => !c.x && c.at === at).map(([id, c]) => Object.assign({ id, moi:true }, c)).sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric:true }));
  const tousCfs = () => Object.entries(K.cf).filter(([, c]) => !c.x && K.at[c.at] && !K.at[c.at].x).map(([id, c]) => Object.assign({ id, moi:true }, c));
  /* 15 nov. : un collègue change la liste par un événement { k:"liste", lp:1, liste } envoyé par la synchro */
  const listeProf = (id, cf) => { let m = null; const D = decisions(); for (const u in K.ev){ const e = K.ev[u]; if (e.cf === id && e.k === "liste" && e.lp && (e.t || 0) > (cf.tl || cf.t || 0) && D[u] && D[u].ok && (!m || e.t > m.t)) m = e; } return m; };
  const avecListe = (id, cf) => { const m = listeProf(id, cf); return m ? Object.assign({}, cf, { liste:m.liste, prop:undefined }) : cf; };
  const cfDe = id => { if (K.cf[id] && !K.cf[id].x) return Object.assign({ id, moi:true }, K.cf[id]); for (const a in PARTAGES) if (PARTAGES[a].cf[id]) return Object.assign({ id, de:PARTAGES[a].de }, avecListe(id, PARTAGES[a].cf[id])); return null; };

  /* ---------- état d'un coffre et validation (29 nov.) ----------
     Un scan d'élève reçu (va:1) reste « En attente » tant que l'administrateur (ou un enseignant de l'atelier si le réglage le permet)
     ne l'a pas approuvé : décision = événement { k:"valide", u:<scan>, ok:1|0, note }. Une action annulée (x:1) ne compte plus. */
  const UID = new WeakMap();
  const regVal = at => { if (PARTAGES[at]) return PARTAGES[at].rv || "ens"; return ((K.reg || {}).val || {}).v || "ens"; };   /* "admin" ou "ens" */
  const proprio = cf => cf && !cf.moi && cf.de ? cf.de : MOI;
  const cfDeSeul = id => { for (const a in PARTAGES) if (PARTAGES[a].cf[id]) return Object.assign({ id, de:PARTAGES[a].de, at:a }, PARTAGES[a].cf[id]); return null; };
  function decisions(){ const D = {};
    for (const u in K.ev){ const e = K.ev[u]; if (e.k !== "valide" || !e.u || e.x) continue; const c = K.cf[e.cf] ? Object.assign({ moi:true, at:K.cf[e.cf].at }, K.cf[e.cf]) : cfDeSeul(e.cf);
      if (c && e.par && e.par !== proprio(c) && (e.lp || regVal(c.at) !== "ens")) continue;   /* « administrateur seulement » (et toujours pour une liste) : décision d'un collègue ignorée */
      if (!D[e.u] || (e.d || 0) > (D[e.u].d || 0)) D[e.u] = Object.assign({ id:u }, e); }
    return D; }
  const statutScan = (e, D) => !e.va ? "ok" : (d => !d ? "att" : d.ok ? "ok" : "ref")(D[UID.get(e)]);
  function etat(cf){
    const D = decisions(), T = [];
    for (const u in K.ev){ const e = K.ev[u]; if (e.cf !== cf.id || e.k === "valide" || e.k === "adm") continue; UID.set(e, u); T.push(e); }
    T.sort((a, b) => a.d - b.d);
    const E = T.filter(e => !e.x && (e.k !== "ok" && e.k !== "manque" || statutScan(e, D) === "ok"));
    let dr = 0; E.forEach(e => { if (e.k === "regle") dr = e.d; });
    const mq = {}; E.filter(e => e.k === "manque" && e.d >= dr).forEach(e => e.items.forEach(x => { if (!mq[x.n]) mq[x.n] = { e:x.e, par:e }; }));
    const pr = E.filter(e => e.k === "ok" || e.k === "manque"), der = pr[pr.length - 1], dn = E.filter(e => e.k === "nouveau").pop(), apres = dn ? pr.filter(e => e.d > dn.d) : [], rem = apres.find(e => e.r), att = !!dn && !apres.some(e => !e.r) ? (rem ? "rem" : "chg") : "";
    const c = !cf.liste || !cf.liste.length ? (cf.prop ? "o" : "") : Object.keys(mq).length ? "r" : "v";
    const attente = T.filter(e => (e.k === "ok" || e.k === "manque") && statutScan(e, D) === "att"), refus = T.filter(e => (e.k === "ok" || e.k === "manque") && statutScan(e, D) === "ref");
    const props = T.filter(e => e.k === "liste" && e.lp && !D[UID.get(e)] && (e.t || 0) > (cf.tl || 0));
    return { E, T, D, mq, der, c, att, rem, attente, refus, props };
  }
  function valider(cid, u, ok, note){ const t = Date.now(), e = K.ev[u]; if (!e) return;
    K.ev["v" + nid()] = { cf:cid, k:"valide", u, ok:ok ? 1 : 0, note:note ? String(note).trim().slice(0, 140) : undefined, d:t, t, par:MOI, lp:e.lp ? 1 : undefined };
    if (ok && e.k === "liste" && e.lp && K.cf[cid]){ const c = K.cf[cid]; c.liste = lireListe(ecrireListe(e.liste)); delete c.prop; c.tl = c.t = t; }
    sauver(); }
  const peutValider = cf => !!cf && (cf.moi ? ADM : regVal(cf.at) === "ens");
  /* journal des actions de l'administrateur : { k:"adm", txt, d, t, par, at, und:{…} } (annulable si und), jamais de donnée d'élève */
  let JT = 0;   /* 23 déc. : deux actions dans la même milliseconde gardent leur ordre dans le journal (« Annuler » défaisait parfois l'avant-dernière) */
  function journal(txt, und, at){ const t = JT = Math.max(Date.now(), JT + 1), id = "j" + nid(); K.ev[id] = { k:"adm", txt:String(txt).slice(0, 200), d:t, t, par:MOI, at:at === undefined ? atCourant() : at, und:und || undefined }; return id; }
  function nouvelInventaire(ids){ const t = Date.now(), N = []; ids.forEach(id => { const c = K.cf[id]; if (!c) return; c.tour = (c.tour || 0) + 1; c.chg = !!etat(Object.assign({ id }, c)).der; c.t = t; const u = "n" + nid(); N.push(u); K.ev[u] = { cf:id, k:"nouveau", d:t, t, par:MOI }; }); sauver(); emit("inventaire", ids); return N; }

  /* ---------- attributions (29 nov.) ----------
     c.af = { eq:[numéros d'équipe], el:[identifiants d'élèves du registre], t } ; af vide = coffre sans attribution (fermé aux élèves).
     ancienneRegle() (équipe du même numéro / cfa) ne sert qu'une fois, à figerAttributions(). */
  const registre = () => { try { return JSON.parse(localStorage.getItem("passeportOutils") || "{}"); } catch(e){ return {}; } };
  const atsGroupe = (P, g) => { const x = (P.grp || {})[g] || {}; return x.ats || (x.at ? [x.at] : []); };
  function ancienneRegle(nom, at){ const n = +((String(nom || "").match(/\d+/) || [])[0] || 0), P = registre(); if (!n) return [];
    return Object.entries(P.el || {}).filter(([, e]) => !e.x && ((e.cfa || {})[at] || e.eq) === n && e.c && (!atsGroupe(P, e.g).length || atsGroupe(P, e.g).includes(at))).map(([id]) => id); }
  function elevesCoffre(id){ const c = K.cf[id]; if (!c || !c.af) return null; const P = registre(), af = c.af, eq = af.eq || [], el = af.el || [];
    return Object.entries(P.el || {}).filter(([i, e]) => !e.x && (el.includes(i) || (e.eq && eq.includes(e.eq) && (!atsGroupe(P, e.g).length || atsGroupe(P, e.g).includes(c.at))))).map(([i]) => i); }
  function codesEquipe(id){ const c = K.cf[id]; if (!c) return undefined; const P = registre();
    const L = (c.af ? elevesCoffre(id) : ancienneRegle(c.nom, c.at)).map(i => (P.el || {})[i]).filter(e => e && e.c).map(e => String(e.c)); return L.length ? [...new Set(L)].sort() : undefined; }
  function figerAttributions(){ if (!ADM) return 0; const P = registre(); if (!P.el || !Object.keys(P.el).length) return 0; let n = 0;
    for (const [id, c] of Object.entries(K.cf)){ if (c.x || c.af) continue; const L = ancienneRegle(c.nom, c.at), k = +((String(c.nom || "").match(/\d+/) || [])[0] || 0);
      const equipe = k ? Object.entries(P.el).filter(([, e]) => !e.x && e.eq === k && e.c && (!atsGroupe(P, e.g).length || atsGroupe(P, e.g).includes(c.at))).map(([i]) => i).sort() : [];
      c.af = L.length && L.slice().sort().join() === equipe.join() ? { eq:[k], t:Date.now(), fige:1 } : { el:L, t:Date.now(), fige:1 }; c.t = Date.now(); n++; }
    if (n){ journal(n + " attribution" + (n > 1 ? "s" : "") + " actuelle" + (n > 1 ? "s" : "") + " gardée" + (n > 1 ? "s" : "") + " telle" + (n > 1 ? "s" : "") + " quelle" + (n > 1 ? "s" : "") + " (fin de l'attribution automatique par numéro)"); sauver(); }
    return n; }
  const elevesAt = at => { const R = registre(); return Object.entries(R.el || {}).filter(([, e]) => !e.x && (!atsGroupe(R, e.g).length || atsGroupe(R, e.g).includes(at))).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (a.p || "").localeCompare(b.p || "", "fr")); };
  const nbEquipes = at => Math.max(cfsAt(at).length, ...elevesAt(at).map(e => +e.eq || 0), 1);
  const txtAf = af => { if (!af) return "Ancienne règle (numéro du coffre)"; const R = registre(), eq = af.eq || [], el = (af.el || []).map(i => (R.el || {})[i]).filter(e => e && !e.x);
    const t = eq.map(n => "Équipe " + n).concat(el.map(e => e.p || ("code " + e.c))); return t.length ? t.join(", ") : "Personne"; };
  const memeAf = (a, b) => JSON.stringify([(a && a.eq) || [], ((a && a.el) || []).slice().sort()]) === JSON.stringify([(b && b.eq) || [], ((b && b.el) || []).slice().sort()]);

  /* ---------- rangée publique ---------- */
  async function publier(){
    if (!MOI) return;
    const at = {}, cf = {}; ateliers().forEach(([id, a]) => at[id] = a.nom);
    for (const [id, c] of Object.entries(K.cf)) if (!c.x && at[c.at]) cf[id] = { nom:c.nom, at:c.at, tour:c.tour || 0, chg:c.chg ? 1 : 0, liste:c.liste || [], tl:c.tl || 0, eqc:codesEquipe(id), rc:c.chg ? (d => d ? [d.c, d.c2].filter(Boolean).map(String) : undefined)(etat(Object.assign({ id }, c)).der) : undefined, mq:Object.keys(etat(Object.assign({ id }, c)).mq) };
    const part = {}; for (const a in K.part) if (at[a] && K.part[a].l && K.part[a].l.length) part[a] = K.part[a].l;
    const o = { at, cf, part, rv:regVal("") }, k = JSON.stringify(o); if (localStorage.getItem("coffresPub") === k) return;
    try { await PUB.ecrire(MOI, o); localStorage.setItem("coffresPub", k); } catch(e) {}
  }

  /* ---------- relève des dépôts des élèves (chiffrés pour ma clé) : coffres|<moi>|0, 1, 2… ----------
     rend le nombre de nouveautés, ou null si une relève tourne déjà / pas de session */
  let RELEVE = false;
  async function releve(){
    if (RELEVE) return null; RELEVE = true; let vides = 0, neufs = 0, fait = false;
    try {
      const s = await COFFRE.session(); if (!s) return null;
      for (let i = 0; i < 400 && vides < 6; i++){
        const nom = "coffres|" + s.id + "|" + i; let x = null;
        try { x = await COFFRE.prendre(nom); } catch(e) { x = null; }
        if (!x){ vides++; continue; } vides = 0;
        if (x.k === "cle" || x.k === "sync"){ const R = await sy().recevoir(s.id, x); if (R.garder) continue; if (R.ok) neufs += appliquerSync(R.ok, x.de); try { await COFFRE.jeter(nom); } catch(e) {} continue; }
        if (!K.vus[x.uid]){
          const w = x.c ? { c:x.c } : { p:prenom(x.p) }; if (x.c2) w.c2 = String(x.c2).slice(0, 5); if (x.p2) w.p2 = prenom(x.p2);
          if (x.k === "liste"){ const c = K.cf[x.cf]; if (c && !c.x && !(c.liste || []).length){ c.prop = { liste:lireListe(ecrireListe(x.liste)), w, t:x.t }; c.t = Date.now(); neufs++; } }
          else if (x.k === "ok" || x.k === "manque"){ K.ev[x.uid] = Object.assign({ cf:x.cf, k:x.k, d:x.t, t:Date.now(), items:x.k === "manque" ? (x.items || []).slice(0, 80) : undefined, r:x.r ? 1 : undefined, note:x.note || undefined, lj:x.lj, ses:x.ses, va:1 }, w); neufs++; }   /* va:1 = à valider (29 nov.) */
          K.vus[x.uid] = Date.now();
        }
        try { await COFFRE.jeter(nom); } catch(e) {}
      }
      if (neufs) sauver(); fait = true;
    } finally { RELEVE = false; }
    if (fait) emit("releve", { neufs });
    return neufs;
  }
  /* ateliers que des collègues partagent avec moi */
  async function lirePartages(){
    const moi = MOI; if (!moi) return; const N = {};
    await Promise.all(Object.keys(COMPTES).filter(id => id !== moi && !COMPTES[id].eleve).map(async id => { const P = await PUB.lire(id); if (!P || !P.part) return;
      for (const a in P.part) if (P.part[a].includes(moi) && P.at[a]){ const cf = {}; for (const c in P.cf) if (P.cf[c].at === a) cf[c] = P.cf[c];
        N[a] = { nom:P.at[a], de:id, deNom:(COMPTES[id].nom || id).split(" ")[0], cf, rv:P.rv || "ens" }; } }));
    remplacer(PARTAGES, N); emit("partages"); envoyerSync();
  }

  /* ---------- démarrage ---------- */
  const charger = src => new Promise(ok => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.head.appendChild(s); });
  async function chargerComptes(){ if (!window.COFFRE) await charger("coffre.js?v=296");
    const s0 = await COFFRE.session(); try { remplacer(COMPTES, (await (await fetch("comptes.json", { cache:"no-store" })).json()).comptes || {}); } catch(e) {}
    const c = (s0 && COMPTES[s0.id]) || {}; ADM = !!(c.admin || c.chef); CHEF = !!c.chef && !c.admin; return s0; }
  let PRET = null, DEMARRE = false;
  function demarrerSync(){ if (DEMARRE) return; DEMARRE = true;
    COFFRE.demarrer("coffres", { cles:[CLE, "coffresJeton", sy().cle], fusion:{ [CLE]:fusion }, apres:() => { recharger(); figerAttributions(); emit("sync"); } }); }
  function pret(o){ o = o || {};
    if (!PRET) PRET = (async () => { if (!window.COFFRE) await charger("coffre.js?v=296"); if (!window.SYNC) await charger("sync-partage.js");
      const s = await COFFRE.session(); MOI = s && s.id;
      await chargerComptes();
      sauver(); figerAttributions(); demarrerSync();
      return { moi:MOI, admin:ADM, chef:CHEF }; })();
    return PRET.then(r => { if (o.releve !== false && !pret.rl){ pret.rl = 1; releve(); lirePartages(); } return r; }); }

  /* ---------- actions de l'administrateur (mêmes écritures que coffres-admin.js du 29 nov.) ---------- */
  const noms = ids => ids.map(id => K.cf[id].nom).join(", ");
  function attribuerFait(BR, at){ const ids = Object.keys(BR).filter(id => K.cf[id]); if (!ids.length) return 0;
    const av = {}; ids.forEach(id => { av[id] = { af:K.cf[id].af || null }; K.cf[id].af = Object.assign({}, BR[id], { t:Date.now() }); K.cf[id].t = Date.now(); });
    journal("Attribution : " + ids.map(id => K.cf[id].nom + " → " + txtAf(K.cf[id].af, K.cf[id].at)).join("; "), { cf:av }, at); sauver(); setTimeout(publier, 300); return ids.length; }
  function changementFait(ids, m, at){ const av = {}; ids.forEach(id => av[id] = { tour:K.cf[id].tour || 0, chg:!!K.cf[id].chg }); const N = nouvelInventaire(ids);
    if (m === "prise") ids.forEach(id => { K.cf[id].chg = false; });
    journal("Changement d'équipe (" + (m === "rem" ? "remise puis prise" : "prise directe") + ") : " + noms(ids), { cf:av, ev:N }, at); sauver(); setTimeout(publier, 300); }
  function ordreFait(ids, at){ const N = []; ids.forEach(id => { const u = "r" + nid(), t = Date.now(); K.ev[u] = { cf:id, k:"regle", d:t, t, par:MOI }; N.push(u); });
    journal("Remis en ordre : " + noms(ids), { ev:N }, at); sauver(); }
  function modeleFait(ids, M, at){ const av = {}; ids.forEach(id => { const c = K.cf[id]; av[id] = { liste:c.liste || [], tl:c.tl || 0 }; c.liste = M.map(x => ({ q:x.q, n:String(x.n).trim().slice(0, 60) })); delete c.prop; c.tl = c.t = Date.now(); });
    journal("Modèle copié dans " + noms(ids), { cf:av }, at); sauver(); }
  function annulerFait(u){ const j = K.ev[u]; if (!j || !j.und || j.x) return false; const d = j.und;
    const t = Date.now(); for (const id in d.cf || {}) if (K.cf[id]) Object.assign(K.cf[id], d.cf[id], { t });
    (d.ev || []).forEach(x => { if (K.ev[x]) Object.assign(K.ev[x], { x:1, t }); });
    j.x = 1; j.t = t; journal("Annulé : " + j.txt); sauver(); setTimeout(publier, 300); return true; }
  const scansApres = u => { const j = K.ev[u], d = (j && j.und) || {}; return j ? Object.values(K.ev).filter(e => (e.k === "ok" || e.k === "manque") && e.d > j.d && d.cf && d.cf[e.cf]).length : 0; };
  function locauxFait(L, ids){ ids.forEach(id => { const l = L.find(x => x.id === id); K.at[id] = { nom:l.nom, t:Date.now() }; });
    if (ids.length){ journal("Ateliers créés à partir des locaux : " + ids.map(id => K.at[id].nom).join(", "), undefined, ids[0]); sauver(); } return ids[0] || ""; }
  function reglerVal(v, at){ K.reg = K.reg || {}; K.reg.val = { v, t:Date.now() }; journal("Validation des inventaires : " + (v === "admin" ? "administrateur seulement" : "administrateur et enseignants de l'atelier"), undefined, at); sauver(); }
  function decisionListe(cid, u, ok, at){ const c = K.cf[cid]; if (!c) return false;
    if (u === "prop"){ if (!c.prop) return false; if (ok){ c.liste = c.prop.liste; c.tl = Date.now(); } delete c.prop; c.t = Date.now(); journal((ok ? "Liste approuvée : " : "Liste refusée : ") + c.nom, undefined, at); sauver(); }
    else { valider(cid, u, ok); journal((ok ? "Liste proposée approuvée : " : "Liste proposée refusée : ") + c.nom, undefined, at); sauver(); }
    return true; }
  function aValider(){ const L = [];
    tousCfs().forEach(cf => { const s = etat(cf);
      s.attente.forEach(e => L.push({ t:"scan", cf, e, u:UID.get(e), d:e.d }));
      s.props.forEach(e => L.push({ t:"lp", cf, e, u:UID.get(e), d:e.d }));
      if (cf.prop && !(cf.liste || []).length) L.push({ t:"prop", cf, d:cf.prop.t || cf.t }); });
    return L.sort((a, b) => a.d - b.d); }
  function okTousFait(at){ const V = aValider().filter(x => x.t === "scan" && x.e.k === "ok"); if (!V.length) return 0; V.forEach(x => valider(x.cf.id, x.u, true));
    journal(pl(V.length, "inventaire") + " « Tout est là » approuvé" + (V.length > 1 ? "s" : ""), undefined, at); sauver(); return V.length; }
  const modeleDe = at => ((K.reg || {})["mod|" + at] || {}).liste || [];
  function modeleEnregistrer(at, liste, atJ){ const L = (liste || []).map(x => ({ q:x.q, n:String(x.n).trim().slice(0, 60) })).filter(x => x.n);
    K.reg = K.reg || {}; K.reg["mod|" + at] = { liste:L, t:Date.now() }; journal("Modèle de l'atelier enregistré (" + pl(L.length, "outil") + ")", undefined, atJ === undefined ? at : atJ); sauver(); return L; }
  /* fiche d'un coffre (coffres.html) */
  function confirmerEtat(id, der){ const t = Date.now(), q = codesEquipe(id) || [], d0 = (der === undefined ? etat(Object.assign({ id }, K.cf[id] || {})).der : der) || {};
    K.ev["r" + nid()] = { cf:id, k:"regle", d:t, t, par:MOI };
    K.ev["c" + nid()] = { cf:id, k:"ok", conf:1, d:t + 1, t, par:MOI, c:q[0] || d0.c, c2:q[1] || (q.length ? undefined : d0.c2), p:q.length ? undefined : d0.p };
    const c = K.cf[id]; if (c){ c.chg = false; c.t = t; } }
  function etatFait(id, k, der){ if (k === "ok") confirmerEtat(id, der); else { nouvelInventaire([id]); const c = K.cf[id]; if (c){ c.chg = k === "rem"; c.t = Date.now(); } }
    sauver(); setTimeout(() => publier(), 300); }
  const regleUn = id => { K.ev["r" + nid()] = { cf:id, k:"regle", d:Date.now(), t:Date.now(), par:MOI }; sauver(); };
  function contenuFait(id, nl){ const c = K.cf[id];
    if (!c){ const t = Date.now(); K.ev["l" + nid()] = { cf:id, k:"liste", lp:1, liste:nl, d:t, t, par:MOI }; sauver(); return "propose"; }
    c.liste = nl; delete c.prop; c.t = c.tl = Date.now(); sauver(); return "enregistre"; }
  function atelierFait(nom, nb){ const nm = String(nom).trim().slice(0, 40), vieux = Object.keys(K.at).find(a => K.at[a].x && (K.at[a].nom || "").toLowerCase() === nm.toLowerCase());
    const id = vieux || "at-" + nid(); K.at[id] = Object.assign({}, K.at[id], { nom:nm, t:Date.now() }); delete K.at[id].x; return id; }
  function coffresAtelierFait(id, nb){ for (let i = 1; i <= nb; i++) if (!coffresDe(id).some(c => c.moi && numCf(c.nom) === String(i))) nouveauCoffre(id, "Coffre " + i); }
  function partagerFait(at, L){ const v = (K.part[at] && K.part[at].l) || []; if ([...v].sort().join() === [...L].sort().join()) return false; K.part[at] = { l:L, t:Date.now() }; sauver(); return true; }

  /* ---------- API publique (asynchrone) ---------- */
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const brouillon = (apercu, faire) => ({ apercu, vide:!apercu.length, confirmer:async () => apercu.length ? faire() : null });
  const scanPub = e => clone(Object.assign({ u:UID.get(e) }, e));
  function resume(cf){ const s = etat(cf), n = Object.keys(s.mq).length, af = K.cf[cf.id] ? K.cf[cf.id].af : null;
    const code = s.att && s.c === "v" ? "o" : s.c;
    return clone({ id:cf.id, nom:cf.nom, at:cf.at, moi:!!cf.moi, de:cf.de || null, liste:cf.liste || [], tour:cf.tour || 0, chg:!!cf.chg, prop:cf.prop || null,
      attribution:{ eq:(af && af.eq) || [], el:(af && af.el) || [], eleves:(cf.moi ? (af ? elevesCoffre(cf.id) : ancienneRegle(cf.nom, cf.at)) : null) || [], codes:(cf.moi ? codesEquipe(cf.id) : cf.eqc) || [], texte:cf.moi ? txtAf(af) : "" },
      etat:{ code, changement:s.att, manques:Object.entries(s.mq).map(([n, x]) => ({ n, e:x.e })), responsable:s.der ? (d => ({ c:d.c, c2:d.c2, p:d.p, p2:d.p2, d:d.d }))(s.der) : null,
        libelle:s.att && !n ? "Changement d'équipe" : code === "v" ? "Complet" : code === "r" ? (n === 1 ? "1 article manque" : n + " articles manquent") : code === "o" ? "Liste à approuver" : "Liste à faire" },
      attente:s.attente.map(scanPub), refus:s.refus.map(e => Object.assign(scanPub(e), { note:(s.D[UID.get(e)] || {}).note })), propositions:s.props.map(e => ({ u:UID.get(e), liste:e.liste, par:e.par, d:e.d })) }); }
  const reqAf = o => { const a = {}; if (o && (o.equipe || o.equipe === 0)) a.eq = o.equipe ? [+o.equipe] : []; else if (o && o.eq) a.eq = o.eq; if (o && (o.eleves || o.el)) a.el = [...new Set(o.eleves || o.el)]; return a; };
  const lignes = (ids, f) => ids.filter(id => K.cf[id]).map(id => ({ id, nom:K.cf[id].nom, texte:f(id) }));

  const O = { __inst:true,
    pret, surChangement(fn){ ECOUTE.add(fn); return () => ECOUTE.delete(fn); },
    atelierCourant:() => atCourant(), choisirAtelier(id){ localStorage.setItem("coffresAtelierChoisi", id || ""); },
    async ateliers(){ return ateliers().map(([id, a]) => ({ id, nom:a.nom, coffres:cfsAt(id).length, partage:null }))
      .concat(Object.entries(PARTAGES).map(([id, p]) => ({ id, nom:p.nom, coffres:Object.keys(p.cf).length, partage:{ de:p.de, deNom:p.deNom } }))); },
    async coffres(at){ return (at ? coffresDe(at) : tousCfs()).map(resume); },
    async aValider(){ return aValider().map(x => ({ t:x.t, id:x.t === "prop" ? "prop:" + x.cf.id : x.u, cf:{ id:x.cf.id, nom:x.cf.nom, at:x.cf.at }, d:x.d, e:x.e ? scanPub(x.e) : undefined, liste:clone(x.t === "prop" ? x.cf.prop.liste : x.t === "lp" ? x.e.liste : undefined) })); },
    async approuver(id){ return decision(id, true); }, async refuser(id, note){ return decision(id, false, note); },
    async approuverTousToutLa(){ return okTousFait(); },
    attribuer(id, o){ const M = typeof id === "string" ? { [id]:o } : id || {}, BR = {};
      for (const c in M) if (K.cf[c]){ const a = JSON.parse(JSON.stringify(K.cf[c].af || {})); delete a.fige; delete a.t; Object.assign(a, reqAf(M[c])); if (!memeAf(a, K.cf[c].af)) BR[c] = a; }
      return brouillon(lignes(Object.keys(BR), c => txtAf(K.cf[c].af) + " → " + txtAf(BR[c])), async () => attribuerFait(BR)); },
    async contenu(id){ const cf = cfDe(id); if (!cf) return null; return clone({ liste:cf.liste || [], prop:cf.prop || null, modifiable:!!cf.moi }); },
    async modifierContenu(id, liste){ return contenuFait(id, (liste || []).map(x => ({ q:Math.max(1, Math.min(99, +x.q || 1)), n:String(x.n).trim().slice(0, 60) })).filter(x => x.n)); },
    async modele(at){ return clone(modeleDe(at)); }, async enregistrerModele(at, liste){ return clone(modeleEnregistrer(at, liste)); },
    copierModele(at, ids, liste){ const M = (liste || modeleDe(at)).filter(x => String(x.n).trim()); ids = M.length ? ids.filter(id => K.cf[id]) : [];
      return brouillon(lignes(ids, id => { const a = (K.cf[id].liste || []).map(x => x.n.toLowerCase()), b = M.map(x => x.n.toLowerCase()), plus = b.filter(x => !a.includes(x)).length, moins = a.filter(x => !b.includes(x)).length;
        return (a.length ? `${plus ? "+" + plus + " " : ""}${moins ? "−" + moins + " " : ""}${!plus && !moins ? "quantités seulement" : ""}`.trim() : "liste créée") + " (" + pl(M.length, "outil") + ")"; }), async () => modeleFait(ids, M, at)); },
    changementEquipe(ids, mode){ ids = ids.filter(id => K.cf[id]); const m = mode === "prise" ? "prise" : "rem";
      return brouillon(lignes(ids, id => { const s = etat(Object.assign({ id }, K.cf[id])); return (m === "rem" && s.der ? "remise par l'équipe actuelle, puis prise" : "prise par la nouvelle équipe") + " · " + ((codesEquipe(id) || []).length ? "attribué à " + txtAf(K.cf[id].af) : "attribué à personne : fermé aux élèves"); }),
        async () => changementFait(ids, m, K.cf[ids[0]].at)); },
    remettreEnOrdre(ids){ ids = ids.filter(id => K.cf[id]); return brouillon(lignes(ids, id => Object.keys(etat(Object.assign({ id }, K.cf[id])).mq).join(", ") + " → complet"), async () => ordreFait(ids, K.cf[ids[0]].at)); },
    async changerEtat(id, k){ if (!K.cf[id]) return false; etatFait(id, k); return true; },
    async journal(){ return Object.entries(K.ev).filter(([, e]) => e.k === "adm").sort((a, b) => b[1].d - a[1].d).slice(0, 40).map(([u, e]) => ({ id:u, txt:e.txt, d:e.d, at:e.at, par:e.par, annulable:!!e.und && !e.x, annule:!!e.x })); },
    annuler(u){ const j = K.ev[u], n = scansApres(u); return brouillon(j && j.und && !j.x ? [{ id:u, nom:"", texte:"« " + j.txt + " » revient comme avant" + (n ? " (" + pl(n, "scan") + " reçu" + (n > 1 ? "s" : "") + " depuis reste" + (n > 1 ? "nt" : "") + " dans l'historique)" : "") }] : [], async () => annulerFait(u)); },
    async locauxACreer(){ let L = []; try { L = (await (await fetch("locaux.json", { cache:"no-store" })).json()).locaux || []; } catch(e) {} return L.filter(l => !K.at[l.id]).map(l => ({ id:l.id, nom:l.nom })); },
    creerAteliersDesLocaux(L){ L = (L || []).filter(l => l && l.id && !K.at[l.id]); return brouillon(L.map(l => ({ id:l.id, nom:l.nom, texte:"nouvel atelier (sans coffre)" })), async () => locauxFait(L, L.map(l => l.id))); },
    async creerAtelier(nom, nb){ if (!nom || !String(nom).trim()) return ""; const id = atelierFait(nom); coffresAtelierFait(id, Math.min(40, Math.max(0, +nb || 0))); sauver(); return id; },
    async renommerAtelier(at, nom){ if (!K.at[at] || !String(nom || "").trim()) return false; K.at[at] = Object.assign({}, K.at[at], { nom:String(nom).trim().slice(0, 40), t:Date.now() }); sauver(); return true; },
    async ajouterCoffre(at, nom){ const id = nouveauCoffre(at, String(nom || "Coffre " + (coffresDe(at).length + 1)).trim().slice(0, 40)); sauver(); return id; },
    async renommerCoffre(id, nom){ if (!K.cf[id] || !String(nom || "").trim()) return false; K.cf[id].nom = String(nom).trim().slice(0, 40); K.cf[id].t = Date.now(); sauver(); return true; },
    async retirerCoffre(id){ if (!K.cf[id]) return false; K.cf[id] = Object.assign({}, K.cf[id], { x:1, t:Date.now() }); sauver(); return true; },
    async partager(at, L){ return partagerFait(at, L || []); },
    async reglages(){ return { val:regVal("") }; }, async regler(o){ if (o && (o.val === "admin" || o.val === "ens")) reglerVal(o.val); return { val:regVal("") }; },
    async eleves(at){ return clone(elevesAt(at).map(e => ({ id:e.id, p:e.p, c:e.c, eq:e.eq, g:e.g }))); }, async nbEquipes(at){ return nbEquipes(at); },
    releve, publier,
    _:{ K, COMPTES, PARTAGES, UID, CLE, vide, lireK, recharger, sauver, nid, prenom, lireListe, ecrireListe, pl, hx, rpc, lirePub, PUB, VERROU, mesVerrous, deposerEleve,
      envoyerSync, appliquerSync, fusion, amisCoffres, numCf, nouveauCoffre, ateliers, coffresDe, cfsAt, tousCfs, listeProf, avecListe, cfDe, cfDeSeul,
      regVal, proprio, decisions, statutScan, etat, valider, peutValider, journal, nouvelInventaire, registre, atsGroupe, ancienneRegle, elevesCoffre, codesEquipe, figerAttributions,
      elevesAt, nbEquipes, txtAf, memeAf, publier, releve, lirePartages, chargerComptes, demarrerSync, aValider,
      attribuerFait, changementFait, ordreFait, modeleFait, annulerFait, scansApres, locauxFait, reglerVal, decisionListe, okTousFait, modeleDe, modeleEnregistrer,
      confirmerEtat, etatFait, regleUn, contenuFait, atelierFait, coffresAtelierFait, partagerFait,
      moi:() => MOI, admin:() => ADM, emit, fournirAtelier(f){ atCourant = f; } }
  };
  function decision(id, ok, note){ id = String(id || "");
    if (id.startsWith("prop:")) return decisionListe(id.slice(5), "prop", ok);
    const e = K.ev[id]; if (!e) return false;
    if (e.k === "liste" && e.lp) return decisionListe(e.cf, id, ok);
    valider(e.cf, id, ok, note); if (ok) setTimeout(publier, 300); return true; }
  return O;
})();
