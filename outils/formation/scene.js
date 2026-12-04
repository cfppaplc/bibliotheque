// Contexte de tournage commun : monde fictif, date figée (lundi 7 déc. 2026, 9 h 20), réponses Supabase simulées.
const { construire, JOUR, iso, dj, envPour } = require("./monde.js");
let SST = null;
async function defauts(W){
  if (!SST) SST = [{ id: "s1", t: iso(3, "10:05"), regle: null, note: null, ens: "alex.martin", data: (await envPour(W.A.pub, JSON.stringify({ r: 1, n: "" }))).env }];
  const MSG = [];
  return {
    absence_prof_lire: W.ABS, absence_prof_eleve: a => W.ABS.filter(x => x.code === a.p_code),
    panier_prof_lire: [{ id: "c1", etat: "attente", t: iso(7, "09:05"), ens: "alex.martin", groupe: "2608PLC1", code: "41014", note: "Montage du lavabo, cabine 4", items: [{ n: "C90-12", nom: "Coude 90° cuivre 1/2 po", q: 4 }, { n: "TE-12", nom: "Té cuivre 1/2 po", q: 2 }] },
      { id: "c2", etat: "attente", t: iso(7, "09:12"), ens: "alex.martin", groupe: "2608PLC1", code: "41012", items: [{ n: "MAN-34", nom: "Manchon cuivre 3/4 po", q: 3 }] }],
    panier_eleve: a => [{ id: "p9", t: iso(2, "13:30"), etat: "remis", items: [{ nom: "Coude 90° cuivre 1/2 po", q: 2 }] }],
    sst_dossier: a => a.p_code === "41014" ? SST : [], sst_signaler_c: { ok: true, id: "s2", avise: false },
    message_liste_eleve: a => MSG.filter(m => m.c === a.p_code), message_envoyer_eleve: a => { MSG.push({ id: MSG.length + 1, c: a.p_code, texte: a.p_texte }); return { ok: true, id: MSG.length }; },
    rdv_envoyer_eleve: a => { MSG.push({ id: MSG.length + 1, c: a.p_code, texte: a.p_texte, rdv: a.p_rdv }); return { ok: true, id: MSG.length }; },
    mention_liste_eleve: a => a.p_code === "41014" ? [{ id: 3, type: "pairs", t: iso(2) }] : [], mention_donner: { ok: true, id: 9 },
    rdv_liste_prof: [{ id: 21, groupe: "2608PLC1", rep: "oui", texte: "Récupération", rdv: { d: dj(9), de: "15:00", a: "15:45", c: "41014", type: "Récupération" } }],
    echange_lire: [{ id: 1, statut: "accepte", type: "remplacement", de_ens: "samuel.cote", a_ens: "alex.martin", groupe: "2608PLC1", d: dj(3), h1: "12:50", h2: "16:00", module: "Brasage", aviser: false }],
    echange_proposer: { ok: true, id: 2 }, absence_juger: true, panier_prof_regler: true, magasin_fermeture_etat: { ferme: false } }; }
let M = null;
async function monde(){ return M || (M = await construire()); }
async function preparer(ctx, opts = {}){
  const W = await monde(), R = Object.assign(await defauts(W), opts.rpc || {}), log = opts.log;
  const jour = opts.jour || JOUR;
  await ctx.addInitScript(([j, d, ens]) => {
    const D0 = Date, decal = new D0(j[0], j[1], j[2], j[3], j[4], 0).getTime() - D0.now();
    function F(...a){ if (!new.target) return new D0(D0.now() + decal).toString(); return a.length ? new D0(...a) : new D0(D0.now() + decal); }
    F.prototype = D0.prototype; F.now = () => D0.now() + decal; F.parse = D0.parse; F.UTC = D0.UTC; window.Date = F;
    localStorage.bienvenueVu = "1"; localStorage.mpFete = "0"; localStorage.qnVu = "999"; localStorage.passeportGroupe = "2608PLC1";
    if (!localStorage.passeportOutils) localStorage.passeportOutils = d;
    localStorage.dernierId = ens; localStorage.gaVisible = JSON.stringify({ id: ens, v: 1, t: Date.now() }); localStorage.setItem("magJeton|" + ens, JSON.stringify("j"));
    if (localStorage.tournageAdmin !== "0") try { Object.defineProperty(window, "ADMIN", { get(){ return undefined; }, set(){}, configurable: true }); } catch(e){}
    /* le site affiche son adresse : celle du vrai site plutôt que le serveur de tournage */
    if (document.documentElement) new MutationObserver(() => { const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (n.nodeValue.includes("localhost:8791")) n.nodeValue = n.nodeValue.replace(/localhost:8791/g, "metierplus.app"); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    Element.prototype.requestFullscreen = function(){ return Promise.resolve(); }; Element.prototype.webkitRequestFullscreen = function(){};
  }, [jour, JSON.stringify(W.D), "alex.martin"]);
  await ctx.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(W.C), contentType: "application/json" }));
  await ctx.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(W.P), contentType: "application/json" }));
  const H0 = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await ctx.route(/supabase\.co/, async r => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: H0, body: "" });
    const u = r.request().url(), m = u.match(/rpc\/(\w+)/), f = m ? m[1] : u.replace(/^.*supabase\.co/, "").split("?")[0];
    let a = {}; try { a = JSON.parse(r.request().postData() || "{}"); } catch(e){}
    if (log) log(f, a);
    let o = [];
    if (R[f] !== undefined) o = typeof R[f] === "function" ? await R[f](a, W) : R[f];
    else if (/_ok$|verifier$/.test(f)) o = true;
    r.fulfill({ status: 200, contentType: "application/json", headers: H0, body: JSON.stringify(o) }); });
  return W; }
async function connecter(p){
  await p.goto("http://localhost:8791/index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
  await p.evaluate(() => ACCES.connexion("alex.martin", "motdepasse1")); await p.waitForFunction(() => ACCES.session && ACCES.session.id === "alex.martin", null, { timeout: 20000 }); }
module.exports = { monde, preparer, connecter };
