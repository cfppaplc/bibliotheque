/* Tests des fonctions importantes (25 nov.) : relancés par GitHub à chaque publication (.github/workflows/test-pages.yml).
   Ajouter un test ici à chaque bogue corrigé, pour qu'il ne revienne pas. Serveur local : port 8791. */
const { chromium } = require("playwright");
const BASE = "http://localhost:8791/";
const tests = [];
const test = (nom, f) => tests.push([nom, f]);
const attendre = ms => new Promise(r => setTimeout(r, ms));
async function page(b, opt = {}, prep) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, opt));
  await ctx.addInitScript(p => { localStorage.bienvenueVu = "1"; if (!localStorage.hmPC) localStorage.hmPC = "0";   /* 23 déc. : les tests de la grille gardent l'ancienne grille; la nouvelle vue à l'ordinateur a son propre test (hmPC = "1") */ if (p) localStorage.dernierId = p; }, prep || "");
  const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
  p.envois = { supabase: 0, ntfy: 0 };
  await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(comptesEssai()), contentType: "application/json" }));
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(journal_ecrire|stats_plus)/, r => { p.envois.supabase++; r.fulfill({ status: p.sbStatut || 204, body: "", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  await p.route(/ntfy\.sh|supabase\.co\/rest\/v1\/rpc\/boite_poster/, r => { p.envois.ntfy++; r.fulfill({ body: "true", contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });   /* « ntfy » = boîte de secours (au Canada depuis le 27 nov.) */
  return p;
}
const vrai = (c, m) => { if (!c) throw new Error(m); };
/* 29 nov. : le compte de groupe 2608egi1 a été retiré de comptes.json (Administration, 29 nov.) : les tests élèves l'ajoutent eux-mêmes (aucune clé de livre; le test « lot B » lui donne 3 livres EGI par sa propre route comptes.json) */
function comptesEssai(){ const C = JSON.parse(require("fs").readFileSync(__dirname.endsWith("tests") ? __dirname + "/../../comptes.json" : "comptes.json", "utf8"));
  if (!C.comptes["2608egi1"]) C.comptes["2608egi1"] = { nom: "2608egi1", admin: false, eleve: true, prog: ["Entretien général d'immeubles"], pub: { kty: "EC", crv: "P-256", x: "llxnDPk6jeW_XX2JTScQjd8dtxnOIC_PUUQUs_Cm-tQ", y: "fHx2yNTN01zBXJg8iE9BGynlJMDMdneDKb7W8OGFY5g" } };
  return C; }

/* 18 déc. (Jeremy : « il ne pourra plus ouvrir Mon accès ? ») : carte désactivée au serveur = Mon accès se ferme sur l'appareil déjà ouvert */
test("Mon accès : carte désactivée au serveur → Mon accès se ferme (sans Internet ou carte active : rien ne change)", async b => {
  for (const [rep, ferme, cx] of [[{ r: "non" }, true, "41000"], [{ r: "nip", sel: "x" }, false, "41000"], [null, false, "41000"], [{ r: "non" }, false, ""]]) {
    const ctx = await b.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } }); const appels = [];
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], h = { "access-control-allow-origin": "*" };
      if (f === "carte_acces_debut") { appels.push(JSON.parse(r.request().postData())); return rep ? r.fulfill({ contentType: "application/json", headers: h, body: JSON.stringify(rep) }) : r.abort(); }
      r.fulfill({ contentType: "application/json", headers: h, body: "[]" }); });
    await ctx.addInitScript(cx => { if (!sessionStorage.__init) { sessionStorage.__init = 1; localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })); if (cx) localStorage.setItem("cxCode", cx); } }, cx);
    const p = await ctx.newPage(); await p.goto(BASE + "carte.html"); await attendre(3500);
    const e = await p.evaluate(() => ({ k: !!localStorage.getItem("mpCarte"), vue: !document.querySelector("#vue").hidden, msg: !!document.querySelector(".carteFin") }));
    const tag = JSON.stringify(rep) + " cx=" + cx;
    if (ferme) vrai(!e.k && !e.vue && e.msg && appels.length === 1 && /^[0-9a-f]{64}$/.test(appels[0].p_code_h) && appels[0].p_id, "Carte désactivée : Mon accès pas fermé " + tag + " " + JSON.stringify(e));
    else vrai(e.k && e.vue && !e.msg, "Mon accès fermé à tort " + tag + " " + JSON.stringify(e));
    await ctx.close(); }
});

/* 1er déc. (Jeremy : « sur Mon accès, les élèves n'ont pas le glisser pour recharger ») : tirer vers le bas recharge la page */
test("Mon accès : tirer vers le bas recharge (icône d'écran d'accueil)", async b => {
  const p = await page(b, { serviceWorkers: "block", hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#vue:not([hidden])");
  await p.evaluate(() => window.__marque = 1);
  const tirer = d => p.evaluate(d => { const t = y => new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y });
    dispatchEvent(new TouchEvent("touchstart", { touches: [t(100)] })); dispatchEvent(new TouchEvent("touchmove", { touches: [t(100 + d)] })); dispatchEvent(new TouchEvent("touchend", { touches: [] })); }, d);
  await tirer(40); await attendre(600); vrai(await p.evaluate(() => window.__marque === 1), "Petit geste : la page s'est rechargée");
  await Promise.all([p.waitForNavigation({ timeout: 8000 }), tirer(130)]);
  vrai(await p.evaluate(() => window.__marque === undefined), "Tirer vers le bas : pas de rechargement");
  await p.close();
});

/* 1er déc. 16 h 10 (Jeremy : « centre à centre, vas-y ») : coupe.html (Mon accès → Outils) */
test("Tempête : écran animé « Centre fermé » avec la reprise du groupe (horaires/fermetures.json)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Toronto" }), errs = [];
  const n = new Date(), auj = new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  await ctx.route(/horaires\/fermetures\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ v: 1, L: [{ d: auj, nom: "Tempête hivernale", rep: { "2608PLC1": "2026-12-12" }, sauf: ["2508PLC1"] }] }) }));
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html"); await attendre(500);
  vrai(await p.evaluate(() => mpTempete("2608PLC1", true)) && await p.isVisible("#mpTempete canvas"), "Tempête : écran absent");
  vrai(/Centre fermé/.test(await p.textContent("#mpTempete")) && /samedi 12 décembre/i.test(await p.textContent("#mpTempete .tp-r")), "Tempête : texte " + await p.textContent("#mpTempete .tp-r"));
  await p.click("#mpTempete button"); await attendre(600); vrai(!(await p.$("#mpTempete")), "Tempête : « Compris » ne ferme pas");
  vrai(await p.evaluate(() => mpTempete("2508PLC1", true)) === false, "Tempête : groupe en exception averti");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Bras de siphon : longueur max. et pente selon le diamètre (CNP 2020, 2.5.6.3)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "bras-siphon.html"); await attendre(300);
  vrai(/^2,4 m$/.test(await p.textContent("#rv")), "Siphon : 2 po par défaut " + await p.textContent("#rv"));
  await p.click('#dia [data-i="4"]'); vrai(/^9,8 m$/.test(await p.textContent("#rv")) && /1\/100/.test(await p.textContent("#ip")), "Siphon : 4 po");
  await p.click('#dia [data-i="0"]'); vrai(/^1,5 m$/.test(await p.textContent("#rv")) && /1\/50/.test(await p.textContent("#ip")), "Siphon : 1 1/4 po");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Niveau et pente : pente en po/pi, étalonnage par retournement", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); if (window.DeviceOrientationEvent) DeviceOrientationEvent.requestPermission = async () => "granted"; });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "niveau.html"); await attendre(400);
  const inc = beta => p.evaluate(x => { for (let i = 0; i < 80; i++) dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: x })); }, beta);
  await p.click("#go"); await inc(Math.atan(0.25 / 12) * 180 / Math.PI);
  vrai(/^1\/4 po\/pi$/.test(await p.textContent("#rv")) && await p.$("#res.ok"), "Niveau : ¼ po/pi pas reconnu (" + await p.textContent("#rv") + ")");
  vrai(/bas de l'écran/.test(await p.textContent("#sens")), "Niveau : sens de l'eau");
  await inc(Math.atan(0.125 / 12) * 180 / Math.PI);
  vrai(/^1\/8/.test(await p.textContent("#rv")) && await p.$("#res.peu"), "Niveau : ⅛ po/pi devrait être « pas assez » pour ¼ visé");
  await p.click("#etal"); await inc(1.5); await p.click("#calB"); await inc(0.5); await p.click("#calB"); await inc(1.0); await attendre(1700);
  vrai(/^0 po\/pi$/.test(await p.textContent("#rv")) && /À niveau/.test(await p.textContent("#rs")), "Niveau : étalonnage (correction 1°) " + await p.textContent("#rv"));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Longueur de coupe : centre à centre − (centre à face − emboîtement), au 1/16", async b => {
  const p = await page(b, { serviceWorkers: "block", viewport: { width: 390, height: 844 } }); await p.goto(BASE + "coupe.html");
  const k = async (...L) => { for (const x of L) await p.evaluate(x => [...document.querySelectorAll("[data-k]")].find(b => b.dataset.k === x).click(), x); };
  /* 3' 4 1/2 − (1 1/4 − 5/8) − (1 1/4 − 5/8) = 40 1/2 − 1 1/4 = 39 1/4 */
  await k("3", "'", "4", "1/2", "ok", "1", "1/4", "ok", "5/8", "ok", "1", "1/4", "ok", "5/8");
  vrai((await p.textContent("#rv")) === "3' 3 1/4\"", "Coupe : " + await p.textContent("#rv"));
  await p.click("#libre"); vrai((await p.textContent("#rv")) === "3' 3 7/8\"", "Bout libre : " + await p.textContent("#rv"));
  await p.click('[data-f="ae"]'); await k("⌫", "3"); vrai(/emboîtement dépasse/i.test(await p.textContent("#rv")), "Emboîtement > centre à face : " + await p.textContent("#rv"));
  await p.reload(); vrai((await p.textContent("#vcc")) === "3' 4 1/2\"", "Dernières mesures pas gardées");
  await p.close();
});

/* 1er déc. 16 h (Jeremy : « le double-clic zoome la page au cellulaire ») : touch-action:manipulation sur les pages des élèves et des enseignants */
test("Cellulaire : pas de zoom au double toucher (touch-action: manipulation)", async b => {
  const p = await page(b, { serviceWorkers: "block", hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  for (const u of ["magasin.html", "magasin.html?mode=prof", "carte.html", "calculatrice.html", "labo.html", "index.html"]) {
    await p.goto(BASE + u); vrai(await p.evaluate(() => getComputedStyle(document.documentElement).touchAction) === "manipulation", u + " : zoom au double toucher encore permis"); }
  await p.close();
});

/* 1er déc. 15 h 30 (Jeremy : « crée-moi une calculatrice à mesures impériales ») : calculatrice.html (Labo et Mon accès) */
test("Calculatrice impériale : pieds, pouces, fractions, mm, au 1/16", async b => {
  const p = await page(b, { serviceWorkers: "block", viewport: { width: 390, height: 844 } }); await p.goto(BASE + "calculatrice.html");
  const cas = [["5' 3 1/2\" + 2' 9 3/4\"", "8' 1 1/4\""], ["10' − 3' 7 5/8\"", "6' 4 3/8\""], ["3' 4\" × 3", "10' 0\""], ["10' ÷ 4", "2' 6\""],
    ["7 3/16 + 1/16", "7 1/4\""], ["12' ÷ 1' 6\"", "8 fois"], ["100mm", "3 15/16\""], ["1 1/2 + 3/4", "2 1/4\""], ["5 ÷ 0", "Division par zéro"]];
  for (const [e, att] of cas) { const r = await p.evaluate(e => { S = e; afficher(); return document.querySelector("#res").textContent; }, e); vrai(r.includes(att), e + " → " + r + " (attendu " + att + ")"); }
  await p.evaluate(() => { S = ""; afficher(); });
  for (const k of ["5", "'", "3", "1/2", "+", "2", "'", "9", "3/4", "="]) await p.evaluate(k => [...document.querySelectorAll("[data-k]")].find(x => x.dataset.k === k).click(), k);
  vrai((await p.textContent("#saisie")) === "8' 1 1/4\"", "Clavier : " + await p.textContent("#saisie"));
  /* 4 déc. (Jeremy : « ne devrait pas laisser se tromper sur une unité mal placée ») : 5" 3', 3 1/2', 5' ', 2 fractions, mm après ' : refusés avec la raison */
  const clic = async ks => { await p.evaluate(() => { S = ""; FINI = false; afficher(); }); for (const k of ks) await p.evaluate(k => [...document.querySelectorAll("[data-k]")].find(x => x.dataset.k === k).click(), k); return [await p.textContent("#saisie"), await p.textContent("#res")]; };
  for (const [ks, att, raison] of [[["5", '"', "3"], '5"', /ferment/], [["3", "1/2", "'"], "3 1/2", /avant les pouces/], [["5", "'", "'"], "5'", /déjà/], [["3", "1/2", "3/4"], "3 1/2", /seule fraction/], [["5", "'", "mm"], "5'", /mm/]]) {
    const [sa, re] = await clic(ks); vrai(sa === att && raison.test(re), "Unité mal placée " + ks.join(" ") + " : " + sa + " / " + re); }
  /* guide : prochaine étape écrite, touches impossibles pâles */
  await clic(["5", "'"]); vrai(/pouces/.test(await p.textContent("#guide")) && await p.$eval('[data-k="\'"]', b => b.classList.contains("off")) && !(await p.$eval('[data-k="3"]', b => b.classList.contains("off"))), "Guide après 5' : " + await p.textContent("#guide"));
  await clic(["5", '"']); vrai(/choisis/.test(await p.textContent("#guide")) && await p.$eval('[data-k="3"]', b => b.classList.contains("off")) && !(await p.$eval('[data-k="+"]', b => b.classList.contains("off"))), "Guide après 5\" : " + await p.textContent("#guide"));
  if (process.env.CAPTURES) { await clic(["5", "'", "3"]); await p.screenshot({ path: process.env.CAPTURES + "/calc-guide.png" }); }
  /* Mon accès → Outils → Calculatrice, puis Retour revient dans Outils */
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.click("#bOutils"); await p.waitForSelector("#outils:not([hidden]) .ou-c");
  await Promise.all([p.waitForNavigation(), p.click('.ou-c[href="calculatrice.html"]')]); await p.goBack(); await p.waitForSelector("#outils:not([hidden])", { timeout: 8000 });
  await p.click("#ouR"); await p.waitForSelector("#vue:not([hidden])", { timeout: 5000 });
  await p.close();
});

/* 1er déc. 15 h (« d'autres idées, genre une roue de la chance ») : js/roue.js — le nom annoncé est bien celui sous la flèche, retirer enlève le gagnant */
test("Roue de la chance : le nom annoncé est celui sous la flèche; retirer et relancer", async b => {
  const p = await page(b, { serviceWorkers: "block" }); await p.goto(BASE + "version.json"); await p.setContent("<html><body></body></html>"); await p.addScriptTag({ url: BASE + "js/roue.js" });
  const noms = ["Alexis", "Noé", "Kaleb", "Daven", "Louik", "Mathieu", "Dimitri"];
  await p.evaluate(n => ROUE.ouvrir(n, { titre: "Essai" }), noms);
  for (let k = 0; k < 2; k++) {
    await p.click(k ? '[data-r="retirer"]' : '[data-r="go"]'); await p.waitForFunction(() => document.querySelector(".roue-g b"), null, { timeout: 9000 });
    const r = await p.evaluate(() => { const a = +/rotate\(([-\d.e]+)deg\)/.exec(document.querySelector(".rr").style.transform)[1], T = [...document.querySelectorAll(".rr text")].map(t => t.textContent);
      return { g: document.querySelector(".roue-g b").textContent, sous: T[Math.floor((((-a) % 360) + 360) % 360 / (360 / T.length))], n: T.length }; });
    vrai(r.g === r.sous, "Tour " + (k + 1) + " : annoncé " + r.g + ", sous la flèche " + r.sous); vrai(r.n === noms.length - k, "Retirer : " + r.n + " noms");
    await p.evaluate(() => { const g = document.querySelector(".roue-g b"); if (g) g.remove(); }); }
  /* 1er déc. 16 h 35 : « Faire des équipes » (tout de suite, puis en tournant) : chaque nom une seule fois, équipes de 2 (7 noms → 3 équipes) */
  for (const vite of [true, false]) {
    await p.evaluate(() => document.querySelectorAll(".roue-ov").forEach(x => x.remove())); await p.evaluate(n => ROUE.ouvrir(n, { titre: "Essai" }), noms);
    await p.click('[data-r="equipes"]'); if (vite) await p.check("#roueVite"); await p.click('.roue-tl [data-t="2"]');
    await p.waitForFunction(() => /Équipes prêtes/.test(document.querySelector(".roue-g").textContent) && document.querySelector(".roue-g").hidden, null, { timeout: 30000 });
    const E = await p.evaluate(() => [...document.querySelectorAll(".roue-e")].map(e => [...e.querySelectorAll("li")].map(l => l.textContent)));
    vrai(E.length === 3 && E.flat().sort().join() === noms.slice().sort().join() && E.every(e => e.length >= 2), (vite ? "Tout de suite" : "En tournant") + " : équipes " + JSON.stringify(E)); }
  await p.close();
});

/* 1er déc. 14 h 55 (« sers-t'en pour autre chose, options pour personnaliser le sondage ») : sondage « question avec choix » côté élève */
test("Sondage avec choix : l'élève répond à la question de l'enseignant", async b => {
  const p = await page(b, { serviceWorkers: "block" }); const appels = []; let deja = false;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); appels.push([f, a]);
    let o = null; if (f === "vote_lire") o = { mois: "sabc", data: { t: "op", q: "Activité de fin de mois", o: ["Sortie", "Dîner pizza", "Tournoi"], c: { "41000": 1, "41037": 1 } } };
    else if (f === "vote_deja") o = deja; else if (f === "vote_envoyer") { o = { ok: true }; deja = true; } else o = [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#bVote:not([hidden])", { timeout: 10000 });
  vrai(/Répondre au sondage/.test(await p.textContent("#bVote")), "Bouton : " + await p.textContent("#bVote"));
  await p.click("#bVote"); vrai((await p.textContent("#vote h1")) === "Activité de fin de mois", "Question pas affichée");
  vrai((await p.locator("#voL [data-c]").allInnerTexts()).join(",") === "Sortie,Dîner pizza,Tournoi", "Choix pas dans l'ordre de l'enseignant");
  await p.click('#voL [data-c="o2"]'); await p.click("#voGo"); await p.waitForFunction(() => /comptée/.test(document.querySelector("#voS").textContent), null, { timeout: 8000 });
  const env = appels.find(x => x[0] === "vote_envoyer"); vrai(env && env[1].p_choix === "o2" && env[1].p_mois === "sabc", "Réponse envoyée : " + JSON.stringify(env && env[1]));
  await p.close();
});

/* 8 déc. (Jeremy : « un sondage pour les chandails, je t'envoie les images ») : choix « Texte | img/… » = image dans Mon accès */
test("Sondage avec images (logo du chandail) : les 6 images s'affichent, le vote part avec le bon choix", async b => {
  const p = await page(b, { serviceWorkers: "block" }); const appels = []; let deja = false;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); appels.push([f, a]);
    let o = null; if (f === "vote_lire") o = { mois: "schd", data: { t: "op", q: "Quel logo veux-tu sur le chandail du groupe ?", o: [1, 2, 3, 4, 5, 6].map(i => "Logo " + i + " | img/sondages/chandail-" + i + ".jpg"), c: { "41000": 1 } } };
    else if (f === "vote_deja") o = deja; else if (f === "vote_envoyer") { o = { ok: true }; deja = true; } else o = [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#bVote:not([hidden])", { timeout: 10000 }); await p.click("#bVote");
  vrai((await p.locator("#voL [data-c]").allInnerTexts()).join(",") === "Logo 1,Logo 2,Logo 3,Logo 4,Logo 5,Logo 6", "Noms des choix : " + (await p.locator("#voL [data-c]").allInnerTexts()).join(","));
  await p.evaluate(() => document.querySelectorAll("#voL img").forEach(i => i.loading = "eager")); await attendre(1200);
  vrai(await p.evaluate(() => { const I = [...document.querySelectorAll("#voL .vo-c.im img")]; return I.length === 6 && I.every(i => i.complete && i.naturalWidth > 100); }), "Images des logos absentes");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/sondage-chandail.png", fullPage: true });
  await p.click('#voL [data-c="o5"]'); await p.click("#voGo"); await p.waitForFunction(() => /comptée/.test(document.querySelector("#voS").textContent), null, { timeout: 8000 });
  const env = appels.find(x => x[0] === "vote_envoyer"); vrai(env && env[1].p_choix === "o5", "Réponse envoyée : " + JSON.stringify(env && env[1])); await p.close();
});

test("Sondage du souper de Noël : note, date suggérée (bornée), réponse avec la date", async b => {   /* 1er déc. : outils/vote-plus.sql */
  const p = await page(b, { serviceWorkers: "block" }); const appels = []; let deja = false;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); appels.push([f, a]);
    let o = null; if (f === "vote_lire") o = { mois: "snoel", data: { t: "op", q: "Souper de Noël : à quel restaurant veux-tu aller ?", n: "Chaque élève paie son propre repas.", dq: "Suggère une date pour le souper", dmin: "2026-12-02", dmax: "2026-12-23", o: ["Tournesol", "Estaminet", "Loft", "Intercolonial", "Piloup", "Je ne pense pas y aller"], c: { "41000": 1 } } };
    else if (f === "vote_deja") o = deja; else if (f === "vote_envoyer_d") { o = { ok: true }; deja = true; } else o = [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#bVote:not([hidden])", { timeout: 10000 }); await p.click("#bVote");
  vrai(/paie son propre repas/.test(await p.textContent("#voNo")) && await p.isVisible("#voNo"), "Note pas affichée");
  vrai(await p.getAttribute("#voDt", "min") === "2026-12-02" && await p.getAttribute("#voDt", "max") === "2026-12-23", "Date : bornes absentes");
  await p.click('#voL [data-c="o3"]'); await p.fill("#voDt", "2026-12-30"); await p.click("#voGo"); await attendre(400);
  vrai(/entre le/.test(await p.textContent("#voE")) && !appels.some(x => x[0] === "vote_envoyer_d"), "Date hors limites acceptée");
  await p.fill("#voDt", "2026-12-18"); await p.click("#voGo"); await p.waitForFunction(() => /comptée/.test(document.querySelector("#voS").textContent), null, { timeout: 8000 });
  const env = appels.find(x => x[0] === "vote_envoyer_d"); vrai(env && env[1].p_choix === "o3" && env[1].p_date === "2026-12-18", "Réponse envoyée : " + JSON.stringify(env && env[1]));
  await p.close();
});

/* 1er déc. (Jeremy : « un lien pour voter pour l'élève du mois, vote confidentiel, je reçois les résultats ») : côté élève (carte.html?vote) */
test("Élève du mois : l'élève vote avec sa carte, une fois, pas pour lui-même", async b => {
  const S = crypto.subtle, te = new TextEncoder(), B = u => Buffer.from(u).toString("base64");
  const L = [{ c: "41000", k: "K7Q9X2", p: "Alexis" }, { c: "41037", k: "ABCD12", p: "Noé" }, { c: "41052", k: "ZZZZ99", p: "Kaleb" }];
  const K = crypto.getRandomValues(new Uint8Array(32)), kk = await S.importKey("raw", K, "AES-GCM", false, ["encrypt"]), iv = crypto.getRandomValues(new Uint8Array(12));
  const l = B(Buffer.concat([iv, Buffer.from(await S.encrypt({ name: "AES-GCM", iv }, kk, te.encode(JSON.stringify(L.map(e => ({ c: e.c, p: e.p }))))))]));
  const c = {}; for (const e of L) { const ck = await S.importKey("raw", await S.digest("SHA-256", te.encode("metier+|carte|" + e.c + "|" + e.k)), "AES-GCM", false, ["encrypt"]);
    const iv2 = crypto.getRandomValues(new Uint8Array(12)); c[e.c] = B(Buffer.concat([iv2, Buffer.from(await S.encrypt({ name: "AES-GCM", iv: iv2 }, ck, K))])); }
  const p = await page(b, { serviceWorkers: "block" }); const appels = []; let deja = false;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); appels.push([f, a]);
    let o = null; if (f === "vote_lire") o = a.p_groupe === "2608PLC1" ? { mois: "2026-12", data: { l, c } } : null; else if (f === "vote_deja") o = deja;
    else if (f === "vote_envoyer") { o = deja ? { ok: false, err: "deja" } : { ok: true }; deja = true; } else o = [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41000-K7Q9X2", g: "2608PLC1", p: "Alexis", t: Date.now() })));
  await p.goto(BASE + "carte.html?vote"); await p.waitForSelector("#vote:not([hidden]) [data-c]", { timeout: 15000 });
  const noms = await p.locator("#voL [data-c]").allInnerTexts();
  vrai(noms.join(",") === "Kaleb,Noé", "Liste des camarades (sans soi-même) : " + noms);
  vrai(await p.isDisabled("#voGo"), "Voter permis sans choix");
  await p.click('#voL [data-c="41037"]'); vrai(/Noé/.test(await p.textContent("#voGo")), "Bouton Voter sans le prénom choisi");
  await p.click("#voGo"); await p.waitForFunction(() => /compté/.test(document.querySelector("#voS").textContent), null, { timeout: 8000 });
  const env = appels.find(x => x[0] === "vote_envoyer");
  vrai(env && env[1].p_choix === "41037" && env[1].p_code === "41000" && env[1].p_cle === "K7Q9X2" && env[1].p_groupe === "2608PLC1" && env[1].p_mois === "2026-12", "Vote envoyé : " + JSON.stringify(env && env[1]));
  vrai(!appels.some(x => /Noé|Kaleb|Alexis/.test(JSON.stringify(x[1]))), "Un prénom est parti au serveur");
  await p.click("#voR"); vrai(/compté/.test(await p.textContent("#bVote")), "Bouton : vote pas marqué compté");
  await p.reload(); await p.waitForFunction(() => /déjà compté/.test((document.querySelector("#voS") || {}).textContent || ""), null, { timeout: 15000 });
  vrai(!(await p.locator("#voL [data-c]").count()), "Deuxième visite : on peut revoter");
  /* 1er déc. 14 h 30 (« j'ai un élève que le vote ne marche pas ») : sans ?vote, le bouton doit paraître dès le premier chargement */
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#bVote:not([hidden])", { timeout: 10000 });
  vrai(/compté/.test(await p.textContent("#bVote")), "Bouton du vote au premier chargement : " + await p.textContent("#bVote"));
  /* 2 déc. (64410 ne voyait pas le bouton) : carte dont la clé ne correspond plus à la liste → bouton + message, avis dans la boîte */
  await p.addInitScript(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-41052-QQQQ11", g: "2608PLC1", p: "Kaleb", t: Date.now() })));
  await p.goto(BASE + "carte.html"); await p.waitForSelector("#bVote:not([hidden])", { timeout: 10000 });
  vrai(/ne fonctionne pas/.test(await p.getAttribute("#bVote", "data-sous")), "Carte refusée : pas de message sur le bouton");
  await p.click("#bVote"); vrai(/ne fonctionne pas/.test(await p.textContent("#voS")) && await p.isHidden("#voOk"), "Carte refusée : écran sans explication");
  vrai(appels.some(x => x[0] === "boite_poster" && /41052/.test(x[1].p_corps)), "Carte refusée : pas d'avis dans la boîte");
  await p.close();
});

/* 1er déc. (Jeremy : « pas de déconnexion dans le Portail; ça renvoie toujours se connecter sur la page Métier+ ») : connexion et déconnexion dans le Portail */
test("Portail : se connecter et se déconnecter sans quitter la page", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), nc = require("crypto"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), j = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(j.d, "base64url")));
  const C = comptesEssai(); C.comptes["essai.prof"] = { nom: "Essai Prof", pub: { kty: "EC", crv: "P-256", x: j.x, y: j.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, admin: false, prog: [] };
  const p = await page(b, { serviceWorkers: "block" });
  await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
  await p.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "null" }));
  await p.goto(BASE + "magasin.html?mode=prof"); await p.waitForSelector("#pcF", { timeout: 15000 });
  vrai(!(await p.locator("#app").innerText()).includes("Ouvrir Métier+"), "Portail : renvoie encore à Métier+");
  await p.fill("#pcId", "Essai Prof"); await p.fill("#pcMdp", "mauvais1234"); await p.click("#pcOk");
  await p.waitForFunction(() => document.querySelector("#pcErr") && document.querySelector("#pcErr").textContent.length > 3, null, { timeout: 30000 });
  vrai(/incorrect/i.test(await p.locator("#pcErr").innerText()), "Mauvais mot de passe : pas de message");
  await p.fill("#pcMdp", "motdepasse1"); await Promise.all([p.waitForNavigation({ timeout: 30000 }), p.click("#pcOk")]);
  await p.waitForFunction(() => !document.querySelector("#tSortir").hidden || document.querySelector("#pcF"), null, { timeout: 20000 }); await attendre(800);
  vrai(await p.evaluate(() => localStorage.getItem("dernierId")) === "essai.prof", "Connexion : compte pas retenu");
  vrai(await p.evaluate(() => !document.querySelector("#tSortir").hidden && /déconnecter/.test(document.querySelector("#tSortir").textContent) && /Essai/.test(document.querySelector("#tQui").textContent)), "Connecté : pas de nom ni de « Se déconnecter »");
  /* 4 déc. (Jeremy : « le Portail aussi devrait avoir sa roue de paramètres ») : notifications et son dans la roue; plus de carte Notifications dans Commandes */
  await p.waitForSelector("#ccRegB", { timeout: 8000 }); vrai(!(await p.$("#app #avisZ")), "Portail : la carte Notifications est encore dans Commandes");
  vrai(await p.evaluate(() => { const b = document.getElementById("ccRegB").getBoundingClientRect(), g = document.querySelector("#ccRegB svg, #ccRegB .cc-ini").getBoundingClientRect();
    return Math.abs(b.x + b.width / 2 - g.x - g.width / 2) < 1.5 && Math.abs(b.y + b.height / 2 - g.y - g.height / 2) < 1.5; }), "Roue dentée décentrée (5 déc.)");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-roue.png", clip: { x: 0, y: 0, width: 1440, height: 90 } });
  await p.click("#ccRegB"); await attendre(300); vrai(await p.isVisible("#ccReg #ccrNotif") || await p.isVisible('#ccReg .ccr-o:has(#ccrNotif)'), "Paramètres du Portail : notifications absentes");
  await p.click('#ccReg .ccr-o:has(#ccrSon)'); vrai(await p.evaluate(() => JSON.parse(localStorage.getItem("magSonOff") || "false") === true), "Son : pas retenu");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-parametres.png" });
  await p.click("#ccReg .ccr-x");
  await Promise.all([p.waitForNavigation({ timeout: 30000 }), p.click("#tSortir")]); await p.waitForSelector("#pcF", { timeout: 15000 });
  vrai(await p.evaluate(() => !localStorage.getItem("dernierId")), "Déconnexion : compte encore retenu");
  vrai(await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces"); r.onsuccess = () => { try { const g = r.result.transaction("s").objectStore("s").get("session"); g.onsuccess = () => ok(!g.result); g.onerror = () => ok(false); } catch (e) { ok(true); } }; r.onerror = () => ok(true); })), "Déconnexion : session encore ouverte");
  vrai(!p.errs || !p.errs.length, "Erreurs : " + (p.errs || []).join(" | "));
});

/* 1er déc. (Jeremy : « l'identifiant ne reconnaît pas les accents ») : « essai.admín » ou « Essai Admin » ouvrent essai.admin */
test("Connexion : identifiant avec accents, majuscules ou espace", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), nc = require("crypto"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), j = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(j.d, "base64url")));
  const C = comptesEssai(); C.comptes["essai.admin"] = { nom: "Essai Admin", pub: { kty: "EC", crv: "P-256", x: j.x, y: j.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, admin: false, prog: [] };
  for (const saisi of ["essai.admín", "Essai Admin", " ESSAI.ADMIN "]) {
    const p = await page(b, { serviceWorkers: "block" });
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    const r = await p.evaluate(async s => { try { await ACCES.connexion(s, "motdepasse1"); } catch (e) { return "ERR " + e.message; } return ACCES.session && ACCES.session.id; }, saisi);
    vrai(r === "essai.admin", "« " + saisi + " » : " + r); await p.close(); }
});

/* 1er déc. (Jeremy : « j'essaie de créer un compte pour Sylvain, ça me dit impossible de créer la demande ») : avec une clé d'admin RSA,
   le secret de la demande (s, i, c, h) était trop long pour RSA-OAEP → OperationError. Enveloppe hybride « H » : vérifiée avec RSA et EC. */
test("Demander un accès : la demande se crée avec une clé d'admin RSA ou EC et le secret se rouvre", async b => {
  for (const sorte of ["RSA", "EC"]) {
    const p = await page(b, { serviceWorkers: "block" });
    const kp = await (async () => { const s = require("crypto").webcrypto.subtle;
      const k = sorte === "RSA" ? await s.generateKey({ name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["encrypt", "decrypt"])
        : await s.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
      const pub = await s.exportKey("jwk", k.publicKey), priv = await s.exportKey("jwk", k.privateKey); delete pub.alg; delete pub.key_ops; delete pub.ext; delete priv.key_ops; delete priv.ext; return { pub, priv }; })();
    const C = comptesEssai(); Object.values(C.comptes).forEach(c => { c.admin = false; }); C.comptes["essai.admin"] = { nom: "Essai admin", pub: kp.pub, admin: true, prog: [] };
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    const r = await p.evaluate(async ([sorte, priv]) => { const s = crypto.subtle, dec = new TextDecoder();
      const ub = x => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
      let code; try { code = await ACCES.demande("Testun Essai", "abcdefghij12", ["5333"], true); } catch (e) { return { err: e.name + " " + e.message }; }
      let lu; try { lu = ACCES.lireDemande(code); } catch (e) { return { err: "lireDemande : " + e.message }; }   /* ce que l'Administration fait en premier */
      if (lu.nom !== "Testun Essai" || lu.sec[0] !== "H") return { err: "lireDemande : " + lu.nom };
      const u = ub(code.replace(/^DEMANDE-/, "")), L = (u[67] << 8) | u[68], sec = dec.decode(u.subarray(69, 69 + L));
      if (sec[0] !== "H") return { err: "pas d'enveloppe H : " + sec.slice(0, 10) };
      const o = JSON.parse(sec.slice(1)); let brut;
      if (sorte === "RSA") brut = await s.decrypt({ name: "RSA-OAEP" }, await s.importKey("jwk", Object.assign({}, priv, { alg: "RSA-OAEP-256" }), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]), ub(o.k));
      else { const e = ub(o.k.slice(1)), pk = await s.importKey("jwk", priv, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]), pe = await s.importKey("raw", e.subarray(0, 65), { name: "ECDH", namedCurve: "P-256" }, false, []);
        const k = await s.importKey("raw", await s.digest("SHA-256", await s.deriveBits({ name: "ECDH", public: pe }, pk, 256)), "AES-GCM", false, ["decrypt"]); brut = await s.decrypt({ name: "AES-GCM", iv: e.subarray(65, 77) }, k, e.subarray(77)); }
      const d = ub(o.d), k2 = await s.importKey("raw", brut, "AES-GCM", false, ["decrypt"]), j = JSON.parse(dec.decode(await s.decrypt({ name: "AES-GCM", iv: d.subarray(0, 12) }, k2, d.subarray(12))));
      return { ok: !!(j.s && j.i && j.c && j.h), nom: dec.decode(u.subarray(69 + L)) }; }, [sorte, kp.priv]);
    vrai(!r.err, sorte + " : " + r.err); vrai(r.ok && r.nom === "Testun Essai", sorte + " : secret illisible " + JSON.stringify(r));
    await p.close(); }
});

test("Tableau blanc : dessiner, annuler, garder après rechargement", async b => {
  const p = await page(b);
  const ouvrir = async () => { await p.waitForFunction(() => typeof ouvrirTableauBlanc === "function", null, { timeout: 15000 }); await attendre(500); await p.evaluate(() => ouvrirTableauBlanc()); };
  await p.goto(BASE + "index.html"); await ouvrir(); await p.waitForFunction(() => document.getElementById("reader")?.classList.contains("wbon"), null, { timeout: 15000 });
  await attendre(800);
  const n = () => p.evaluate(() => (INKS[inkKey()] || []).length);
  const n0 = await n(), c = await p.locator("#inkCanvas").boundingBox();
  for (let i = 0; i < 2; i++) { const y = c.y + c.height * (0.3 + i * 0.2);
    await p.mouse.move(c.x + c.width * 0.3, y); await p.mouse.down(); for (let k = 1; k <= 10; k++) await p.mouse.move(c.x + c.width * (0.3 + k * 0.03), y + k * 3); await p.mouse.up(); await attendre(150); }
  vrai(await n() === n0 + 2, "2 traits attendus, " + (await n() - n0) + " dessinés");
  await p.keyboard.press("Control+z"); await attendre(200);
  vrai(await n() === n0 + 1, "Annuler n'a pas retiré le dernier trait");
  await attendre(2500);   // enregistrement 1,8 s après le dernier trait
  await p.reload(); await ouvrir(); await p.waitForFunction(() => document.getElementById("reader")?.classList.contains("wbon"), null, { timeout: 15000 }); await attendre(1000);
  vrai(await n() === n0 + 1, "Le dessin n'est pas revenu après le rechargement (" + (await n()) + ")");
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Barre de navigation : liens de trop dans « … », repliée et dépliée au redimensionnement", async b => {
  const p = await page(b, { viewport: { width: 1000, height: 720 } });
  await p.context().addInitScript(() => { localStorage.mpCoquille = "0"; });   /* 28 nov. : l'ancienne barre (sans la coquille) reste offerte */
  await p.goto(BASE + "labo.html"); await attendre(2000);
  const etat = () => p.evaluate(() => { const n = document.querySelector(".mp-nav"); return { plus: !!n.querySelector(".mp-plus"), deborde: n.getBoundingClientRect().right > innerWidth + 1, vis: [...n.querySelectorAll(":scope>a")].filter(a => a.style.display !== "none").length, tot: n.querySelectorAll(":scope>a").length }; });
  let e = await etat(); vrai(!e.deborde, "La barre dépasse à 1000 px"); vrai(e.plus && e.vis < e.tot, "Pas de menu « … » à 1000 px");
  await p.setViewportSize({ width: 1440, height: 900 }); await attendre(500);
  e = await etat(); vrai(!e.plus && e.vis === e.tot, "Les liens ne reviennent pas à 1440 px");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (refonte, étapes 1 et 2) : rail de navigation (coquille) */
test("Coquille : pastille du rail sur la bonne page, absente du lecteur et du magasin, menu Plus du cellulaire", async b => {
  const conn = async p => { await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; })); };
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; localStorage.gaVisible = JSON.stringify({ id: "jeremy.raymond", v: true, t: Date.now() }); });
  await conn(p);
  const pastille = () => p.evaluate(() => { const r = document.getElementById("mpRail"); if (!r || !r.offsetParent && getComputedStyle(r).position !== "fixed") return "absent";
    if (getComputedStyle(r).display === "none") return "cache"; const s = r.querySelector(".mc-nav>.sur"), pill = r.querySelector(".mc-pill");
    if (!s) return "aucune"; const a = s.getBoundingClientRect(), b = pill.getBoundingClientRect(); return Math.abs(a.top - b.top) < 3 && !pill.classList.contains("cache") ? s.dataset.mc : "decalee:" + s.dataset.mc; });
  /* 29 nov. : Gestion d'atelier retirée du menu principal (fonction d'administration) : aucune entrée du rail sur ses pages */
  /* 30 nov. : outils-atelier.html (administrateur) redirige vers la Gestion de classe du panneau (index.html#classe) : pastille sur la bibliothèque */
  for (const [u, k, dest] of [["index.html", "biblio"], ["labo.html", "labo"], ["outils-atelier.html", "biblio", /index\.html#classe/], ["passeport.html", "aucune"]]) {
    await p.goto(BASE + u); await attendre(2500); const v = await pastille(); vrai(v === k, u + " : pastille attendue sur « " + k + " », obtenu « " + v + " »");
    if (dest) vrai(dest.test(p.url()), u + " : pas redirigé vers la Gestion de classe (" + p.url() + ")"); }
  /* bibliothèque : Plans ouvert par le rail, la pastille suit; le lecteur (tableau blanc) cache le rail */
  await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.session && window.mpAller, null, { timeout: 15000 }); await attendre(1200);
  await p.click('#mpRail [data-mc="plans"]'); await attendre(1500);
  vrai(await p.evaluate(() => !document.getElementById("planOv").hidden), "Plans ne s'ouvre pas depuis le rail");
  vrai(await pastille() === "plans", "Pastille pas sur Plans : " + await pastille());
  await p.click('#mpRail [data-mc="biblio"]'); await attendre(1200);
  vrai(await p.evaluate(() => document.getElementById("planOv").hidden) && await pastille() === "biblio", "Retour à la bibliothèque : Plans pas fermé ou pastille mal placée");
  await p.evaluate(() => ouvrirTableauBlanc()); await p.waitForFunction(() => document.getElementById("reader")?.classList.contains("open"), null, { timeout: 15000 }); await attendre(500);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("mpRail")).display === "none"), "Le rail paraît dans le lecteur (tableau blanc)");
  /* magasin des élèves : jamais de rail */
  await p.goto(BASE + "magasin.html"); await attendre(2000);
  vrai(await p.evaluate(() => !document.getElementById("mpRail") && !document.documentElement.classList.contains("mc")), "Le rail paraît dans le magasin");
  vrai(!p.errs.length, p.errs.join(" | "));
  /* cellulaire : barre du bas, menu « Plus » */
  const c = await page(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, "jeremy.raymond");
  await c.context().addInitScript(() => { localStorage.etaitConnecte = "1"; });
  await conn(c); await c.goto(BASE + "labo.html"); await attendre(2500);
  vrai(await c.evaluate(() => { const r = document.getElementById("mpRail").getBoundingClientRect(); return r.bottom > innerHeight - 40 && r.width > 300; }), "Pas de barre du bas au cellulaire");
  /* 29 nov. (menu unique) : plus d'onglet « Plus » : l'avatar ouvre le menu du compte en feuille du bas, avec ce qui était dans « Plus » */
  vrai(await c.evaluate(() => !document.querySelector('#mpRail [data-mc="plus"]')), "L'onglet « Plus » est encore dans la barre du bas");
  await c.click(".mc-av"); await attendre(500);
  vrai(await c.evaluate(() => { const m = document.getElementById("accesMenu"); return !!m && !m.hidden && m.classList.contains("mc-feuille") && m.getBoundingClientRect().height > 100 && !!m.querySelector('[data-m="nav:accueil"]') && !!m.querySelector('[data-m="theme"]') && !m.querySelector('[data-a="atelier"],[data-m="a:atelier"]'); }), "Le menu du compte (feuille) ne s'ouvre pas (ou incomplet, ou Gestion d'atelier y est)");
  await c.keyboard.press("Escape"); await attendre(400);
  vrai(await c.evaluate(() => document.getElementById("accesMenu").hidden && getComputedStyle(document.getElementById("accesMenu")).display === "none"), "Le menu du compte ne se ferme pas");
  vrai(!c.errs.length, c.errs.join(" | "));
});

/* 29 nov. (Jeremy : « le rail ne marche pas très bien » : boutons sans effet, pastille qui saute) : un 2e clic sur l'outil ouvert le refermait,
   la fiche d'un livre avalait le 1er clic, la pastille était placée après la 1re image (elle apparaissait d'un coup) */
test("Rail : chaque bouton fonctionne depuis chaque outil ouvert, pastille sans saut", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  const bib = async () => { await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.session && window.mpAller && document.querySelector("#mpRail .mc-nav>.sur"), null, { timeout: 20000 }); await attendre(1000); };
  const etat = () => p.evaluate(() => { const v = s => { const x = document.querySelector(s); return !!x && !x.hidden; };
    return v("#accueilOv") ? "accueil" : v("#actOv") ? "activites" : v("#planOv") ? "plans" : "biblio"; });
  const sur = () => p.evaluate(() => (document.querySelector("#mpRail .mc-nav>.sur") || { dataset: {} }).dataset.mc);
  const clic = async k => { const q = await p.evaluate(k => { const a = document.querySelector(`#mpRail [data-mc="${k}"]`), r = a.getBoundingClientRect();
      if (!r.width) return "caché"; const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return a.contains(e) ? "" : "recouvert par " + (e && (e.id || e.className)); }, k);
    vrai(!q, "Rail visible mais inutilisable (" + k + " : " + q + ")");
    const bb = await p.locator(`#mpRail [data-mc="${k}"]`).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await attendre(1500); };
  const K = ["biblio", "plans", "activites"];
  for (const de of K) for (const vers of K) { if (de === vers) continue;
    await bib(); if (de !== "biblio") await clic(de);
    await clic(vers); const e = await etat(), s = await sur();
    vrai(e === vers && s === vers, `${de} → ${vers} : ouvert « ${e} », pastille « ${s} »`); }
  /* 2e clic sur l'outil déjà ouvert : il reste ouvert */
  await bib(); await clic("plans"); await clic("plans");
  vrai(await etat() === "plans" && await sur() === "plans", "Un 2e clic sur Plans le referme");
  /* fiche d'un livre ouverte : un seul clic suffit */
  await bib(); await p.evaluate(() => document.querySelector("#rows .book[data-f]").click()); await attendre(700);
  await clic("activites"); vrai(await etat() === "activites" && await p.evaluate(() => !document.querySelector("#modal.open")), "Fiche ouverte : le clic sur le rail ne mène pas aux Formatifs");
  /* accueil de classe : le rail est caché (jamais visible mais inerte), et revient à la fermeture */
  await bib(); await clic("accueil"); await attendre(800);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("mpRail")).display === "none"), "Accueil de classe : le rail reste visible par-dessus");
  await p.evaluate(() => document.getElementById("accueilClose").click()); await attendre(1200);
  vrai(await etat() === "biblio" && await sur() === "biblio", "Accueil fermé : rail ou pastille pas revenus");
  /* la pastille glisse (valeurs intermédiaires) au lieu de sauter */
  await bib();
  await p.evaluate(() => { window.__pil = []; const pill = document.querySelector("#mpRail .mc-pill"); const t0 = performance.now();
    const f = () => { window.__pil.push(new DOMMatrix(getComputedStyle(pill).transform).m42); if (performance.now() - t0 < 900) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await clic("activites");
  const L = await p.evaluate(() => window.__pil), a = L[0], z = L[L.length - 1];
  vrai(z > a + 20 && L.some(v => v > a + 4 && v < z - 4), "Pastille : pas de glissement (" + [...new Set(L.map(Math.round))].join(",") + ")");
  /* autre page : la pastille est sur la bonne destination dès la 1re image (pas de saut au chargement) */
  await bib(); await clic("labo"); await p.waitForURL(/labo/, { timeout: 20000 }); await attendre(1500);
  vrai(await sur() === "labo" && await p.evaluate(() => !document.querySelector("#mpRail .mc-pill").classList.contains("cache")), "Labo : pastille absente ou mal placée");
  vrai(await p.evaluate(() => document.getElementById("mpRail").getBoundingClientRect().width <= 80), "Rail : plus large que 80 px");
  /* rail à icônes seules (29 nov.) : seul le nom de la page en cours est écrit (dans sa pastille, sans déborder); bulle au survol (après 250 ms) et au toucher */
  const lib = await p.evaluate(() => [...document.querySelectorAll("#mpRail .mc-nav>a")].filter(a => a.offsetParent).map(a => { const l = a.querySelector(".mc-lib"), r = l.getBoundingClientRect(), ra = a.getBoundingClientRect();
    return { k: a.dataset.mc, vu: getComputedStyle(l).display !== "none" && +getComputedStyle(l).opacity > 0, cour: a.getAttribute("aria-current") === "page", nom: !!a.getAttribute("aria-label"), h: ra.height }; }));
  /* 3 déc. (Jeremy : « enlève les petites descriptions de l'icône ») : plus aucun nom sous l'icône, même la page en cours (bulle au survol seulement) */
  vrai(lib.every(x => x.nom && x.h >= 48 && !x.vu), "Rail : nom écrit sous une icône, aria-label ou cible < 48 px : " + JSON.stringify(lib));
  const bul = async () => p.evaluate(() => +getComputedStyle(document.querySelector('#mpRail [data-mc="plans"] .mc-bulle')).opacity);
  const bp = await p.locator('#mpRail [data-mc="plans"]').boundingBox(); await p.mouse.move(bp.x + 20, bp.y + 20); await attendre(100);
  const b0 = await bul(); await attendre(600); const b1 = await bul();
  vrai(b0 < 0.5 && b1 === 1, `Rail : bulle au survol (${b0} à 100 ms, ${b1} à 700 ms)`);
  await p.mouse.move(700, 400); await attendre(400);
  await p.evaluate(() => document.querySelector('#mpRail [data-mc="plans"]').dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true })));
  vrai(await p.evaluate(() => document.querySelector('#mpRail [data-mc="plans"]').classList.contains("mc-bulle-on")), "Rail : pas de bulle au toucher");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « à chaque page leur barre en haut est différente et décalée; ça doit être smooth ») : une seule barre, mêmes rectangles partout,
   complète dès la 1re image (avant : fil d'Ariane et boutons ajoutés au DOMContentLoaded, Quoi de neuf plus large sur la bibliothèque, barre de l'Administration
   à 118 px et 68 px de haut), pleine (avant : translucide, les couvertures se voyaient dessous) */
/* 30 nov. (Gardien) : passeport.html sautait au chargement (CLS 0.068 aux tests GitHub) : la légende sous le tableau descendait de ~100 px au 1er dessin → cachée jusqu'au dessin */
test("Registre : la légende paraît au 1er dessin, sans faire sauter la page", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  const src = require("fs").readFileSync(__dirname.endsWith("tests") ? __dirname + "/../../passeport.html" : "passeport.html", "utf8");
  vrai(/<p class="info lgd"[^>]*\shidden>/.test(src) && /\.lgd\[hidden\]\{display:none\}/.test(src), "légende pas cachée avant le 1er dessin");
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.goto(BASE + "passeport.html"); await attendre(2500);
  vrai(await p.evaluate(() => { const l = document.querySelector(".lgd"); return !document.getElementById("vueProf").hidden ? !!l.getClientRects().length : true; }), "légende absente après le dessin");
  vrai(!p.errs.length, "erreurs : " + p.errs.join(" | "));
});
test("Barre du haut identique sur toutes les pages, sans décalage", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; window.__cls = 0;
    try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) { window.__cls += e.value;   /* 30 nov. : sources notées pour le message d'échec (GitHub seulement voit 0.068 sur passeport.html) */
      (window.__clsSrc = window.__clsSrc || []).push(e.value.toFixed(3) + "@" + Math.round(e.startTime) + "ms " + (e.sources || []).map(x => x.node ? x.node.nodeName + (x.node.id ? "#" + x.node.id : "") + (typeof x.node.className == "string" && x.node.className ? "." + x.node.className.split(" ").join(".") : "") + " y" + Math.round(x.previousRect.y) + "→" + Math.round(x.currentRect.y) : "?").join(", ")); } })).observe({ type: "layout-shift", buffered: true }); } catch(e){} });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  const mes = () => p.evaluate(() => { const B = document.querySelector("#planOv:not([hidden]) .pl-top, #actOv:not([hidden]) .act-top") || document.querySelector("html.mc #topbar, html.mc .mp-tete");
    const r = x => { if (!x) return "-"; const q = x.getBoundingClientRect(); return q.width ? [q.left, q.top, q.width, q.height].map(Math.round).join(",") : "0"; }, q = s => B && B.querySelector(s);
    const cs = B && getComputedStyle(B);
    return { barre: r(B), fond: cs && cs.backgroundColor, flou: cs && cs.backdropFilter, ariane: q(".mc-ariane, .mp-tit") ? Math.round(q(".mc-ariane, .mp-tit").getBoundingClientRect().left) : "-",
      /* 29 nov. : Quoi de neuf, thème et plein écran retirés de la barre (dans le menu de l'avatar) : aucun ne doit paraître */
      doublons: [...document.querySelectorAll(".mc-neuf, .mc-theme, #themeBtn, #fsBtn")].filter(x => x.getClientRects().length && getComputedStyle(x).visibility !== "hidden").map(x => x.id || x.className).join(",") || 0, compte: r(q(".mc-av, #compteBtn")), logo: r(document.querySelector("#mpRail .mc-logo")), rail: r(document.getElementById("mpRail")) }; });
  const ref = { barre: "104,16,1152,64", ariane: 129, doublons: 0, compte: "1201,25,46,46" };
  let logo0 = null;
  for (const u of ["index.html", "labo.html", "outils-atelier.html", "passeport.html", "coffres.html"]) {
    await p.goto(BASE + u, { waitUntil: "commit" }); await p.waitForFunction(() => document.querySelector("html.mc #topbar .mc-ariane, html.mc .mp-tete .mc-ariane"), null, { timeout: 20000 }); await attendre(100);
    const m1 = await mes(); await attendre(1500); const m2 = await mes();
    for (const k of Object.keys(ref)) vrai(String(m2[k]) === String(ref[k]), `${u} : ${k} = ${m2[k]} (attendu ${ref[k]})`);
    vrai(JSON.stringify(m1) === JSON.stringify(m2), `${u} : la barre bouge entre 100 ms et 1,6 s (${JSON.stringify(m1)} → ${JSON.stringify(m2)})`);
    vrai(/0\.9[7-9]\)|rgb\(/.test(m2.fond) && m2.flou === "none", `${u} : barre translucide ou floue (${m2.fond}, ${m2.flou})`);
    logo0 = logo0 || m2.logo; vrai(m2.logo === logo0 && m2.rail === "16,16,76,688", `${u} : logo ou rail décalé (${m2.logo}, ${m2.rail})`);
    const cls = await p.evaluate(() => window.__cls || 0); vrai(cls < 0.05, `${u} : la page saute au chargement (CLS ${cls.toFixed(3)} : ${await p.evaluate(() => (window.__clsSrc || []).join(" ; "))})`); }
  /* Plans et Formatifs ouverts : même barre, fil d'Ariane au même endroit */
  for (const k of ["plans", "activites"]) { await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.mpAller && window.ACCES && ACCES.session, null, { timeout: 20000 }); await attendre(800);
    await p.evaluate(k => mpAller(k), k); await attendre(1500); const m = await mes();
    vrai(m.barre === ref.barre && m.ariane === ref.ariane, `${k} ouvert : barre ${m.barre}, fil d'Ariane à ${m.ariane}`); }
  /* bibliothèque défilée : zone haute opaque sous la barre */
  await p.goto(BASE + "index.html"); await attendre(2000); await p.evaluate(() => scrollTo(0, 900)); await attendre(400);
  vrai(await p.evaluate(() => { const z = document.getElementById("mcFondHaut"); return !!z && getComputedStyle(z).opacity === "1" && z.getBoundingClientRect().height >= 100; }), "Page défilée : pas de zone opaque sous la barre");
  /* Administration : rail et barre aux mêmes places */
  await p.waitForFunction(() => ACCES.session && ACCES.session.admin, null, { timeout: 15000 });
  await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(2500);
  const ad = await p.evaluate(() => { const r = x => { const q = x.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round).join(","); }; return { rail: r(document.querySelector("#accesBox .ad-rail")), barre: r(document.querySelector("#accesBox .ad-barre")) }; });
  vrai(ad.rail === "16,16,76,688" && ad.barre === "104,16,1152,64", "Administration : rail " + ad.rail + ", barre " + ad.barre);
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (photo de Jeremy : « 11h26 » coupé par le bord de la carte de l'accueil de classe) */
test("Accueil de classe : horloge jamais coupée", async b => {
  for (const [W, H] of [[1024, 720], [1280, 720], [1366, 768], [1920, 1080]]) for (const hm of ["11:26", "10:08", "23:59"]) {
    const p = await page(b, { viewport: { width: W, height: H } }); await p.clock.install({ time: new Date("2026-11-29T" + hm + ":30") });
    await p.goto(BASE + "accueil.html"); await p.clock.runFor(3000);
    const m = await p.evaluate(() => { const c = document.querySelector(".app .heure .clock"); if (!c || !c.offsetParent) return null; const k = c.closest(".heure"), cs = getComputedStyle(k);
      const r = document.createRange(); r.selectNodeContents(c); return { t: r.getBoundingClientRect().right, k: k.getBoundingClientRect().right - parseFloat(cs.paddingRight) + 1 }; });
    vrai(m && m.t <= m.k, `${W}×${H}, ${hm} : l'heure dépasse de sa carte (${m && Math.round(m.t)} > ${m && Math.round(m.k)})`);
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close(); }
});

/* 28 nov. (refonte, étape 3) : bibliothèque sous la coquille : vedette, filtre segmenté, recherche du haut; l'ancienne présentation reste avec mpCoquille = "0" */
test("Bibliothèque (coquille) : vedette ouvre son livre, filtre segmenté, recherche du haut, ancienne présentation intacte", async b => {
  const conn = async p => { await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; })); };
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; localStorage.removeItem("filtreProg"); });
  await conn(p); await p.goto(BASE + "index.html"); await p.waitForFunction(() => document.querySelector("#mcVed [data-mcv]") && document.querySelectorAll("#rows .mcg-livre").length > 5, null, { timeout: 15000 }); await attendre(800);
  const e = await p.evaluate(() => ({ mc: document.documentElement.classList.contains("mc"), h1: document.querySelector("#hero h1")?.textContent || "", dem: !!document.querySelector('#hero [data-hp="preparer"], #hero [data-hp="accueil"]'),
    vieux: !!document.querySelector("#rows .row, #hero .hero-stack, .fchip"), seg: document.querySelectorAll("#filtres .mc-seg [data-seg]").length }));
  vrai(e.mc && /^Bonjour/.test(e.h1) && e.dem && !e.vieux && e.seg >= 3, "Coquille : en-tête, Préparer demain ou filtres absents (" + JSON.stringify(e) + ")");
  /* vedette : le 2e point change de livre; « Ouvrir le livre » ouvre ce livre-là */
  if (await p.$('#mcVed [data-mcp="1"]')) { await p.click('#mcVed [data-mcp="1"]'); await attendre(500); }
  const f = await p.evaluate(() => document.getElementById("mcVed").dataset.f);
  await p.evaluate(() => { window.__ouvert = null; lire = l => { window.__ouvert = l.fichier; }; });
  await p.click('#mcVed [data-mcv="lire"]'); await attendre(200);
  vrai(f && await p.evaluate(() => window.__ouvert) === f, "La vedette n'ouvre pas son livre (" + f + ")");
  /* filtre segmenté : seulement les livres du programme; la pastille va sous le bouton choisi */
  const cat = await p.evaluate(() => document.querySelectorAll("#filtres [data-seg]")[2].dataset.seg);
  await p.click('#filtres [data-seg="' + cat + '"]'); await attendre(800);
  const g = await p.evaluate(c => { const cats = [...document.querySelectorAll("#rows .book")].map(x => LIVRES.find(l => l.fichier === x.dataset.f).categorie);
    const e = document.querySelector("#filtres .mc-sp"), r = e.getBoundingClientRect(), bt = document.querySelector("#filtres [data-seg].sur").getBoundingClientRect();
    /* 29 nov. : pastille en transform seulement (premium.js pilule : bouts + barre, largeur = --pl-d + --pl-h) */
    const sp = e.classList.contains("mp-pl") ? { left: r.left, width: parseFloat(e.style.getPropertyValue("--pl-d")) + parseFloat(e.style.getPropertyValue("--pl-h")) } : r;
    return { n: cats.length, ok: cats.every(x => x === c), pastille: Math.abs(sp.left - bt.left) < 3 && Math.abs(sp.width - bt.width) < 3 }; }, cat);
  vrai(g.n > 0 && g.ok && g.pastille, "Filtre segmenté : " + JSON.stringify(g));
  await p.click('#filtres [data-seg=""]'); await attendre(400);
  /* recherche de la barre du haut */
  const titre = await p.evaluate(() => LIVRES.find(l => !l.essai && l.fichier && l.fichier !== "tableau-blanc").titre);
  await p.fill("#search", titre.split(" ")[0]); await attendre(900);
  vrai(await p.evaluate(t => [...document.querySelectorAll("#rows .mcg-livre b")].some(x => x.textContent.includes(t)) && getComputedStyle(document.getElementById("hero")).display === "none", titre), "La recherche du haut ne trouve pas « " + titre + " »");
  await p.fill("#search", ""); await attendre(500);
  vrai(!p.errs.length, p.errs.join(" | "));
  /* ancienne présentation (mpCoquille = "0") : rangées, chips, pas de vedette */
  const v = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await v.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; localStorage.mpCoquille = "0"; });
  await conn(v); await v.goto(BASE + "index.html"); await attendre(2500);
  const o = await v.evaluate(() => ({ mc: document.documentElement.classList.contains("mc"), rangees: document.querySelectorAll("#rows .row .scroller .book").length, chips: document.querySelectorAll("#filtres .fchip").length, ved: !!document.getElementById("mcVed"), grille: !!document.querySelector(".mcg-livre") }));
  vrai(!o.mc && o.rangees > 5 && o.chips >= 2 && !o.ved && !o.grille, "Ancienne présentation abîmée : " + JSON.stringify(o));
  vrai(!v.errs.length, v.errs.join(" | "));
});

/* 28 nov. (refonte, étape 4a) : Labo, Plans et Formatifs sous la coquille; ancienne présentation du Labo intacte; visionneuse de plan complète (barre refaite à l’étape 4b) */
test("Labo, Plans et Formatifs (coquille) : chiffres réels, onglets segmentés, cartes, visionneuse de plan complète", async b => {
  const conn = async p => { await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; })); };
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; localStorage.removeItem("laboOnglet"); });
  await conn(p); await p.goto(BASE + "labo.html"); await p.waitForFunction(() => document.documentElement.classList.contains("mc") && document.querySelectorAll(".lbm-chif").length === 3, null, { timeout: 15000 }); await attendre(900);
  const l = await p.evaluate(() => { const ch = [...document.querySelectorAll(".lbm-chif b")].map(x => +x.textContent), t = document.querySelector("#lbQz .lb-t");
    return { ch, tuiles: document.querySelectorAll("#lbQz .lb-t").length, n: getComputedStyle(t.querySelector(".lbm-n")).display, cv: getComputedStyle(t.querySelector(".lb-cv")).display, chif: parseInt(t.querySelector(".lbm-n").textContent, 10) }; });
  vrai(l.ch[0] === l.tuiles && l.ch[1] >= 3 && l.ch[2] >= 1 && l.n !== "none" && l.cv === "none" && l.chif > 0, "Labo (coquille) : " + JSON.stringify(l));
  await p.click('.lb-ong [data-ong="pres"]'); await attendre(700);
  const o = await p.evaluate(() => { const sp = document.querySelector(".lb-ong .lbm-sp"), bt = document.querySelector('.lb-ong [data-ong="pres"]');   /* position visée (pas la position animée : lente sous charge) */
    const pl = sp.classList.contains("mp-pl");   /* 29 nov. : pastille en transform seulement (premium.js pilule) */
    return { pastille: pl ? Math.abs(parseFloat(sp.style.getPropertyValue("--pl-d")) + parseFloat(sp.style.getPropertyValue("--pl-h")) - bt.offsetWidth) < 2 && parseFloat(sp.style.getPropertyValue("--pl-x")) === bt.offsetLeft
      : Math.abs(parseFloat(sp.style.width) - bt.offsetWidth) < 2 && sp.style.transform === "translateX(" + bt.offsetLeft + "px)", pres: !document.querySelector('[data-volet="pres"]').hidden, quiz: document.querySelector('[data-volet="quiz"]').hidden }; });
  vrai(o.pastille && o.pres && o.quiz, "Onglets segmentés du Labo : " + JSON.stringify(o));
  vrai(!p.errs.length, p.errs.join(" | "));
  /* Plans : chiffres, cartes en verre; un dossier ouvre la visionneuse, qui garde son ancienne barre (logo) */
  await p.goto(BASE + "index.html?ouvrir=plans"); await p.waitForFunction(() => document.querySelectorAll("#plEmpty .mcx-chif").length === 3, null, { timeout: 15000 }); await attendre(600);
  const pl = await p.evaluate(() => ({ d: +document.querySelector("#plEmpty .mcx-chif b").textContent, n: document.querySelectorAll("#plEmpty .pl-ex").length, fond: getComputedStyle(document.querySelector("#plEmpty .pn-card")).backgroundColor, vis: getComputedStyle(document.querySelector("#plEmpty .mcx-chifs")).display }));
  vrai(pl.d === pl.n && pl.n >= 5 && pl.vis === "flex" && !/rgba\(0, 0, 0, 0\)/.test(pl.fond), "Plans (coquille) : " + JSON.stringify(pl));
  await p.click('#plEmpty .pl-ex[data-ex="1"]'); await p.waitForFunction(() => document.getElementById("plEmpty").hidden && !document.getElementById("plWorld").hidden, null, { timeout: 15000 }); await attendre(400);
  /* étape 4b (28 nov.) : la visionneuse prend la barre en pilule de la coquille (voulu); on vérifie qu'elle garde tous ses boutons */
  vrai(await p.evaluate(() => ["plClose", "plBar", "plUndo", "plZo", "plFit", "plZi", "plFull", "plMoreBtn"].every(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.width > 0 && r.bottom <= innerHeight && r.right <= innerWidth; })
    && document.querySelectorAll("#plBar [data-tool]").length === 5), "La visionneuse de plan a perdu des boutons");
  /* Formatifs : chiffres réels, tuiles en grille (pas de rangée qui défile de côté) */
  await p.goto(BASE + "index.html?ouvrir=activites"); await p.waitForFunction(() => document.querySelectorAll("#actOv .mcx-chif").length === 3 && document.querySelector("#actOv .act-tuile"), null, { timeout: 15000 }); await attendre(600);
  const f = await p.evaluate(() => ({ n: +document.querySelector("#actOv .mcx-chif b").textContent, tot: window.__activites.length, grille: getComputedStyle(document.querySelector("#actOv .act-ligne")).display }));
  vrai(f.n === f.tot && f.grille === "grid", "Formatifs (coquille) : " + JSON.stringify(f));
  vrai(!p.errs.length, p.errs.join(" | "));
  /* ancienne présentation du Labo (mpCoquille = "0") : couvertures, pas de chiffres */
  const v = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await v.context().addInitScript(() => { localStorage.mpCoquille = "0"; });
  await v.goto(BASE + "labo.html"); await attendre(2000);
  const a = await v.evaluate(() => ({ mc: document.documentElement.classList.contains("mc"), ch: getComputedStyle(document.getElementById("lbChifs")).display, cv: getComputedStyle(document.querySelector("#lbQz .lb-cv")).display, n: getComputedStyle(document.querySelector("#lbQz .lbm-n")).display }));
  vrai(!a.mc && a.ch === "none" && a.cv !== "none" && a.n === "none", "Ancienne présentation du Labo abîmée : " + JSON.stringify(a));
  vrai(!v.errs.length, v.errs.join(" | "));
});

/* 28 nov. (refonte, étape 4b) : visionneuses projetées au TNI (plan ouvert, fiche d'un formatif) au style de la coquille, sans flou, gros boutons;
   l'annotation au doigt fonctionne toujours; message « navigateur trop ancien » aux nouvelles couleurs */
test("Visionneuses (coquille) : plan et formatif au nouveau style, annotation, vieux navigateur", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 }, hasTouch: true }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.goto(BASE + "index.html?ouvrir=plans"); await p.waitForFunction(() => document.querySelector('#plEmpty .pl-ex[data-ex="1"]') && document.documentElement.classList.contains("mc"), null, { timeout: 15000 }); await attendre(500);
  await p.click('#plEmpty .pl-ex[data-ex="1"]'); await p.waitForFunction(() => document.getElementById("plEmpty").hidden && !document.getElementById("plWorld").hidden, null, { timeout: 15000 }); await attendre(600);
  const st = await p.evaluate(() => { const cs = s => getComputedStyle(document.querySelector(s));
    return { haut: cs("#planOv .pl-top").borderRadius, flouH: cs("#planOv .pl-top").backdropFilter, bas: cs("#plBar").borderRadius, flouB: cs("#plBar").backdropFilter,
      actif: cs("#plBar .bm-ind").backgroundColor, h: document.querySelector('#plBar [data-tool="pen"]').getBoundingClientRect().height }; });   /* 29 nov. : outil actif = pastille partagée qui glisse (barre-mc.js) */
  vrai(st.haut === "32px" && st.bas === "36px" && st.flouH === "none" && st.flouB === "none" && st.actif === "rgb(235, 106, 34)" && st.h >= 52, "Visionneuse de plan (style) : " + JSON.stringify(st));
  const n = () => p.evaluate(() => document.querySelectorAll("#plInk g").length), n0 = await n();
  await p.click('#plBar [data-tool="pen"]'); await attendre(200);
  const r = await p.locator("#plStage").boundingBox(), y = r.y + r.height * 0.45;
  await p.mouse.move(r.x + r.width * 0.4, y); await p.mouse.down(); for (let k = 1; k <= 10; k++) await p.mouse.move(r.x + r.width * (0.4 + k * 0.02), y + k * 4); await p.mouse.up(); await attendre(300);
  vrai(await n() === n0 + 1, "L'annotation du plan ne fonctionne plus (" + (await n() - n0) + " trait)");
  vrai(await p.evaluate(() => { const i = document.querySelector("#plBar .bm-ind"), b = document.querySelector('#plBar [data-tool="pen"]');
    return getComputedStyle(i).backgroundColor === "rgb(235, 106, 34)" && i.style.transform.replace(/\s/g, "") === "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)"; }), "Le crayon actif n'est pas en orange");
  await p.goto(BASE + "index.html?ouvrir=activites"); await p.waitForFunction(() => document.querySelector("#actOv .act-tuile"), null, { timeout: 15000 }); await attendre(500);
  await p.click("#actOv .act-tuile"); await p.waitForFunction(() => document.querySelector("#modal.open.sur-act #mRead"), null, { timeout: 10000 }); await attendre(500);
  const f = await p.evaluate(() => ({ coin: getComputedStyle(document.querySelector("#modal .panel")).borderTopLeftRadius, proj: getComputedStyle(document.getElementById("mRead")).backgroundColor, h: document.getElementById("mRead").getBoundingClientRect().height }));
  vrai(f.coin === "28px" && f.proj === "rgb(235, 106, 34)" && f.h >= 52, "Fiche d'un formatif (style) : " + JSON.stringify(f));
  vrai(!p.errs.length, p.errs.join(" | "));
  /* vieux navigateur : on fait échouer le test de syntaxe moderne comme sur une vieille télé */
  const v = await page(b, { viewport: { width: 1280, height: 720 } });
  await v.context().addInitScript(() => { const F = window.Function; window.Function = function(){ if (/async|\?\./.test(String(arguments[arguments.length - 1]))) throw new SyntaxError("vieux"); return F.apply(this, arguments); }; });
  await v.goto(BASE + "index.html"); await v.waitForSelector("#vieuxMsg", { timeout: 10000 }); await attendre(300);
  const m = await v.evaluate(() => { const d = document.getElementById("vieuxMsg"), r = d.getBoundingClientRect(), bt = d.querySelector(".vn-btn");
    return { vis: r.width > 300 && r.height > 300, fond: getComputedStyle(document.body).backgroundColor, coin: getComputedStyle(d).borderTopLeftRadius, bt: bt && getComputedStyle(bt).backgroundColor, btc: bt && getComputedStyle(bt).borderTopLeftRadius }; });
  vrai(m.vis && m.fond === "rgb(17, 24, 39)" && m.coin === "28px" && m.bt === "rgb(235, 106, 34)" && m.btc === "30px", "Message « navigateur trop ancien » : " + JSON.stringify(m));
});

test("Accueil de classe : l'horloge avance et la page ne se réécrit pas sans cesse", async b => {
  const p = await page(b, { hasTouch: true, viewport: { width: 1280, height: 720 } });
  await p.goto(BASE + "accueil.html"); await attendre(2500);
  /* 25 nov. : la date, la salutation et le nom de la période ne doivent pas être réécrits chaque seconde (accrochages au TNI) */
  const r = await p.evaluate(() => new Promise(res => { let n = 0; const mo = new MutationObserver(l => n += l.length);
    ["v-date", "v-greet", "v-pname", "v-phours"].forEach(id => { const e = document.getElementById(id); if (e) mo.observe(e, { subtree: true, childList: true, characterData: true }); });
    const s0 = document.getElementById("v-s").textContent; setTimeout(() => { mo.disconnect(); res({ n, s0, s1: document.getElementById("v-s").textContent }); }, 4000); }));
  vrai(r.s0 !== r.s1, "L'horloge n'avance pas");
  vrai(r.n === 0, "Date, salutation ou période réécrites " + r.n + " fois en 4 s");
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Accueil de classe : bascule cours → ménage + bilan selon l'heure; frise sans case sans nom", async b => {   /* 28 nov. : nouvel accueil */
  const ouvrir = async (h, m) => {
    const p = await page(b, { viewport: { width: 1280, height: 720 } });
    await p.addInitScript(([h, m]) => { const D = Date, decal = new D(2026, 10, 30, h, m, 0).getTime() - D.now();
      function F(...a){ if (!new.target) return new D(D.now() + decal).toString(); return a.length ? new D(...a) : new D(D.now() + decal); }
      F.prototype = D.prototype; F.now = () => D.now() + decal; F.parse = D.parse; F.UTC = D.UTC; window.Date = F;
      localStorage.setItem("accueil-atelier-v4", JSON.stringify({ themeV2: 1, themeV3: 1, compV: 1, simpleV: 1, simpleV2: 1, simpleV3: 1 })); }, [h, m]);
    await p.goto(BASE + "accueil.html"); await attendre(4000); return p; };
  const vu = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }, sel);
  let p = await ouvrir(9, 20);
  vrai(await vu(p, "#vCours") && !(await vu(p, "#menage")), "9 h 20 : le cours devrait être affiché, pas le ménage");
  vrai(/^\d+$/.test(await p.textContent("#v-annb")), "9 h 20 : l'anneau des minutes est vide");
  const fr = await p.evaluate(() => { const segs = [...document.querySelectorAll("#v-tl .sg:not(.p)")], pb = [];
    let avant = ""; segs.forEach(s => { const n = s.querySelector(".n"), t = n ? n.textContent.trim() : "";
      if (!t) pb.push("case sans nom à " + s.querySelector(".h").textContent);
      else if (n.scrollWidth > n.clientWidth + 1) pb.push("nom coupé : " + t);
      if (t && t === avant && !s.classList.contains("suite") && !s.classList.contains("mn")) pb.push("deux « " + t + " » côte à côte");
      avant = t; });
    return { n: segs.length, pb }; });
  vrai(fr.n >= 5, "Frise presque vide (" + fr.n + " cases)"); vrai(!fr.pb.length, fr.pb.join(" | "));
  vrai(!p.errs.length, p.errs.join(" | "));
  p = await ouvrir(11, 45);
  vrai(await p.evaluate(() => document.documentElement.classList.contains("mn-plein")), "11 h 45 : le ménage ne s'affiche pas");
  vrai(await vu(p, "#mnListe li") && await vu(p, "#mnBilan") && !(await vu(p, "#vCours")) && !(await vu(p, ".frise")), "11 h 45 : ménage + bilan attendus à la place du cours");
  vrai((await p.$$("#biListe li")).length > 0 && (await p.textContent("#biProch")).trim().length > 1, "Bilan vide");
  await p.click("#mnListe li .mn-c"); await attendre(300);
  vrai(/"2026-11-30\|/.test(await p.evaluate(() => localStorage.menageFait || "")), "La case cochée n'est pas gardée (menageFait)");
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Script manquant : la bibliothèque se recharge une seule fois", async b => {
  const p = await page(b); let nav = 0;
  await p.route(/lecteur-souris\.js/, r => r.abort()); p.on("framenavigated", f => { if (f === p.mainFrame()) nav++; });
  await p.goto(BASE + "index.html"); await attendre(4000);
  vrai(nav === 2, nav + " chargements (attendu : 2)");
});

test("Journal de fluidité : rien pour un visiteur; Supabase d'abord, la boîte en secours (plus ntfy.sh)", async b => {
  const v = await page(b); await v.goto(BASE + "index.html"); await attendre(1200);
  vrai(!(await v.evaluate(() => !!window.journalPerf)), "Le journal tourne pour un visiteur");
  for (const [statut, sb, nt] of [[204, 1, 0], [404, 1, 1]]) {
    const p = await page(b, {}, "prof.essai"); p.sbStatut = statut;
    await p.goto(BASE + "index.html"); await attendre(1200);
    await p.evaluate(() => { for (let i = 0; i < 6; i++) { const t = performance.now(); while (performance.now() - t < 120) {} } });
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await attendre(300);
    await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 400) {} }); await attendre(300);
    await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await attendre(800);
    vrai(p.envois.supabase === sb && p.envois.ntfy === nt, "Supabase " + statut + " : envois " + JSON.stringify(p.envois));
  }
});

/* 1er déc. (Gardien) : quiz animé, « Cannot read properties of null (reading 'isConnected') » quiz.js:1342 : classement quitté avant le glissement des rangées */
test("Quiz animé : le classement ne plante pas si l'écran change avant le glissement", async b => {
  const src = require("fs").readFileSync(__dirname.endsWith("tests") ? __dirname + "/../../js/quiz.js" : "js/quiz.js", "utf8");
  vrai(!/if \(!L\.isConnected\)/.test(src) && /if \(!L \|\| !L\.isConnected\)/.test(src), "quiz.js : #eLgs absent non vérifié avant le glissement");
});

test("Quiz « Animer » : la télécommande du tiroir n'a pas son propre journal", async b => {
  const p = await page(b, { hasTouch: true, viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.goto(BASE + "quiz.html?animer=1"); await attendre(3000);
  const r = await p.evaluate(() => [...document.querySelectorAll("iframe")].map(f => { try { return !!f.contentWindow.__journalPerf; } catch (e) { return false; } }));
  vrai(!r.some(Boolean), "Un cadre a son propre journal");
  /* 26 nov. (Jeremy : « à la fin d'un Défi+, difficile de quitter ») : gros bouton « Terminer » visible à la fin */
  await p.evaluate(() => window.__finDefi(true)); await attendre(200);
  vrai(await p.$eval("#finDefi", b => !b.hidden && /Terminer/.test(b.textContent) && getComputedStyle(b).position === "fixed"), "Fin du Défi+ : pas de bouton « Terminer »");
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Administration : chaque onglet s'ouvre; Quoi de neuf se modifie et s'annule", async b => {
  const p = await page(b, {}, "jeremy.raymond");
  await p.goto(BASE + "index.html"); await attendre(500);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.admin, null, { timeout: 15000 }); await attendre(2000);
  await p.evaluate(() => ACCES.menu());
  await attendre(300); await p.evaluate(() => { const m = document.querySelector("button[data-a=gerer]"); if (m) m.click(); }); await attendre(2500);
  const tabs = await p.evaluate(() => [...document.querySelectorAll(".acces-onglets [data-ong]")].map(b => b.dataset.ong));
  vrai(tabs.length >= 11 && tabs[0] === "accueil", "Onglets : " + tabs.join(","));
  const ong = k => p.evaluate(k => ACCES_ADMIN.aller(k), k);   /* 28 nov. : les sous-onglets des autres sections sont cachés dans la barre du haut */
  for (const k of tabs) { await ong(k); await attendre(700);
    const vide = await p.evaluate(k => { const z = document.querySelector('.acces-pane[data-pane="' + k + '"]'); return !z || z.hidden || !z.innerText.trim(); }, k);
    vrai(!vide, "Onglet vide : " + k);
    if (await p.$(".ap-plein")) { await p.click("#apRet"); await attendre(300); vrai(!(await p.$(".ap-plein")), "Plein écran : « Retour » ne ferme pas"); } }   /* 25 nov. : outils d'administration en plein écran */
  await ong("nouv"); await attendre(800);
  await p.click('.ap-nv[data-i="0"]'); await p.fill("#nvT", "Essai titre"); await attendre(200);
  vrai(/attendent/.test(await p.textContent(".ap-pub .acces-etat")), "La modification n'est pas signalée");
  await p.click("#nvAnn"); await attendre(500);
  vrai(/Tout est publié/.test(await p.textContent(".ap-pub .acces-etat")), "Annuler n'a pas remis la liste");
  { const ongS = tabs.find(k => /site/.test(k)); if (ongS) { await ong(ongS); await attendre(800);   /* 26 nov. : heures du magasin */
    vrai((await p.$$(".as-hm [data-hp$=\"|0\"]")).length === 6 && (await p.$$(".as-hm [data-cx]")).length === 2, "Heures du magasin : les 6 périodes ou les 2 fermetures de la semaine ne sont pas affichées");
    await p.click("#hFa"); await attendre(300); vrai(/Rouvrir/.test(await p.textContent("#hFa")), "Heures du magasin : « Fermer aujourd'hui » ne fonctionne pas");
    if (process.env.CAPTURES) await (await p.$(".as-hm")).screenshot({ path: process.env.CAPTURES + "/heures-admin.png" });
    await p.click("#hFa"); await attendre(300); } }
  /* 26 nov. (Jeremy) : Administration → Magasin : même plan que le magasinier; une lettre → l'étagère de face; une case → ce qu'elle contient */
  const ongMg = tabs.find(k => k === "mgcat") || tabs.find(k => /mag/.test(k));   /* 28 nov. : plan et catalogue dans le sous-onglet « Catalogue et plan » */
  if (ongMg) { await ong(ongMg); await attendre(1500);
    vrai(!(await p.$("[data-pc]")), "Plan : les anciens champs de cases sont encore là");
    await p.click('#mgPlan [data-l="J"][data-s="0"]'); await attendre(300);
    vrai(!!(await p.$("#mgPlan .ap-face .pm-face")) && !/du bas/.test(await p.textContent("#mgPlan .ap-face")), "Plan : la lettre J n'ouvre pas son étagère de face");
    await p.click('#mgPlan [data-c="J-28"]'); await attendre(300);
    vrai(/J-28/.test(await p.textContent("#mgPlan .ap-case")), "Plan : toucher une case ne montre pas son contenu");
    vrai(await p.$$eval("#mgPlan .ap-ci img, #mgPlan .ap-ci .ap-ci-v", L => L.length) > 0, "Plan : pas de photo dans le contenu de la case");
    await p.click('#mgPlan [data-c="J-5"]'); await attendre(300);
    vrai(/Clapet antiretour/.test(await p.textContent("#mgPlan .ap-case")), "Case J-5 : le raccord écrit « J-05 » n'est pas trouvé");
    await p.click('#mgPlan [data-c="J-28"]'); await attendre(300);
    /* 26 nov. : administrer la case : retirer puis rajouter un raccord, Publier devient actif */
    const nb0 = await p.$$eval("#mgPlan .ap-ci", L => L.length), nom0 = await p.textContent("#mgPlan .ap-ci b");
    await p.click("#mgPlan [data-ret]"); await attendre(200);
    vrai(await p.$$eval("#mgPlan .ap-ci", L => L.length) === nb0 - 1 && await p.$eval("#mgPub", b => !b.disabled), "Case : « Retirer » ne retire pas le raccord ou Publier reste grisé");
    await p.fill("#mgPlan .ap-aj", nom0.split(" ").slice(0, 3).join(" ")); await attendre(200); await p.click("#mgPlan [data-aj]"); await attendre(200);
    vrai(await p.$$eval("#mgPlan .ap-ci", L => L.length) === nb0, "Case : « Ajouter » ne remet pas le raccord dans la case");
    await p.click("#mgAnn"); await attendre(400);
    /* 26 nov. : catalogue simplifié; « Situer » ouvre l'étagère de face avec la case du raccord */
    vrai(await p.$$eval(".ap-mg-r", L => L.length) === 5, "Catalogue : 5 raccords attendus sans recherche");
    await p.fill("#mgQ", "clapet antiretour 1 po F laiton"); await attendre(500);
    vrai(!(await p.$(".ap-mg-l input")), "Catalogue : les champs doivent être fermés (bouton Modifier)");
    await p.evaluate(() => [...document.querySelectorAll(".ap-mg-r")].find(r => r.querySelector("b").textContent.trim() === "Clapet antiretour 1 po F laiton").querySelector("[data-sit]").click()); await attendre(400);
    vrai(/J-5|J-05/.test(await p.textContent("#mgPlan .ap-case")) && !!(await p.$("#mgPlan .ap-face .pm-cl")), "Catalogue : « Situer » ne montre pas la case sur le plan");
    await p.click(".ap-mg-r [data-mod]"); await attendre(300); vrai(!!(await p.$('.ap-mg-ed [data-k="nom"]')), "Catalogue : « Modifier » n'ouvre pas les champs");
    await p.fill("#mgQ", ""); await attendre(300); }
  const cy = await p.evaluate(() => { PlanMagasin.cases = { "2": "6-9, 27-30", "53": "A 1-30" }; const d = document.createElement("div");
    d.innerHTML = PlanMagasin.svg(new Set(["J"]), new Set(), [{ r: "J-28" }, { r: "A-12" }, { r: "J-200" }]); return [...d.querySelectorAll("circle.pm-p")].map(c => +c.getAttribute("cy")); });
  vrai(cy.length === 2 && cy[0] > 126 && cy[0] < 174, "Plan : J-28 hors de la partie 2 (" + cy.join(",") + ")");
  const cy2 = await p.evaluate(() => { PlanMagasin.cases = { "5": "139-165", "6": "215-221", "7": "222-228" }; PlanMagasin.tailles = { "5": 4, "6": 1, "7": 1, "8": 0 }; const d = document.createElement("div");
    d.innerHTML = PlanMagasin.svg(new Set(["J"]), new Set(), [{ r: "J-140" }, { r: "J-164" }, { r: "J-218" }, { r: "J-225" }]); PlanMagasin.tailles = {}; return [...d.querySelectorAll("circle.pm-p")].map(c => +c.getAttribute("cy")); });
  vrai(cy2.length === 4 && cy2[0] < cy2[1] && cy2[1] < cy2[2] && cy2[2] < cy2[3], "Plan : grande étagère puis petites, dans l'ordre (" + cy2.join(",") + ")");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 4 déc. : Mon accès → Paramètres (roue dentée) : apparence, code Or et « Changer d'élève » y sont */
const regOuvrir = p => p.evaluate(() => { const r = document.getElementById("reg"); if (r) r.hidden = false; });
async function pageAdmin(b) {
  const p = await page(b, {}, "jeremy.raymond");
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.admin, null, { timeout: 15000 }); await attendre(2000);
  await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(2000);
  p.onglet = async k => { await p.evaluate(k => ACCES_ADMIN.aller(k), k); await attendre(800); };
  return p;
}

test("Administration : message, mise à jour forcée, voir comme, Défi+, ajouter un livre", async b => {
  const p = await pageAdmin(b);
  await p.onglet("diff"); await p.fill("#anT", "Essai"); await p.click("#anOk"); await attendre(400);
  vrai(await p.evaluate(() => ACCES_ADMIN.regl().annonce && ACCES_ADMIN.aPublier()), "Message pas prêt à publier");
  await p.onglet("diff"); await p.click("#fmOk"); await attendre(300); vrai(await p.evaluate(() => !!ACCES_ADMIN.regl().forcer), "Mise à jour forcée pas notée");
  await p.onglet("voir"); const av = await p.evaluate(() => LIVRES.filter(l => ACCES.verrouille(l.fichier)).length);
  /* 29 nov. : le premier compte de la liste (claude.assistant) a maintenant tous les livres : prendre un compte qui a au moins un livre fermé */
  const vid = await p.evaluate(() => { const D = ACCES.data; return [...document.querySelectorAll("[data-voir]")].map(x => x.dataset.voir).find(id => Object.values(D.livres).some(l => !l.cles[id])); });
  vrai(vid, "Aucun compte avec un livre fermé dans « Voir comme »");
  await p.click('[data-voir="' + vid + '"]'); await attendre(600);
  vrai(await p.evaluate(() => !!document.getElementById("mpVoir")), "Pas de bandeau « Voir comme »");
  vrai(await p.evaluate(() => ACCES.session.voir === true && LIVRES.some(l => ACCES.verrouille(l.fichier))), "« Voir comme » ne change pas la session ou les cadenas");
  await p.click("#mpVoir button"); await attendre(400);
  vrai(await p.evaluate(() => LIVRES.filter(l => ACCES.verrouille(l.fichier)).length) === av, "Retour au compte incomplet");
  vrai(await p.evaluate(() => !ACCES.session.voir && ACCES.session.admin && !document.body.classList.contains("eleve")), "Retour : session ou mode élève pas remis");
  await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(1500);
  await p.onglet("defi"); await p.click('[data-ql="5"]'); await attendre(300); await p.click('[data-q="0"]'); await attendre(300); await p.fill("#qQ", "Question modifiée"); await attendre(200);
  vrai(/attendent/.test(await p.textContent(".ap-pub .acces-etat")), "Défi+ : modification non signalée");
  await p.click("#qlAnn"); await attendre(800); vrai(/Tout est publié/.test(await p.textContent(".ap-pub .acces-etat")), "Défi+ : Annuler");
  await p.onglet("ajliv");
  require("fs").writeFileSync("/tmp/livre-essai.html", '<!DOCTYPE html><html><body><div class="page">Un</div><div class="page">Deux</div></body></html>');
  await p.setInputFiles("#lvF", "/tmp/livre-essai.html"); await p.fill("#lvT", "Livre essai test"); await p.click("#lvOk"); await attendre(2500);
  const ex = await p.evaluate(() => ACCES_ADMIN.extra());
  vrai(["livres/livre-essai-test.chiffre", "recherche/livre-essai-test.chiffre", "js/livres.js"].every(k => ex.includes(k)), "Livre pas préparé : " + ex.join(","));
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (Jeremy : « on ne devrait JAMAIS quitter le panneau »; « images minuscules dans Magasin ») */
test("Administration : on ne quitte jamais le panneau; magasin lisible", async b => {
  const p = await pageAdmin(b);
  const tabs = await p.evaluate(() => [...document.querySelectorAll(".acces-onglets [data-ong]")].map(b => b.dataset.ong));
  vrai(["magasin", "mgcpt", "mgapp", "mgcat"].every(k => tabs.includes(k)), "Magasin : sous-onglets absents (" + tabs.join(",") + ")");
  const sorties = [];
  for (const k of tabs) { await p.onglet(k); await attendre(400);
    sorties.push(...await p.evaluate(k => [...document.querySelectorAll("#accesBox a[href], #accesBox [target], #accesBox [formtarget]")].filter(a => { const h = a.getAttribute("href") || "";
      return !a.hasAttribute("download") && (a.getAttribute("target") === "_blank" || (h && !h.startsWith("#") && !h.startsWith("blob:"))); }).map(a => k + " : " + (a.getAttribute("href") || a.getAttribute("target"))), k));
    if (await p.$(".ap-plein")) { await p.click("#apRet"); await attendre(300); } }
  vrai(!sorties.length, "Liens qui sortent du panneau : " + sorties.join(" | "));
  /* un outil d'une autre page s'ouvre sur la scène : le rail reste visible et cliquable */
  /* 30 nov. : « Gestion de classe » n'est plus un outil dans un cadre (section du panneau) : on prend un outil d'une autre page.
     30 nov. (bis) : section « Classe et atelier » retirée : Pages d'essai, dans Signalements et état */
  vrai(!tabs.includes("classe"), "Onglet « Classe et atelier » encore présent");
  await p.onglet("site"); await p.click('#saDet [data-ici="tests.html"]'); await attendre(500);
  const ici = await p.evaluate(() => { const o = document.querySelector(".ap-plein"), r = document.querySelector(".ad-rail").getBoundingClientRect(); if (!o) return null; const b = o.getBoundingClientRect();
    return { dans: !!o.closest("#accesOv") && o.classList.contains("ap-ici"), apresRail: b.left > r.right, retour: !!o.querySelector("#apRet"), cadre: !!o.querySelector("iframe") }; });
  vrai(ici && ici.dans && ici.apresRail && ici.retour && ici.cadre, "Outil : pas ouvert dans la scène du panneau (" + JSON.stringify(ici) + ")");
  await p.click('.ad-nav [data-sec="livres"]'); await attendre(700);
  vrai(!(await p.$(".ap-plein")) && await p.evaluate(() => document.getElementById("adSec").textContent === "Livres"), "Rail : toucher une section ne ferme pas l'outil ouvert");
  /* vue d'ensemble : grand chiffre, graphique, anneau, 5 cartes; Pièces à commander → tiroir */
  await p.onglet("magasin"); await attendre(800);
  vrai(await p.$$eval(".mg-carte", L => L.length) === 5 && !!(await p.$("#mgN")) && !!(await p.$(".mg-anneau")), "Magasin : vue d'ensemble incomplète");
  await p.click('.mg-carte[data-mgo="cmd"]'); await attendre(700);
  vrai(!!(await p.$(".ad-tiroir #mgAc")), "Magasin : « Pièces à commander » ne s'ouvre pas dans le tiroir");
  await p.click(".ad-tiroir .ad-tf"); await attendre(600);
  await p.onglet("mgcpt");
  vrai(await p.$$eval("svg.mg-qr", L => L.length === 3 && L.every(s => s.getBoundingClientRect().width >= 120 && s.querySelectorAll("rect").length > 50)), "Comptoir : codes QR absents ou minuscules");
  vrai(!!(await p.$("#nipOk")), "Comptoir : NIP absent");
  await p.onglet("mgapp"); vrai(await p.$eval(".mg-app iframe", f => /mode=prof/.test(f.src) && f.getBoundingClientRect().height > 380), "Approbation : écran pas intégré");
  /* photos des raccords : au moins 64 px */
  await p.onglet("mgcat"); await attendre(600);
  await p.click('#mgPlan [data-l="J"][data-s="0"]'); await attendre(300); await p.click('#mgPlan [data-c="J-28"]'); await attendre(300);
  const tailles = await p.$$eval(".ap-mg-r img, .ap-mg-r .ap-ci-v, .ap-ci img, .ap-ci .ap-ci-v", L => L.map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)));
  vrai(tailles.length >= 6 && tailles.every(t => t >= 64), "Magasin : images trop petites (" + tailles.join(",") + ")");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (section Livres refaite) : vue d'ensemble avec les vraies couvertures; les cartes mènent au détail; « Choisir la vedette » s'ouvre dans le tiroir */
test("Administration : Livres, vue d'ensemble, cartes et vedette", async b => {
  const p = await pageAdmin(b);
  await p.click('.ad-nav [data-sec="livres"]'); await attendre(1500);
  const v = await p.evaluate(() => ({ pane: !document.querySelector('.acces-pane[data-pane="livvue"]').hidden, n: +document.getElementById("slN").textContent,
    tot: [...LIVRES.filter(l => l.fichier && !l.user && l.fichier !== "tableau-blanc"), ...LIVRES_CACHES].length, cartes: document.querySelectorAll(".sl-carte").length,
    anneau: !!document.querySelector(".sl-anneau #slArc"), couv: [...document.querySelectorAll(".sl-vi .sl-cv")].filter(e => /img\/couvertures\//.test(e.style.backgroundImage)).length }));
  vrai(v.pane && v.n === v.tot && v.cartes === 5 && v.anneau, "Livres : vue d'ensemble incomplète (" + JSON.stringify(v) + ")");
  vrai(v.couv >= 1, "Livres : pas de vraie couverture en vedette");
  await p.click('.sl-carte[data-slgo="defi"]'); await attendre(800);
  vrai(await p.evaluate(() => !document.querySelector('.acces-pane[data-pane="defi"]').hidden), "Livres : la carte Défi+ n'ouvre pas l'éditeur");
  await p.onglet("livvue"); await p.click("#slVed"); await attendre(700);
  vrai(await p.$$eval(".ad-tiroir .sl-g", L => L.length) > 3, "Livres : le tiroir de la vedette est vide");
  const f = await p.$eval(".ad-tiroir .sl-g:not(.on)", e => e.dataset.ved); await p.click('.ad-tiroir .sl-g[data-ved="' + f + '"]'); await attendre(200);
  vrai(await p.evaluate(f => ACCES_ADMIN.regl().vedette[0] === f && document.querySelector('.ad-tiroir .sl-g[data-ved="' + f + '"]').classList.contains("on"), f), "Livres : toucher une couverture ne la met pas en vedette");
  await p.click(".ad-tiroir .ad-tf"); await attendre(900);
  vrai(await p.evaluate(() => ACCES_ADMIN.aPublier() && !document.querySelector(".ad-tiroir")), "Livres : la vedette choisie n'attend pas d'être publiée");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (Jeremy : la section Comptes au niveau du Magasin) : vue d'ensemble en tête de « Comptes et accès », sans rien perdre du détail */
/* 28 nov. (sous-pages Livres et Magasin refaites) : en-tête dans chaque sous-page, Défi+ regroupés par livre, textes sans zone qui défile, plan du magasin à taille maîtrisée */
test("Administration : sous-pages Livres et Magasin", async b => {
  const p = await pageAdmin(b);
  for (const k of ["ajliv", "defi", "nouv", "props", "mgcat"]) { await p.onglet(k); await attendre(k === "props" ? 1200 : 500);
    vrai(await p.evaluate(k => !!document.querySelector('.acces-pane[data-pane="' + k + '"] .ss-tete h2'), k), "Sous-page sans en-tête : " + k); }
  await p.onglet("defi");
  vrai(await p.evaluate(() => document.querySelectorAll(".ss-liv").length > 0 && document.querySelectorAll('.acces-pane[data-pane="defi"] [data-ql]').length === +document.querySelector('.acces-pane[data-pane="defi"] .ss-ch b').textContent), "Défi+ : pas regroupés par livre ou Défi+ manquants");
  await p.onglet("nouv"); await p.click('.ap-nv[data-i="0"]'); await attendre(300);
  vrai(await p.$eval("#nvX", t => t.scrollHeight <= t.clientHeight + 2), "Quoi de neuf : le texte défile dans sa zone");
  await p.onglet("mgcat"); await attendre(600);
  const h0 = await p.$eval("#mgPlan .ap-plan-svg svg", s => s.getBoundingClientRect().height);
  vrai(h0 > 150 && h0 <= 0.62 * 900, "Plan du magasin trop grand ou absent (" + Math.round(h0) + " px)");
  await p.click("#ssmAgr"); await attendre(500);
  vrai(await p.$eval("#mgPlan", e => e.classList.contains("ssm-grand")) && await p.$eval("#mgPlan .ap-plan-svg svg", s => s.getBoundingClientRect().height) > h0 + 50, "Plan : « Agrandir » ne l'agrandit pas");
  await p.click("#ssmAgr"); await attendre(300);
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « quasiment 60 secondes avant l'écran de confirmation de publication ») : GitHub et Supabase simulés avec 250-400 ms par requête.
   Une modification simple (reglages.json) : confirmation en moins de 8 s, aucun blob (fichier texte écrit dans l'arbre), seul le fichier modifié envoyé,
   étapes visibles pendant l'envoi, conflit (quelqu'un a publié entre-temps) repris sur la nouvelle version, pastille « En ligne » quand le site sert le fichier. */
test("Administration : Publier est rapide", async b => {
  const p = await pageAdmin(b), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const lat = () => attendre(250 + Math.random() * 150), gh = [], sb = []; let refN = 0, patchN = 0, envoye = null;
  await p.route(/api\.github\.com/, async r => { const q = r.request(), u = q.url(), m = q.method(); if (m === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    await lat(); gh.push(m + " " + u.replace(/^.*\/repos\/[^/]+\/[^/]+/, "").replace(/\?.*/, "") + (m !== "GET" ? " " + q.postData() : ""));
    const rep = o => r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: cors });
    if (/contents\/comptes\.json/.test(u)) return r.fulfill({ body: JSON.stringify(await p.evaluate(() => ACCES.data)), contentType: "application/json", headers: cors });
    if (/git\/ref\/heads\/main/.test(u)) return rep({ object: { sha: "c" + (++refN) } });
    if (/git\/commits\/c/.test(u)) return rep({ tree: { sha: "t-" + u.split("/").pop() } });
    if (/git\/trees/.test(u)) { envoye = JSON.parse(q.postData()); return rep({ sha: "arbre" }); }
    if (/git\/commits$/.test(u)) return rep({ sha: "neuf" + gh.length });
    if (/git\/refs\/heads\/main/.test(u)) { if (++patchN === 1) return r.fulfill({ status: 422, body: "{}", headers: cors }); return rep({ object: { sha: "neuf" } }); }
    rep({ sha: "x" }); });
  await p.route(/supabase\.co\/rest\/v1\/rpc\/enseignant_ajouter/, async r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); sb.push(Date.now()); await lat(); r.fulfill({ body: "true", contentType: "application/json", headers: cors }); });
  const dep = []; await p.route(/supabase\.co\/rest\/v1\/rpc\/prof_cle_deposer/, r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); dep.push(JSON.parse(r.request().postData())); r.fulfill({ body: '"cree"', contentType: "application/json", headers: cors }); });
  await p.evaluate(() => { localStorage.ghJeton = "github_pat_essai"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("essai")); ACCES_ADMIN.regl().annonce = { id: "rapide", texte: "Essai rapide", jusqu: "2099-01-01" }; ACCES_ADMIN.redessiner(); });
  await attendre(500);
  const t0 = Date.now(); await p.evaluate(() => document.getElementById("adPub").click());
  await p.waitForFunction(() => document.getElementById("adPubBar") && document.getElementById("adPubBar").classList.contains("envoi") && /…/.test(document.getElementById("adPubN").textContent), null, { timeout: 2000 });
  await p.waitForSelector(".acces-succes", { timeout: 20000 }); const dt = Date.now() - t0;
  vrai(dt < 8000, "Confirmation de publication en " + dt + " ms (8 s au plus)");
  vrai(!gh.some(l => /blobs/.test(l)), "Blobs envoyés pour un simple fichier texte : " + gh.filter(l => /blobs/.test(l)).length);
  vrai(envoye && envoye.tree.length === 1 && envoye.tree[0].path === "reglages.json" && JSON.parse(envoye.tree[0].content).annonce.id === "rapide", "Fichiers envoyés : " + JSON.stringify(envoye && envoye.tree.map(e => e.path)));
  vrai(envoye.base_tree === "t-c2", "Après le conflit, le commit n'est pas refait sur la nouvelle version (" + envoye.base_tree + ")");
  vrai(gh.filter(l => /POST \/git\/commits/.test(l)).pop().includes('"parents":["c2"]'), "Parent du commit repris : " + gh.filter(l => /POST \/git\/commits/.test(l)).pop());
  vrai(/En ligne d'ici environ une minute/.test(await p.textContent(".acces-succes")), "Message « En ligne d'ici environ une minute » absent");
  await attendre(1200); vrai(sb.length >= 2 && Math.max(...sb) - Math.min(...sb) < 200, "Inscription des enseignants au serveur pas faite en parallèle (" + sb.length + ")");
  /* 29 nov. (sécurité, faille 1) : la clé d'approbation de chaque enseignant est créée par l'admin, chiffrée pour la clé publique du compte */
  vrai(dep.length && dep.every(x => x.p_admin === "jeremy.raymond" && x.p_id !== "jeremy.raymond" && /^[A-Za-z0-9_-]{32}$/.test(x.p_cle) && /^E?[A-Za-z0-9+/=]{40,}$/.test(x.p_env) && !x.p_env.includes(x.p_cle)), "Clés des enseignants pas déposées (ou en clair) : " + JSON.stringify(dep).slice(0, 200));
  const txt = envoye.tree[0].content; await p.context().route(/localhost:\d+\/reglages\.json/, r => r.fulfill({ body: txt, contentType: "application/json" }));
  await p.waitForFunction(() => document.getElementById("gEnL") && document.getElementById("gEnL").classList.contains("fait"), null, { timeout: 15000 }).catch(async () => { throw new Error("Pastille « En ligne » absente : " + await p.evaluate(() => { const z = document.getElementById("gEnL"); return z ? z.className + " / " + z.textContent : "plus de confirmation : " + document.getElementById("accesBox").textContent.slice(0, 80); })); });
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Administration : Comptes, vue d'ensemble et détail", async b => {
  const p = await pageAdmin(b);
  await p.onglet("profs"); await attendre(1500);
  const C = await p.evaluate(() => { const B = ACCES_ADMIN.brouillon(); return Object.values(B.comptes); });
  const nP = C.filter(c => !c.eleve).length, nA = C.filter(c => !c.admin).length;
  const v = await p.evaluate(() => ({ vues: document.querySelectorAll(".cp-vue").length, n: document.querySelector("#cpN").textContent.trim(), noeuds: document.querySelectorAll(".cp-orb .cp-n[data-cid]").length,
    anneau: !!document.querySelector(".cp-anneau #cpArcP"), cartes: document.querySelectorAll(".cp-cartes .cp-carte").length, bande: getComputedStyle(document.querySelector(".acces-stats")).display,
    fiches: document.querySelectorAll(".acces-fiche").length, garde: ["gQ", "gBoite", "gInv", "grNom", "gDem"].every(id => document.getElementById(id)) }));
  vrai(v.vues === 1 && v.n === String(nP) && v.noeuds === Math.min(nA, 12) && v.anneau && v.cartes === 5, "Comptes : vue d'ensemble incomplète (" + JSON.stringify(v) + ")");
  vrai(v.bande === "none" && v.fiches === C.length && v.garde, "Comptes : détail perdu ou bande de chiffres en double (" + JSON.stringify(v) + ")");
  /* toucher une personne ouvre sa fiche (choix des livres) */
  const id = await p.$eval(".cp-orb .cp-n[data-cid]", b => b.dataset.cid); await p.click(".cp-orb .cp-n[data-cid]"); await attendre(600);
  vrai(await p.evaluate(id => { const d = document.querySelector('details[data-fiche="' + id + '"]'); return !d || d.open; }, id), "Comptes : toucher une personne n'ouvre pas sa fiche");
  /* redessin (case cochée, etc.) : une seule vue d'ensemble */
  await p.evaluate(() => ACCES_ADMIN.redessiner()); await attendre(300);
  vrai(await p.$$eval(".cp-vue", L => L.length) === 1, "Comptes : vue d'ensemble en double après un redessin");
  await p.click('.cp-carte[data-cpo="vis"]'); await attendre(700);
  vrai(await p.$$eval(".ad-tiroir .cp-vli", L => L.length) === nA, "Comptes : « Visites et livres » ne s'ouvre pas dans le tiroir");
  await p.click(".ad-tiroir .ad-tf"); await attendre(600);
  await p.onglet("voir");
  vrai(await p.$$eval(".cp-vc [data-voir]", L => L.length) === nA, "Voir comme : cartes absentes");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « que l'admin ait plus de contrôle et pas trop d'automatismes », « qu'il déclenche aussi lui-même les changements ») :
   Administration → Coffres (coffres.html?gestion=1&admin=1, js/coffres-admin.js). Prénoms fictifs. */
test("Coffres : attribution manuelle, inventaire à valider, contenu", async b => {
  const S = {}, t0 = Date.now() - 3600e3;
  const R = { el: { a: { p: "Alex", c: "41000", g: "2608PLCA1", eq: 1 }, b: { p: "Léa", c: "41037", g: "2608PLCA1", eq: 2 }, z: { p: "Zoé", c: "41111", g: "2608PLCA1", eq: 4 } }, grp: { "2608PLCA1": { t: 1 } } };
  const L = [{ q: 1, n: "Coupe-tube" }, { q: 2, n: "Clé à tuyau 14 po" }];
  const K = { at: { at1: { nom: "Atelier DEP1", t: 1 } }, cf: { c1: { nom: "Coffre 1", at: "at1", liste: L, t: 1 }, c2: { nom: "Coffre 2", at: "at1", liste: L, t: 1 } }, part: {}, vus: {}, reg: {},
    ev: { s1: { cf: "c1", k: "manque", items: [{ n: "Coupe-tube", e: "m" }], d: t0, t: t0, va: 1, c: "41000" }, s2: { cf: "c2", k: "ok", d: t0 + 1, t: t0 + 1, va: 1, c: "41037" } } };
  const route = async c => c.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
    if (f === "coffre_lire") o = S[a.p_id] ? [{ data: S[a.p_id] }] : []; else if (f === "coffre_ecrire") { S[a.p_id] = a.p_data; o = true; } else o = null;
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  const ouvrir = async (vp, clair) => { const p = await page(b, { viewport: vp, serviceWorkers: "block" }, "jeremy.raymond"); await route(p.context());
    await p.context().addInitScript(([r, k]) => { localStorage.etaitConnecte = "1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = r; if (!localStorage.coffresAtelier) localStorage.coffresAtelier = k; }, [JSON.stringify(R), JSON.stringify(K)]);
    await p.goto(BASE + "confidentialite.html"); await attendre(200);
    /* session avec une clé privée d'essai (COFFRE.session() l'exige; rien n'est déchiffré ici) */
    await p.evaluate(async () => { const k = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])).privateKey;
      await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: k }, "session"); t.oncomplete = ok; }; }); });
    await p.goto(BASE + "coffres.html?gestion=1&admin=1"); await p.waitForFunction(() => document.querySelector("#cfAdm .cfa-etat"), null, { timeout: 15000 });
    await p.evaluate(c => { document.documentElement.classList.toggle("clair", c); document.body.classList.toggle("clair", c); }, !!clair); return p; };
  const p = await ouvrir({ width: 1280, height: 800 }, true);
  /* attributions actuelles gardées telles quelles (équipe du même numéro), puis plus rien d'automatique */
  let e = await p.evaluate(() => ({ a1: K.cf.c1.af, a2: K.cf.c2.af, q1: codesEquipe("c1"), mj: Object.values(K.ev).filter(x => x.k === "adm").length }));
  vrai(JSON.stringify(e.a1.eq) === "[1]" && JSON.stringify(e.a2.eq) === "[2]" && e.q1.join() === "41000" && e.mj === 1, "Attributions actuelles pas gardées : " + JSON.stringify(e));
  e = await p.evaluate(() => { const id = nouveauCoffre("at1", "Coffre 4"); sauver(); dessiner(); return { id, q: codesEquipe(id) || null }; });
  vrai(e.q === null, "Attribution automatique : le nouveau « Coffre 4 » est allé tout seul à l'équipe 4");
  const c4 = e.id;
  /* inventaires des élèves : En attente, état officiel inchangé */
  e = await p.evaluate(() => ({ s1: etat(cfDe("c1")), n: document.querySelectorAll(".cfa-v").length, ong: document.querySelector('.cfa-ong [data-ong="valider"] i')?.textContent }));
  vrai(e.s1.c === "v" && e.s1.attente.length === 1 && !e.s1.der && e.n === 2 && e.ong === "2", "Inventaire en attente : l'état officiel a changé ou la liste « À valider » est fausse " + JSON.stringify({ c: e.s1.c, n: e.n, ong: e.ong }));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/admin-valider-clair.png" });
  await p.click('[data-vok="s1"]'); await attendre(200);
  e = await p.evaluate(() => { const s = etat(cfDe("c1")); return { c: s.c, mq: Object.keys(s.mq), der: s.der && s.der.c }; });
  vrai(e.c === "r" && e.mq.join() === "Coupe-tube" && e.der === "41000", "Approuver : l'état du coffre n'est pas mis à jour " + JSON.stringify(e));
  await p.click('[data-vno="s2"]'); await p.fill(".cfa-rn input", "Recompter les clés"); await p.click("[data-vnok]"); await attendre(200);
  e = await p.evaluate(() => { const s = etat(cfDe("c2")); return { der: !!s.der, ref: s.refus.length, note: (s.D.s2 || {}).note, n: document.querySelectorAll(".cfa-v").length }; });
  vrai(!e.der && e.ref === 1 && e.note === "Recompter les clés" && e.n === 0, "Refuser : " + JSON.stringify(e));
  /* attribution manuelle : brouillon → aperçu → Confirmer; annulable au journal */
  await p.click('.cfa-ong [data-ong="attrib"]'); await p.selectOption(`select[data-eq="${c4}"]`, "4"); await attendre(100);
  vrai(await p.evaluate(c4 => !codesEquipe(c4) && !!document.querySelector(".cfa-br"), c4), "Attribution : appliquée avant la confirmation");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/admin-attrib-clair.png" });
  await p.click('[data-act="brOk"]'); await attendre(100); vrai(/Personne → Équipe 4/.test(await p.textContent(".cfa-f")), "Attribution : aperçu absent");
  await p.click('.cfa-f [data-f="ok"]'); await attendre(200);
  vrai(await p.evaluate(c4 => (codesEquipe(c4) || []).join() === "41111", c4), "Attribution : l'équipe 4 n'a pas le coffre 4 après Confirmer");
  await p.click('.cfa-ong [data-ong="journal"]'); await p.click(".cfa-jr [data-jx]"); await p.click('.cfa-f [data-f="ok"]'); await attendre(200);
  vrai(await p.evaluate(c4 => !codesEquipe(c4), c4), "Journal : Annuler ne remet pas l'attribution d'avant");
  /* changement d'équipe déclenché par l'admin, avec aperçu */
  await p.click('[data-act="chg"]'); await p.click('.cfa-f [data-f="ok"]'); await attendre(100);
  vrai(/remise par/.test(await p.textContent(".cfa-f")), "Changement d'équipe : aperçu absent"); await p.click('.cfa-f [data-f="ok"]'); await attendre(200);
  vrai(await p.evaluate(() => etat(cfDe("c1")).att === "chg"), "Changement d'équipe : pas lancé");
  await p.click('.cfa-ong [data-ong="journal"]'); await p.click(".cfa-jr [data-jx]"); await p.click('.cfa-f [data-f="ok"]'); await attendre(200);
  vrai(await p.evaluate(() => !etat(cfDe("c1")).att && (K.cf.c1.tour || 0) === 0), "Changement d'équipe : Annuler ne revient pas comme avant");
  /* contenu : modèle de l'atelier copié dans un coffre, visible par l'élève */
  await p.click('.cfa-ong [data-ong="contenu"]'); await p.selectOption("select[data-mde]", "c1"); await p.click('[data-act="mAj"]'); await p.fill("[data-mn]:last-of-type >> nth=-1", "Niveau 24 po"); await p.click('[data-act="mOk"]'); await attendre(100);
  await p.click('[data-act="modele"]'); await p.check('.cfa-f input[value="c1"]'); await p.click('.cfa-f [data-f="ok"]'); await attendre(100); await p.click('.cfa-f [data-f="ok"]'); await attendre(200);
  vrai(await p.evaluate(() => K.cf.c1.liste.map(x => x.n).join() === "Coupe-tube,Clé à tuyau 14 po,Niveau 24 po"), "Contenu : modèle pas copié " + await p.evaluate(() => JSON.stringify(K.cf.c1.liste)));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/admin-contenu-clair.png" });
  await p.evaluate(async () => { localStorage.removeItem("coffresPub"); await publier(); });
  vrai(!/Alex|Léa|Zoé/.test(Object.values(S).join("")), "Loi 25 : un prénom dans la rangée publique");
  vrai(!p.errs.length, p.errs.join(" | "));
  /* élève : contenu modifié visible, coffre de son équipe */
  const ce = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" }); await route(ce);
  const pub2 = require("crypto").createHash("sha256").update("metier+|partage-passeport|jeremy.raymond").digest("hex"); S[pub2] = JSON.stringify({ codes: { "2608PLCA1": ["41000", "41037", "41111"] } });
  const el = await ce.newPage(); const errsE = []; el.on("pageerror", x => errsE.push(x.message)); await el.goto(BASE + "coffres.html?c=c1&e=jeremy.raymond"); await attendre(1500);
  const te = await el.textContent("#vueEleve");
  vrai(/Niveau 24 po/.test(te) && !/assigné à aucune équipe/.test(te), "Élève : contenu modifié absent ou coffre fermé : " + te.slice(0, 160));
  if (process.env.CAPTURES) await el.screenshot({ path: process.env.CAPTURES + "/eleve.png" });
  await el.goto(BASE + "coffres.html?c=" + c4 + "&e=jeremy.raymond"); await attendre(1200);
  vrai(/assigné à aucune équipe/.test(await el.textContent("#vueEleve")), "Élève : le coffre 4 (attribution annulée) est ouvert");
  vrai(!errsE.length, errsE.join(" | ")); await ce.close();
  /* cellulaire, foncé */
  const m = await ouvrir({ width: 390, height: 844 }, false);
  vrai(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Cellulaire : la page déborde");
  if (process.env.CAPTURES) { await m.screenshot({ path: process.env.CAPTURES + "/cell-fonce.png" }); await m.click('[data-act="chg"]'); await attendre(400); await m.screenshot({ path: process.env.CAPTURES + "/cell-feuille.png" }); }
  vrai(!m.errs.length, m.errs.join(" | ")); await m.context().close(); await p.context().close();
  /* Administration : inventaires à valider. 30 nov. : section « Classe et atelier » retirée → carte dans Gestion de classe › Groupe, et « À faire » du tableau de bord */
  const ad = await pageAdmin(b); await ad.evaluate(k => { localStorage.coffresAtelier = k; if (window.COFFRES) COFFRES._.recharger(); }, JSON.stringify(K));   /* 30 nov. : COFFRES est chargé avec l'Administration (section Gestion de classe) */ await ad.waitForFunction(() => window.SEC_ATELIER, null, { timeout: 15000 });
  vrai(await ad.evaluate(() => SEC_ATELIER.aValider().n === 2), "Administration : compteur des inventaires à valider faux");
  /* tableau de bord (tiroir) : « 2 inventaires de coffre à valider » → Gestion de classe › Coffre › À valider */
  await ad.onglet("accueil"); await ad.click("#acTout"); await attendre(700);
  vrai(await ad.evaluate(() => { const f = document.querySelector('.ad-tiroir .ap-faire[data-go="cfval"]'); return !!f && /2 inventaires de coffre à valider/.test(f.textContent) && /Gestion de classe/.test(f.textContent) && !document.querySelector('.ad-tiroir [data-go="classe"]'); }), "Tableau de bord : « Inventaires à valider » absent ou mène encore à Classe et atelier");
  await ad.click('.ad-tiroir .ap-faire[data-go="cfval"]'); await attendre(800);
  /* 29 nov. (Jeremy : une seule entrée) : mène à Gestion de classe › Coffre (onglet À valider), plus à l'ancienne page Coffres */
  /* 30 nov. : Gestion de classe = section du panneau (js/admin-sec-classe.js), aucun cadre */
  const valOk = () => ad.evaluate(() => !document.querySelector(".ap-plein, .cl iframe") && window.ADMIN_CLASSE && ADMIN_CLASSE.onglet === "coffre" && !!document.querySelector('.cl-cf .cfa-ong [data-ong="valider"].on') && !!document.querySelector('.ad-onglets [data-ong="groupes"].on, [data-ong="groupes"].on'));
  await ad.waitForFunction(() => document.querySelector('.cl-cf .cfa-ong [data-ong="valider"].on'), null, { timeout: 15000 }).catch(() => {});
  vrai(await valOk(), "Tableau de bord : « Inventaires à valider » n'ouvre pas Gestion de classe › Coffre › À valider");
  /* Gestion de classe › Groupe : carte « 2 inventaires à valider » → même endroit */
  await ad.evaluate(() => ADMIN_CLASSE.aller("groupe")); await attendre(600);
  await ad.waitForFunction(() => { const c = document.querySelector('.cl-p[data-p="groupe"] .cl-val'); return c && !c.hidden; }, null, { timeout: 8000 }).catch(() => {});
  vrai(await ad.evaluate(() => { const c = document.querySelector('.cl-p[data-p="groupe"] .cl-val'); return !!c && !c.hidden && /2 inventaires à valider/.test(c.textContent); }), "Gestion de classe : carte « Inventaires à valider » absente");
  await ad.click('.cl-p[data-p="groupe"] .cl-val'); await attendre(800);
  await ad.waitForFunction(() => document.querySelector('.cl-cf .cfa-ong [data-ong="valider"].on'), null, { timeout: 15000 }).catch(() => {});
  vrai(await valOk(), "Gestion de classe : la carte n'ouvre pas Coffre › À valider");
  vrai(await ad.evaluate(() => !document.querySelector('[data-ouvre^="coffres.html?gestion=1&admin=1"], [data-ouvre="outils-atelier.html?gestion=1"][data-k]')), "Administration : ancienne entrée Coffres / Gestion d'atelier encore présente");
  vrai(!ad.errs.length, ad.errs.join(" | ")); await ad.context().close();
});

/* 30 nov. : données des coffres extraites dans js/coffres-donnees.js (window.COFFRES), pour la section Gestion de classe du panneau.
   API asynchrone utilisable hors de coffres.html : attribution avec aperçu, validation, changement d'équipe, journal et annulation. Prénoms fictifs. */
test("Coffres : module de données COFFRES (hors de coffres.html) : aperçu, confirmer, valider, journal, annuler", async b => {
  const S = {}, R = { el: { a: { p: "Alex", c: "41000", g: "G1", eq: 1 }, z: { p: "Zoé", c: "41111", g: "G1", eq: 4 } }, grp: { G1: { t: 1 } } }, L = [{ q: 1, n: "Coupe-tube" }];
  const K = { at: { at1: { nom: "Atelier", t: 1 } }, cf: { c1: { nom: "Coffre 1", at: "at1", liste: L, t: 1 }, c4: { nom: "Coffre 4", at: "at1", liste: L, af: { t: 1 }, t: 1 } }, part: {}, vus: {}, reg: {}, ev: { s1: { cf: "c1", k: "ok", d: 5, t: 5, va: 1, c: "41000" } } };
  const p = await page(b, { serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().route(/supabase\.co\/rest\/v1\/rpc\/(coffre_lire|coffre_ecrire)/, r => { const a = JSON.parse(r.request().postData() || "{}"), f = /coffre_ecrire/.test(r.request().url()); let o = [];
    if (f) { S[a.p_id] = a.p_data; o = true; } else o = S[a.p_id] ? [{ data: S[a.p_id] }] : [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  await p.context().addInitScript(([r, k]) => { localStorage.etaitConnecte = "1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = r; if (!localStorage.coffresAtelier) localStorage.coffresAtelier = k; }, [JSON.stringify(R), JSON.stringify(K)]);
  await p.goto(BASE + "confidentialite.html"); await attendre(200);
  await p.evaluate(async () => { const k = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])).privateKey;
    await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: k }, "session"); t.oncomplete = ok; }; }); });
  await p.addScriptTag({ url: BASE + "js/coffres-donnees.js?v=1" });
  const o = await p.evaluate(async () => { const o = {}; o.pret = await COFFRES.pret(); let C = await COFFRES.coffres("at1");
    o.att = C[0].attente.length; o.v = (await COFFRES.aValider()).map(x => x.id).join(); await COFFRES.approuver("s1"); o.resp = ((await COFFRES.coffres("at1"))[0].etat.responsable || {}).c;
    const b1 = COFFRES.attribuer("c4", { equipe: 4 }); o.ap = b1.apercu.map(x => x.texte).join(); o.avant = (await COFFRES.coffres("at1"))[1].attribution.codes.join(); await b1.confirmer(); o.apres = (await COFFRES.coffres("at1"))[1].attribution.codes.join();
    await COFFRES.changementEquipe(["c1"], "rem").confirmer(); o.chg = (await COFFRES.coffres("at1"))[0].etat.changement;
    const J = await COFFRES.journal(); await COFFRES.annuler(J[0].id).confirmer(); o.chg2 = (await COFFRES.coffres("at1"))[0].etat.changement;
    o.stocke = JSON.parse(localStorage.coffresAtelier).cf.c4.af.eq.join(); return o; });
  vrai(o.pret.admin && o.att === 1 && o.v === "s1" && o.resp === "41000", "COFFRES : validation " + JSON.stringify(o));
  vrai(o.ap === "Personne → Équipe 4" && o.avant === "" && o.apres === "41111" && o.stocke === "4", "COFFRES : attribution (aperçu puis confirmer) " + JSON.stringify(o));
  vrai(o.chg === "chg" && o.chg2 === "", "COFFRES : changement d'équipe ou annulation " + JSON.stringify(o));
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

/* 28 nov. (nouveau panneau) : vues d'ensemble Signalements et état, Automatisations (js/admin-sec-atelier.js); le détail d'avant reste dessous.
   30 nov. (Jeremy) : section « Classe et atelier » SUPPRIMÉE : chaque élément est trouvable à son nouvel endroit, les anciennes adresses mènent à Gestion de classe */
/* 4 déc. (Jeremy : « comment renforcer notre site pour la Loi 25 » → 1 registre des incidents, 2 fin du DEP, 3 journal des consultations) */
test("Administration : Confidentialité (Loi 25) : registre des incidents, fermer les dossiers d'un groupe, consultations", async b => {
  const p = await pageAdmin(b), H = { "access-control-allow-origin": "*" }, INC = [], APP = [];
  const vieux = new Date(Date.now() - 90 * 864e5).toISOString();
  await p.route(/rpc\/(incident_lire|incident_noter|groupe_donnees|groupe_fermer|audit_lire)$/, r => { if (r.request().method() !== "POST") return r.fulfill({ headers: H, body: "" });
    const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); APP.push([f, a]);
    const rep = f === "incident_lire" ? INC : f === "incident_noter" ? (INC.unshift(Object.assign({ id: 7 }, a.p_data)), 7) : f === "groupe_donnees" ? [{ g: "2409PLC1", n: 42, der: vieux }, { g: "2608PLC1", n: 9, der: new Date().toISOString() }]
      : f === "groupe_fermer" ? { ok: true, n: 42 } : [{ t: new Date().toISOString(), action: "dossier_vu", ens: "sylvain.gagne", cible: "20221" }];
    r.fulfill({ contentType: "application/json", headers: H, body: JSON.stringify(rep) }); });
  await p.evaluate(() => localStorage.setItem("magJeton|" + localStorage.getItem("dernierId"), JSON.stringify("jeton-essai")));
  await p.onglet("loi25"); await p.waitForSelector("#gPlus_loi25 .l25", { timeout: 8000 });
  const t = await p.textContent("#gPlus_loi25");
  vrai(/Registre des incidents/.test(t) && /Aucun incident noté/.test(t) && /Sylvain Gagne/.test(t) && /20221/.test(t) && /plus d'activité depuis 60 jours/.test(t), "Confidentialité : contenu " + t.slice(0, 300));
  await p.click("#gPlus_loi25 [data-inc-nv]"); await p.fill('#gPlus_loi25 [data-k="quoi"]', "iPad resté connecté au Portail pendant la pause"); await p.click("#gPlus_loi25 [data-inc-ok]");
  await p.waitForFunction(() => /iPad resté connecté/.test(document.querySelector("#gPlus_loi25 .l25-l")?.textContent || ""), null, { timeout: 6000 });
  vrai(APP.some(([f, a]) => f === "incident_noter" && a.p_jeton === "jeton-essai" && a.p_data.risque === "faible"), "Incident : appel " + JSON.stringify(APP.filter(x => x[0] === "incident_noter")));
  p.once("dialog", d => d.accept("2409plc1")); await p.click('#gPlus_loi25 [data-fermer="2409PLC1"]');
  await p.waitForFunction(() => /fermés : 42 données effacées/.test(document.querySelector("#gPlus_loi25 [data-g-r]")?.textContent || ""), null, { timeout: 6000 }).catch(() => {});
  vrai(APP.some(([f, a]) => f === "groupe_fermer" && a.p_groupe === "2409PLC1"), "Fermer les dossiers : pas appelé");
  p.once("dialog", d => d.accept("autre")); const n0 = APP.filter(x => x[0] === "groupe_fermer").length; await p.click('#gPlus_loi25 [data-fermer="2608PLC1"]'); await attendre(500);
  vrai(APP.filter(x => x[0] === "groupe_fermer").length === n0, "Fermer : un mauvais code ne doit rien effacer");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/loi25.png", fullPage: true });
});

test("Administration : Classe et atelier retirée (contenu déplacé, anciennes adresses), Signalements et état, Automatisations", async b => {
  const p = await pageAdmin(b);
  await p.waitForFunction(() => window.SEC_ATELIER, null, { timeout: 15000 });   /* 29 nov. : fichiers de l'admin chargés à la demande */
  vrai(await p.evaluate(() => { const f = SEC_ATELIER.prochaine; return f("41 7 * * 0", new Date("2026-11-28T12:00:00Z")).toISOString() === "2026-11-29T07:41:00.000Z"
    && f("17 9 */3 * *", new Date("2026-11-28T12:00:00Z")).toISOString() === "2026-12-01T09:17:00.000Z" && f("7,37 * * * *", new Date("2026-11-28T12:10:00Z")).toISOString() === "2026-11-28T12:37:00.000Z"; }), "Automatisations : prochaine exécution mal calculée");
  /* la section n'existe plus (rail, sous-onglets, volet) */
  let e = await p.evaluate(() => ({ rail: [...document.querySelectorAll(".ad-nav [data-sec]")].map(b => b.dataset.sec).join(","), ong: !!document.querySelector('[data-ong="classe"]'), pane: !!document.getElementById("gPlus_classe"), vue: !!document.querySelector(".sa-classe, .sa-outil") }));
  vrai(!/atelier/.test(e.rail) && !e.ong && !e.pane && !e.vue, "Classe et atelier : la section existe encore " + JSON.stringify(e));
  /* ancien onglet « classe » → Gestion de classe */
  await p.onglet("classe"); await attendre(1200);
  e = await p.evaluate(() => ({ cl: !!document.querySelector(".cl .cl-hero"), cadre: !!document.querySelector(".ap-plein, .cl iframe"), titre: document.getElementById("adTitre").textContent, on: !!document.querySelector('.ad-onglets [data-ong="groupes"].on') }));
  vrai(e.cl && !e.cadre && e.on && e.titre === "Gestion de classe", "Ancien onglet « classe » : pas redirigé vers Gestion de classe " + JSON.stringify(e));
  /* Gestion de classe › Groupe : Ménage de la semaine (rotation, comme l'accueil) → tiroir; « Locaux et tâches du ménage » s'ouvre dans le panneau */
  await p.evaluate(() => ADMIN_CLASSE.aller("groupe")); await attendre(800);
  await p.waitForFunction(() => /semaine \d+ sur \d+|Aucun local/.test((document.querySelector('.cl-p[data-p="groupe"] [data-a="menage"]') || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
  vrai(/semaine \d+ sur \d+/.test(await p.evaluate(() => (document.querySelector('.cl-p[data-p="groupe"] [data-a="menage"]') || {}).textContent || "")), "Gestion de classe : carte « Ménage de la semaine » absente ou sans semaine de rotation");
  await p.click('.cl-p[data-p="groupe"] [data-a="menage"]'); await attendre(800);
  vrai(await p.evaluate(() => document.querySelectorAll(".ad-tiroir.on .cl-rl").length >= 2 && /Équipe \d/.test(document.querySelector(".ad-tiroir.on").textContent) && !!document.querySelector('.ad-tiroir.on [data-a="menMod"]')), "Ménage de la semaine : rotation ou « Locaux et tâches du ménage » absents du tiroir");
  await p.click('.ad-tiroir.on [data-a="menMod"]'); await attendre(800);
  vrai(await p.evaluate(() => { const o = document.querySelector(".ap-plein"); return !!o && /accueil\.html\?menage=1/.test(o.querySelector("iframe").src) && !!document.querySelector(".ad-rail"); }), "Locaux et tâches du ménage : ne s'ouvre pas dans le panneau");
  await p.click("#apRet"); await attendre(400);
  /* Gestion de classe › Formations : « Liste des formations » (ancien « Formations du registre ») */
  await p.evaluate(() => ADMIN_CLASSE.aller("formations")); await attendre(1000);
  await p.waitForFunction(() => document.querySelector('.cl-p[data-p="formations"] [data-a="listeFo"]'), null, { timeout: 8000 }).catch(() => {});
  await p.click('.cl-p[data-p="formations"] [data-a="listeFo"]'); await attendre(800);
  vrai(await p.evaluate(() => { const o = document.querySelector(".ap-plein"); return !!o && /passeport\.html\?formations=1&gestion=1/.test(o.querySelector("iframe").src); }), "Gestion de classe › Formations : « Liste des formations » ne s'ouvre pas");
  await p.click("#apRet"); await attendre(400);
  /* Signalements et état : Pages d'essai; ménage et formations plus en double; Horaires des groupes (planification) déménagée dans Administration → Horaire (30 nov.) */
  await p.onglet("horaire"); await attendre(900);
  const horP = await p.evaluate(() => !!document.querySelector('#gPlus_horaire [data-a="planif"]'));
  await p.onglet("site"); await attendre(600);
  if (process.env.CAPTURES) for (const n of [0, 1, 2]) { await p.evaluate(n => { const s = document.querySelector("#accesBox .ad-scene"); if (s) s.scrollTop = n * 650; }, n); await attendre(300); await p.screenshot({ path: process.env.CAPTURES + "/site-" + n + ".png" }); }   /* 4 déc. */
  e = await p.evaluate(() => ({ hor: !document.querySelector('[data-ici="horaire.html"]'), horP:0, ess: !!document.querySelector('#saDet [data-ici="tests.html"]'), dbl: !!document.querySelector('#saDet [data-ici^="accueil.html?menage"], #saDet [data-ici^="passeport.html?formations"]') }));
  e.horP = horP; vrai(e.hor && e.horP && e.ess && !e.dbl, "Signalements et état : Horaires des groupes / Pages d'essai absents, ou ménage/formations en double " + JSON.stringify(e));
  /* Comptoir du magasin (Magasin › Comptoir), Labo dans le rail du site, Défi+ (Livres), Confidentialité (menu et pied de page), ouvertures des outils (Statistiques) */
  await p.onglet("mgcpt"); await attendre(600);
  e = await p.evaluate(() => ({ cpt: /mode=magasin/.test(document.getElementById("gPlus_mgcpt").innerHTML), labo: (window.MP_NAV_MENU ? MP_NAV_MENU() : []).some(x => x[0] === "labo"),
    defi: !!document.querySelector('.ad-onglets [data-ong="defi"]'), stats: !!document.querySelector('.ad-onglets [data-ong="stats"]'), conf: !!document.querySelector('a[href="confidentialite.html"]') }));
  vrai(e.cpt && e.labo && e.defi && e.stats && e.conf, "Liens de l'ancienne section introuvables ailleurs " + JSON.stringify(e));
  /* tableau de bord : le raccourci mène à Gestion de classe */
  await p.onglet("accueil"); await p.click("#acTout"); await attendre(700);
  vrai(await p.evaluate(() => !!document.querySelector('.ad-tiroir [data-go="groupes"]') && !document.querySelector('.ad-tiroir [data-go="classe"]')), "Tableau de bord : raccourci vers Classe et atelier encore là");
  await p.click('.ad-tiroir [data-go="groupes"]'); await attendre(1200);
  vrai(await p.evaluate(() => document.getElementById("adTitre").textContent === "Gestion de classe"), "Tableau de bord : le raccourci n'ouvre pas Gestion de classe");
  await p.onglet("site"); await attendre(600);
  vrai(await p.$$eval(".sa-pa", L => L.length) === 6 && !!(await p.$("#saRond")) && !!(await p.$("#saDet #asVer")) && (await p.$$(".as-hm [data-hp$=\"|0\"]")).length === 6, "Signalements et état : vue ou détail incomplet");
  await p.onglet("auto");
  await p.waitForFunction(() => document.querySelectorAll("#saDet [data-runs]").length === 4, null, { timeout: 15000 }).catch(() => {});
  vrai(await p.$$eval(".sa-tr", L => L.length) === 4 && await p.$$eval("#saDet [data-runs]", L => L.length) === 4 && !!(await p.$("#saNa")), "Automatisations : pistes ou détail (« Dernières exécutions ») absents");
  vrai(!p.errs.length, p.errs.join(" | "));
  /* ancienne adresse index.html#classe-atelier → Administration → Gestion de classe */
  await p.goto(BASE + "index.html?r=1#classe-atelier");
  await p.waitForFunction(() => document.querySelector("#accesBox .cl .cl-hero") && document.getElementById("adTitre") && document.getElementById("adTitre").textContent === "Gestion de classe", null, { timeout: 20000 }).catch(() => {});
  vrai(await p.evaluate(() => !!document.querySelector("#accesBox .cl .cl-hero") && document.getElementById("adTitre").textContent === "Gestion de classe" && !/classe-atelier/.test(location.hash)), "Ancienne adresse #classe-atelier : pas redirigée vers Gestion de classe");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (nouveau panneau, étape 1) : la pastille du rail glisse seulement lors d'un vrai changement de section; la barre « à publier » n'apparaît qu'avec des changements */
test("Administration : pastille du rail et barre « à publier »", async b => {
  const p = await pageAdmin(b);
  /* 29 nov. : la pastille bouge par transform seulement (translateY + scale) : position et hauteur lues dans la matrice */
  const pos = () => p.evaluate(() => { const pl = document.querySelector(".ad-pill"), bt = document.querySelector('.ad-nav [data-sec="livres"]'), m = new DOMMatrix(getComputedStyle(pl).transform);
    return { top: m.m42, h: pl.offsetHeight * m.d, cible: bt.offsetTop, bh: bt.offsetHeight, mise: !!(pl.style.top || pl.style.height || pl.style.width) }; });
  vrai(await p.evaluate(() => document.querySelector("#adPubBar").classList.contains("parti")), "Barre « à publier » visible sans changement");
  vrai(await p.evaluate(() => [...document.querySelectorAll(".ad-nav [data-sec]")].map(b => b.dataset.sec).join() === "accueil,comptes,horaire,livres,magasin,stats,fluidite,signal,auto"), "Rail : sections inattendues (Classe et atelier retirée le 30 nov.; Horaire ajoutée le 30 nov.)");
  await p.evaluate(() => ACCES_ADMIN.aller("livres")); await attendre(140);
  const mi = await pos(); vrai(!mi.mise, "Pastille de l'administration : top / height / width encore animés (saccades)"); vrai(mi.h > mi.bh + 4, "La pastille ne s'étire pas en glissant (" + mi.h + " px)");
  await attendre(700); const fin = await pos(); vrai(Math.abs(fin.top - fin.cible) < 1 && Math.abs(fin.h - fin.bh) < 1, "La pastille n'arrive pas sur « Livres »");
  vrai(await p.evaluate(() => document.getElementById("adSec").textContent === "Livres" && !document.querySelector('.ad-onglets [data-ong="ajliv"]').classList.contains("ailleurs") && document.querySelector('.ad-onglets [data-ong="profs"]').classList.contains("ailleurs")), "Barre du haut : sous-onglets de Livres pas affichés");
  await p.evaluate(() => { window.__anc = JSON.stringify(ACCES_ADMIN.regl().annonce); ACCES_ADMIN.regl().annonce = { id: "t", texte: "Essai", jusqu: "2099-01-01" }; ACCES_ADMIN.redessiner(); }); await attendre(60);
  const apres = await pos(); vrai(Math.abs(apres.top - fin.top) < 1 && Math.abs(apres.h - fin.h) < 1, "La pastille bouge lors d'un redessin");
  await attendre(400);
  vrai(await p.evaluate(() => !document.querySelector("#adPubBar").classList.contains("parti") && /1 changement à publier/.test(document.querySelector("#adPubBar").textContent) && ACCES_ADMIN.aPublier()), "Barre « à publier » absente avec un changement");
  await p.evaluate(() => { if (window.__anc === undefined) delete ACCES_ADMIN.regl().annonce; else ACCES_ADMIN.regl().annonce = JSON.parse(window.__anc); ACCES_ADMIN.redessiner(); }); await attendre(400);
  vrai(await p.evaluate(() => document.querySelector("#adPubBar").classList.contains("parti") && !ACCES_ADMIN.aPublier()), "Barre « à publier » reste après annulation");
  vrai(await p.evaluate(() => document.querySelector(".ad-scene").scrollHeight >= document.querySelector(".ad-scene").clientHeight && getComputedStyle(document.getElementById("accesBox")).overflowY === "hidden"), "Coquille : la scène doit être la seule zone qui défile");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « donne-moi accès à mon panneau admin sur mobile ») : css/admin-mobile.css (sous 760 px) + pastille horizontale (acces.js).
   Chaque section et sous-onglet sans débordement, demande d'accès lisible, barre « à publier » au-dessus de la barre du bas, version pas dessus. */
test("Administration au cellulaire : sections sans débordement, demandes, Publier, version", async b => {
  for (const [W, H, th] of [[390, 844, "clair"], [390, 844, "fonce"], [360, 740, "fonce"]]) {
    const p = await page(b, { viewport: { width: W, height: H }, hasTouch: true, isMobile: true, serviceWorkers: "block" }, "jeremy.raymond");
    const errs = []; p.on("console", m => { if (m.type() === "error" && !/Failed to load|ERR_|CORS|net::|status of/.test(m.text())) errs.push(m.text()); });
    await p.context().addInitScript(th => { localStorage.etaitConnecte = "1"; localStorage.accueilClair = th === "clair" ? "1" : "0";
      /* demande d'accès d'essai (même format que acces.js) */
      const u = new Uint8Array(2 + 65 + 16 + 12 + 48); u[0] = 2; u[1] = 2; u[2] = 4; const n = new TextEncoder().encode("Marie Essai"), t = new Uint8Array(u.length + n.length); t.set(u); t.set(n, u.length);
      let s = ""; t.forEach(x => s += String.fromCharCode(x));
      localStorage.demandesVues = JSON.stringify({ "marie.essai": { code: "DEMANDE-" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), t: Math.floor(Date.now() / 1000) - 600 } }); }, th);
    await p.goto(BASE + "index.html"); await attendre(400);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
    await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.admin, null, { timeout: 15000 }); await attendre(1500);
    await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(2000);
    const ici = W + "×" + H + " " + th + " : ";
    vrai(await p.evaluate(() => { const r = document.querySelector("#accesBox .ad-rail").getBoundingClientRect(); return r.bottom >= innerHeight - 1 && r.width >= innerWidth - 1; }), ici + "le rail n'est pas devenu la barre du bas");
    /* débordement : page et éléments visibles (pas ceux coupés par un parent overflow:hidden, ni les bandes qui défilent exprès) */
    const deborde = () => p.evaluate(W => { if (document.scrollingElement.scrollWidth > W) return "page " + document.scrollingElement.scrollWidth;
      const coupe = e => { for (let x = e.parentElement; x && x.id !== "accesBox"; x = x.parentElement){ const o = getComputedStyle(x).overflowX; if (o !== "visible" && x.getBoundingClientRect().right <= W + 1) return true; } return false; };
      const e = [...document.querySelectorAll("#accesBox *")].find(e => { if (!e.offsetParent || e.closest(".ad-onglets,.ad-nav,.parti,.ad-tiroir:not(.on)")) return false; const q = e.getBoundingClientRect(); return q.width > 0 && q.right > W + 1 && !coupe(e); });
      const sc = document.querySelector(".ad-scene"); if (sc && sc.scrollWidth > sc.clientWidth + 1) return "scène " + (sc.scrollWidth - sc.clientWidth) + " px";
      return e ? e.tagName.toLowerCase() + "." + [...e.classList].join(".") + " → " + Math.round(e.getBoundingClientRect().right) : ""; }, W);
    const onglets = await p.evaluate(() => [...document.querySelectorAll(".ad-onglets [data-ong]")].map(b => b.dataset.ong));
    vrai(onglets.length > 10, ici + "sous-onglets introuvables");
    vrai(!onglets.includes("classe") && !(await p.$('.ad-nav [data-sec="atelier"]')), ici + "section « Classe et atelier » (retirée le 30 nov.) encore présente");
    for (const k of onglets) { await p.evaluate(k => ACCES_ADMIN.aller(k), k); await attendre(900); const d = await deborde(); vrai(!d, ici + "« " + k + " » déborde : " + d); }
    /* pastille : glisse à l'horizontale, transform seulement */
    await p.evaluate(() => ACCES_ADMIN.aller("livres")); await attendre(800);
    const pil = await p.evaluate(() => { const pl = document.querySelector(".ad-pill"), bt = document.querySelector('.ad-nav [data-sec="livres"]'), m = new DOMMatrix(getComputedStyle(pl).transform);
      return { x: m.m41, w: pl.offsetWidth * m.a, cible: bt.offsetLeft, bw: bt.offsetWidth, vis: getComputedStyle(pl).display !== "none" && getComputedStyle(pl).opacity !== "0", mise: !!(pl.style.left || pl.style.width) }; });
    vrai(pil.vis && !pil.mise && Math.abs(pil.x - pil.cible) < 1.5 && Math.abs(pil.w - pil.bw) < 1.5, ici + "pastille de la barre du bas mal placée " + JSON.stringify(pil));
    /* Comptes : la demande d'essai, boutons d'au moins 44 px */
    await p.evaluate(() => ACCES_ADMIN.aller("profs")); await attendre(1000);
    const dem = await p.evaluate(() => { const g = document.getElementById("gBoite"); if (!g || !/Marie Essai/.test(g.textContent)) return null; g.scrollIntoView({ block: "center" });
      return [...g.querySelectorAll(".abtn")].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }); });
    vrai(dem && dem.length >= 2 && dem.every(x => x >= 44), ici + "demande d'accès absente ou boutons < 44 px " + JSON.stringify(dem));
    /* un changement → barre « à publier » au-dessus de la barre du bas; version pas sous la barre */
    await p.evaluate(() => { window.__anc = JSON.stringify(ACCES_ADMIN.regl().annonce); ACCES_ADMIN.regl().annonce = { id: "t", texte: "Essai", jusqu: "2099-01-01" }; ACCES_ADMIN.redessiner(); }); await attendre(600);
    const pb = await p.evaluate(() => { const b = document.getElementById("adPubBar"), r = b.getBoundingClientRect(), n = document.querySelector(".ad-rail").getBoundingClientRect(), bt = document.getElementById("adPub").getBoundingClientRect();
      return { parti: b.classList.contains("parti"), haut: r.top, bas: r.bottom, rail: n.top, g: r.left, d: r.right, bh: bt.height, bd: bt.right, W: innerWidth }; });
    vrai(!pb.parti && pb.bas <= pb.rail + 1 && pb.haut > pb.rail - 120 && pb.g >= 0 && pb.d <= pb.W && pb.bd <= pb.d && pb.bh >= 44, ici + "barre « à publier » mal placée " + JSON.stringify(pb));
    await p.evaluate(() => { if (window.__anc === undefined) delete ACCES_ADMIN.regl().annonce; else ACCES_ADMIN.regl().annonce = JSON.parse(window.__anc); ACCES_ADMIN.redessiner(); }); await attendre(300);
    vrai(await p.evaluate(() => { const v = document.getElementById("mpVersion"); if (!v) return true; const r = v.getBoundingClientRect(), n = document.querySelector(".ad-rail").getBoundingClientRect(); return r.bottom <= n.top || r.top >= n.bottom; }), ici + "le numéro de version chevauche la barre du bas");
    vrai(!p.errs.length && !errs.length, ici + p.errs.concat(errs).join(" | "));
    await p.context().close();
  }
});

/* 28 nov. (js/admin-sec-suivi.js) : Statistiques = barres par mois + classements; Fluidité = courbes + seuil + jauge; état vide propre si journal_lire échoue */
test("Statistiques et Fluidité : graphiques, aucun NaN, état vide propre", async b => {
  const p = await pageAdmin(b), m = k => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); return d.toLocaleDateString("en-CA").slice(0, 7); };
  const H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }; let journalOk = false;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/stats_lire/, r => r.fulfill({ body: JSON.stringify([{ cle: "livre:inconnu-x", mois: m(0), n: 12 }, { cle: "quiz:perso", mois: m(1), n: 5 }, { cle: "outil:tableau", mois: m(3), n: 3 }]), contentType: "application/json", headers: H }));
  await p.route(/supabase\.co\/rest\/v1\/rpc\/journal_lire/, r => journalOk
    ? r.fulfill({ body: JSON.stringify([{ t: new Date(Date.now() - 2 * 36e5).toISOString(), titre: "Journal fluidite TNI", texte: "Sur 5 min : 4 accrochages sur 900 images (1 s perdues)\n\nOù :\n- lecteur : 4 fois, pire 420 ms\n\nPires :\n- 420 ms, lecteur, 10:12:00" }]), contentType: "application/json", headers: H })
    : r.fulfill({ status: 500, body: "", headers: H }));
  const sansNaN = () => p.evaluate(() => !/NaN|undefined|Infinity/.test(document.getElementById("accesBox").innerText));
  await p.onglet("stats"); await attendre(1200);
  vrai(await p.evaluate(() => document.querySelectorAll("#gStats .su-barres .su-bg").length === 12 && document.querySelectorAll("#gStats .su-b").length === 3 && document.querySelectorAll("#gStats .su-cl").length === 4), "Statistiques : barres par mois ou classements absents");
  vrai(await sansNaN(), "Statistiques : NaN ou undefined affiché");
  await p.click('#gStats [data-sper="12"]'); await attendre(500);
  vrai(await p.evaluate(() => document.querySelectorAll("#gStats .su-rang").length === 3 && document.querySelector('#gStats [data-sper="12"]').classList.contains("on")), "Statistiques : la période 12 mois ne s'applique pas");
  await p.onglet("journaux"); await attendre(1200);
  vrai(await p.evaluate(() => !!document.querySelector("#gPlus_journaux .su-vide") && !document.querySelector("#gPlus_journaux .su-courbes")), "Fluidité : pas d'état vide quand journal_lire échoue");
  vrai(await sansNaN(), "Fluidité (vide) : NaN ou undefined affiché");
  journalOk = true; await p.evaluate(() => localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("k")));
  await p.click('#gPlus_journaux [data-fh="72"]'); await attendre(1500);
  vrai(await p.evaluate(() => document.querySelectorAll("#gPlus_journaux .su-courbes .su-trace").length === 1 && !!document.querySelector("#gPlus_journaux .su-seuil") && document.querySelector("#suJArc").getAttribute("stroke-dasharray") !== "0 100" && document.querySelectorAll("#gPlus_journaux .su-rap").length === 1), "Fluidité : courbe, seuil, jauge ou rapports absents");
  vrai(await sansNaN(), "Fluidité : NaN ou undefined affiché");
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Message de l'administrateur et mise à jour forcée chez un enseignant", async b => {
  const ctx = await b.newContext({ serviceWorkers: "block" }); await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.dernierId = "prof.essai"; });
  const q = await ctx.newPage(), R = JSON.parse(require("fs").readFileSync("reglages.json", "utf8"));
  let regl = Object.assign({}, R, { annonce: { id: "x1", texte: "Bonjour", jusqu: "2099-01-01" }, forcer: "2026-01-01T10:00:00Z" });
  await q.route(/reglages\.json/, r => r.fulfill({ body: JSON.stringify(regl), contentType: "application/json" })); await q.route(/supabase\.co|ntfy\.sh/, r => r.fulfill({ status: 204, body: "" }));
  let nav = 0; q.on("framenavigated", f => { if (f === q.mainFrame()) nav++; });
  await q.goto(BASE + "index.html"); await attendre(2500);
  vrai(nav === 1 && await q.evaluate(() => !!document.getElementById("mpAnn")), "Message absent ou rechargement en trop (" + nav + ")");
  await q.click("#mpAnn button"); await q.reload(); await attendre(2000);
  vrai(!(await q.evaluate(() => !!document.getElementById("mpAnn"))), "Le message revient après « Compris »");
  regl.forcer = "2026-01-02T10:00:00Z"; nav = 0; await q.reload(); await attendre(4000);
  vrai(nav === 2, "Mise à jour forcée : " + nav + " chargements (attendu 2)");
  await ctx.close();
});

test("Élève : toucher un choix (format commun .mp-ch / .mp-vf) l'encercle, retoucher l'enlève", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: "block" }, "2608egi1");
  const fs = require("fs"); let h = fs.readFileSync("livres/essai-micro-ordinateur.html", "utf8");
  h = h.replace(/<section class="page cover"/, '<section class="page mp"><div class="mp-q"><p class="mp-qq">Question ?</p><div class="mp-ch" id="tch"><span>Choix un</span><span class="reponse-choix">Choix deux</span><span>Choix trois</span></div><p>Vrai ou faux <span class="mp-vf" id="tvf"><span>Vrai</span><span>Faux</span></span></p></div></section><section class="page cover"');
  await p.route(/livres\/essai-micro-ordinateur\.html/, r => r.fulfill({ body: h, contentType: "text/html" }));
  /* 25 nov. : réponses de l'élève chiffrées dans Supabase (coffre) avec la clé de sa carte */
  const SAV = {}; const coffre = async pg => pg.route(/supabase\.co\/rest\/v1\/rpc\/coffre_(lire|ecrire|effacer)/, r => { const f = r.request().url().match(/coffre_(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}");
    let o = true; if (f === "lire") o = SAV[a.p_id] ? [{ data: SAV[a.p_id] }] : []; else if (f === "effacer") delete SAV[a.p_id]; else SAV[a.p_id] = a.p_data; r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await coffre(p);
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "2608egi1", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.eleve, null, { timeout: 15000 }); await attendre(1500);
  await p.evaluate(() => lire(LIVRES.find(l => l.fichier === "essai-micro-ordinateur"))); await attendre(600);
  vrai(!!(await p.$("#elQui")), "Élève : « Qui es-tu ? » ne paraît pas avant le livre");
  await p.fill("#elC", "MP-12345-K7Q9X2"); await p.press("#elC", "Enter");
  await p.waitForFunction(() => { const f = document.getElementById("readerFrame"); return f && f.contentDocument && f.contentDocument.getElementById("tch"); }, null, { timeout: 15000 }); await attendre(1500);
  const centre = sel => p.evaluate(sel => { const f = document.getElementById("readerFrame"), fr = f.getBoundingClientRect(), d = f.contentDocument, e = d.querySelector(sel); e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect(), k = fr.width / (f.contentWindow.innerWidth || fr.width); return [fr.left + (r.left + r.width / 2) * k, fr.top + (r.top + r.height / 2) * k]; }, sel);
  const n = () => p.evaluate(() => (INKS[inkKey()] || []).filter(o => o.coche).length);
  let [x, y] = await centre("#tch>span:nth-child(3)"); await attendre(400); [x, y] = await centre("#tch>span:nth-child(3)");
  await p.evaluate(([x, y]) => ecrireIci(x, y), [x, y]); await attendre(400);
  vrai(await n() === 1, "Le choix n'est pas encerclé (" + await n() + ")");
  [x, y] = await centre("#tvf>span:nth-child(2)"); await p.evaluate(([x, y]) => ecrireIci(x, y), [x, y]); await attendre(400);
  vrai(await n() === 2, "Le V/F n'est pas encerclé (" + await n() + ")");
  await p.evaluate(([x, y]) => ecrireIci(x, y), [x, y]); await attendre(400);
  vrai(await n() === 1, "Retoucher n'enlève pas le rond");
  vrai(!(await p.evaluate(() => document.getElementById("readerFrame").contentDocument.body.classList.contains("answers"))), "Les réponses sont visibles pour l'élève");
  /* sa réponse est chiffrée dans son coffre; sur un autre appareil (à la maison), avec sa carte, il la retrouve */
  await attendre(3500); const ids = Object.keys(SAV); vrai(ids.length === 2 && ids.every(i => !/Choix|coche|essai/.test(SAV[i])), "Réponses pas envoyées, ou envoyées en clair : " + JSON.stringify(SAV).slice(0, 120));
  vrai(await p.evaluate(() => Object.keys(INKS).some(k => k.startsWith("e12345|"))), "Les réponses ne sont pas rangées au nom de l'élève");
  await p.evaluate(() => document.getElementById("readerEleve").click()); await attendre(800);
  vrai(await p.evaluate(() => !Object.keys(INKS).some(k => k.startsWith("e12345|") && INKS[k].length)), "« Changer d'élève » laisse ses réponses sur l'appareil");
  const p2 = await page(b, { viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: "block" }, "2608egi1");
  await p2.route(/livres\/essai-micro-ordinateur\.html/, r => r.fulfill({ body: h, contentType: "text/html" })); await coffre(p2);
  await p2.goto(BASE + "index.html"); await attendre(400);
  await p2.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "2608egi1", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p2.reload(); await p2.waitForFunction(() => window.ACCES && ACCES.eleve, null, { timeout: 15000 }); await attendre(1200);
  await p2.evaluate(() => lire(LIVRES.find(l => l.fichier === "essai-micro-ordinateur"))); await attendre(600); await p2.fill("#elC", "MP-12345-K7Q9X2"); await p2.press("#elC", "Enter");
  await p2.waitForFunction(() => { const f = document.getElementById("readerFrame"); return f && f.contentDocument && f.contentDocument.getElementById("tch"); }, null, { timeout: 15000 }); await attendre(1500);
  vrai(await p2.evaluate(() => (INKS[inkKey()] || []).filter(o => o.coche).length) === 1, "Autre appareil : l'élève ne retrouve pas sa réponse");
  /* carte perdue (25 nov.) : l'administrateur donne une nouvelle clé; les réponses suivent, l'ancienne clé ne donne plus rien */
  await attendre(3000); await p2.addScriptTag({ url: BASE + "js/eleve-cartes.js" });
  const tr = await p2.evaluate(async () => { const n = await ELEVE_CARTES.transferer("12345", "K7Q9X2", "NOUV23"); return { n, nouv: await ELEVE_CARTES.livres("12345", "NOUV23"), vieux: await ELEVE_CARTES.livres("12345", "K7Q9X2") }; });
  vrai(tr.n === 1 && tr.nouv.includes("essai-micro-ordinateur") && !tr.vieux.length, "Nouvelle carte : transfert raté " + JSON.stringify(tr));
  vrai(!p2.errs.length, p2.errs.join(" | ")); await p2.context().close();
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Élève : écrire sur une ligne, dans une case de tableau, dans une zone de développement, cocher une liste (.mp-coche)", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: "block" }, "2608egi1");
  await p.context().addInitScript(() => sessionStorage.setItem("eleveMoi", JSON.stringify({ c: "12345", k: "K7Q9X2" })));
  await p.route(/supabase\.co/, r => r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  let h = require("fs").readFileSync("livres/essai-micro-ordinateur.html", "utf8");
  h = h.replace(/<section class="page cover"/, '<style>.mp-coche{list-style:none;padding-left:4px}.mp-coche li::before{content:"";display:inline-block;width:11px;height:11px;border:1.5px solid #8a96a0;border-radius:3px;margin-right:8px}</style><section class="page mp"><div class="mp-lig" id="tlig" style="height:93px"></div><table class="mp-tab"><tr><th>A</th><th>B</th></tr><tr><td>Tuyau</td><td id="tcell"></td></tr></table><ul class="mp-coche"><li id="tco">Item</li></ul><div id="tzone" style="height:140px;border:1px solid #999"></div></section><section class="page cover"');
  await p.route(/livres\/essai-micro-ordinateur\.html/, r => r.fulfill({ body: h, contentType: "text/html" }));
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "2608egi1", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.eleve, null, { timeout: 15000 }); await attendre(1200);
  await p.evaluate(() => lire(LIVRES.find(l => l.fichier === "essai-micro-ordinateur")));
  await p.waitForFunction(() => { const f = document.getElementById("readerFrame"); return f && f.contentDocument && f.contentDocument.getElementById("tlig"); }, null, { timeout: 15000 }); await attendre(1500);
  const centre = sel => p.evaluate(sel => { const f = document.getElementById("readerFrame"), fr = f.getBoundingClientRect(), e = f.contentDocument.querySelector(sel); e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect(), k = fr.width / (f.contentWindow.innerWidth || fr.width); return [fr.left + (r.left + Math.min(r.width / 2, 60)) * k, fr.top + (r.top + Math.min(r.height / 2, 14)) * k]; }, sel);
  const n = () => p.evaluate(() => (INKS[inkKey()] || []).length);
  for (const sel of ["#tlig", "#tcell", "#tco", "#tzone"]) { let [x, y] = await centre(sel); await attendre(300); [x, y] = await centre(sel); const a = await n();
    await p.evaluate(([x, y]) => ecrireIci(x, y), [x, y]); await attendre(300);
    if (sel !== "#tco") { await p.keyboard.type("Rep", { delay: 10 }); await attendre(150); await p.mouse.click(1250, 60); await attendre(500); }
    vrai(await n() === a + 1, "Élève : rien d'enregistré pour " + sel); }
  vrai(!p.errs.length, p.errs.join(" | "));
});

test("Ancien système des élèves retiré (29 nov.) : mot de passe de groupe refusé, carte seule (sans NIP) refusée, plus d'activation par mot de passe", async b => {
  const sub = crypto.subtle, enc = new TextEncoder();
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey);
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const d = Buffer.from(jwk.d, "base64url"), ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, d)), B = x => Buffer.from(x).toString("base64");
  const C = comptesEssai();
  C.comptes["essai.groupe"] = { nom: "Essai groupe", eleve: true, pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  const SAV = {}, prep = async pg => { await pg.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await pg.route(/supabase\.co\/rest\/v1\/rpc\/carte_/, r => r.fulfill({ status: 404, body: "{}", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));   /* 29 nov. : sans outils/carte-connexion.sql, l'ancienne entrée reste */
    await pg.route(/supabase\.co\/rest\/v1\/rpc\/coffre_(lire|ecrire|effacer)/, r => { const f = r.request().url().match(/coffre_(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}");
      let o = true; if (f === "lire") o = SAV[a.p_id] ? [{ data: SAV[a.p_id] }] : []; else if (f === "effacer") delete SAV[a.p_id]; else SAV[a.p_id] = a.p_data; r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); }); };
  const p = await page(b, { serviceWorkers: "block" }, "jeremy.raymond"); await prep(p);
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session, null, { timeout: 15000 }); await attendre(800);
  vrai(await p.evaluate(() => typeof ACCES.activerCartes === "undefined" && !ACCES._cx.ancienne && !ACCES._cx.mdpPermis), "L'ancienne activation (mot de passe du groupe) existe encore");
  const q = await page(b, { serviceWorkers: "block" }); await prep(q);
  /* ancienne copie « carte seule » encore au coffre : elle ne doit plus ouvrir de session */
  SAV.x = "y"; const LUS = []; await q.route(/supabase\.co\/rest\/v1\/rpc\/coffre_lire/, r => { LUS.push(1); r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await q.goto(BASE + "index.html"); await q.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 }); await attendre(600);
  const m = await q.evaluate(async () => { try { await ACCES.connexion("essai.groupe", "motdepasse1"); return "ok"; } catch(e){ return e.message; } });
  vrai(m !== "ok" && /carte/.test(m) && !(await q.evaluate(() => ACCES.session)), "Le mot de passe du groupe ouvre encore une session : " + m);
  await q.evaluate(() => ACCES.dlgConnexion()); await attendre(400);
  await q.evaluate(() => { ACCES.connexionCarte("MP-12345-K7Q9X2").catch(() => {}); }); await q.waitForSelector("#cxOv .cx-err:not([hidden])", { timeout: 15000 });
  vrai(!(await q.evaluate(() => ACCES.session)) && !LUS.length, "La carte seule (sans NIP) ouvre encore une session ou lit l'ancienne copie");
  vrai(!p.errs.length && !q.errs.length, p.errs.concat(q.errs).join(" | ")); await p.context().close(); await q.context().close();
});

/* 2 déc. (Jeremy : « l'élève du mois pourrait avoir une couronne sur ses commandes pour que les profs et le magasinier le sachent ») */
/* 3 déc. (Jeremy) : préparation de cours : un prof de plomberie ne voit que les compétences de plomberie; une période neuve reprend la période préparée juste avant */
test("Accueil de classe, préparation : compétences du programme du prof seulement; période neuve = période préparée juste avant", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.dernierId = "sylvain.gagne"; });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "accueil.html"); await attendre(2500);
  const R = await p.evaluate(() => { remplirCompt(); const g = [...document.querySelectorAll("#f-compt optgroup")].map(x => x.label);
    cfg.plans = cfg.plans || {}; cfg.plans["2030-01-07|am"] = { prog: "5333", comp: "254-992", module: "", steps: "45 | Théorie", liens: {}, duree: 120, debut: "" };
    remplirPrep("2030-01-08", "am"); return { g, comp: $("f-comp").value, steps: $("f-steps").value }; });
  vrai(R.g.length === 1 && /5333/.test(R.g[0]), "Prof de plomberie : programmes proposés " + JSON.stringify(R.g));
  vrai(R.comp === "254-992" && /Théorie/.test(R.steps), "Période neuve : ne reprend pas la période d'avant " + JSON.stringify(R));
  /* 3 déc. : enregistrement automatique à chaque changement (sans « Enregistrer ») */
  await p.evaluate(() => { $("prep").hidden = false; }); await attendre(1700);
  await p.evaluate(() => { $("f-steps").value = "30 | Démonstration"; }); await attendre(3400);
  const A = await p.evaluate(() => ({ s: (cfg.plans["2030-01-08|am"] || {}).steps, m: $("f-auto").textContent, ouvert: !$("prep").hidden }));
  vrai(/Démonstration/.test(A.s || "") && A.ouvert && /Enregistré/.test(A.m), "Préparation : pas d'enregistrement automatique " + JSON.stringify(A));
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});

test("Magasin : la commande de l'élève du mois (édition Or ce mois-ci) porte une couronne chez l'enseignant et au comptoir", async b => {
  const ENV = [], d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  const ctx = await b.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1].replace(/_c$/, ""), a = JSON.parse(r.request().postData() || "{}"); let o = f === "magasin_cle_verifier" ? true : [];
    if (f === "coffre_lire") o = [{ data: JSON.stringify({ grp: ["2608 EGI"], codes: { "2608 EGI": ["12345"] } }) }];
    else if (f === "panier_envoyer") { ENV.push(a); o = { ok: true, id: "e1" }; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(m => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("mpOr", m); }, mois);
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "magasin.html?e=jeremy.raymond"); await attendre(800);
  await p.fill("#cCode", "MP-12345-K7Q9X2"); await p.keyboard.press("Enter"); await attendre(1200);
  await p.fill("#fQ", "coude 90 abs 2"); await attendre(300); await p.click(".art .aj"); await p.click("#bVoir"); await attendre(300); await p.click("#pEnv"); await attendre(1200);
  vrai(ENV.length === 1 && ENV[0].p_note === "§or" && !/12345|Essai/.test(String(ENV[0].p_note)), "Commande de l'élève du mois : marque absente " + JSON.stringify(ENV[0] && ENV[0].p_note));
  const R = await p.evaluate(() => { const L = [{ id: "x", etat: "attente", note: "§or", code: "12345", groupe: "2608 EGI", ens: "jeremy.raymond", items: [], t: new Date().toISOString() }, { id: "y", etat: "attente", note: null, code: "45678", groupe: "2608 EGI", items: [], t: new Date().toISOString() }];
    marqueOr(L); return [L[0].or, L[0].note, /Élève du mois/.test(cmdHtml(L[0], true)) && cmdHtml(L[0], true).includes('class="edm"'), cmdHtml(L[1], true).includes('class="edm"')]; });
  vrai(R[0] === true && R[1] === null && R[2] && !R[3], "Couronne de l'élève du mois : " + JSON.stringify(R));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Magasin : l'élève (carte scannée) envoie son panier, l'enseignant approuve, le magasinier filtre par code et remet", async b => {
  const P = [], A = [];
  /* 25 nov. : prénom publié chiffré avec la clé de la carte (comme passeport.html nomsPub) */
  const te = new TextEncoder(), cle = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("metier+|carte|12345|K7Q9X2")), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12)), ENC = Buffer.from([...iv, ...new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, te.encode("Essai")))]).toString("base64");
  const AC = [];
  const mock = async ctx => ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async r => { const f = r.request().url().match(/rpc\/(\w+)/)[1].replace(/_c$/, ""), a = JSON.parse(r.request().postData() || "{}"); let o = f === "magasin_cle_verifier" ? true : null;
    if (f === "coffre_lire") o = [{ data: JSON.stringify({ grp: ["2608 EGI"], codes: { "2608 EGI": ["12345", "45678"] }, noms: { "12345": ENC } }) }];
    else if (f === "panier_envoyer") { P.push({ id: "id" + P.length, etat: "attente", t: new Date().toISOString(), ens: a.p_ens, groupe: a.p_groupe, code: a.p_code, prenom: a.p_prenom, items: a.p_items, note: a.p_note }); o = { ok: true, id: "id" + (P.length - 1) }; }
    else if (f === "panier_etat") { const x = P.find(p => p.id === a.p_id) || {}; o = { etat: x.etat, motif: x.motif, items: x.etat === "attente" ? x.items : null, note: x.etat === "attente" ? x.note : null }; }
    else if (f === "magasin_acommander_ajouter") { AC.push({ id: AC.length + 1, n: a.p_n, nom: a.p_nom, q: a.p_q, note: a.p_note, fait: false, t: new Date().toISOString() }); o = true; }
    else if (f === "magasin_acommander_liste") o = AC;
    else if (f === "magasin_acommander_maj") { const k = AC.findIndex(x => x.id === a.p_id); if (a.p_retirer) AC.splice(k, 1); else AC[k].fait = a.p_fait; o = true; }
    else if (f === "panier_modifier") { const x = P.find(p => p.id === a.p_id && p.code === a.p_code && p.etat === "attente"); if (x) { x.items = a.p_items; x.note = a.p_note; } o = x ? { ok: true } : { ok: false, err: "déjà traité" }; }
    else if (f === "panier_annuler") { const k = P.findIndex(p => p.id === a.p_id && p.code === a.p_code && p.etat === "attente"); if (k >= 0) P.splice(k, 1); o = k >= 0; }
    else if (f === "panier_prof_regler") o = true;
    else if (f === "panier_prof_lire") o = P;
    else if (f === "panier_signaler") { const x = P.find(p => p.id === a.p_id); A.push({ id: "a" + A.length, t: new Date().toISOString(), panier: a.p_id, regle: a.p_regle, code: x.code, groupe: x.groupe, prenom: x.prenom }); o = { ok: true }; }
    else if (f === "panier_signalements") o = A.filter(x => a.p_ids.includes(x.panier));
    else if (f === "panier_prof_avis") o = A.filter(x => !x.vu);
    else if (f === "panier_avis_vu") { const x = A.find(y => y.id === a.p_id); if (x) x.vu = 1; o = true; }
    else if (f === "panier_decider") { const p = P.find(x => x.id === a.p_id); p.etat = a.p_ok ? "approuve" : "refuse"; p.motif = a.p_motif; p.t_app = new Date().toISOString(); o = true; }
    else if (f === "panier_magasin") o = P.filter(p => p.etat === "approuve" || p.etat === "remis");
    else if (f === "panier_remettre") { const p = P.find(x => x.id === a.p_id); p.etat = a.p_remis ? "remis" : "approuve"; p.t_remis = new Date().toISOString(); o = true; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const errs = [];
  const c1 = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: "block" }); await mock(c1);
  const p = await c1.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "magasin.html?e=jeremy.raymond"); await attendre(800);
  await p.fill("#cCode", "MP-12345-K7Q9X2"); await p.keyboard.press("Enter"); await attendre(1200);
  vrai(/Essai/.test(await p.textContent("#tQui")) && !/12345/.test(await p.textContent("#tQui")), "Carte scannée : élève pas reconnu, ou le numéro est affiché en haut au lieu du prénom");
  vrai(/Bonjour Essai/.test(await p.textContent("#tQui")), "Carte scannée : le prénom ne vient pas de la carte (" + await p.textContent("#tQui") + ")");
  await attendre(500); vrai(!(await p.$("#notifE .cloche")), "Élève : la cloche des notifications doit être dans Mon accès → Paramètres, plus dans le magasin (4 déc.)");
  await p.fill("#fQ", "coude 90 abs 2"); await attendre(300);
  const res = await p.$$eval(".art .tx b", L => L.map(x => x.textContent));
  vrai(res.length >= 1 && /^Coude 90° ABS 2 po/.test(res[0]), "Recherche : " + res.join(" | "));
  /* 26 nov. : recherche flexible (anglicismes, synonymes, pluriels) */
  for (const [q, re] of [["cuode 3/4 cuivre", /^coude.*cuivre 3\/4/i], ["je cherche un té de 3/4 en cuivre", /^té cuivre 3\/4/i], ["coude ¾ cuivre", /coude.*3\/4/i], ["copper elbow", /coude/i], ["ball valve", /robinet/i], ["nipple noir", /mamelon/i], ["coudes ABS", /coude.*abs/i], ["uponor", /PEX-A/], ["valve 1/2", /robinet|clapet|soupape|vanne/i], ["check valve", /clapet/i]]) {
    await p.fill("#fQ", q); await attendre(250); const r1 = await p.$$eval("#liste .art b", L => L.map(x => x.textContent));
    vrai(r1.length > 0 && re.test(r1[0]), "Recherche « " + q + " » : " + (r1[0] || "rien")); }
  await p.fill("#fQ", "raccord purge"); await attendre(300);
  vrai(await p.$("#liste .art .ph.vide img[src*=metier-plus]"), "Article sans photo : le logo Métier+ ne s'affiche pas");
  await p.fill("#fQ", ""); await attendre(200);
  await p.fill("#fQ", "té cuivre 3/4"); await attendre(300);
  const r2 = await p.$$eval(".art .tx b", L => L.map(x => x.textContent)); vrai(r2.length >= 1 && r2.every(x => /^Té /.test(x)), "« té » trouve aussi : " + r2.join(" | "));
  await p.click(".art .aj"); await p.click(".art [data-m='1']"); await attendre(200);
  await p.click("#bVoir"); await attendre(300); await p.click("#pEnv"); await attendre(1200);
  vrai(P.length === 1 && P[0].code === "12345" && P[0].items[0].q === 2, "Panier mal envoyé : " + JSON.stringify(P));
  /* 25 nov. (Jeremy) : l'élève modifie son panier tant qu'il est en attente, ou l'annule */
  p.on("dialog", d => d.accept());
  await p.waitForSelector("details.mesP", { timeout: 4000 }); await p.$eval("details.mesP", d => d.open = true);
  await p.waitForSelector("[data-mod]", { timeout: 4000 }); await p.click("[data-mod]"); await attendre(400);
  vrai(/Enregistrer les changements/.test(await p.textContent("#pEnv")), "Modifier : le panier ne s'ouvre pas en modification");
  vrai(!(await p.$("#pNote")), "Le champ « Pour quel travail ? » est revenu dans le panier");   /* 1er déc. (Jeremy) : retiré */
  await p.click("#pEnv"); await attendre(1000);
  vrai(P.length === 1 && !P[0].note && P[0].items[0].q === 2, "Modification non enregistrée : " + JSON.stringify(P));
  await p.click(".art .aj"); await p.click("#bVoir"); await attendre(300); await p.click("#pEnv"); await attendre(1200);
  vrai(P.length === 2, "Deuxième panier non envoyé"); await p.evaluate(() => suivi()); await attendre(800);
  await p.click(`[data-ann="${P[1].id}"]`); await attendre(1000);
  vrai(P.length === 1 && !(await p.$(`[data-ann="id1"]`)), "Annulation : le panier reste");
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }); await mock(c2);
  await c2.addInitScript(() => { localStorage.dernierId = "jeremy.raymond"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("cle-locale-essai-0123456789ab")); });   /* 28 nov. : plus de bouton « Activer » */
  const q = await c2.newPage(); q.on("pageerror", e => errs.push(e.message));
  await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2000);
  /* 5 déc. (idée 1) : approuver en glissant la commande vers la droite (doigt simulé) */
  await q.evaluate(() => { const k = document.querySelector("#app .cmd [data-ok]").closest(".cmd"), y = k.getBoundingClientRect().top + 20;
    const ev = (t, x) => (t === "pointerdown" ? k : document).dispatchEvent(new PointerEvent(t, { pointerType: "touch", pointerId: 7, clientX: x, clientY: y, bubbles: true }));
    let n = 0; k.querySelector("[data-ok]").addEventListener("click", () => n++); ev("pointerdown", 40); ev("pointermove", 60); ev("pointermove", 150); ev("pointermove", 220); ev("pointerup", 220); return n; }).then(n => vrai(n === 1, "Glisser vers la droite n'approuve pas")); await attendre(1000);
  vrai(P[0].etat === "approuve", "Approbation : " + P[0].etat);
  const c3 = await b.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: "block" }); await mock(c3);
  const m = await c3.newPage(); m.on("pageerror", e => errs.push(e.message));
  { const n = await m.context().newPage(); await n.goto(BASE + "magasin.html?mode=magasin"); await attendre(900);   /* sans NIP : le comptoir le demande */
    vrai(!!(await n.$("#nip")) && !(await n.$("#mC")), "Comptoir ouvert sans NIP"); await n.fill("#nip", "Ab12cd34"); await attendre(400);   /* 28 nov. : NIP de 8 caractères, lettres permises; plus d'envoi automatique */
    vrai(!(await n.$("#mC")), "Le NIP part tout seul avant la touche Entrée"); await n.press("#nip", "Enter"); await attendre(900); vrai(!!(await n.$("#mC")), "Bon NIP : le comptoir ne s'ouvre pas"); await n.close(); }
  await m.addInitScript(() => { localStorage.magCle = JSON.stringify("e".repeat(64)); });   /* NIP du comptoir déjà entré sur cet appareil */
  await m.goto(BASE + "magasin.html?mode=magasin"); await attendre(1500);
  /* 25 nov. (Jeremy) : le magasinier déclare une pièce à commander (catalogue), elle s'additionne dans la liste */
  await m.click("#mAc"); await attendre(400);
  /* 4 déc. (Jeremy : « le magasinier pourrait écrire le numéro de case pour commander ») */
  { const cas = await m.evaluate(() => { const a = CAT.find(x => x.r && /^[A-Z]-\d+$/.test(x.r)); return a && a.r; });
    await m.fill("#acQ", cas.replace("-", "").toLowerCase()); await attendre(300);
    vrai(/^Case /.test(await m.textContent("#acS .ac-case").catch(() => "")) && await m.$$eval("#acS [data-ac]", (L, c) => L.length > 0 && L.every(x => x.textContent.includes(c)), cas), "Case " + cas + " : pièces de la case pas montrées");
    if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/acom-case.png" });
    await m.fill("#acQ", ""); }
  await m.fill("#acQ", "coude 90 abs 2"); await attendre(300); await m.click("[data-ac]"); await m.click('[data-nq="25"]'); await m.click("#acAj"); await attendre(800);
  vrai(AC.length === 1 && AC[0].q === 25 && /ABS/.test(AC[0].nom) && AC[0].n, "Pièce à commander mal enregistrée : " + JSON.stringify(AC));
  vrai(/25/.test(await m.textContent("#acL")), "La liste du comptoir n'affiche pas la pièce");
  vrai(!!(await m.$("#acL .ac-l .ph")), "Pièces à commander : pas de photo dans la liste");
  if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/acom-liste.png" });
  await m.click("#acF"); await attendre(300);
  /* 23 déc. : depuis le 21 déc., le comptoir n'a plus de champ « numéro de l'élève » (Jeremy : le numéro au magasin n'est pas utile) : on vérifie qu'il est bien caché et que la commande reste affichée */
  vrai(!(await m.evaluate(() => !!document.getElementById("mC").offsetParent)), "Comptoir : le champ du numéro d'élève est encore visible");
  vrai(!!(await m.$("[data-rem]")), "Code 12345 : commande absente");
  vrai(/^[A-Z]-\d+/.test((await m.textContent("td.rg")).trim()), "Rangée absente au comptoir");
  vrai(!!(await m.$(".cmd td.vg .ph")), "Comptoir : la photo du raccord ne s'affiche pas");
  vrai(!!(await m.$(".cmd .etapes .et.cours")), "Comptoir : la barre d'étapes est absente");
  vrai(!(await m.$("#app .avis-l .cloche")) && !!(await m.$("#mgRegAvis .cloche svg")), "Comptoir : la cloche des avis est dans la roue dentée (5 déc.)");
  vrai(/Élève/.test(await m.textContent(".cmd .pr")), "Comptoir : sans compte du comptoir, le prénom ne doit pas paraître (aucun prénom en clair)");   /* 27 nov. (Loi 25) */
  /* 26 nov. : un article rangé dans plusieurs cases montre toutes ses cases (ex. coude 90° acier 3/4 : F-90, F-91, F-104) */
  const mc = await m.evaluate(() => { const a = CAT.find(x => (x.r2 || []).length); return a ? [rangee({ id: a.id }), autresCases({ id: a.id }).length, aussi({ id: a.id })] : null; });
  vrai(mc && mc[0] && mc[1] >= 1 && /aussi/.test(mc[2]), "Cases multiples non affichées : " + JSON.stringify(mc));
  vrai(await m.evaluate(() => caseTxt("G-00") === "G (tablette du haut)" && caseTxt("F-91") === "F-91"), "Case -00 : « tablette du haut » absent");
  /* 25 nov. : les commandes approuvées d'un même élève se rassemblent en une seule carte (quantités additionnées) */
  const rg = await m.evaluate(() => { const L = regrouper([{ id: "a", code: "11111", items: [{ id: "x", n: "X", q: 2 }] }, { id: "b", code: "11111", items: [{ id: "x", n: "X", q: 1 }, { id: "y", n: "Y", q: 1 }] }, { id: "c", code: "22222", items: [] }]);
    return L.map(p => (p.ids || [p.id]).join("+") + ":" + (p.items || []).map(i => i.n + i.q).join(",")); });
  vrai(rg.join(" ") === "a+b:X3,Y1 c:", "Commandes non rassemblées : " + rg.join(" "));
  if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/comptoir.png" });
  await m.$$eval("details.regl", L => L.forEach(d => d.open = true));
  await m.click("[data-sig$='|2']"); await attendre(400);
  vrai(A.length === 0 && !!(await m.$("[data-sig$='|2'].att")), "Règlement : doit attendre la confirmation « Remis » : " + JSON.stringify(A));
  await m.click("[data-prep]"); await attendre(400);
  if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/plan.png" });
  vrai(await m.$$eval(".pm-s.actif", L => L.length) > 0, "Plan : aucune rangée ne clignote");
  vrai(await m.$$eval(".prep-i .ph", L => L.length) > 0, "Préparation : pas de photo à côté des raccords");
  /* 26 nov. : trajet « GPS » depuis la fenêtre : ordre de cueillette, départ dessiné */
  const tr = await m.evaluate(() => { const rs = ["J-145", "J-28", "J-216"], o = PlanMagasin.ordre(rs), svg = PlanMagasin.svg(new Set(["J"]), new Set(), o.map((i, k) => ({ r: rs[i], n: k + 1, proch: !k })), { trajet: true }); return [o.length, /Départ/.test(svg), /pm-trajet/.test(svg)]; });
  vrai(tr[0] === 3 && tr[1] && tr[2], "Trajet : ordre ou chemin absent (" + tr.join(",") + ")");
  /* 26 nov. : une 2e commande approuvée du même élève s'ajoute à la préparation ouverte */
  const avant = await m.$$eval(".prep-i", L => L.length);
  await m.evaluate(() => { const a = MAG.find(x => x.etat === "approuve" && x.code === "12345"), c = CAT.find(x => !a.items.some(i => i.id === x.id));
    MAG.push(Object.assign({}, a, { id: "essai-2e", items: [{ id: c.id, n: c.n, nom: c.nom, q: 1, r: c.r }], t_app: new Date().toISOString() })); PREP_MAJ(); });
  await attendre(200);
  vrai(await m.$$eval(".prep-i", L => L.length) === avant + 1, "2e commande du même élève : pas ajoutée à la préparation ouverte");
  await m.evaluate(() => { MAG = MAG.filter(x => x.id !== "essai-2e"); PREP_MAJ(); }); await attendre(200);
  vrai(await m.$$eval(".prep-i.proch", L => L.length) === 1 && await m.$$eval(".prep-plan circle.pm-p:not(.fait)", L => L.length) <= 1, "Plan : seul le prochain raccord doit être montré");
  await m.click(".prep-plan svg [data-l]"); await attendre(300); vrai(!!(await m.$(".prep-face .pm-face")), "Plan : la lettre n'ouvre pas la vue de face");
  await m.click("#prFace"); await attendre(200); vrai(!(await m.$(".prep-face")), "Vue de face : « Fermer » ne ferme pas");
  /* 26 nov. : vue de face = seulement l'étagère touchée; rangée pas encore entrée = « Vue de face à venir » */
  const vf = await m.evaluate(() => [PlanMagasin.vueFace("J", [], 0), PlanMagasin.vueFace("J", [], 1), PlanMagasin.vueFace("H", [], 0)]);
  vrai(/haut/.test(vf[0]) && !/du bas/.test(vf[0]) && /du bas/.test(vf[1]) && !/du haut/.test(vf[1]), "Vue de face : les deux étagères J s'affichent au lieu d'une");
  vrai(/à venir/.test(vf[2]), "Vue de face : une rangée sans cases devrait dire « à venir »");
  vrai(await m.evaluate(() => /#F2C230/.test(PlanMagasin.vueFace("J", [], 1)) && PlanMagasin.place("J-145")), "Vue de face : les cases jaunes 143-152 (partie 5) ne sont pas jaunes ou plus placées");
  { const n = await m.$$eval("[data-k]", L => L.length); for (let i = 0; i < n; i++) { await m.evaluate(i => { const c = document.querySelectorAll("[data-k]")[i]; if (c) c.click(); }, i); await attendre(150); } }   /* 23 déc. : la liste se redessine à chaque coche */
  vrai(await m.$$eval(".pm-s.actif", L => L.length) === 0, "Plan : une rangée clignote encore après tout coché");
  await m.evaluate(() => { const b = [...document.querySelectorAll('[data-lieu="1"]')].find(x => x.offsetParent); if (b) b.click(); });   /* 23 déc. : l'écran Préparer se redessine souvent, le clic direct est plus sûr */ await attendre(600); vrai(P[0].etat === "remis", "Remis : " + P[0].etat);   /* 28 nov. : « Tout est prêt » = choix de la boîte */
  vrai(A.length === 1 && A[0].regle === 2, "Règlement pas envoyé à la confirmation « Remis » : " + JSON.stringify(A));
  vrai(!!(await m.$(".cmd.fin.repli")), "Commande remise : pas repliée au comptoir");
  await m.evaluate(() => { const f = document.querySelector(".cmd.fin .fl"); if (f) f.click(); }); await attendre(200); vrai(!(await m.$(".cmd.fin.repli")), "Flèche : ne rouvre pas la commande");
  /* refus avec commentaire (25 nov.) : deuxième panier, refusé avec motif, l'élève voit le commentaire */
  await p.evaluate(() => { const i = document.querySelector(".art img"); if (i) i.dataset.garde = "1"; });   /* 26 nov. : la photo ne doit pas être recréée (flash) */
  await p.click(".art .aj"); await attendre(200); vrai(await p.evaluate(() => !document.querySelector(".art img") || !!document.querySelector(".art img[data-garde]")), "Ajouter au panier : la photo est recréée (flash)"); await p.click("#bVoir"); await attendre(300);   /* 26 nov. : vider le panier en deux touches */
  await p.click("#pVid"); vrai(/encore/.test(await p.textContent("#pVid")), "Vider le panier : pas de confirmation"); await p.click("#pVid"); await attendre(400);
  vrai(await p.$eval("#barre", b => b.hidden) && await p.$eval("#ov", o => o.hidden), "Vider le panier : le panier n'est pas vidé");
  { const h = await p.context().newPage(); await h.goto(BASE + "magasin.html"); await h.evaluate(() => localStorage.magHeuresTest = "true");   /* 26 nov. : heures du magasin — fermé = pas d'envoi */
    await h.route(/reglages\.json/, r => r.fulfill({ body: JSON.stringify({ magasinHeures: { jours: [], plages: [["08:00", "09:00"]], fermes: [] } }), contentType: "application/json" }));
    await h.goto(BASE + "magasin.html"); await attendre(1500); vrai(/Magasin fermé/.test(await h.textContent(".mgEtat")), "Heures : l'état « fermé » n'est pas affiché");
    await h.click(".mgEtat"); await attendre(300); vrai((await h.$$(".hOv .hG td.hx")).length === 5, "Heures : toucher le bandeau n'ouvre pas l'horaire de la semaine"); await h.click(".hOv [data-hf]"); await attendre(200);
    await h.click(".art .aj"); await attendre(200); await h.click("#bVoir"); await attendre(300);
    vrai(await h.$eval("#pEnv", b => b.disabled && /fermé/.test(b.textContent)) && !!(await h.$(".fermeN")), "Heures : le panier part même quand le magasin est fermé");
    if (process.env.CAPTURES) await h.screenshot({ path: process.env.CAPTURES + "/ferme.png" }); { const e = await h.evaluate(() => { HEURES = HEURES_DEF; return [etatMag(new Date(2026, 10, 26, 11, 45)), etatMag(new Date(2026, 10, 26, 9, 32)), etatMag(new Date(2026, 10, 26, 12, 10)), etatMag(new Date(2026, 10, 27, 17, 0)), etatMag(new Date(2026, 10, 26, 9, 25))].map(etatTxt); });
      vrai(/ferme bientôt.*11 h 50.*5 min/.test(e[0]) && /^Magasin ouvert · ferme à 9 h 30/.test(e[4]) && /fermé · ouvre à 9 h 35/.test(e[1]) && /· ouvre à 13 h 00/.test(e[2]) && /· ouvre lundi à 8 h 30/.test(e[3]), "Heures : états faux : " + e.join(" | ")); }
      { const f = await h.evaluate(() => [etatMag(new Date(2026, 10, 23, 9, 40)), etatMag(new Date(2026, 10, 23, 9, 25)), etatMag(new Date(2026, 10, 24, 10, 0)), etatMag(new Date(2026, 10, 27, 11, 35))].map(etatTxt));   /* 27 nov. : fermetures fixes (photo) */
        const jf = await h.evaluate(() => { HEURES = JSON.parse(JSON.stringify(HEURES_DEF)); const d = new Date(); d.setDate(d.getDate() + 8); const sem = k => sansEcole(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + k)); while (d.getDay() === 0 || d.getDay() === 6 || sansEcole(d) || sem(0) || sem(4)) d.setDate(d.getDate() + 1);   /* 5 déc. : date future (le 3 déc. fixe était passé) */
          const iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), txt = d.toLocaleDateString("fr-CA", { day:"numeric", month:"long" });
          HEURES.fermes = [iso]; HSEM = 0; voirHoraire(); const L = []; for (let i = 0; i < 6; i++) { if ((document.querySelector(".hAv")?.textContent || "").includes(txt)) return document.querySelectorAll(".hG th.jf").length; voirHoraire(1); } return -1; });   /* jour fermé d'avance */
        vrai(jf === 1, "Horaire de la semaine : le jour fermé d'avance n'est pas montré (" + jf + ")"); await h.evaluate(() => document.querySelector(".hOv")?.remove());
        vrai(/fermé · ouvre à 10 h 15/.test(f[0]) && /ferme bientôt · à 9 h 30/.test(f[1]) && /fermé · ouvre à 11 h 30/.test(f[2]) && /^Magasin ouvert · ferme à 11 h 50/.test(f[3]), "Heures : fermetures de la semaine fausses : " + f.join(" | ")); }
      /* 23 déc. : fermé au temps des fêtes (23 déc.–5 janv.) et les jours sans école publiés par l'horaire (congés, pédagogiques) */
      { const g = await h.evaluate(() => { HEURES = HEURES_DEF; MAG_SC = new Set(["2026-11-20"]); const r = [etatMag(new Date(2026, 11, 28, 9, 0)), etatMag(new Date(2026, 11, 22, 9, 0)), etatMag(new Date(2027, 0, 6, 9, 0)), etatMag(new Date(2026, 10, 20, 9, 0)), etatMag(new Date(2026, 10, 19, 17, 0))].map(etatTxt); MAG_SC = new Set(); return r; });
        vrai(/fermé · ouvre le mercredi 6 janvier à 8 h 30/.test(g[0]) && /^Magasin ouvert/.test(g[1]) && /^Magasin ouvert/.test(g[2]) && /fermé · ouvre lundi à 8 h 30/.test(g[3]) && /fermé · ouvre lundi à 8 h 30/.test(g[4]), "Magasin fermé aux fêtes, congés et pédagogiques : " + g.join(" | ")); }
    await h.evaluate(() => localStorage.removeItem("magHeuresTest")); await h.close(); }
  await p.click(".art .aj"); await attendre(200); await p.click("#bVoir"); await attendre(300); await p.click("#pEnv"); await attendre(1200);
  await q.reload(); await attendre(1500);
  vrai(/Sans carte étudiante/.test(await q.textContent(".avisMag")), "L'enseignant ne voit pas l'avis du magasinier");
  vrai(!!(await q.$(".mgEtat")), "Enseignant : pas de bandeau ouvert / fermé du magasin");   /* 26 nov. */
  vrai(!!(await q.$(".instZ .inst")), "Enseignant : pas de carte « Installe Commandes »");   /* 27 nov. */
  if (process.env.CAPTURES) await q.screenshot({ path: process.env.CAPTURES + "/prof-inst.png" });
  vrai(await q.$eval(".avisMag .avm", e => e.getBoundingClientRect().width > 250 && getComputedStyle(e).borderRadius === "0px"), "Avis du magasinier : la ligne est écrasée (style d'avatar)");   /* 26 nov., capture de Jeremy */
  if (process.env.CAPTURES) await q.screenshot({ path: process.env.CAPTURES + "/prof-avis.png" });
  vrai(!!(await q.$(".cmd td.vg img, .cmd td.vg svg, .cmd td.vg .vig")), "Enseignant : pas de photo dans la commande à approuver");   /* 26 nov. */
  await q.click("[data-vu]"); await attendre(900); vrai(!(await q.$(".avisMag")) && A.length === 1, "« Vu » : l'avis reste affiché ou est effacé");
  await q.click("[data-non]"); await attendre(200);
  await q.click("[data-env]"); await attendre(300); vrai(P[1].etat === "attente", "Refus envoyé sans commentaire");
  await q.click(".refus .vite .btn"); if (process.env.CAPTURES) await q.screenshot({ path: process.env.CAPTURES + "/prof-refus.png" }); await q.click("[data-env]"); await attendre(1000);
  vrai(P[1].etat === "refuse" && /diamètre/.test(P[1].motif || ""), "Refus : " + P[1].etat + " " + P[1].motif);
  await p.reload(); await attendre(1500); const sv = await p.evaluate(() => document.body.innerText);
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/eleve-suivi.png" });
  vrai(/Refusé/.test(sv) && /Mauvais diamètre/.test(sv), "L'élève ne voit pas le refus et le commentaire");
  await p.$eval("details.mesP", d => d.open = true); await p.click("[data-cor]"); await attendre(400);   /* 26 nov. : corriger un panier refusé */
  vrai(/Mauvais diamètre/.test(await p.textContent(".corrige")) && (await p.$$("#pL .art")).length > 0, "Corriger : le panier refusé ne revient pas avec le commentaire"); await p.click("#pF"); await attendre(200);
  /* poste de commande partagé (iPad) : après l'envoi, l'écran se vide pour l'élève suivant */
  const c4 = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: "block" }); await mock(c4);
  const po = await c4.newPage(); po.on("pageerror", e => errs.push(e.message)); await po.goto(BASE + "magasin.html?poste=1&e=jeremy.raymond"); await attendre(800);
  await po.fill("#cCode", "MP-12345-K7Q9X2"); await po.keyboard.press("Enter"); await attendre(1200);
  await po.click(".art .aj"); await po.click("#bVoir", { force: true }); await attendre(300); await po.click("#pEnv"); await attendre(5200);
  vrai(!(await po.$("#cCode")) && /Essai/.test(await po.textContent("#tQui")), "iPad du coffre : l'élève doit rester connecté après l'envoi (vidé seulement après 2 min sans toucher)");
  vrai(!errs.length, errs.join(" | "));
  await c1.close(); await c2.close(); await c3.close(); await c4.close();
});

/* 30 nov. (Jeremy : « efface la page ») : page « Numéros des élèves » retirée du Portail et du site */
test("Portail : plus de page ni de bouton « Numéros des élèves »", async b => {
  const p = await b.newPage(); await p.goto(BASE + "magasin.html?mode=prof"); await attendre(1200);
  const t = await p.evaluate(() => document.body.innerText); const src = await p.evaluate(async () => (await (await fetch("magasin.html", { cache: "no-store" })).text()));
  await p.close(); if (/Numéros des élèves/.test(t) || /codesEleves|mode === "codes"/.test(src)) throw new Error("encore là");
  return "retirée";
});
test("Étiquettes : code QR avec logo lisible (Avery 5160 et Accès étudiant, PDF)", async b => {
  const fs = require("fs"), cp = require("child_process"), os = require("os"), T = fs.mkdtempSync(os.tmpdir() + "/etq-");
  const ctx = await b.newContext({ serviceWorkers: "block", acceptDownloads: true }), errs = [];
  await ctx.route(/supabase\.co/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "passeport.html"); await attendre(1200);
  const attendu = BASE + "carte.html#c=MP-41000-K7Q9X2&g=2608%20EGI&p=Alexandrine";
  let cv = true; try { cp.execFileSync("python3", ["-I", "-c", "import cv2"], { stdio: "pipe" }); cp.execFileSync("pdftoppm", ["-v"], { stdio: "pipe" }); } catch (e) { cv = false; }
  for (const [fmt, n, w, h] of [["5160", 3, 2.625, 1], ["carte", 2, 3.25, 2]]) {
    await p.evaluate(f => { D.el = { a: { p: "Alexandrine Tremblay-Gagnon", c: "41000", k: "K7Q9X2", g: "2608 EGI" }, b: { p: "Zoé", c: "41001", k: "B2C3D4", g: "2608 EGI" }, c: { p: "Sam", c: "41002", g: "2608 EGI" } }; GRP = "2608 EGI"; localStorage.setItem("passEtqFormat", f); dlgCodes(); }, fmt);
    await attendre(300); if (fmt === "carte") vrai(await p.evaluate(() => document.querySelector("#bx [name=fmt]").value === "carte"), "Accès étudiant : pas le premier format");
    await p.evaluate(f => { document.querySelector(`#bx [name=fmt][value="${f}"]`).checked = true; }, fmt);   /* garde enseignant par-dessus : clic par script */
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.evaluate(() => document.querySelector("#aOk").click())]);
    const pdf = T + "/" + fmt + ".pdf"; await dl.saveAs(pdf);
    /* dimensions : rien ne dépasse l'étiquette (texte, logo, code QR) */
    await p.emulateMedia({ media: "print" }); const deb = await p.evaluate(() => [...document.querySelectorAll("#qrs .ce2, #qrs .ce4")].map(c => { const r = c.getBoundingClientRect(); return { w: r.width / 96, h: r.height / 96, hors: [...c.querySelectorAll("img:not(.tc), b, small, span, i")].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.right > r.right + .5 || q.bottom > r.bottom + .5 || q.left < r.left - .5); }).map(x => x.className || x.tagName).concat((() => { const q = c.querySelector("img.q"), Q = q && q.getBoundingClientRect(), out = [], w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n;   /* le PDF dessine chaque mot, même caché par « … » */
      while ((n = w.nextNode())) { const re = /\S+/g; let m; while ((m = re.exec(n.nodeValue))) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const b = rg.getBoundingClientRect(); if (!b.width) continue;
        if (b.right > r.right + .5 || b.bottom > r.bottom + .5 || (Q && b.right > Q.left && b.left < Q.right && b.bottom > Q.top && b.top < Q.bottom)) out.push(m[0]); } } return out; })()) }; })); await p.emulateMedia({ media: "screen" });
    vrai(deb.length === 3 && deb.every(d => Math.abs(d.w - w) < .01 && Math.abs(d.h - h) < .01), fmt + " : dimensions inexactes " + JSON.stringify(deb));
    vrai(deb.every(d => !d.hors.length), fmt + " : déborde de l'étiquette " + JSON.stringify(deb));
    vrai(await p.evaluate(() => document.querySelectorAll("#qrs img.q").length === 2), fmt + " : il faut un code QR par élève qui a une carte (2)");
    if (!cv) { console.log("     (" + fmt + " : lecture du code QR non vérifiée : python3 + cv2 ou pdftoppm absent)"); continue; }
    cp.execFileSync("pdftoppm", ["-r", "300", "-png", "-f", "1", "-l", "1", pdf, T + "/" + fmt]);
    const png = fs.readdirSync(T).filter(f => f.startsWith(fmt + "-") && f.endsWith(".png")).map(f => T + "/" + f)[0];
    if (process.env.CAPTURES) fs.copyFileSync(png, process.env.CAPTURES + "/etiquettes-" + fmt + ".png");
    const lu = cp.execFileSync("python3", ["-I", "-c", "import cv2,sys,json\nim=cv2.imread(sys.argv[1])\nL=set()\nfor D in [cv2.QRCodeDetector()]+([cv2.QRCodeDetectorAruco()] if hasattr(cv2,'QRCodeDetectorAruco') else []):\n  ok,t,_,_=D.detectAndDecodeMulti(im)\n  L|=set(x for x in (t if ok else []) if x)\nprint(json.dumps(sorted(L)))", png]).toString().trim();
    const L = JSON.parse(lu);
    vrai(L.includes(attendu) && L.some(x => /MP-41001-B2C3D4/.test(x)), fmt + " : code QR illisible ou mauvais contenu (" + lu + ")");
  }
  vrai(!errs.length, "Étiquettes : erreurs " + errs.join(" | ")); await ctx.close();
});
test("Registre : les codes des élèves ne sont publiés qu'après la synchronisation du coffre, jamais vides, avec les prénoms chiffrés", async b => {   /* 27 nov. : « Code inconnu » au magasin */
  const ctx = await b.newContext({ serviceWorkers: "block" }), W = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; if (f === "coffre_ecrire") W.push(JSON.parse(JSON.parse(r.request().postData()).p_data));
    r.fulfill({ body: f === "coffre_ecrire" ? "true" : "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); await p.goto(BASE + "passeport.html"); await attendre(1200);
  await p.evaluate(() => { window.__moi = "jeremy.raymond"; window.__syncOk = false; localStorage.removeItem("passGrpPub"); D.el = {}; });
  await p.evaluate(() => publierGrp()); await attendre(400);
  vrai(!W.length, "Registre : publié avant la synchronisation du coffre");
  await p.evaluate(() => { window.__syncOk = true; return publierGrp(); }); await attendre(400);
  vrai(!W.length, "Registre : un registre vide a été publié (efface les codes des élèves)");
  await p.evaluate(() => { D.el = { a: { p: "Alex Tremblay", c: "12345", k: "K7Q9X2", g: "2608 EGI" } }; D.grp = { "2608 EGI": {} }; return publierGrp(); }); await attendre(600);
  vrai(W.length === 1 && W[0].codes && (W[0].codes["2608 EGI"] || []).includes("12345"), "Registre : le code de l'élève n'est pas publié (" + JSON.stringify(W) + ")");
  vrai(W[0].noms && W[0].noms["12345"], "Registre : le prénom chiffré (noms) n'est pas publié");
  await ctx.close();
});
test("Registre automatique : la liste des codes se republie seule depuis le coffre, en gardant partages et suivi", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ serviceWorkers: "block" }), W = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "coffre_lire") o = [{ data: JSON.stringify({ grp: ["2608 EGI"], part: { "2608 EGI": ["michel.beauchesne"] }, codes: { "2608 EGI": ["11111"] }, suivi: ["x"] }) }];
    if (f === "coffre_ecrire") { W.push(JSON.parse(r.request().postData())); o = true; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await ctx.newPage(); await p.goto(BASE + "confidentialite.html"); await attendre(500);
  await p.evaluate(() => { const D = { el: { a: { p: "Alex Tremblay", c: "11111", k: "AAAA11", g: "2608 EGI" }, b: { p: "Zoé", c: "22222", k: "BBBB22", g: "2608 EGI" }, z: { p: "Vieux", c: "33333", g: "2608 EGI", x: 1 } }, grp: {} };
    window.COFFRE = { session: async () => ({ id: "jeremy.raymond" }), recevoir: async () => ({ t: 1, v: { passeportOutils: JSON.stringify(D), passPartageJeton: "jet" } }) }; });
  await p.addScriptTag({ url: BASE + "js/registre-auto.js?v=2" });
  const r1 = await p.evaluate(() => REGISTRE_AUTO.maj(true));
  vrai(r1 === "publié" && W.length === 1, "Registre automatique : rien publié (" + r1 + ")");
  const d = JSON.parse(W[0].p_data);
  vrai(JSON.stringify(d.codes["2608 EGI"].sort()) === '["11111","22222"]', "Registre automatique : codes faux " + JSON.stringify(d.codes));
  vrai(d.part["2608 EGI"][0] === "michel.beauchesne" && d.suivi[0] === "x" && W[0].p_jeton === "jet" && d.noms["22222"], "Registre automatique : partages, suivi, jeton ou prénoms perdus");
  await p.evaluate(() => { window.COFFRE.recevoir = async () => ({ t: 1, v: { passeportOutils: JSON.stringify({ el: {} }), passPartageJeton: "jet" } }); });
  const r2 = await p.evaluate(() => REGISTRE_AUTO.maj(true));
  vrai(r2 === "vide" && W.length === 1, "Registre automatique : un registre vide a été publié");
  await ctx.close();
});
test("Magasin (iPhone) : après « Changer d'élève », la case du code n'est pas placée d'avance (le clavier d'iOS s'ouvre au toucher)", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magEleve", JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608 EGI", profs: [], prenom: "Alex" })); });
  await ctx.route(/supabase\.co/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html"); await attendre(1500);
  await p.click("#tSortir"); await attendre(500);
  vrai(!!(await p.$("#cCode")), "Changer d'élève : la case du code n'apparaît pas");
  vrai(await p.evaluate(() => document.activeElement.id !== "cCode"), "Changer d'élève (tactile) : la case est placée d'avance par la page (clavier iOS bloqué)");
  await ctx.close();
});
test("Magasin : sans carte, l'élève entre sans écrire son prénom; l'enseignant approuve avec le prénom de son dossier", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, serviceWorkers: "block" }), DEC = [], errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
    if (f === "coffre_lire") o = [{ data: JSON.stringify({ grp: ["2606PLC1"], codes: { "2606PLC1": ["59564"] } }) }];
    else if (f === "panier_prof_lire") o = [{ id: "c1", etat: "attente", t: new Date().toISOString(), ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", prenom: null, items: [{ n: "X", nom: "Coude", q: 1 }] }];
    else if (f === "panier_decider") { DEC.push(a); o = true; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); });
  const e = await ctx.newPage(); e.on("pageerror", x => errs.push(x.message)); await e.goto(BASE + "magasin.html"); await attendre(1200);
  /* 27 nov. (Loi 25) : le code seul ne suffit plus; sur son cellulaire, l'élève entre avec son code si sa carte est dans « Ma carte » */
  await e.fill("#cCode", "59564"); await attendre(1500);
  vrai(!(await e.evaluate(() => localStorage.getItem("magEleve") && JSON.parse(localStorage.getItem("magEleve")))) && /Mon accès/.test(await e.textContent("#cErr")), "Le code seul ouvre encore le magasin");
  await e.evaluate(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-59564-ABCD12", g: "", p: "", t: 1 }))); await e.reload(); await attendre(2500);   /* « Ma carte » sur ce cellulaire : entrée directe */
  vrai(/59564/.test(await e.textContent("#tQui")), "Sans carte : l'élève n'entre pas (prénom encore demandé ?) " + (await e.textContent("#app")).slice(0, 120));
  vrai(await e.evaluate(() => JSON.parse(localStorage.getItem("magEleve")).cle === "ABCD12"), "La clé de « Ma carte » n'est pas reprise");
  await e.evaluate(() => { localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("j")); localStorage.setItem("passeportOutils", JSON.stringify({ el: { a: { p: "Alex Tremblay", c: "59564", g: "2606PLC1" } } })); });
  const q = await ctx.newPage(); q.on("pageerror", x => errs.push(x.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(1800);
  const tx = await q.textContent("#app");
  vrai(/Alex/.test(tx) && !/Tremblay/.test(tx), "Page Commandes : le prénom du dossier n'est pas affiché (ou le nom de famille l'est)");
  await q.click("[data-ok]"); await attendre(1000);
  vrai(DEC.length === 1 && DEC[0].p_prenom === null, "Approbation : un prénom part en clair alors qu'il n'y a pas de compte du comptoir (" + JSON.stringify(DEC) + ")");
  /* 27 nov. (Loi 25) : avec le compte « comptoir.magasin », le prénom part CHIFFRÉ, et le comptoir connecté à ce compte le relit */
  const kp = await q.evaluate(async () => { const EC = { name:"ECDH", namedCurve:"P-256" }, k = await crypto.subtle.generateKey(EC, true, ["deriveBits"]); const j = await crypto.subtle.exportKey("jwk", k.publicKey);
    COMPTES["comptoir.magasin"] = { nom:"Comptoir", pub:{ kty:"EC", crv:"P-256", x:j.x, y:j.y } }; const env = await pourComptoir("Alex Tremblay");
    SESS_C = { id:"comptoir.magasin", priv:k.privateKey }; const L = [{ prenom:env }]; await prenomsComptoir(L); return [env, L[0].prenom]; });
  vrai(/^E[A-Za-z0-9+/=]{60,}$/.test(kp[0]) && !/Alex/.test(kp[0]) && kp[1] === "Alex", "Comptoir : prénom mal chiffré ou mal relu (" + kp.join(" | ") + ")");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Récupérer mes groupes : les élèves effacés aujourd'hui reviennent à partir de la copie d'un autre appareil", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ serviceWorkers: "block" }), errs = [];
  await ctx.route(/coffre\.js/, r => r.fulfill({ contentType: "application/javascript", body: `window.__ENV = null; const t0 = Date.now() - 3600e3;
    const C = { el: { a: { x: 1, t: t0, g: "2606PLC1", p: "" }, b: { x: 1, t: t0, g: "2508PLC1", p: "" }, v: { x: 1, t: Date.now() - 5 * 86400e3, g: "VIEUX", p: "" }, c: { p: "Zoé", c: "33333", g: "2608PLC1", t: 1 } },
      val: { "a|o1": { d: 0, t: t0 } }, grp: { "2606PLC1": { x: 1, t: t0 }, "2508PLC1": { x: 1, t: t0 } } };
    window.COFFRE = { session: async () => ({ id: "jeremy.raymond" }), recevoir: async () => ({ t: 1, v: { passeportOutils: JSON.stringify(C), passPartageJeton: "j" } }), envoyer: async (so, o) => { window.__ENV = o; } };` }));
  await ctx.addInitScript(() => { localStorage.setItem("passeportOutils", JSON.stringify({ el: { a: { p: "Alex Tremblay", c: "59564", k: "AAAA11", g: "2606PLC1", t: 5 }, b: { p: "Léa", c: "44444", g: "2508PLC1", t: 5 }, v: { p: "Vieux", c: "11111", g: "VIEUX", t: 5 } },
    val: { "a|o1": { d: 123, s: "sig", t: 5 } }, grp: { "2606PLC1": { t: 1 }, "2508PLC1": { t: 1 } } })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "recuperer.html"); await attendre(800);
  const t = await p.textContent("#z");
  vrai(/2 élèves/.test(t) && /2606PLC1/.test(t) && /2508PLC1/.test(t) && !/VIEUX/.test(t), "Récupérer : mauvais aperçu (" + t + ")");
  await p.click("#go"); await attendre(600);
  const D = JSON.parse(await p.evaluate(() => window.__ENV.v.passeportOutils));
  vrai(!D.el.a.x && D.el.a.c === "59564" && D.el.a.t > 1e12 && !D.el.b.x && D.el.v.x && D.val["a|o1"].d === 123 && !D.grp["2606PLC1"].x && D.el.c.c === "33333", "Récupérer : élèves, signatures ou groupes mal remis " + JSON.stringify(D));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : le trajet du magasinier fait une rangée au complet avant la suivante", async b => {   /* 27 nov. */
  const p = await (await b.newContext({ serviceWorkers: "block" })).newPage(); await p.goto(BASE + "magasin.html"); await attendre(2500);
  const o = await p.evaluate(async () => { if (!CAT.length) await chargerCatalogue(); const parL = {}; CAT.forEach(a => { if (a.r) (parL[PlanMagasin.lettre(a.r)] = parL[PlanMagasin.lettre(a.r)] || []).push(a.r); });
    const L = Object.keys(parL).filter(Boolean).slice(0, 5), rs = []; for (let k = 0; k < 3; k++) L.forEach(l => parL[l][k * 5] && rs.push(parL[l][k * 5]));
    return PlanMagasin.ordre(rs).map(i => PlanMagasin.lettre(rs[i])); });
  const changements = o.filter((l, k) => k && o[k - 1] !== l).length;
  vrai(o.length > 6 && changements === new Set(o).size - 1, "Trajet : on revient dans une rangée déjà faite (" + o.join(" ") + ")");
  await p.context().close();
});
test("Défi+ : le tricheur peut masquer sa bulle (bonne réponse), et elle reste masquée à la question suivante", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "quiz.html"); await attendre(1200);
  const pose = i => p.evaluate(i => { let b = document.getElementById("jBx"); if (!b) b = document.createElement("div"); b.id = "jBx"; document.body.prepend(b); b.hidden = false; b.style.cssText = "display:block;position:fixed;top:0;left:0;right:0;z-index:9999;background:#fff";
    b.innerHTML = '<button data-c="0">A</button><button data-c="1">B</button>'; window.__trich = { i, txt: "Coude 90°", bon: 1 }; trichAppliquer(i); }, i);
  await pose(1); vrai(await p.isVisible(".trichB .trichT"), "Tricheur : la bulle n'apparaît pas");
  await p.evaluate(() => document.querySelector(".trichM").click()); await attendre(150);
  vrai(!(await p.isVisible(".trichB .trichT")) && /•••/.test(await p.textContent(".trichM")), "Tricheur : la bulle ne se masque pas");
  await pose(2); vrai(!(await p.isVisible(".trichB .trichT")), "Tricheur : la bulle réapparaît à la question suivante");
  await p.evaluate(() => document.querySelector(".trichM").click()); await attendre(150); vrai(await p.isVisible(".trichB .trichT"), "Tricheur : impossible de revoir la bulle");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : l'élève voit seulement sa dernière commande", async b => {   /* 27 nov.; 30 nov. (Jeremy) : la dernière seulement */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1];
    r.fulfill({ body: JSON.stringify(f === "panier_etat" ? { etat: "remis" } : null), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magHeuresTest", "false");
    localStorage.setItem("magEleve", JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2606PLC1", profs: [], prenom: "Alex" }));
    localStorage.setItem("magEnvois", JSON.stringify([1, 2, 3, 4, 5, 6].map(k => ({ id: "c" + k, t: Date.now() - k * 6e4, code: "12345", n: k, items: k === 1 ? [{ id: "m1850", q: 3 }] : [] })))); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html"); await attendre(2500);
  const n = await p.evaluate(() => (document.querySelector("#mesEnvois .mesP summary b") ? document.querySelectorAll("#mesEnvois [data-ann], #mesEnvois .suivi, #mesEnvois .env").length : -1));
  const ids = await p.evaluate(() => [...document.querySelectorAll("#mesEnvois [data-sid], #mesEnvois [data-id]")].map(x => x.dataset.sid || x.dataset.id));
  const txt = await p.textContent("#mesEnvois");
  vrai(/3 ×/.test(txt) && /Té acier/.test(txt) && (await p.$$("#mesEnvois .mesR li")).length === 1 && !!(await p.$("#mesEnvois .mesR .ph")), "Mes paniers : les raccords (photo, quantité, nom) de la dernière commande ne sont pas listés");   /* 30 nov. */
  vrai(/1 remis/.test(txt) && !/[2-9] remis/.test(txt), "Mes paniers : plus d'une commande affichée (" + txt.slice(0, 120) + ")");
  await ctx.close();
});
test("Magasin : « Les plus commandés » en haut du catalogue (panier_stats, 60 jours, cache 6 h), disparaît à la recherche; repli sans erreur", async b => {   /* 28 nov. */
  const CATJ = JSON.parse(require("fs").readFileSync("magasin-catalogue.json", "utf8")).raccords, parN = {}; CATJ.forEach(a => { if (!parN[a.n]) parN[a.n] = a; });
  const choix = Object.values(parN).filter((a, k) => k % 97 === 3).slice(0, 10), mk = async (stat, envois) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), A = []; ctx.errs = []; ctx.appels = A;
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; A.push([f, JSON.parse(r.request().postData() || "{}")]);
      if (f === "panier_stats" && stat === 500) return r.fulfill({ status: 500, body: "{}", headers: { "access-control-allow-origin": "*" } });
      r.fulfill({ body: JSON.stringify(f === "panier_stats" ? stat : null), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    await ctx.addInitScript(e => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magHeuresTest", "false");
      localStorage.setItem("magEleve", JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2606PLC1", profs: [], prenom: "Alex" })); if (e) localStorage.setItem("magEnvois", JSON.stringify(e)); }, envois || null);
    const p = await ctx.newPage(); p.on("pageerror", x => ctx.errs.push(x.message)); await p.goto(BASE + "magasin.html"); await attendre(2500); return p; };
  const p = await mk(choix.map((a, k) => ({ n: a.n, nom: a.nom, q: 100 - k, fois: 5 }))), ctx = p.context();
  const ids = await p.$$eval("#popZ .art", L => L.map(x => x.dataset.id)), rangs = await p.$$eval("#popZ .rang", L => L.map(x => x.textContent));
  vrai(/Les plus commandés/.test(await p.textContent("#popZ")) && ids.join() === choix.map(a => a.id).join() && rangs.join() === "1,2,3,4,5,6,7,8,9,10", "Plus commandés : section absente ou mauvais ordre (" + ids.join() + ")");
  const st = ctx.appels.find(x => x[0] === "panier_stats"), j = Math.round((Date.now() - new Date(st[1].p_depuis)) / 864e5);
  vrai(j >= 59 && j <= 61 && Object.keys(st[1]).join() === "p_depuis", "Plus commandés : période différente de 60 jours (" + JSON.stringify(st[1]) + ")");
  vrai(!(await p.$$eval("#liste .art", (L, s) => L.filter(x => s.includes(x.dataset.id)).length, ids)), "Plus commandés : un raccord est aussi répété dans le catalogue en dessous");
  await p.click("#popZ .art .aj"); await attendre(400); vrai(await p.evaluate(id => PANIER[id] === 1, ids[0]) && /1/.test(await p.textContent("#popZ .art .qte")), "Plus commandés : « Ajouter » ne met pas le raccord au panier");
  await p.fill("#fQ", "coude"); await attendre(400); vrai(!(await p.$("#popZ .art")), "Plus commandés : la section reste pendant la recherche");
  await p.fill("#fQ", ""); await attendre(400); vrai((await p.$$("#popZ .art")).length === 10, "Plus commandés : la section ne revient pas quand la recherche est vidée");
  await p.reload(); await attendre(2000); vrai(ctx.appels.filter(x => x[0] === "panier_stats").length === 1 && (await p.$$("#popZ .art")).length === 10, "Plus commandés : panier_stats rappelé malgré le cache de 6 h");
  vrai(!ctx.errs.length, "Erreurs : " + ctx.errs.join(" | ")); await ctx.close();
  /* repli : panier_stats en erreur -> paniers envoyés de cet élève (le plus demandé d'abord); sans historique : pas de section, pas d'erreur */
  const h = choix.slice(0, 3), q = await mk(500, [{ id: "c1", t: Date.now(), code: "12345", n: 6, items: [{ id: h[0].id, q: 1 }, { id: h[1].id, q: 5 }] }, { id: "c2", t: Date.now(), code: "12345", n: 2, items: [{ id: h[2].id, q: 2 }] }]);
  vrai((await q.$$eval("#popZ .art", L => L.map(x => x.dataset.id))).join() === [h[1].id, h[2].id, h[0].id].join(), "Repli : les paniers de l'élève ne donnent pas la section (ou mauvais ordre)");
  vrai(!q.context().errs.length, "Erreurs (repli) : " + q.context().errs.join(" | ")); await q.context().close();
  const v = await mk(500); vrai(!(await v.$("#popZ .art")) && (await v.$$("#liste .art")).length > 10 && !(await v.$(".toast")), "Repli : erreur visible ou catalogue absent quand panier_stats échoue");
  vrai(!v.context().errs.length, "Erreurs (sans historique) : " + v.context().errs.join(" | ")); await v.context().close();
});
/* 1er déc. 16 h 50 (Jeremy : « j'aimerais que son ordi serve juste au son ») : magasin.html?mode=magasin&son = haut-parleur */
test("Tableau blanc : calculatrice en pieds-pouces en un clic (5' 3 1/2\" + 2' 9 3/4\" = 8' 1 1/4\")", async b => {   /* 2 déc. (Jeremy) */
  const p = await page(b, { serviceWorkers: "block" }); await p.goto(BASE + "index.html"); await attendre(2000);
  await p.evaluate(() => { const c = document.getElementById("wbCalc"); c.hidden = false; c.querySelector("[data-imp]").click(); });
  for (const k of ["5", "'", "3", "1/2", "+", "2", "'", "9", " ", "3", "/", "4", "="]) await p.evaluate(k => [...document.querySelectorAll("#wbCalc .ck.imp [data-i]")].find(x => x.dataset.i === k).click(), k);
  const r = await p.evaluate(() => [document.querySelector("#wbCalc .cres").textContent, getComputedStyle(document.querySelector("#wbCalc .ck.nrm")).display, localStorage.calcImp]);
  vrai(r[0] === "8' 1 1/4\"" && r[1] === "none" && r[2] === "1", "Calculatrice pieds-pouces : " + JSON.stringify(r));
  await p.evaluate(() => document.querySelector("#wbCalc [data-imp]").click()); vrai(await p.evaluate(() => getComputedStyle(document.querySelector("#wbCalc .ck.nrm")).display !== "none"), "Calculatrice : retour au mode normal impossible");
  await p.close();
});

test("Comptoir : statistiques du magasin (totaux, temps de traitement, raccords; aucun élève)", async b => {   /* 2 déc. */
  const p = await page(b, { serviceWorkers: "block" }); let arg = null;
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; if (f === "magasin_stats_c") arg = JSON.parse(r.request().postData());
    r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: f === "magasin_stats_c" ? JSON.stringify({ ok: true, acceptes: 86, raccords: 325, refuses: 2, delais: { prep_med: 1.8, total_med: 4.2, approb_med: 0.5, prep_sous10: 76, n: 85 }, par_jour: [{ d: "2026-12-01", n: 17, prep: 3.2 }], par_heure: { 14: 20 }, par_jsem: { 1: 20 }, par_groupe: { "2608PLC1": 17 }, top: [{ nom: "Coude 90° cuivre 1/2 po", q: 21, n: 11 }] }) : "[]" }); });
  await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(1200); await p.evaluate(() => statsMagasin("c")); await attendre(900);
  const t = await p.textContent("#ov");
  vrai(/86\s*commandes/.test(t) && /325\s*raccords/.test(t) && /2 min\s*préparation/.test(t) && /76 %/.test(t) && /Coude 90° cuivre/.test(t) && arg && arg.p_jours === 0, "Statistiques : " + t.slice(0, 300));
  /* 8 déc. (Jeremy : « les statistiques de la journée en cours ») : le comptoir s'ouvre sur « Aujourd'hui » (p_jours 0), commandes par heure;
     tant que outils/magasin-stats-jour.sql n'est pas exécuté (pas de auj:true), la page dit « Dernières 24 heures » */
  vrai(await p.locator('#ov [data-j="0"].on').count() === 1 && /Commandes par heure/.test(t) && !/Commandes par jour/.test(t) && /Dernières 24 heures/.test(t), "Aujourd'hui : " + t.slice(0, 200));
  await p.click('#ov [data-j="7"]'); await attendre(600); vrai(arg.p_jours === 7, "Statistiques : la période ne change pas");
  await p.close();
});

test("Comptoir : le son démarre seul si le navigateur le permet; sinon un toucher n'importe où l'active", async b => {   /* 2 déc. (Jeremy) */
  const p = await page(b, { serviceWorkers: "block" }); await p.goto(BASE + "magasin.html?mode=magasin&son"); await attendre(2200);
  const a = await p.evaluate(() => [SON ? SON.state : "?", !!document.getElementById("sonOff")]);
  vrai(a[0] === "running" ? !a[1] : a[1], "Son : pastille incohérente " + JSON.stringify(a));
  if (a[1]) { await p.mouse.click(30, 300); await attendre(500); const c = await p.evaluate(() => [SON.state, !!document.getElementById("sonOff")]); vrai(c[0] === "running" && !c[1], "Son : un toucher ailleurs ne l'active pas " + JSON.stringify(c)); }
  await p.close();
});

test("Comptoir : mode haut-parleur (son seulement, sans voyant ni bandeau)", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), errs = []; let n = 1;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", items: [{ id: "x1", nom: "Coude", q: 4 }] }]
      .concat(n > 1 ? [{ id: "c2", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", items: [{ id: "x1", nom: "Coude", q: 1 }] }] : []);
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1"); window.__bips = 0; });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin&son"); await attendre(2500);
  vrai(!!(await p.$(".hp")) && !(await p.$("#mC")), "Haut-parleur : la page du comptoir s'affiche au lieu du haut-parleur");
  await p.evaluate(() => { const v = bipFort; bipFort = () => { window.__bips++; }; });
  n = 2; await p.evaluate(() => charger()); await attendre(700);
  vrai(await p.evaluate(() => window.__bips) === 1, "Haut-parleur : pas de son pour la nouvelle commande");
  vrai(!(await p.$("#gyro.on")) && !(await p.$("#mgBan.on")), "Haut-parleur : voyant ou bandeau affiché");
  vrai(/1 commande/.test(await p.textContent("#hpEt")), "Haut-parleur : compteur " + await p.textContent("#hpEt"));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Comptoir : gyrophare par relais USB, allumé tant qu'une commande n'est pas complétée (Web Serial)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), errs = []; let n = 1;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: n > 2 ? "remis" : "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", items: [{ id: "x1", nom: "Coude", q: 4 }] }]
      .concat(n > 1 ? [{ id: "c2", etat: n > 2 ? "remis" : "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", items: [{ id: "x1", nom: "Coude", q: 1 }] }] : []);
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1");
    window.__env = []; const port = { readable: null, writable: null, async open(o){ window.__baud = o.baudRate; window.__ouv = (window.__ouv || 0) + 1; this.readable = {}; this.writable = { getWriter(){ return { async write(u){ if (window.__casse) { window.__casse = false; throw new Error("perdu"); } window.__env.push([...u].map(x => x.toString(16)).join(" ")); }, releaseLock(){} }; } }; }, async close(){ this.readable = null; this.writable = null; } };
    window.__port = port; Object.defineProperty(navigator, "serial", { value: Object.assign(new EventTarget(), { async getPorts(){ return window.__ports || []; }, async requestPort(){ window.__ports = [port]; return port; } }) }); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin&son"); await attendre(2500);
  await p.evaluate(() => { bipFort = () => {}; });
  await p.click("#luB"); await attendre(300);
  vrai(await p.evaluate(() => window.__baud) === 9600 && await p.isVisible("#luOn"), "Gyrophare : le relais ne s'ouvre pas à 9600");
  vrai((await p.evaluate(() => window.__env)).join("|") === "a0 1 1 a2", "Gyrophare : pas allumé au branchement alors qu'une commande attend " + await p.evaluate(() => window.__env.join("|")));
  n = 2; await p.evaluate(() => charger()); await attendre(700);
  vrai((await p.evaluate(() => window.__env)).slice(-1)[0] === "a0 1 1 a2", "Gyrophare : l'état n'est pas renvoyé au relais à chaque vérification");
  /* 14 déc. : le relais décroche (écriture qui échoue) → refermé et rouvert tout seul, sans toucher au bouton */
  await p.evaluate(() => { window.__casse = true; charger(); }); await attendre(900); await p.evaluate(() => charger()); await attendre(900);
  vrai(await p.evaluate(() => window.__ouv) >= 2 && !(await p.isVisible("#luB")), "Gyrophare : pas reconnecté tout seul après une perte du relais (" + await p.evaluate(() => window.__ouv) + " ouvertures)");
  n = 3; await p.evaluate(() => charger()); await attendre(700);
  vrai((await p.evaluate(() => window.__env)).slice(-1)[0] === "a0 1 0 a1", "Gyrophare : pas éteint quand tout est complété");
  await p.click("#luOn"); await attendre(200);
  vrai((await p.evaluate(() => window.__env)).slice(-1)[0] === "a0 1 1 a2", "Gyrophare : bouton Allumer");
  /* 14 déc. : sourdine sur la page haut-parleur (le gyrophare continue) */
  await p.evaluate(() => { window.__bips = 0; bipFort = (f) => { if (f || !LS.get("magBipOff", false)) window.__bips++; }; });
  await p.click("#hpM"); await attendre(150);
  vrai(await p.evaluate(() => JSON.parse(localStorage.magBipOff) === true) && (await p.getAttribute("#hpM", "aria-pressed")) === "true", "Haut-parleur : sourdine pas retenue");
  await p.evaluate(() => bipFort()); vrai(await p.evaluate(() => window.__bips) === 0, "Haut-parleur : sonne malgré la sourdine");
  await p.click("#hpM"); await attendre(150); vrai(await p.evaluate(() => JSON.parse(localStorage.magBipOff) === false), "Haut-parleur : sourdine pas retirée");
  /* 16 déc. : une 2e page haut-parleur n'essaie pas de prendre le relais déjà tenu (verrou), et le reprend quand la 1re se ferme */
  const p2 = await ctx.newPage(); p2.on("pageerror", e => errs.push(e.message)); await p2.goto(BASE + "magasin.html?mode=magasin&son"); await attendre(1500);
  await p2.evaluate(() => { window.__ports = [window.__port]; lumiereSync(); }); await attendre(600);
  vrai(/autre fenêtre/.test(await p2.textContent("#luEt")) && !(await p2.evaluate(() => window.__ouv)), "Gyrophare : la 2e page ne dit pas que le relais est déjà branché ailleurs");
  await p.close(); await attendre(300); await p2.evaluate(() => lumiereSync()); await attendre(600);
  vrai(await p2.evaluate(() => window.__ouv) === 1 && /Gyrophare branché/.test(await p2.textContent("#luEt")), "Gyrophare : la 2e page ne reprend pas le relais quand la 1re se ferme");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

/* 4 déc. (Jeremy : « donne un interrupteur pour ouvrir et fermer le magasin au magasinier ») */
test("Comptoir : interrupteur Ouvert / Fermé du magasinier (jusqu’au retour à l’horaire, 12 h ou 16 h 20)", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), errs = [], REG = []; let SRV = { ferme: false, force: false };
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "magasin_cle_verifier") o = true; else if (f === "panier_magasin_c") o = []; else if (f === "magasin_fermeture_etat") o = SRV;
    else if (f === "magasin_comptoir_regler") { const d = JSON.parse(r.request().postData()); REG.push(d); SRV = { ferme: d.p_ferme, force: d.p_force }; o = true; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "true"); localStorage.setItem("magInstNon_magasin", "1"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  await p.evaluate(() => { HEURES = { jours: [0, 1, 2, 3, 4, 5, 6], plages: [["00:00", "23:59"]], fermes: [] }; majEtat(); majSwMag(); });
  vrai(!(await p.$("#app .mgSw")), "Comptoir : l'interrupteur doit être dans la roue dentée (5 déc.)"); await p.click("#mgRegB"); await attendre(300);
  vrai(await p.$('.mgSw [data-sw="a"][aria-pressed="true"]'), "Comptoir : l'interrupteur ne montre pas « Par défaut » (21 déc.)");
  await p.click('.mgSw [data-sw="0"]'); await attendre(800);
  vrai(REG.length === 1 && REG[0].p_ferme === true && REG[0].p_force === false && REG[0].p_cle === "k" && await p.$('.mgSw [data-sw="0"][aria-pressed="true"]'), "Comptoir : « Fermé » pas enregistré " + JSON.stringify(REG));
  await p.evaluate(() => { HEURES = { jours: [], plages: [["08:00", "08:01"]], fermes: [] }; });   /* hors des heures */
  await p.click('.mgSw [data-sw="1"]'); await attendre(800);
  vrai(REG.length === 2 && REG[1].p_ferme === false && REG[1].p_force === true && await p.evaluate(() => etatMag().ouvert), "Comptoir : « Ouvert » hors des heures ne force pas l'ouverture " + JSON.stringify(REG));
  await p.click('.mgSw [data-sw="a"]'); await attendre(800);
  vrai(REG.length === 3 && REG[2].p_ferme === false && REG[2].p_force === false && await p.$('.mgSw [data-sw="a"][aria-pressed="true"]'), "Comptoir : « Par défaut » pas enregistré (21 déc.) " + JSON.stringify(REG));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/comptoir-sw.png", clip: { x: 0, y: 0, width: 1280, height: 260 } });
  /* 5 déc. (Jeremy : « une roue dentée de paramètres pour le magasinier aussi ») */
  vrai(!(await p.$("#app .cloche")), "Comptoir : la cloche des notifications doit être dans la roue dentée");
  vrai(await p.isVisible("#mgReg") && await p.isVisible("#mgReg [data-rg=magBipOff]") === false || await p.isVisible('#mgReg .rg-o:has([data-rg="magBipOff"])'), "Comptoir : paramètres absents");
  if (await p.isVisible('#mgReg .rg-o:has([data-rg="magGyroOff"])')) { await p.click('#mgReg .rg-o:has([data-rg="magGyroOff"])'); vrai(await p.evaluate(() => JSON.parse(localStorage.magGyroOff) === true), "Gyrophare : pas retenu"); }   /* 21 déc. : option cachée à l'affichage D */
  await p.evaluate(() => { gyrophare(1); }); vrai(!(await p.$("#gyro:not([hidden])")), "Gyrophare coupé : il s'allume quand même");
  vrai(await p.evaluate(() => { const b = document.getElementById("mgRegB").getBoundingClientRect(), g = document.querySelector("#mgRegB svg").getBoundingClientRect(); return Math.abs(b.x + b.width / 2 - g.x - g.width / 2) < 1.5; }), "Roue du comptoir décentrée");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/comptoir-param.png" });
  await p.click("#mgReg .rg-x");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
/* 4 déc. (Jeremy : « enlève les rappels au magasin, il trouve ça tannant ») : le rappel de 5 min (1er déc.) est retiré */
test("Comptoir : aucun rappel sonore au magasinier, même pour une commande approuvée il y a 6 min", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString(), v = new Date(Date.now() - 6 * 60000).toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: "approuve", t: v, t_app: v, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", items: [] }, { id: "c2", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", items: [] }, { id: "c3", etat: "remis", t: v, t_app: v, ens: "jeremy.raymond", groupe: "2606PLC1", code: "11111", items: [] }];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin&son"); await attendre(2500);
  await p.evaluate(() => { window.__b = 0; bipFort = () => { window.__b++; }; }); await p.evaluate(() => { charger(); rappelMag(); }); await attendre(3200);
  vrai(await p.evaluate(() => window.__b) === 0 && !(await p.textContent("#hpRap")).trim(), "Rappel : encore un son ou un message de rappel (" + await p.textContent("#hpRap") + ")");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

/* 5 déc. (Jeremy, idée 7, en option dans Paramètres du comptoir) */
test("Comptoir : préparer en série (option) : une seule liste par case, cocher coche chez chaque élève", async b => {
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", prenom: "Zach", items: [{ id: "x1", nom: "Coude", q: 4 }] },
      { id: "c2", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", prenom: "Alex", items: [{ id: "x1", nom: "Coude", q: 1 }, { id: "x2", nom: "Té", q: 1 }] }];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  vrai(!(await p.$("#serieB")), "Série : le bouton doit attendre l'option");
  await p.click("#mgRegB"); await p.click('#mgReg .rg-o:has([data-rg="magSerie"])'); await p.click("#mgReg .rg-x"); await attendre(300);
  await p.click("#serieB"); await attendre(400); const t = await p.textContent("#ov");
  vrai(/5 ×\s*.*Coude/.test(t) && /Zach × 4 · Alex/.test(t) && /1 ×\s*.*Té/.test(t), "Série : liste " + t.slice(0, 300));
  await p.click('#ov .se-i:has([data-sk="x1"])'); await attendre(200);
  vrai(await p.evaluate(() => JSON.parse(localStorage["magPrep|20221"]).includes("x1") && JSON.parse(localStorage["magPrep|59564"]).includes("x1")), "Série : la coche ne passe pas aux deux élèves");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/comptoir-serie.png" });
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});

test("Comptoir : une nouvelle commande approuvée fait apparaître un gros bandeau (sans notifications de l'iPad)", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }), errs = []; let n = 1;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", prenom: "Zach", items: [{ id: "x1", nom: "Coude", q: 4 }] }]
      .concat(n > 1 ? [{ id: "c2", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", prenom: "Alex", items: [{ id: "x1", nom: "Coude", q: 1 }, { id: "x2", nom: "Té", q: 1 }] }] : []);
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  vrai(!(await p.$("#mgBan.on")), "Comptoir : bandeau affiché au premier chargement (il ne doit annoncer que les nouvelles)");
  n = 2; await p.evaluate(() => { clearTimeout(magT); return charger(); }); await attendre(700);
  /* 23 déc. : depuis le 21 déc. (« le bandeau nouvelle commande est dédoublé »), le comptoir en affichage D n'a plus de bandeau : le voyant l'annonce et la commande s'ajoute à la liste */
  vrai(!(await p.$("#mgBan.on")) && /59564/.test(await p.textContent("#mL")), "Comptoir : la nouvelle commande n'est pas dans la liste, ou le bandeau est revenu");
  /* 23 déc. : en affichage D, plus de bulle « Nouvelle commande » non plus (21 déc., Jeremy : « la petite bulle noire, enlève ça ») : le halo, l'animation et le son suffisent */
  vrai(!(await p.$("#gyro.on")), "Comptoir (affichage D) : la bulle « Nouvelle commande » est revenue");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : à la fin de la préparation, le magasinier choisit la boîte (1 à 4) ou le comptoir; l'élève voit « Prête · boîte 2 »", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }), errs = [], REM = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", prenom: "Zach", items: [{ id: "x1", nom: "Coude", q: 4 }, { id: "x2", nom: "Té", q: 1 }] }];
    else if (f === "panier_remettre_c") { REM.push(JSON.parse(r.request().postData())); o = true; }
    else if (f === "panier_etat") o = { etat: "remis", lieu: "2", t_remis: t };
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1");
    localStorage.setItem("magEleve", JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2606PLC1", profs: [], prenom: "Alex" }));
    localStorage.setItem("magEnvois", JSON.stringify([{ id: "c9", t: Date.now() - 6e4, code: "12345", n: 2, items: [] }])); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  await p.click('[data-prep="c1"]'); await attendre(500);
  /* 30 nov. (Jeremy, vidéo iPad en portrait : « la page est boguée, le plan pas besoin d'être gros ») : petit plan, liste visible sous le plan */
  { const v0 = p.viewportSize(); await p.setViewportSize({ width: 810, height: 1080 }); await attendre(300);
    const g = await p.evaluate(() => { const sv = document.querySelector(".prep-plan svg").getBoundingClientRect(), i = document.querySelector(".prep-i").getBoundingClientRect(); return { h: sv.height, iTop: i.top, pos: getComputedStyle(document.querySelector(".prep-plan")).position }; });
    vrai(g.h < 1080 * 0.4 && g.iTop < 1080 && g.pos === "static", "Magasin, Préparer (iPad portrait) : plan trop gros ou liste cachée " + JSON.stringify(g));
    await p.setViewportSize(v0); await attendre(200); }
  /* 30 nov. (le magasinier : pas obligé de cocher) : la boîte se choisit tout de suite; le choix coche tout */
  vrai((await p.$$("[data-lieu]")).length === 5, "Préparation : il manque les boutons Boîte 1 à 4 et Au comptoir (sans rien cocher)");
  await p.click('#ov [data-k="x1"]'); await attendre(250);
  await p.click('[data-lieu="2"]'); await attendre(700);
  /* (la préparation est effacée après la remise : la remise elle-même est vérifiée ci-dessous, sans que tout ait été coché) */
  vrai(REM.length === 1 && REM[0].p_lieu === "2" && REM[0].p_remis === true, "Préparation : la boîte choisie n'est pas envoyée (" + JSON.stringify(REM) + ")");
  vrai(/Boîte 2/.test(await p.textContent("#app")), "Comptoir : la commande remise n'indique pas sa boîte");
  const e = await ctx.newPage(); await e.goto(BASE + "magasin.html"); await attendre(2500);
  vrai(/boîte 2/i.test(await e.textContent("#mesEnvois")), "Élève : « Prête · boîte 2 » n'apparaît pas");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : l'élève touche « J'ai pris ma commande » (panier_recupere); le comptoir montre l'étagère et vide une boîte (panier_vider_c)", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }), errs = [], REC = [], VID = []; let recup = null, vide = false;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "c3", etat: "remis", t, t_app: t, t_remis: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "20221", prenom: "Zach", items: [{ id: "x1", nom: "Coude", q: 4 }] }];
    else if (f === "panier_boites_c") o = vide ? [] : [{ id: "c3", code: "20221", lieu: "3" }];
    else if (f === "panier_vider_c") { VID.push(JSON.parse(r.request().postData())); vide = true; o = true; }
    else if (f === "panier_recupere") { REC.push(JSON.parse(r.request().postData())); recup = t; o = true; }
    else if (f === "panier_etat") o = { etat: "remis", lieu: "2", t_remis: t, t_recupere: recup };
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magHeuresTest", "false"); localStorage.setItem("magInstNon_magasin", "1");
    localStorage.setItem("magEleve", JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2606PLC1", profs: [], prenom: "Alex" }));
    localStorage.setItem("magEnvois", JSON.stringify([{ id: "c9", t: Date.now() - 6e4, code: "12345", n: 2, items: [] }])); });
  const e = await ctx.newPage(); e.on("pageerror", x => errs.push(x.message)); await e.goto(BASE + "magasin.html"); await attendre(2500);
  vrai(!!(await e.$("[data-pris]")), "Élève : pas de bouton « J'ai pris ma commande » sous « Prête · boîte 2 »");
  await e.click("[data-pris]"); await attendre(1200);
  vrai(REC.length === 1 && REC[0].p_id === "c9" && REC[0].p_code === "12345" && REC[0].p_cle === "K7Q9X2", "Élève : panier_recupere mal appelée (" + JSON.stringify(REC) + ")");
  const tx = await e.textContent("#mesEnvois"); vrai(/Récupérée/.test(tx) && !/boîte 2/i.test(tx) && !(await e.$("[data-pris]")), "Élève : la carte ne dit pas « Récupérée » ou montre encore la boîte");
  const p = await ctx.newPage(); p.on("pageerror", x => errs.push(x.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  vrai(/Étagère/.test(await p.textContent("#mL")) && (await p.$$(".etag > div")).length === 4, "Comptoir : la rangée Étagère (4 boîtes) n'apparaît pas");
  vrai((await p.$$("[data-vider]")).length === 1 && /Zach/.test(await p.textContent(".etag > div.occ")), "Comptoir : la boîte 3 occupée (Zach) n'a pas son bouton « Vider »");
  await p.click('[data-vider="c3"]'); await attendre(700);
  vrai(VID.length === 1 && VID[0].p_id === "c3" && VID[0].p_cle === "k", "Comptoir : panier_vider_c mal appelée (" + JSON.stringify(VID) + ")");
  vrai(!(await p.$("[data-vider]")) && !(await p.$(".etag > div.occ")), "Comptoir : la boîte n'est pas libre après « Vider »");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : un panier modifié ou annulé par l'élève apparaît tout de suite chez l'enseignant (avis + rafraîchi en 5 s)", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" }), errs = []; let v = 1;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null; const t = new Date().toISOString();
    if (f === "panier_prof_lire") o = [{ id: "c1", etat: "attente", t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", items: [{ n: "X", nom: "Coude", q: v }] }].concat(v < 3 ? [{ id: "c2", etat: "attente", t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "11111", items: [{ n: "Y", nom: "Té", q: 1 }] }] : []);
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("j")); });
  const q = await ctx.newPage(); q.on("pageerror", x => errs.push(x.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2000);
  v = 2; await attendre(6000);
  vrai(!!(await q.$('.cmd.modif[data-cid="c1"]')), "Enseignant : le panier modifié n'est pas signalé (ou pas rafraîchi en 5 s)");
  v = 3; await attendre(6000);
  vrai(!(await q.$('[data-cid="c2"]')) && /annulé/.test(await q.evaluate(() => document.body.innerText)), "Enseignant : le panier annulé reste affiché ou sans avis");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});
test("Magasin : ancien lien #cle= encore accepté en silence (jamais dans l'adresse envoyée au serveur)", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: "block" });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html?mode=prof#cle=AbCdEfGhIjKlMnOpQrSt"); await attendre(1800);
  vrai(await p.evaluate(() => JSON.parse(localStorage.getItem("magJeton|jeremy.raymond") || "null")) === "AbCdEfGhIjKlMnOpQrSt", "La clé du lien #cle= n'est pas gardée");
  vrai(!/cle=/.test(p.url()), "La clé reste dans l'adresse");
  vrai(!(await p.$("#autreApp")) && !(await p.$("#aOk")), "Boutons « Activer » encore affichés (la clé suit le compte)");   /* 28 nov. */
  await ctx.close();
});
test("Magasin : la clé d'approbation arrive toute seule (coffre du compte, sinon créée et mise au coffre; pas connecté → message)", async b => {   /* 28 nov. (Jeremy : « rends ça simple ») */
  const errs = [], ID = "essai.prof", t = new Date().toISOString();
  /* serveur simulé : panier_prof (une clé par enseignant, premier arrivé) + coffre (rangées chiffrées) */
  const monter = async (srv, avecSession) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" }), S = { cle: srv, coffre: new Map(), pub: null, env: null };
    await ctx.route(/comptes\.json/, async r => { const x = await r.fetch(), d = await x.json(); if (S.pub) d.comptes[ID] = { nom: "Prof Essai", pub: S.pub }; r.fulfill({ body: JSON.stringify(d), contentType: "application/json" }); });
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
      if (f === "panier_prof_regler") o = !!S.cle && a.p_jeton === S.cle;   /* 29 nov. : plus de « premier arrivé » */
      else if (f === "prof_cle_env") o = S.env || (S.cle ? "" : null);
      else if (f === "panier_prof_lire") o = a.p_jeton === S.cle ? [{ id: "w1", etat: "attente", t, ens: ID, groupe: "2606PLC1", code: "22222", items: [{ n: "Z", nom: "Manchon", q: 1 }] }] : [];
      else if (f === "coffre_lire") { const x = S.coffre.get(a.p_id); o = x ? [x] : []; }
      else if (f === "coffre_ecrire") { S.coffre.set(a.p_id, { env: a.p_env, data: a.p_data }); o = true; }
      r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    await ctx.addInitScript(id => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", id); }, ID);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "confidentialite.html"); await attendre(300);
    if (avecSession) S.pub = await p.evaluate(async id => {   /* connexion à Métier+ sur cet appareil : session (clé privée) dans IndexedDB « acces » */
      const k = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]), j = await crypto.subtle.exportKey("jwk", k.publicKey);
      await new Promise((ok, ko) => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onerror = ko;
        r.onsuccess = () => { const tx = r.result.transaction("s", "readwrite"); tx.objectStore("s").put({ id, priv: k.privateKey }, "session"); tx.oncomplete = ok; tx.onerror = ko; }; });
      return { kty: "EC", crv: "P-256", x: j.x, y: j.y }; }, ID);
    if (!(await p.evaluate(() => !!window.COFFRE))) await p.addScriptTag({ url: "coffre.js?v=277" });
    return { ctx, S, p };
  };
  const auCoffre = (p, v) => p.evaluate(async ([id, v]) => { COFFRE.oublier(); await COFFRE.envoyer("biblio", { t: 5, v: Object.assign({ favs: "[1]" }, v ? { ["magJeton|" + id]: JSON.stringify(v) } : {}) }); }, [ID, v]);
  const duCoffre = p => p.evaluate(async id => { const o = await COFFRE.recevoir("biblio"); return o && o.v; }, ID);
  const local = q => q.evaluate(id => JSON.parse(localStorage.getItem("magJeton|" + id) || "null"), ID);
  { /* (a) appareil neuf, connecté, clé déjà dans le coffre : commandes affichées sans aucun clic */
    const K = "cle-du-coffre-0123456789abcdef", { ctx, S, p } = await monter(K, true); await auCoffre(p, K);
    const q = await ctx.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
    vrai(!!(await q.$("[data-ok]")) && await local(q) === K, "(a) clé du coffre pas reprise : " + (await q.textContent("#app")).slice(0, 160));
    vrai(!(await q.$("#aOk")) && !(await q.$("#autreApp")), "(a) un bouton « Activer » est encore affiché"); await ctx.close(); }
  /* 29 nov. : enveloppe faite comme envelopperPour (js/acces.js) : « E » + ECDH éphémère + AES-GCM */
  const envPour = (p, pub, txt) => p.evaluate(async ([pub, txt]) => { const S = crypto.subtle, EC = { name: "ECDH", namedCurve: "P-256" }, eph = await S.generateKey(EC, true, ["deriveBits"]);
    const pk = await S.importKey("jwk", { kty: "EC", crv: "P-256", x: pub.x, y: pub.y, ext: true }, EC, true, []);
    const k = await S.importKey("raw", await S.digest("SHA-256", await S.deriveBits({ name: "ECDH", public: pk }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]), iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(txt))), e = new Uint8Array(await S.exportKey("raw", eph.publicKey)), o = new Uint8Array(77 + c.length); o.set(e); o.set(iv, 65); o.set(c, 77);
    return "E" + btoa(String.fromCharCode(...o)); }, [pub, txt]);
  { /* (e) 29 nov. : aucune clé nulle part et rien de déposé par l'admin : rien n'est créé sur l'appareil, message « demande à l'administrateur » */
    const { ctx, S, p } = await monter("", true); await auCoffre(p, "");
    const q = await ctx.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
    vrai(!S.cle && !(await local(q)) && /toucher « Publier » une fois/.test(await q.textContent("#app")), "(e) une clé a été créée sans l'administrateur, ou message absent : " + (await q.textContent("#app")).slice(0, 160)); await ctx.close(); }
  { /* (b) 29 nov. : clé déposée par l'administrateur (chiffrée pour ce compte) : ouverte, confirmée au serveur et écrite au coffre (sans effacer le reste du paquet) */
    const K = "cle-deposee-par-admin-0123456789ab", { ctx, S, p } = await monter(K, true); await auCoffre(p, ""); S.env = await envPour(p, S.pub, K);
    const q = await ctx.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
    const L = await local(q), v = await duCoffre(p);
    vrai(L === K && !!(await q.$("[data-ok]")), "(b) clé déposée pas reprise ou commandes absentes");
    vrai(v && v["magJeton|" + ID] === JSON.stringify(L) && v.favs === "[1]", "(b) clé pas écrite au coffre (ou paquet abîmé) : " + JSON.stringify(v)); await ctx.close(); }
  { /* (d) déjà activé ailleurs, rien au coffre : une phrase simple, puis la clé arrive toute seule (réessai aux 10 s) */
    const K = "cle-autre-appareil-0123456789", { ctx, S, p } = await monter(K, true);
    const q = await ctx.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
    vrai(/Ouvre Métier\+ une fois sur l'appareil où tu approuvais déjà/.test(await q.textContent("#app")) && !(await q.$("#app button")), "(d) message « déjà ailleurs » absent : " + (await q.textContent("#app")).slice(0, 160));
    await auCoffre(p, K); await attendre(11500);
    vrai(!!(await q.$("[data-ok]")) && await local(q) === K, "(d) la clé arrivée au coffre n'est pas reprise toute seule"); await ctx.close(); }
  { /* (c) pas connecté à Métier+ sur cet appareil : message de connexion avec le bouton */
    const { ctx, p } = await monter("", false);
    const q = await ctx.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2000);
    /* 1er déc. (Gardien) : depuis 8b8c970, la connexion se fait dans le Portail même (formulaire #pcF) au lieu du lien vers Métier+ */
    vrai(/Connecte-toi/.test(await q.textContent("#app")) && !!(await q.$("#app #pcF #pcId")) && !!(await q.$("#app #pcF #pcMdp")) && !(await local(q)), "(c) formulaire de connexion absent : " + (await q.textContent("#app")).slice(0, 160)); await ctx.close(); }
  vrai(!errs.length, "Erreurs : " + errs.join(" | "));
});
test("Propositions (sécurité 29 nov.) : seulement d'un enseignant vérifié; livre piégé sans accès aux clés (aperçu isolé, nettoyé à la publication, lecteur)", async b => {
  const p = await pageAdmin(b), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const PIEGE = '<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://exemple.invalid"></head><body><h1>Livre</h1><script>try{ (top.__vol = top.__vol || []).push(localStorage.getItem("magJeton|jeremy.raymond") || "lu"); }catch(e){}</script>'
    + '<img src="x" onerror="try{ (top.__vol = top.__vol || []).push(\'img\'); }catch(e){}"><noscript><p title="</noscript><img src=x onerror=top.__vol=[\'mxss\']>"></p></noscript><a href="javascript:top.__vol=[\'lien\']">x</a></body></html>';
  const meta = (pid, compte, ext, type) => "PROPOSITION-" + Buffer.from(JSON.stringify({ pid, k: "livre", titre: "Livre " + pid, prog: "Plomberie et chauffage", ext, type, taille: PIEGE.length, n: 1, pages: '<img src=x onerror="top.__vol=[\'pages\']">', de: "Michel Beauchesne", compte, t: Date.now() })).toString("base64url");
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(proposition_lire|boite_lire)/, r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    const f = r.request().url().match(/rpc\/(\w+)/)[1];
    if (f === "proposition_lire") return r.fulfill({ body: JSON.stringify([{ ens: "michel.beauchesne", t: new Date().toISOString(), corps: meta("PVRAI1", "marc.michaud", "html", "text/html") }, { ens: "michel.beauchesne", t: new Date().toISOString(), corps: meta("PPDF22", "michel.beauchesne", "pdf", "text/html") }]), contentType: "application/json", headers: cors });
    /* la boîte (ouverte à tous) contient une fausse proposition au nom d'un collègue : ignorée */
    r.fulfill({ body: JSON.stringify({ event: "message", message: meta("PINTRU", "michel.beauchesne", "html", "text/html") }) + "\n", contentType: "application/x-ndjson", headers: cors }); });
  await p.evaluate(h => { localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-admin-essai")); localStorage.ghJeton = "github_pat_essai";
    COFFRE.prendre = async () => ({ b: btoa(h) }); COFFRE.jeter = async () => true; window.__nett = [];
    const n0 = window.livreNettoye; window.livreNettoye = x => { const r = n0(x); window.__nett.push(r); return r; };
    ACCES.outils.commitGitHub = async (jt, files) => { window.__envoi = Object.keys(files); }; }, PIEGE);
  await p.onglet("props"); await attendre(1500);
  const cartes = await p.evaluate(() => [...document.querySelectorAll(".md-pr[data-pid]")].map(c => c.dataset.pid + "|" + c.textContent));
  vrai(cartes.length === 2 && !cartes.some(c => /PINTRU/.test(c)), "Proposition de la boîte (non vérifiée) affichée : " + cartes.join(" / ").slice(0, 200));
  vrai(cartes.every(c => /Michel Beauchesne/.test(c) && !/non vérifié/.test(c)), "Expéditeur pas celui du serveur : " + cartes.join(" / ").slice(0, 200));
  /* aperçu : cadre isolé, aucun accès aux clés */
  await p.click('.md-pr[data-pid="PVRAI1"] [data-prv="voir"]'); await attendre(1500);
  vrai(await p.evaluate(() => document.querySelector(".ap-plein iframe")?.getAttribute("sandbox") === ""), "Aperçu d'une proposition pas isolé (sandbox)");
  await p.evaluate(() => document.querySelector(".ap-plein #apRet")?.click()); await p.onglet("props"); await attendre(1200);
  /* PDF déclaré « text/html » : servi comme PDF */
  await p.click('.md-pr[data-pid="PPDF22"] [data-prv="voir"]'); await attendre(1200);
  const ty = await p.evaluate(async () => { const f = document.querySelector(".ap-plein iframe"); return f ? (await fetch(f.src)).headers.get("content-type") : "aucun cadre"; });
  vrai(ty === "application/pdf", "Fichier « pdf » servi comme " + ty + " (le type écrit dans la proposition ne doit pas compter)");
  await p.evaluate(() => document.querySelector(".ap-plein #apRet")?.click()); await p.onglet("props"); await attendre(1200);
  /* publication : avertissement, puis livre nettoyé */
  await p.click('.md-pr[data-pid="PVRAI1"] [data-prv="pub"]'); await p.waitForFunction(() => /retirera de ce livre/.test(document.querySelector('.md-pr[data-pid="PVRAI1"] .md-msg')?.textContent || ""), null, { timeout: 10000 });
  const avert = await p.textContent('.md-pr[data-pid="PVRAI1"] .md-msg');
  vrai(/script/.test(avert) && /Publier \(nettoyé\)/.test(await p.textContent('.md-pr[data-pid="PVRAI1"] [data-prv="pub"]')), "Avertissement incomplet : " + avert);
  vrai(!(await p.evaluate(() => window.__envoi)), "Publié sans attendre la confirmation");
  await p.click('.md-pr[data-pid="PVRAI1"] [data-prv="pub"]'); await p.waitForFunction(() => window.__envoi, null, { timeout: 20000 });
  const pub = await p.evaluate(() => window.__nett[window.__nett.length - 1].html);
  vrai(!/<script|onerror|javascript:|http-equiv|noscript/i.test(pub) && /<h1>Livre<\/h1>/.test(pub), "Livre publié pas nettoyé : " + pub.slice(0, 300));
  /* lecteur : un livre proposé et publié (ens-…) s'ouvre sans script; un livre officiel garde les siens */
  await p.evaluate(h => { closeModal && closeModal(); ouvrirLivre({ fichier: "ens-essai-piege", titre: "Piège" }, h); }, PIEGE); await attendre(1500);
  await p.evaluate(() => { ouvrirLivre({ fichier: "essai-officiel", titre: "Officiel" }, "<!doctype html><html><body><h1>O</h1><script>top.__off = 1</script></body></html>"); }); await attendre(1200);
  const r = await p.evaluate(() => ({ vol: window.__vol || null, off: window.__off || 0, url: location.href }));
  vrai(!r.vol, "Le livre piégé a lu ou exécuté quelque chose : " + JSON.stringify(r.vol));
  vrai(r.off === 1, "Un livre officiel ne peut plus faire tourner ses scripts (animations)");
  vrai(/localhost/.test(r.url), "La page a été redirigée par le livre");
  /* le script d'essai de Playwright (localStorage.bienvenueVu) tourne aussi dans le cadre isolé et y est refusé : preuve de l'isolement, pas une erreur du site */
  const errs = p.errs.filter(x => !/sandboxed and lacks the 'allow-same-origin'/.test(x)); vrai(!errs.length, errs.join(" | ")); await p.context().close();
});
test("Accueil de classe : le ménage est toujours à la fin de la période (une seule zone, dernière activité)", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ serviceWorkers: "block" }); await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); });
  const p = await ctx.newPage(); await p.goto(BASE + "accueil.html"); await attendre(1500);
  const z = await p.evaluate(() => { const m = window.menageReglages ? window.menageReglages() : { mot: "atelier" }; const w = (m && m.mot) || "atelier";
    return window.zoneMenage([{ label: "Travail en " + w, start: 0, end: 60 }, { label: "Pause", start: 60, end: 70, pause: true }, { label: "Bilan", start: 70, end: 100 }]); });
  vrai(z.length === 1 && z[0].i === 2 && z[0].end === 100, "Ménage pas à la fin : " + JSON.stringify(z));
  await ctx.close();
});
test("Déconnexion (Loi 25) : le registre et les coffres sont retirés de l'appareil, sauf ce qui n'est pas encore envoyé", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ serviceWorkers: "block" }); const p = await ctx.newPage(); await p.goto(BASE + "confidentialite.html"); await attendre(400);
  if (!(await p.evaluate(() => !!window.COFFRE))) await p.addScriptTag({ url: "coffre.js?v=272" });
  const r = await p.evaluate(async () => { localStorage.setItem("passeportOutils", JSON.stringify({ el: {} })); localStorage.setItem("passPartageJeton", "j"); localStorage.setItem("coffresAtelier", "{}");
    localStorage.setItem("coffre:coffres:sale", "1"); localStorage.setItem("quizMaison", "[]"); localStorage.setItem("coffre:quiz:cles", JSON.stringify(["quizMaison"]));
    await COFFRE.quitter(); return [localStorage.getItem("passeportOutils"), localStorage.getItem("passPartageJeton"), localStorage.getItem("coffresAtelier"), localStorage.getItem("quizMaison")]; });
  vrai(r[0] === null && r[1] === null, "Déconnexion : le registre de formation reste sur l'appareil");
  vrai(r[2] === "{}", "Déconnexion : des coffres pas encore envoyés ont été effacés (perte de données)");
  vrai(r[3] === null, "Déconnexion : les données d'une autre page (quiz) restent sur l'appareil");
  await ctx.close();
});
test("Magasin : le prénom (ou au moins « Élève + code ») est visible dans Approuvé; le rafraîchi aux 5 s garde le volet de refus; bandeau NIP au comptoir", async b => {   /* 28 nov. */
  const errs = [], t = new Date().toISOString(); let v = 1;
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "panier_prof_lire") o = [{ id: "a1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "22222", prenom: "E" + "A".repeat(80), items: [{ n: "X", nom: "Coude", q: 1 }] },
      { id: "a2", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", items: [{ n: "Y", nom: "Té", q: 1 }] },
      { id: "w1", etat: "attente", t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "22222", items: [{ n: "Z", nom: "Manchon", q: v }] }];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("j"));
    localStorage.setItem("passeportOutils", JSON.stringify({ el: { e1: { c: "22222", p: "Mia Gagnon" } } })); });
  const q = await ctx.newPage(); q.on("pageerror", x => errs.push(x.message)); await q.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
  const noms = await q.evaluate(() => ["a1", "a2"].map(id => (document.querySelector(`[data-cid="${id}"] .pr`) || {}).textContent));
  vrai(noms[0] === "Mia" && noms[1] === "Élève 59564", "Enseignant : Approuvé sans prénom ni code (" + noms.join(" | ") + ")");
  if (process.env.CAPT) { await q.$eval('[data-cid="a1"]', e => e.scrollIntoView({ block: "center" })); await attendre(300); await q.screenshot({ path: "/tmp/cmp/mag-approuve.png" }); await q.evaluate(() => scrollTo(0, 0)); }
  await q.click('[data-non="w1"]'); await q.fill(".refus textarea", "Mauvais diamètre"); await attendre(6000);
  vrai(await q.evaluate(() => { const ta = document.querySelector(".refus textarea"); return !!ta && ta.value === "Mauvais diamètre"; }), "Enseignant : le rafraîchi aux 5 s ferme le volet de refus (données inchangées)");
  v = 2; await attendre(6000);
  vrai(!!(await q.$(".refus textarea")), "Enseignant : le volet de refus se ferme quand l'élève modifie un autre détail");
  await q.click(".refus [data-ann]"); await attendre(6000);
  vrai(!!(await q.$('.cmd.modif[data-cid="w1"]')), "Enseignant : après le volet, la modification n'est pas montrée");
  await ctx.close();
  /* comptoir : clé du NIP absente ou d'avant le changement de NIP → bandeau + code en grand */
  const c2 = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }); let D = {};
  await c2.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "magasin_pub") o = D.pub; else if (f === "magasin_cle_verifier") o = true;
    else if (f === "panier_magasin_c") o = [{ id: "m1", etat: "approuve", t, t_app: t, ens: "jeremy.raymond", groupe: "2606PLC1", code: "59564", prenom: D.env, items: [{ n: "X", nom: "Coude", q: 1 }] }];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const m = await c2.newPage(); m.on("pageerror", x => errs.push(x.message)); await m.goto(BASE + "magasin.html?mode=prof"); await attendre(800);
  D = await m.evaluate(async () => { const S = crypto.subtle, g = () => S.generateKey({ name:"ECDH", namedCurve:"P-256" }, true, ["deriveBits"]);
    const nouv = await g(), anc = await g(), pn = await S.exportKey("jwk", nouv.publicKey), pa = await S.exportKey("jwk", anc.publicKey);
    PUB_C = { kty:"EC", crv:"P-256", x:pa.x, y:pa.y }; const env = await pourComptoir("Lucas Tremblay");   /* approuvée avec l'ancienne clé */
    return { pub:{ kty:"EC", crv:"P-256", x:pn.x, y:pn.y }, env, anc:await S.exportKey("jwk", anc.privateKey) }; });
  await m.evaluate(a => { localStorage.setItem("magCle", JSON.stringify("k")); localStorage.setItem("magPriv", JSON.stringify(a)); }, D.anc);   /* l'iPad a encore l'ancienne clé */
  await m.goto(BASE + "magasin.html?mode=magasin"); await attendre(2500);
  vrai(!(await m.$("#mgNip")) && /Lucas/.test(await m.textContent("#mL")), "Comptoir : avec l'ancienne clé, la commande approuvée avant le changement de NIP n'est plus lisible");
  D.pub = null; await m.evaluate(() => localStorage.removeItem("magPriv")); await m.reload(); await attendre(2500);   /* NIP pas encore redéfini dans Administration → Magasin */
  vrai(!(await m.$("#nip")), "Comptoir : le NIP est redemandé alors que le comptoir est déjà ouvert");
  const ban = await m.$("#mgNip"); vrai(!!ban && /entre le NIP du comptoir/.test(await ban.textContent()) && !!(await m.$("#nipRe")), "Comptoir : pas de bandeau « Les prénoms ne s'affichent pas »");
  vrai((await m.textContent("#mL .cmd .pr")) === "Élève 59564", "Comptoir : le code de l'élève n'est pas affiché en grand à la place du prénom");
  if (process.env.CAPT) await m.screenshot({ path: "/tmp/cmp/mag-comptoir-nip.png" });
  await m.click("#nipRe"); await attendre(600); vrai(!!(await m.$("#nip")), "Comptoir : le bouton du bandeau ne demande pas le NIP");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await c2.close();
});
test("Magasin : la carte d'essai de l'administrateur peut envoyer une commande même quand le magasin est fermé", async b => {   /* 27 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" }), ENV = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "panier_envoyer") { ENV.push(JSON.parse(r.request().postData())); o = { ok: true, id: "e1" }; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magHeuresTest", "true");
    localStorage.setItem("magEleve", JSON.stringify({ code: "69696", ens: "jeremy.raymond", groupe: "ESSAI", profs: ["jeremy.raymond"], prenom: "Essai" })); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html"); await attendre(1500);
  await p.evaluate(() => { HEURES = { jours: [], plages: [["08:00", "09:00"]], fermes: [] }; PANIER = { [CAT[0].id]: 1 }; LS.set("magPanier", PANIER); });
  await p.evaluate(() => panier()); await attendre(600);
  /* 15 déc. : carte d'essai → choix de l'enseignant (ex. Marc Michaud) */
  await p.click("#pEnv"); await attendre(400); vrai(ENV.length === 0 && await p.isVisible('#pQui [data-e="marc.michaud"]'), "Carte d'essai : pas de choix de l'enseignant (Marc) avant l'envoi");
  await p.click('#pQui [data-e="marc.michaud"]'); await p.click("#pEnv"); await attendre(800);
  vrai(ENV.length === 1 && ENV[0].p_code === "69696", "Carte d'essai : la commande n'est pas envoyée quand le magasin est fermé");
  vrai(ENV[0].p_ens === "marc.michaud" && !ENV[0].p_profs, "Carte d'essai : pas envoyée à Marc seulement (" + ENV[0].p_ens + ")");
  await ctx.close();
});
/* 1er déc. (Jeremy : « Sylvain ne voit toujours pas les commandes ») : élève connecté sur l'iPad quand le partage du groupe était vide (profs []) :
   le panier doit partir avec les enseignants du groupe relus au moment de l'envoi (Sylvain, Michel) */
test("Magasin : l'élève déjà connecté envoie son panier aux enseignants du groupe à jour (partage relu)", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" }), ENV = [], errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "coffre_lire") o = [{ data: JSON.stringify({ grp: ["2508PLC1"], codes: { "2508PLC1": ["41234"] }, part: { "2508PLC1": ["sylvain.gagne", "michel.beauchesne"] }, noms: {} }) }];
    if (f === "panier_envoyer") { ENV.push(JSON.parse(r.request().postData())); o = { ok: true, id: "e1" }; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magHeuresTest", "true");
    localStorage.setItem("magEleve", JSON.stringify({ code: "41234", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2508PLC1", profs: [], prenom: "" })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?e=jeremy.raymond"); await attendre(2000);
  vrai((await p.evaluate(() => MOI.profs.slice().sort().join())) === "michel.beauchesne,sylvain.gagne", "Élève connecté : enseignants du groupe pas relus : " + await p.evaluate(() => JSON.stringify(MOI.profs)));
  await p.evaluate(() => { HEURES = { jours: [0, 1, 2, 3, 4, 5, 6], plages: [["00:00", "23:59"]], fermes: [] }; PANIER = { [CAT[0].id]: 1 }; LS.set("magPanier", PANIER); });
  await p.evaluate(() => panier()); await attendre(600);
  vrai(!!(await p.$('#pQui [data-e="sylvain.gagne"]')), "Panier : Sylvain absent du choix « avec qui »"); await p.click('#pQui [data-e="sylvain.gagne"]');
  if (await p.$("#pEnv")) { await p.click("#pEnv"); await attendre(1200); }
  /* 3 déc. (Jeremy : « seulement l'enseignant choisi reçoit les commandes ») : la commande va à Sylvain seul */
  vrai(ENV.length === 1 && ENV[0].p_ens === "sylvain.gagne" && !ENV[0].p_profs, "Panier : pas envoyé à l'enseignant choisi seulement : " + JSON.stringify(ENV.map(x => [x.p_ens, x.p_profs])));
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Magasin : fermeture manuelle (Administration → Magasin) : écran « Magasin fermé » pour l'élève, envoi bloqué, réouverture; repli reglages.json sans SQL", async b => {   /* 30 nov. */
  const ok = { "access-control-allow-origin": "*" }, D = process.env.CAPTURES;
  /* (a) serveur installé (outils/magasin-fermeture.sql) */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), ENV = [], errs = []; let SRV = { ferme: true, message: null };
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "magasin_fermeture_etat") o = SRV;
    if (f === "panier_envoyer") { if (SRV.ferme) return r.fulfill({ status: 400, body: JSON.stringify({ message: "magasin_ferme" }), contentType: "application/json", headers: ok }); ENV.push(1); o = { ok: true, id: "e1" }; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: ok }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1");
    localStorage.setItem("magEleve", JSON.stringify({ code: "48213", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608PLCA1", profs: ["jeremy.raymond"], prenom: "" })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html"); await attendre(1500);
  const txt = () => p.evaluate(() => (document.querySelector("#mgFerme") || {}).textContent || "");
  vrai(/Magasin fermé/.test(await txt()) && /Utilise les ordinateurs et fais signer les feuilles par ton enseignant/.test(await txt()), "Fermé : l'écran « en chantier » n'est pas affiché");
  vrai(!(await p.$("#pEnv")) && !(await p.$(".art")) && await p.$eval("#barre", e => e.hidden), "Fermé : le panier ou le catalogue reste accessible");
  vrai(await p.$eval("#mgFerme h1", h => parseFloat(getComputedStyle(h).fontSize) >= 28), "Fermé : le titre n'est pas assez gros");
  await attendre(2200); vrai(await p.$eval("#mgFerme .mfPanneau", g => getComputedStyle(g).animationName.includes("mfBalance")), "Fermé : le panneau animé « Fermé » manque (4 déc.)");
  if (D) await p.screenshot({ path: D + "/eleve-cellulaire-ferme.png" });
  SRV = { ferme: false, message: null }; await attendre(3500);
  vrai(!(await p.$("#mgFerme")) && await p.$(".art"), "Réouvert : la page de l'élève ne revient pas toute seule au catalogue");
  await p.evaluate(() => { HEURES = { jours: [0, 1, 2, 3, 4, 5, 6], plages: [["00:00", "23:59"]], fermes: [] }; PANIER = { [CAT[0].id]: 1 }; LS.set("magPanier", PANIER); panier(); }); await attendre(600);
  SRV = { ferme: true, message: "Fermé pour l'inventaire." };
  if (await p.$("#pEnv")) { await p.click("#pEnv"); await attendre(1200); }
  vrai(!ENV.length && /Fermé pour l'inventaire/.test(await txt()), "Fermé pendant le panier : l'envoi passe ou le message modifié n'est pas affiché");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
  /* (b) sans SQL : repli reglages.json (magasinFerme, magasinFermeMsg); bandeau discret au Portail des profs */
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await c2.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.request().url().includes("magasin_fermeture_etat") ? r.fulfill({ status: 404, body: "{}", headers: ok }) : r.fulfill({ body: "null", contentType: "application/json", headers: ok }));
  await c2.route(/reglages\.json/, r => r.fulfill({ body: JSON.stringify({ magasinPublic: true, magasinFerme: true, magasinFermeMsg: "Message du repli." }), contentType: "application/json" }));
  await c2.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magEleve", JSON.stringify({ code: "48213", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608PLCA1", profs: ["jeremy.raymond"], prenom: "" })); });
  const q = await c2.newPage(); await q.goto(BASE + "magasin.html"); await attendre(1500);
  vrai(/Magasin fermé/.test(await q.evaluate(() => document.body.textContent)) && /Message du repli/.test(await q.evaluate(() => document.body.textContent)), "Repli reglages.json : l'écran « en chantier » n'est pas affiché");
  await q.goto(BASE + "magasin.html?mode=prof"); await attendre(1500);
  vrai(await q.$("#mgFermeBan") && !(await q.$("#mgFerme")), "Portail des profs : pas de bandeau « fermé » (ou bloqué à tort)");
  await c2.close();
  /* (c) Administration → Magasin : interrupteur Ouvert / Fermé (serveur + reglages.json pour « Publier ») */
  const a = await pageAdmin(b), REG = []; let S2 = { ferme: false, message: null };
  await a.context().route(/supabase\.co\/rest\/v1\/rpc\/magasin_fermeture_(\w+)/, r => { const f = r.request().url().match(/fermeture_(\w+)/)[1], d = JSON.parse(r.request().postData() || "{}");
    if (f === "regler") { REG.push(d); S2 = { ferme: d.p_ferme, message: d.p_message }; } r.fulfill({ body: JSON.stringify(f === "regler" ? true : S2), contentType: "application/json", headers: ok }); });
  await a.evaluate(() => localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-essai")));
  await a.onglet("magasin"); await attendre(1200);
  vrai(await a.$("#mgFm") && /Effet immédiat/.test(await a.textContent("#mgFmN")), "Admin : l'interrupteur du magasin en ligne est absent ou le serveur n'est pas lu");
  await a.click('#mgFm [data-mgf="1"]'); await attendre(1200);
  vrai(REG.length === 1 && REG[0].p_ferme === true && REG[0].p_ens === "jeremy.raymond" && await a.evaluate(() => ACCES_ADMIN.regl().magasinFerme === true) && await a.$eval("#mgFm", e => e.classList.contains("ferme")), "Admin : « Fermé » n'est pas enregistré (serveur + réglages)");
  if (D) await (await a.$("#mgFm")).screenshot({ path: D + "/admin-ferme.png" });
  if (D) await a.screenshot({ path: D + "/admin-vue.png" });
  await a.click('#mgFm [data-mgf="0"]'); await attendre(1200);
  vrai(REG.length === 2 && REG[1].p_ferme === false && await a.evaluate(() => !("magasinFerme" in ACCES_ADMIN.regl())), "Admin : « Ouvert » ne rouvre pas");
  vrai(!a.errs.length, a.errs.join(" | "));
});
/* 4 déc. (Jeremy : « un switch pour bypasser le magasin quand il est fermé, des fois le magasinier est là ») : « Ouvert hors des heures » (outils/magasin-force.sql) */
test("Magasin : « Ouvert hors des heures » (Administration) ouvre l'envoi en dehors de l'horaire, jamais un magasin « Fermé »", async b => {
  const ok = { "access-control-allow-origin": "*" }; let SRV = { ferme: false, force: false };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; r.fulfill({ body: JSON.stringify(f === "magasin_fermeture_etat" ? SRV : null), contentType: "application/json", headers: ok }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magHeuresTest", "true");
    localStorage.setItem("magEleve", JSON.stringify({ code: "48213", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608PLCA1", profs: ["jeremy.raymond"], prenom: "" })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html"); await attendre(1500);
  const etat = () => p.evaluate(() => { HEURES = { jours: [], plages: [["08:00", "08:01"]], fermes: [] }; const e = etatMag(); return [e.ouvert, etatTxt(e)]; });
  let e = await etat(); vrai(e[0] === false, "Hors des heures : le magasin devrait être fermé au départ " + JSON.stringify(e));
  SRV = { ferme: false, force: true }; await attendre(2500); e = await etat();
  vrai(e[0] === true && /hors des heures/.test(e[1]), "« Ouvert hors des heures » : l'envoi reste bloqué " + JSON.stringify(e));
  SRV = { ferme: true, force: true }; await attendre(2500); e = await etat();
  vrai(e[0] === false || await p.$("#mgFerme"), "« Fermé » doit l'emporter sur « hors des heures » " + JSON.stringify(e));
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
  const a = await pageAdmin(b), REG = []; let S2 = { ferme: false, message: null, force: false };
  await a.context().route(/supabase\.co\/rest\/v1\/rpc\/magasin_(fermeture_etat|force_regler)/, r => { const d = JSON.parse(r.request().postData() || "{}");
    if (/force_regler/.test(r.request().url())) { REG.push(d); S2.force = d.p_force; return r.fulfill({ body: "true", contentType: "application/json", headers: ok }); }
    r.fulfill({ body: JSON.stringify(S2), contentType: "application/json", headers: ok }); });
  await a.evaluate(() => localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-essai")));
  await a.onglet("magasin"); await attendre(1200);
  vrai(await a.$("#mgFo") && /Ouvrir maintenant/.test(await a.textContent("#mgFo")), "Admin : bouton « Ouvrir maintenant » absent");
  await a.click("#mgFo"); await attendre(1200);
  vrai(REG.length === 1 && REG[0].p_force === true && REG[0].p_ens === "jeremy.raymond" && /Revenir à l'horaire/.test(await a.textContent("#mgFo")), "Admin : « Ouvrir maintenant » pas enregistré " + JSON.stringify(REG));
  if (process.env.CAPTURES) await (await a.$("#mgFm")).screenshot({ path: process.env.CAPTURES + "/admin-force.png" });
  await a.click("#mgFo"); await attendre(1200);
  vrai(REG.length === 2 && REG[1].p_force === false, "Admin : « Revenir à l'horaire » pas enregistré");
  vrai(!a.errs.length, a.errs.join(" | "));
});
test("Magasin : l'élève choisit avec quel enseignant il est; seul cet enseignant reçoit la commande; pas de question avec un seul enseignant", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), ENV = [], errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "panier_envoyer") { ENV.push(JSON.parse(r.request().postData())); o = { ok: true, id: "e" + ENV.length }; }
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1");
    localStorage.setItem("magEleve", JSON.stringify({ code: "48213", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608PLCA1", profs: ["sylvain.gagne"], prenom: "" })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html"); await attendre(1500);
  const remplir = () => p.evaluate(() => { PANIER = { [CAT[0].id]: 1 }; LS.set("magPanier", PANIER); panier(); });
  await remplir(); await attendre(500);
  vrai((await p.$$("#pQui [data-e]")).length === 2, "Le choix « Avec qui es-tu ? » ne paraît pas avec 2 enseignants");
  await p.click("#pEnv"); await attendre(400);
  vrai(!ENV.length && /Choisis/.test(await p.textContent("#pErr")), "Le panier part sans choix d'enseignant");
  await p.click('#pQui [data-e="sylvain.gagne"]'); await p.click("#pEnv"); await attendre(800);
  vrai(ENV.length === 1 && ENV[0].p_ens === "sylvain.gagne" && !ENV[0].p_profs, "La commande ne va pas seulement à l'enseignant choisi : " + JSON.stringify(ENV[0]));   /* 3 déc. */
  await remplir(); await attendre(500);
  vrai(await p.$eval('#pQui [data-e="sylvain.gagne"]', e => e.classList.contains("on")), "Le choix n'est pas retenu pour la journée");
  await p.evaluate(() => { MOI.profs = []; LS.set("magEleve", MOI); document.querySelector("#pF").click(); }); await remplir(); await attendre(500);
  vrai(!(await p.$("#pQui")), "Le choix paraît avec un seul enseignant");
  await p.click("#pEnv"); await attendre(800);
  vrai(ENV.length === 2 && !("p_avis" in ENV[1]), "Un seul enseignant : p_avis envoyé quand même");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Carte : s'ouvre seulement par le code QR de la fiche ou le code complet; le code à 5 chiffres seul ne suffit pas; le serveur ne garde que l'empreinte", async b => {   /* 27 nov. (Loi 25) */
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), R = {}, errs = []; let lu = 0;
  await c.route(/rpc\/carte_code_(ecrire|lire)/, r => { const a = JSON.parse(r.request().postData()), u = r.request().url(); let out;
    if (/ecrire/.test(u)) { const x = R[a.p_code]; out = !x || x.jeton === a.p_jeton; if (out) R[a.p_code] = { jeton: a.p_nouveau || a.p_jeton, data: a.p_data, ph: a.p_ph }; } else { lu++; out = { etat: "non" }; }
    r.fulfill({ body: JSON.stringify(out), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html"); await attendre(600);
  await p.addScriptTag({ url: "js/eleve-cartes.js" });
  vrai(await p.evaluate(() => ELEVE_CARTES.publierCode({ c: "48213", k: "K7Q9X2", p: "Marc Tremblay", g: "5333" })), "Publication refusée");
  vrai(R["48213"] && R["48213"].data === null && R["48213"].ph === null, "Le serveur reçoit encore la carte chiffrée");
  vrai(await p.evaluate(() => ELEVE_CARTES.publierCode({ c: "48213", k: "NEWK44", p: "Marc" }, "K7Q9X2")), "Nouvelle carte : empreinte non mise à jour");
  vrai(!(await p.evaluate(() => ELEVE_CARTES.publierCode({ c: "48213", k: "PIRATE", p: "Marc" }))), "N'importe qui peut remplacer la carte");
  await p.click("summary"); await p.fill("#cle", "48213"); await p.click("#ok"); await attendre(500);
  vrai(!(await p.evaluate(() => localStorage.getItem("mpCarte"))) && /code QR/.test(await p.textContent("#err")) && lu === 0, "Le code seul ouvre encore la carte");
  await p.fill("#cle", "MP-48213-K7Q9X2"); await p.click("#ok"); await attendre(600);
  vrai(/MP-48213-K7Q9X2/.test(await p.evaluate(() => localStorage.getItem("mpCarte"))), "Le code complet n'ouvre pas la carte");
  vrai(await p.evaluate(() => typeof garderPourDeBon === "function"), "La carte ne demande pas le stockage permanent");
  await p.evaluate(() => localStorage.removeItem("mpCarte")); const q = await c.newPage(); await q.goto(BASE + "carte.html#c=MP-51234-ZZZZ99&g=2608PLCA1&p=Lucas"); await attendre(700);
  vrai(/MP-51234-ZZZZ99/.test(await q.evaluate(() => localStorage.getItem("mpCarte"))) && (await q.textContent("#vP")).trim() === "Lucas", "Le code QR de la fiche n'ouvre pas la carte");
  vrai(!errs.length, errs.join(" | ")); await c.close();
});
test("Mon accès : le code QR mène aux livres (index.html#livres=…), l'iPad qui le scanne tente l'entrée et efface le #", async b => {   /* 28 nov. */
  const ctx = await b.newContext(), L = []; await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; });
  await ctx.route(/rpc\/coffre_lire/, r => { L.push(r.request().postData()); r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  /* 29 nov. : l'entrée passe par la carte + NIP (carte_acces_debut); plus d'ancienne entrée par coffre_lire (carte seule retirée) */
  const D = []; await ctx.route(/rpc\/carte_/, r => { D.push(r.request().url().match(/rpc\/(\w+)/)[1]); r.fulfill({ status: 404, body: "{}", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "index.html#livres=MP-12345-K7Q9X2");
  await p.waitForSelector("#cxOv .cx-err:not([hidden])", { timeout: 15000 }).catch(() => {});
  const msg = await p.evaluate(() => (document.querySelector("#cxOv .cx-err:not([hidden])") || {}).textContent || "");
  vrai(D[0] === "carte_acces_debut" && L.length === 0 && !/#/.test(p.url()) && /n'ouvre pas/.test(msg), "Le lien du code QR ne tente pas l'entrée (ou lit l'ancienne copie « carte seule ») (" + D.join(",") + " / " + L.length + ", " + p.url() + ", « " + msg + " »)");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("metierplus.app/acces : ouvre Mon accès; sur iPhone, le guide « écran d'accueil » s'affiche et l'adresse garde la carte pour l'icône", async b => {   /* 28 nov. */
  const { devices } = require("playwright"); const ctx = await b.newContext(Object.assign({}, devices["iPhone 13"], { serviceWorkers: "block" }));
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "carte.html#c=MP-12345-K7Q9X2&g=2608PLCA1&p=Lucas"); await attendre(700);
  await p.goto(BASE + "acces/"); await attendre(1500);
  vrai(/carte\.html\?installer=1#c=MP-12345-K7Q9X2/.test(p.url()), "L'adresse ne garde pas la carte : " + p.url());
  vrai(/Sur l'écran d'accueil/.test(await p.evaluate(() => document.body.innerText)), "Le guide iPhone ne s'affiche pas");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Comptoir : le NIP ouvre les prénoms (clé privée chiffrée avec le NIP), sans compte « Comptoir Magasin »", async b => {   /* 28 nov. */
  const ctx = await b.newContext({ serviceWorkers: "block" }), errs = [], D = {};
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; let o = null;
    if (f === "magasin_pub") o = D.pub; else if (f === "magasin_priv") o = D.priv;
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=prof"); await attendre(1200);
  const k = await p.evaluate(async () => { const S = crypto.subtle, b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), nip = "482913";
    const kp = await S.generateKey({ name:"ECDH", namedCurve:"P-256" }, true, ["deriveBits"]), pub = await S.exportKey("jwk", kp.publicKey), p8 = await S.exportKey("pkcs8", kp.privateKey);
    const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await S.deriveKey({ name:"PBKDF2", salt:sel, iterations:200000, hash:"SHA-256" }, await S.importKey("raw", new TextEncoder().encode("metier+|comptoir|" + nip), "PBKDF2", false, ["deriveKey"]), { name:"AES-GCM", length:256 }, false, ["encrypt"]);
    return { pub:{ kty:"EC", crv:"P-256", x:pub.x, y:pub.y }, priv:JSON.stringify({ s:b64(sel), i:b64(iv), c:b64(await S.encrypt({ name:"AES-GCM", iv }, k, p8)) }) }; });
  D.pub = k.pub; D.priv = k.priv;
  const env = await p.evaluate(() => pourComptoir("Lucas Tremblay"));
  vrai(/^E/.test(env || ""), "Approbation : le prénom n'est pas chiffré avec la clé du comptoir");
  const nom = await p.evaluate(async e => { await ouvrirClePriv("482913", "x"); const L = [{ code: "12345", prenom: e }]; await prenomsComptoir(L); return L[0].prenom; }, env);
  vrai(nom === "Lucas", "Comptoir : le NIP n'ouvre pas le prénom (" + nom + ")");
  const mauvais = await p.evaluate(async e => { localStorage.removeItem("magPriv"); await ouvrirClePriv("000000", "x"); const L = [{ code: "12345", prenom: e }]; await prenomsComptoir(L); return L[0].prenom; }, env);
  vrai(mauvais === "", "Comptoir : un mauvais NIP ouvre le prénom");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Distribuer les cartes à l'écran : un code QR à la fois, prénom seulement, liste cochée", async b => {   /* 27 nov. */
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(BASE + "passeport.html"); await attendre(1500);
  await p.evaluate(() => distribuer([{ id: "a", p: "Marc Tremblay", c: "12345", k: "K7Q9X2" }, { id: "b", p: "Lucas", c: "22222", k: "ZZZZ99" }], e => window.QRLib ? "data:," + e.c : ""));
  vrai((await p.$$("[data-i]")).length === 2, "La liste des élèves n'apparaît pas");
  await p.click("[data-i='0']"); await attendre(300);
  vrai(await p.evaluate(() => document.body.innerText.includes("Marc") && !document.body.innerText.includes("Tremblay") && document.querySelectorAll("img[src^='data:,']").length === 1), "Pas un seul code, ou nom de famille affiché");   /* 29 nov. : « data:, » = les codes du test seulement (le logo de la barre du haut est aussi une image data:) */
  await p.click("[data-ok]"); await attendre(200); vrai(/1 sur 2/.test(await p.evaluate(() => document.body.innerText)), "L'élève n'est pas coché");
  vrai(!errs.length, errs.join(" | "));
});
test("Plein écran : reste actif en changeant de page (coquille)", async b => {   /* 27 nov. (Jeremy : « je veux que ça reste en plein écran sur tout le site ») */
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }); await c.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.dernierId = "jeremy.raymond"; localStorage.etaitConnecte = "1"; });   /* 29 nov. : enseignant (sa barre a le menu de l'avatar) */
  const p = await c.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  /* 29 nov. : dans la coquille, le plein écran est dans le menu de l'avatar (plus de petit bouton dans la barre) */
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.goto(BASE + "labo.html"); await attendre(1200);
  vrai(await p.evaluate(() => !!document.getElementById("fsBtn") && !document.getElementById("fsBtn").getClientRects().length), "Plein écran : le petit bouton paraît encore dans la coquille");
  await p.click(".mc-av"); await attendre(400); await p.click('#accesMenu [data-m="plein"]'); await attendre(400);
  vrai(await p.evaluate(() => !!document.fullscreenElement), "Plein écran : la tuile du menu ne fonctionne pas");
  await p.evaluate(() => { const a = [...document.querySelectorAll("a[href]")].find(a => /\.html/.test(a.getAttribute("href")) && !a.target && a.getAttribute("href") !== location.pathname.split("/").pop()); a.click(); }); await attendre(2000);   /* 29 nov. : connecté, le 1er lien est celui du Labo (page courante) dans le rail */
  vrai(await p.evaluate(() => !!document.fullscreenElement && !!document.getElementById("mpCoquille")), "Plein écran : perdu en changeant de page");
  await p.goBack(); await attendre(1200); vrai(await p.evaluate(() => !document.getElementById("mpCoquille")), "Plein écran : le retour ne ferme pas la page ouverte");
  vrai(!errs.length, errs.join(" | ")); await c.close();
});

test("Horaire : ligne « on est ici » à l'heure actuelle dans la case d'aujourd'hui", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Toronto" }), errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.clock.install({ time: new Date("2026-12-01T10:15:00-05:00") });
  await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(800);
  await p.evaluate(async () => { const H = { maj:"2026-12-01", eleve:true, groupes:{ "2608PLC1":{ nom:"DEP 1" } }, profs:{ j:{ nom:"Jérémy", couleur:"#2f7fe0" } }, etiquettes:{}, avis:[],
      horaire:{ "2608PLC1":[{ d:"2026-12-01", de:"08:30", a:"11:50", type:"cours", module:"Raccordement", prof:"j" }, { d:"2026-12-01", de:"13:00", a:"16:20", type:"cours", module:"Plans", prof:"j" }] } };
    const s = document.createElement("script"); s.src = "js/horaire-groupe.js?v=55"; document.head.appendChild(s); await new Promise(r => s.onload = r);
    await mpHoraire.ouvrir({ eleve:true, groupe:"2608PLC1", fichier:"horaires/groupe-2608PLC1.chiffre.json", acces:{ session:{ id:"x", eleve:true }, eleve:true, lireProtege: async () => H } }); });
  await attendre(900);
  const L = await p.evaluate(() => [...document.querySelectorAll(".hg-ici-l")].map(x => [x.closest(".hg-dz") ? x.closest(".hg-dz").className : "", parseFloat((/([\d.]+)%/.exec(x.style.top) || [])[1]), x.dataset.h]));   /* 2 déc. : top en clamp(8px, X%, 100% - 8px) */
  vrai(L.length === 1 && /z-am/.test(L[0][0]) && Math.abs(L[0][1] - 52.5) < 1 && L[0][2] === "10 h 15", "Ligne ici : " + JSON.stringify(L));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Mon accès : message de l'enseignant (étiquette + « Aviser les élèves ») sous la salutation; « Vu » le cache", async b => {   /* 2 déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  let REP = null;   /* 3 déc. : l'élève accepte ou refuse le rendez-vous (rdv_repondre) */
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1]; if (f === "rdv_repondre") { if (r.request().method() === "POST") REP = JSON.parse(r.request().postData()).p_rep; return r.fulfill({ body: "true", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); } if (f === "echange_eleve") return r.fulfill({ body: JSON.stringify([{ d: "2026-12-03", h1: "08:00", de: "Jeremy", a: "Michel" }]), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); const o = /^message_lire/.test(f) ? [{ id: 7, t: new Date().toISOString(), texte: "Mardi 8 décembre, 8 h (Soudage) : Apporter : calculatrice", jusqu: "2026-12-08" }].concat(f === "message_lire_eleve" ? [{ id: 8, texte: "Récupération jeudi 13 h", perso: true, de: "Jeremy" }, { id: 9, texte: "Récupération avec Jeremy, jeudi 3 décembre, 13 h à 14 h", perso: true, rep: REP, rdv: { d: "2026-12-03", de: "13:00", a: "14:00", type: "Récupération", avec: "Jeremy" } }] : []) : f === "vote_lire" ? null : [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach");
  await p.waitForSelector("#vMsg .msgE", { timeout: 8000 }); vrai(/calculatrice/.test(await p.textContent("#vMsg")), "Message : texte absent");
  vrai(/Message pour toi · de Jeremy\s*Récupération jeudi/.test(await p.textContent("#vMsg")), "Message à un seul élève : absent ou mal étiqueté");   /* 2 déc. : message_lire_eleve */
  await p.click('#vMsg [data-id="8"] .lien'); await attendre(200);
  vrai(/Rendez-vous pour toi/.test(await p.textContent("#vMsg")) && await p.evaluate(() => (window.mpRdvPerso || []).length === 1 && mpRdvPerso[0].de === "13:00"), "Rendez-vous : pas transmis à l'horaire");
  await p.click('#vMsg [data-id="9"] [data-rr="oui"]'); await p.waitForFunction(() => /Tu as accepté/.test((document.getElementById("vMsg") || {}).textContent || ""), null, { timeout: 5000 }).catch(async () => { throw new Error("rdv : " + REP + " " + (await p.textContent("#vMsg")) + " " + errs.join("|")); });
  vrai(REP === "oui", "Rendez-vous : réponse de l'élève pas envoyée (" + REP + ")");
  while (await p.$("#vMsg .lien")) { await p.click("#vMsg .lien"); await attendre(150); } await attendre(200); vrai(!(await p.$("#vMsg")) && /7/.test(await p.evaluate(() => localStorage.mpMsgVus)), "Message : « Vu » ne le cache pas");
  /* l'horaire de l'élève reçoit le rendez-vous (étiquette « Pour toi »), sans toucher au fichier du groupe */
  const hr = await p.evaluate(async () => { sessionStorage.setItem("eleveMoi", JSON.stringify({ c: "20221", k: "K7Q9X2" })); if (!window.mpHoraire) await new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "js/horaire-groupe.js?v=55"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
    const H = { groupes:{ "2608PLC1":{ nom:"DEP 1" } }, profs:{}, etiquettes:{}, horaire:{ "2608PLC1":[{ d:"2026-12-03", de:"08:00", a:"11:50", type:"cours", module:"Soudage" }] } };
    const AC = { session:() => true, lireProtege:async () => H }; let ok; try { ok = await mpHoraire.ouvrir({ eleve:true, groupe:"2608PLC1", fichier:"horaires/groupe-2608PLC1.chiffre.json", acces:AC, perso:window.mpRdvPerso }); } catch(e){ return "err " + e.message; }
    await new Promise(r => setTimeout(r, 800)); const so = H.horaire["2608PLC1"].find(e => e.module === "Soudage");
    const L = H.horaire["2608PLC1"]; return [ok, L.length, L.filter(e => e.perso).map(e => e.module + "|" + e.et.join()).join(), H.etiquettes.pourtoi && H.etiquettes.pourtoi.nom, so && H.profs[so.prof] && H.profs[so.prof].nom]; });
  vrai(Array.isArray(hr) && hr[4] === "Michel", "Échange accepté : le prénom du remplaçant n'est pas dans l'horaire de l'élève " + JSON.stringify(hr));
  vrai(Array.isArray(hr) && hr[1] === 2 && hr[2] === "Récupération avec Jeremy|pourtoi" && hr[3] === "Pour toi", "Rendez-vous dans l'horaire : " + JSON.stringify(hr));
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

/* 4 déc. (Jeremy : « enlève la barre blanche dans le magasin ») : fondu sous la recherche collante = couleur du thème */
test("Magasin (thème foncé) : pas de barre blanche sous la recherche", async b => {
  const ctx = await b.newContext({ viewport: { width: 393, height: 760 }, serviceWorkers: "block" });
  await ctx.route(/supabase\.co/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("mpTheme", "milwaukee"); localStorage.setItem("magEleve", JSON.stringify({ code: "20221", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608PLC1", profs: ["jeremy.raymond"] })); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html"); await attendre(2000);
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector(".cherche"), "::after").backgroundImage);
  vrai(!/242, 244, 248|255, 255, 255/.test(bg), "Barre blanche : " + bg); await ctx.close();
});

/* 5 déc. (Jeremy, idée 4 « Ma journée », en option dans Paramètres) */
test("Mon accès : Ma journée (prochain cours, heure, local) et l'option dans Paramètres", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify({ comptes: { "g.essai": { eleve: true, nom: "Groupe" } } }), contentType: "application/json" }));
  await ctx.route(/horaires\/groupe-ESSAI\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify({ cles: { "g.essai": "E" } }), contentType: "application/json" }));
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1500);
  const t = await p.evaluate(async () => { const d = new Date(); d.setDate(d.getDate() + 1); const j = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    HOR = { g: "2608PLC1", f: "horaires/groupe-ESSAI.chiffre.json" }; await idbSet("session", { id: "g.essai", priv: {} });
    window.fabriquerAC = () => ({ lireProtege: async () => ({ horaire: { "2608PLC1": [{ d: j, de: "13:00", a: "16:00", type: "cours", module: "Soudage" }, { d: j, de: "08:00", a: "11:30", type: "cours", module: "Plans et devis", local: "104", etx: "Apporte ta calculatrice" }] } }) });
    await journee(); return (document.getElementById("vJour") || {}).textContent || "absent"; });
  vrai(/Ma journée · Demain/.test(t) && /8 h.*Plans et devis.*Local 104.*calculatrice.*13 h.*Soudage/.test(t), "Ma journée : " + t);
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/ma-journee.png" });
  /* 5 déc. (Jeremy : « les couleurs ne suivent pas le thème ») : thème Milwaukee = rouge, pas orange */
  vrai(await p.evaluate(() => { document.documentElement.classList.add("ec"); document.documentElement.dataset.th = "milwaukee"; return getComputedStyle(document.querySelector(".jr-h")).color; }) === "rgb(208, 38, 43)", "Ma journée : la couleur ne suit pas le thème");
  await p.click("#bReg"); await p.click('#reg .reg-o:has([data-reg="mpJourneeOff"])'); await attendre(300);
  vrai(!(await p.$("#vJour")) && await p.evaluate(() => localStorage.mpJourneeOff === "1"), "Ma journée : l'option ne la cache pas");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});

/* 8 déc. (Jeremy : « ça ne demande plus quand on autorise les notifs sur Apple ») : la page dit toujours où on en est */
test("Mon accès : notifications sur iPhone (pas installé : 3 étapes; déjà autorisées; refusées : chemin dans Réglages)", async b => {
  const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
  const ouvrir = async init => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", userAgent: UA });
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
    await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1")); if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1500); await p.click("#bReg"); await attendre(400); return [ctx, p]; };
  let [ctx, p] = await ouvrir(() => { delete window.PushManager; });   /* Safari, pas sur l'écran d'accueil */
  vrai(!(await p.isDisabled("#regNotif")) && /écran d'accueil/.test(await p.textContent("#reg [data-nt-s]")), "iPhone pas installé : interrupteur grisé ou sans message");
  await p.evaluate(() => { const n = document.getElementById("regNotif"); n.checked = true; n.onchange(); }); vrai(/Partager/.test(await p.textContent("#reg [data-nt-s]")) && !(await p.isChecked("#regNotif")), "iPhone pas installé : les étapes ne s'affichent pas"); await ctx.close();
  [ctx, p] = await ouvrir(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); window.PushManager = window.PushManager || function(){}; Object.defineProperty(Notification, "permission", { get: () => "granted" }); });
  vrai(/Déjà autorisées sur cet iPhone/.test(await p.textContent("#reg [data-nt-s]")), "Déjà autorisées : " + await p.textContent("#reg [data-nt-s]")); await ctx.close();
  [ctx, p] = await ouvrir(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); window.PushManager = window.PushManager || function(){}; Object.defineProperty(Notification, "permission", { get: () => "denied" }); });
  vrai(/Réglages → Notifications → Mon accès/.test(await p.textContent("#reg [data-nt-s]")), "Refusées : " + await p.textContent("#reg [data-nt-s]")); await ctx.close();
});

test("Mon accès : paramètres (roue dentée à côté du nom) : apparence, grande animation, vibration, changer d'élève", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1500);
  vrai(!(await p.isVisible(".th-seg")) && !(await p.isVisible("#oublier")), "Paramètres : l'apparence et « Changer d'élève » ne sont plus au bas de la page");
  await p.click("#bReg"); await attendre(400); vrai(await p.isVisible("#regNotif") || await p.isVisible('#reg .reg-o:has(#regNotif)'), "Paramètres : réglage Notifications absent"); vrai(await p.isVisible("#reg .th-seg") && await p.isVisible("#oublier") && await p.isVisible('#reg a[href="confidentialite.html"]'), "Paramètres : contenu");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/mon-acces-parametres.png" });
  /* Changer mon NIP (4 déc.) : confirmation différente refusée; NIP actuel incorrect = message, rien de changé */
  const NIPA = []; await p.route(/rpc\/carte_acces_(debut|ouvrir|nip_changer)$/, r => { const f = r.request().url().match(/carte_acces_(\w+)$/)[1]; NIPA.push(f);
    r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(f === "debut" ? { r: "nip", sel: "AAAAAAAAAAAAAAAAAAAAAA==" } : { r: "mauvais" }) }); });
  await p.evaluate(() => localStorage.setItem("mpCarte", JSON.stringify({ c: "MP-20221-K7Q9X2", g: "2608PLC1", p: "Zach" })));
  await p.click("#nipB"); await p.fill("#nip0", "ab123"); await p.fill("#nip1", "QX7Z2"); await p.fill("#nip2", "QX7Z3"); await p.click("#nipOk");
  vrai(/pas pareils/.test(await p.textContent("#nipM")) && !NIPA.length, "NIP : confirmation différente " + await p.textContent("#nipM"));
  await p.fill("#nip2", "QX7Z2"); await p.click("#nipOk"); await p.waitForFunction(() => /incorrect/.test(document.getElementById("nipM").textContent), null, { timeout: 15000 }).catch(() => {});
  vrai(/NIP actuel incorrect/.test(await p.textContent("#nipM")) && !NIPA.includes("nip_changer"), "NIP : mauvais NIP actuel " + await p.textContent("#nipM") + " " + NIPA.join(","));
  await p.click('#reg .reg-o:has([data-reg="mpAnimOff"])'); vrai(await p.evaluate(() => localStorage.mpAnimOff === "1"), "Grande animation : pas retenue");
  await p.click("#regX"); vrai(!(await p.isVisible("#reg")), "Paramètres : ne se ferme pas"); vrai(!errs.length, errs.join(" | ")); await ctx.close();
});

/* 4 déc. (Jeremy : « améliorer la réception des messages dans Mon accès en plein écran ») : un message envoyé pendant que l'icône
   d'écran d'accueil est ouverte arrive au retour à l'écran, sans recharger la page */
test("Mon accès : un nouveau message arrive au retour à l'écran (icône d'écran d'accueil, sans recharger)", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = []; const L = []; let VO = null, CE = { etat: "attente" };
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1];
    r.fulfill({ body: JSON.stringify(/^message_lire/.test(f) ? L : f === "vote_lire" ? VO : f === "vote_deja" ? false : f === "panier_etat" ? CE : null), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("magEnvois", JSON.stringify([{ id: "p1", code: "20221", t: Date.now() - 6e5, n: 3 }])); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await p.waitForFunction(() => window.MSG_K, null, { timeout: 8000 });
  vrai(!(await p.$("#vMsg .msgE")), "Aucun message au départ");
  L.push({ id: 41, texte: "Apportez vos lunettes demain", d: new Date().toISOString(), de: "Jeremy" });
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForSelector('#vMsg .msgE[data-id="41"]', { timeout: 5000, state: "attached" }).catch(() => { throw new Error("Message pas reçu au retour à l'écran"); });
  const arr = await p.evaluate(() => (document.getElementById("msgArr") || {}).textContent || "absent; vivant=" + window.MSG_VIVANT + " anim=" + !!Element.prototype.animate + " rm=" + matchMedia("(prefers-reduced-motion: reduce)").matches);
  vrai(/Nouveau message de Jeremy/.test(arr), "Grosse enveloppe « Nouveau message » absente : " + arr + " " + errs.join("|"));
  await p.waitForSelector('#vMsg .msgE[data-id="41"]', { timeout: 6000 }); vrai(!(await p.$("#msgArr")), "L'enveloppe ne s'est pas posée");
  /* rendez-vous et changement d'horaire : leur propre icône (4 déc.) */
  for (const [m, titre, cl, lib] of [[{ id: 42, texte: "Récupération avec Jeremy", de: "Jeremy", perso: true, rdv: { d: "2026-12-08", de: "13:00", a: "14:00" } }, /Nouveau rendez-vous/, "rdv", /Rendez-vous pour toi/],
      [{ id: 43, texte: "Changement d'horaire : Soudage (mardi 8 déc.) : maintenant de 8 h à 11 h.", de: "Jeremy" }, /Ton horaire change/, "hor", /Ton horaire change/]]) {
    L.push(m); await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.waitForSelector('#vMsg .msgE[data-id="' + m.id + '"]', { timeout: 5000, state: "attached" });
    const t = await p.evaluate(() => (document.getElementById("msgArr") || {}).textContent || "absent"); vrai(titre.test(t), "Arrivée " + cl + " : " + t);
    await p.waitForSelector('#vMsg .msgE[data-id="' + m.id + '"]', { timeout: 6000 });
    vrai(await p.$('#vMsg .msgE[data-id="' + m.id + '"] .msgI.' + cl) && lib.test(await p.textContent('#vMsg .msgE[data-id="' + m.id + '"]')), "Icône ou étiquette " + cl);
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/msg-" + cl + ".png" }); }
  vrai(!/Changement d'horaire :/.test(await p.textContent("#vMsg")), "Le préfixe « Changement d'horaire : » ne doit pas s'afficher");
  /* 5 déc. : glisser un message = Vu */
  await p.evaluate(() => { const k = document.querySelector('#vMsg .msgE[data-id="41"]'), y = k.getBoundingClientRect().top + 20, ev = (t, x) => k.dispatchEvent(new PointerEvent(t, { pointerType: "touch", pointerId: 11, clientX: x, clientY: y, bubbles: true }));
    ev("pointerdown", 100); ev("pointermove", 120); ev("pointermove", 220); ev("pointermove", 260); ev("pointerup", 260); }); await attendre(800);
  vrai(!(await p.$('#vMsg .msgE[data-id="41"]')) && await p.evaluate(() => JSON.parse(localStorage.mpMsgVus || "[]").includes(41)), "Message : glisser ne l'archive pas");
  /* sondage (4 déc., Jeremy : « les sondages devraient apparaître de la même façon ») */
  VO = { mois: "2026-12", data: { t: "op", q: "Sortie de fin d'année ?", o: ["Oui", "Non"], c: { "20221": "x" } } };
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForFunction(() => document.getElementById("msgArr"), null, { timeout: 5000 }).catch(() => { throw new Error("Sondage : pas d'arrivée en grand"); });
  vrai(/Nouveau sondage\s*Sortie de fin d'année/.test(await p.textContent("#msgArr")), "Sondage : " + await p.textContent("#msgArr"));
  await p.waitForSelector("#bVote:not([hidden])", { timeout: 6000 }); await p.waitForFunction(() => !document.getElementById("msgArr"), null, { timeout: 6000 });
  vrai(/Répondre au sondage/.test(await p.textContent("#bVote")), "Bouton du sondage absent");
  /* commande au magasin suivie en direct (4 déc., idée 6) */
  vrai(/Ma commande au magasin · 3 articles\s*En attente/.test(await p.textContent("#vCmd")), "Commande : " + await p.textContent("#vCmd").catch(() => "absente"));
  await p.evaluate(() => { document.getElementById("vCmd").remove(); return Promise.all([cmdSuivi(MSG_K), cmdSuivi(MSG_K), cmdSuivi(MSG_K)]); }); vrai((await p.$$("#vCmd")).length === 1, "Commande en double (4 déc.)");
  CE = { etat: "remis", lieu: "4" }; await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForFunction(() => /Ta commande est prête/.test((document.getElementById("msgArr") || {}).textContent || ""), null, { timeout: 5000 }).catch(() => { throw new Error("Commande prête : pas d'arrivée en grand"); });
  vrai(/boîte 4/.test(await p.textContent("#msgArr")), "Commande : la boîte manque");
  await p.waitForFunction(() => !document.getElementById("msgArr"), null, { timeout: 6000 }); vrai(/Prête · boîte 4/.test(await p.textContent("#vCmd")), "Commande : étape " + await p.textContent("#vCmd"));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/mon-acces-commande.png" });
  /* prête pendant qu'il était ailleurs : à la réouverture, une seule arrivée en grand (« prête », jamais « acceptée ») */
  CE = { etat: "remis", lieu: "comptoir" }; await p.reload(); await p.waitForFunction(() => /Ta commande est prête/.test((document.getElementById("msgArr") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => { throw new Error("Réouverture : pas d'arrivée « prête »"); });
  vrai(/au comptoir/.test(await p.textContent("#msgArr")), "Réouverture : lieu"); await p.waitForFunction(() => !document.getElementById("msgArr"), null, { timeout: 6000 });
  await p.reload(); await attendre(2500); vrai(!(await p.$("#msgArr")), "Réouverture : l'arrivée ne doit pas rejouer");
  /* 5 déc. (Jeremy) : acceptée = jaune (attendre la préparation), pas vert */
  vrai(await p.evaluate(() => { const z = document.createElement("a"); z.id = "vCmdT"; z.className = "cmdS approuve"; z.style.cssText = ""; document.body.append(z);
    z.id = "vCmd"; const k = getComputedStyle(z).getPropertyValue("--k").trim(); z.remove(); return k; }) === "#E8A317", "Commande acceptée : pas jaune");
  vrai(await p.evaluate(() => { const h = document.documentElement, t0 = h.dataset.th, c0 = h.className; h.classList.add("ec"); h.dataset.th = "or"; const z = document.createElement("a"); z.className = "cmdS remis"; document.body.append(z); z.id = "vCmd";
    const k = getComputedStyle(z).getPropertyValue("--k").trim(); z.remove(); h.dataset.th = t0 || ""; h.className = c0; return k; }) === "#1e8a55", "Thème Or : « Prête » doit être verte");
  /* 5 déc. (Jeremy : « on pourrait swiper pour la faire disparaître ») : glisser la carte la retire; elle revient si l'état change */
  await p.evaluate(() => { const k = document.getElementById("vCmd"), y = k.getBoundingClientRect().top + 20, ev = (t, x) => k.dispatchEvent(new PointerEvent(t, { pointerType: "touch", pointerId: 9, clientX: x, clientY: y, bubbles: true }));
    ev("pointerdown", 300); ev("pointermove", 280); ev("pointermove", 200); ev("pointermove", 120); ev("pointerup", 120); }); await attendre(700);
  vrai(!(await p.$("#vCmd")), "Commande : glisser ne la retire pas"); await p.reload(); await attendre(2500); vrai(!(await p.$("#vCmd")), "Commande : revient après réouverture");
  CE = { etat: "remis", lieu: "comptoir", t_recupere: new Date().toISOString() }; await p.evaluate(() => cmdSuivi(MSG_K)); await attendre(800);
  vrai(!!(await p.$("#vCmd")), "Commande : ne revient pas quand l'état change");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

/* 2 déc. (Jeremy : « carte qui se retourne ») : verso = mon parcours (début, outils autorisés publiés par numéro, badges élève du mois) */
test("Horaire dans la base : horaires/… est lu dans Supabase s'il y est, sinon le fichier du site (21 déc.)", async b => {
  const ctx = await b.newContext({ serviceWorkers: "block" }), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  let n = 0; await p.route(/rpc\/horaire_fichiers_lire/, r => { n++; r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ "horaires/eleves.json": JSON.stringify({ v: 1, maj: "base", groupes: {} }) }) }); });
  await p.goto(BASE + "carte.html"); await attendre(800);
  const r = await p.evaluate(async () => { const a = await (await fetch("horaires/eleves.json", { cache: "no-cache" })).json(), f = await (await fetch("horaires/fermetures.json")).json(), c = await (await fetch("reglages.json")).json(); return { a: a.maj, f: !!f, c: !!c }; });
  vrai(r.a === "base" && r.f && r.c && n === 1, "Lecture : " + JSON.stringify(r) + " appels " + n);
  await p.unroute(/rpc\/horaire_fichiers_lire/); await p.route(/rpc\/horaire_fichiers_lire/, r => r.fulfill({ status: 404, body: "" }));
  const r2 = await p.evaluate(async () => { mpHoraireBase.oublier(); return (await (await fetch("horaires/eleves.json")).json()).maj; });
  vrai(r2 && r2 !== "base", "Base absente : le fichier du site n'est pas lu (" + r2 + ")");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Mon accès : plus de médailles ni de badges de compétence (21 déc., Jeremy : « ça fait enfantin »)", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = []; let appel = false;
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  await ctx.route(/rpc\/mention_lire_eleve/, r => { appel = true; r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ mentions: [{ type: "pairs", t: new Date().toISOString() }], nonm: 0, abs: 0 }) }); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(3500);
  vrai(!(await p.$("#orRev.mrev")) && !appel, "Une médaille (mention) est encore chargée ou révélée");
  vrai(await p.$eval(".mag2", x => x.offsetHeight > 100), "Carte Magasin absente");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Mon accès : édition Or de l'élève du mois (code OR-XXXX vérifié par empreinte; mauvais code refusé)", async b => {   /* 1er déc. */
  const d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  const h = require("crypto").createHash("sha256").update("metier+|or|" + mois + "|OR-7K2P").digest("hex");
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/reglages\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ or: { mois, h: { "2608PLC1": h } } }) }));
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1200);
  vrai(await p.$eval('.th-seg [data-th="or"]', x => x.hidden), "Or : bouton visible sans code");
  await regOuvrir(p); await p.click("#orB"); await p.type("#orI", "OR-AAAA"); await p.click("#orF .btn"); await attendre(600);
  vrai(/ne fonctionne pas/.test(await p.textContent("#orM")) && await p.getAttribute("html", "data-th") !== "or", "Or : mauvais code accepté");
  await p.fill("#orI", ""); await p.type("#orI", "or 7k2p"); await p.click("#orF .btn"); await attendre(800);
  const ob = await p.evaluate(() => [document.documentElement.dataset.th, localStorage.mpOr, document.getElementById("orM").textContent]);
  vrai(ob[0] === "or" && ob[1] === mois, "Or : bon code refusé " + JSON.stringify(ob));
  /* 2 déc. : code QR (carte.html#or=OR-XXXX) : débloqué tout seul, sans perdre la carte du même # */
  await p.evaluate(() => { localStorage.removeItem("mpOr"); localStorage.removeItem("mpTheme"); });
  await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach&or=OR-7K2P"); await p.reload(); await attendre(1800);
  const oq = await p.evaluate(() => [localStorage.mpOr, JSON.parse(localStorage.mpCarte || "{}").c, location.hash, localStorage.mpOrAttente]);
  vrai(oq[0] === mois && oq[1] === "MP-20221-K7Q9X2" && !/or=/.test(oq[2]) && !oq[3], "Or par code QR : " + JSON.stringify(oq));
  await ctx.close();
  /* 2 déc. (« que ça marche sur iPhone sans code ») : l'enseignant choisit l'élève → sa carte se reconnaît seule (or.e = empreinte carte + clé); une autre carte non */
  const he = require("crypto").createHash("sha256").update("metier+|or|" + mois + "|carte|20221|K7Q9X2").digest("hex");
  for (const [carte, attendu] of [["MP-20221-K7Q9X2", true], ["MP-20222-K7Q9X2", false]]) {
    const c3 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    await c3.route(/reglages\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ or: { mois, e: { "2608PLC1": he } } }) }));
    await c3.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
    const q = await c3.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "carte.html#c=" + carte + "&g=2608PLC1&p=Zach"); await attendre(1800);
    const r = await q.evaluate(() => [localStorage.mpOr || "", document.documentElement.dataset.th, (document.getElementById("orM") || {}).textContent || "", !!document.getElementById("orRev")]);
    if (attendu) vrai(r[3] && /Zach/.test(await q.textContent("#orRev .orv-t")), "Élève du mois : pas de révélation plein écran");   /* 2 déc. */
    vrai(attendu ? r[0] === mois && r[1] === "or" && /élève du mois/.test(r[2]) : !r[0] && r[1] !== "or", "Or choisi par l'enseignant (" + carte + ") : " + JSON.stringify(r)); await c3.close(); }
  /* 4 déc. (Jeremy : « quand j'ai changé l'élève du mois, l'ancien a encore la version Or ») : l'ancien élève perd l'Or à la prochaine ouverture */
  { const c4 = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); let E = { "2608PLC1": he };
    await c4.route(/reglages\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ or: { mois, e: E } }) }));
    await c4.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
    const q = await c4.newPage(); q.on("pageerror", e => errs.push(e.message)); await q.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1800);
    await q.evaluate(() => { const o = document.getElementById("orRev"); if (o) o.remove(); });
    vrai(await q.evaluate(() => localStorage.mpOr) === mois, "Changement d'élève du mois : l'Or n'était pas actif au départ");
    E = { "2608PLC1": require("crypto").createHash("sha256").update("metier+|or|" + mois + "|carte|20222|K7Q9X2").digest("hex") };   /* l'enseignant choisit un autre élève */
    await q.goto(BASE + "carte.html"); await attendre(1800);
    const r = await q.evaluate(() => [localStorage.mpOr || "", document.documentElement.dataset.th, localStorage.mpOrHist || "[]", !document.querySelector('.th-seg [data-th="or"]') || document.querySelector('.th-seg [data-th="or"]').hidden]);
    vrai(!r[0] && r[1] !== "or" && r[3], "Changement d'élève du mois : l'ancien garde l'Or " + JSON.stringify(r));
    vrai(r[2].includes(mois), "Changement d'élève du mois : l'ancien a perdu son badge (il doit le garder) " + r[2]);   /* 4 déc. 10 h 32 (Jeremy) */
    /* badge perdu par la version de 9 h 59 : il revient (la révélation du mois a été vue) */
    await q.evaluate(m => { localStorage.mpOrHist = "[]"; localStorage.mpOrRevele = m; }, mois); await q.reload(); await attendre(1800);
    vrai((await q.evaluate(() => localStorage.mpOrHist || "")).includes(mois), "Badge de l'élève du mois pas rétabli"); await c4.close(); }
  vrai(!errs.length, "Erreurs : " + errs.join(" | "));
});

test("Mon accès : apparence Clair / Foncé / Milwaukee (gardée sur l'appareil, partout, jamais au Portail)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/reglages\.json/, r => r.fulfill({ contentType: "application/json", body: "{}" }));   /* indépendant des apparences réglées par Jeremy */
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1200);
  vrai(await p.getAttribute("html", "data-th") === "clair" && await p.getAttribute('.th-seg [data-th="clair"]', "aria-pressed") === "true", "Apparence : Clair par défaut");
  await regOuvrir(p); await p.click('.th-seg [data-th="milwaukee"]'); await attendre(300);
  vrai(await p.getAttribute("html", "data-th") === "milwaukee" && await p.evaluate(() => localStorage.mpTheme) === "milwaukee", "Apparence : Milwaukee pas appliqué");
  vrai(await p.evaluate(() => /ff4a4e/i.test(decodeURIComponent(getComputedStyle(document.querySelector('#bBoutons a[href^="index.html"]')).getPropertyValue("--ti")))), "Apparence : icônes pas rouges en Milwaukee");
  vrai(await p.evaluate(() => /rgb\(14, 14, 14\)/.test(getComputedStyle(document.documentElement).backgroundColor)), "Apparence : fond pas noir");
  await p.goto(BASE + "coupe.html"); await attendre(400); vrai(await p.getAttribute("html", "data-th") === "milwaukee", "Apparence : pas suivie dans les outils");
  /* 21 déc. : thème DeWalt (noir et jaune, logo DeWalt) */
  await p.goto(BASE + "carte.html"); await attendre(800); await regOuvrir(p); await p.click('.th-seg [data-th="dewalt"]'); await attendre(300);
  vrai(await p.getAttribute("html", "data-th") === "dewalt" && await p.evaluate(() => /febd17/i.test(decodeURIComponent(getComputedStyle(document.querySelector('#bBoutons a[href^="index.html"]')).getPropertyValue("--ti"))) && /rgb\(14, 14, 14\)/.test(getComputedStyle(document.documentElement).backgroundColor) && /dewalt\.png/.test(getComputedStyle(document.querySelector('.th-seg [data-th="dewalt"] i')).backgroundImage)), "Apparence : DeWalt (fond noir, icônes jaunes, logo)");
  if (process.env.CAPTURES) { await p.keyboard.press("Escape"); await attendre(400); await p.screenshot({ path: process.env.CAPTURES + "/theme-dewalt.png" }); }
  await p.goto(BASE + "carte.html"); await attendre(800); await regOuvrir(p); await p.click('.th-seg [data-th="rose"]'); await attendre(300);
  vrai(await p.getAttribute("html", "data-th") === "rose" && await p.evaluate(() => /d93a82/i.test(decodeURIComponent(getComputedStyle(document.querySelector('#bBoutons a[href^="index.html"]')).getPropertyValue("--ti")))), "Apparence : Rose (icônes roses)");
  await p.goto(BASE + "magasin.html?mode=prof"); await attendre(400); vrai(await p.getAttribute("html", "data-th") !== "milwaukee", "Apparence : appliquée au Portail des enseignants");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Mon accès : thèmes permis par l'enseignant pour le groupe (reglages.json themes)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.route(/reglages\.json/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ themes: { "2608PLC1": ["fonce"] } }) }));
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); if (!sessionStorage.vu) { localStorage.setItem("mpTheme", "milwaukee"); sessionStorage.vu = 1; } });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=Zach"); await attendre(1500);
  vrai(await p.getAttribute("html", "data-th") === "clair", "Thèmes permis : Milwaukee retiré mais encore appliqué");
  await regOuvrir(p); vrai(await p.isVisible('.th-seg [data-th="fonce"]') && !(await p.isVisible('.th-seg [data-th="milwaukee"]')) && !(await p.isVisible('.th-seg [data-th="rose"]')), "Thèmes permis : mauvais choix offerts");
  await p.goto(BASE + "coupe.html"); await attendre(300); await p.evaluate(() => localStorage.setItem("mpTheme", "milwaukee")); await p.reload(); await attendre(300);
  vrai(await p.getAttribute("html", "data-th") === "clair", "Thèmes permis : un outil applique un thème retiré");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Magasin : « Annuler » 5 s avant l'envoi du panier ou de l'absence", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html"); await attendre(500);
  await p.evaluate(() => { window.__mpDelaiEnvoi = 2; window.__r1 = attendreAnnuler("Panier envoyé à ton enseignant").then(v => window.__v1 = v); });
  await attendre(400); vrai(await p.isVisible("#mpAnn button"), "Annuler : barre absente"); await p.click("#mpAnn button"); await attendre(300);
  vrai(await p.evaluate(() => window.__v1) === false && /annulé/.test(await p.textContent("#mpAnn")), "Annuler : l'envoi n'est pas annulé");
  await attendre(1600); await p.evaluate(() => attendreAnnuler("Absence").then(v => window.__v2 = v)); await attendre(2600);
  vrai(await p.evaluate(() => window.__v2) === true && !(await p.$("#mpAnn")), "Annuler : l'envoi ne part pas après le délai");
  await p.evaluate(() => { window.__mpDelaiEnvoi = undefined; }); vrai(await p.evaluate(() => attendreAnnuler("x")) === true, "Annuler : délai sous les tests automatiques");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Garde « Réservé aux enseignants » : titre lisible sur la Gestion d'atelier (pas foncé sur foncé)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" });
  const p = await ctx.newPage(); await p.goto(BASE + "outils-atelier.html"); await attendre(2500);
  vrai(await p.evaluate(() => { const h = document.querySelector("#gardeOv h1"); return !h || getComputedStyle(h).color === "rgb(242, 239, 234)"; }), "Garde : titre foncé sur fond foncé");
  await ctx.close();
});

test("Prénom : toujours une majuscule au début (Mon accès, magasin, registre)", async b => {   /* 1er déc. */
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => localStorage.setItem("bienvenueVu", "1"));
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "carte.html#c=MP-20221-K7Q9X2&g=2608PLC1&p=zach"); await attendre(1200);
  vrai(await p.textContent("#vP") === "Zach" && /Zach/.test(await p.textContent("#vSal")), "Mon accès : prénom sans majuscule " + await p.textContent("#vP"));
  vrai(await p.evaluate(() => majP("marie-ève") === "Marie-Ève" && majP("  jean ") === "Jean"), "majP");
  await p.goto(BASE + "magasin.html"); await attendre(600); vrai(await p.evaluate(() => majP("zoé") === "Zoé"), "Magasin : majP");
  { const src = require("fs").readFileSync(__dirname + "/../../js/classe-donnees.js", "utf8"); const m = src.match(/function prenom\(v\)\{[\s\S]*?return p; \}/);
    vrai(m && new Function(m[0] + "; return prenom;")()("léa b") === "Léa B.", "Registre : prénom sans majuscule"); }
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Absences : l'élève signale une absence depuis Ma carte (motif, enseignant, avertissements)", async b => {   /* 27 nov. */
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); let sent = null; const errs = [];
  await c.addInitScript(() => { localStorage.mpCarte = JSON.stringify({ c: "MP-48213-K7Q9X2", g: "2602PLCA1", p: "Marc", t: 1 }); });
  await c.route(/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = [];
    if (f === "absence_signaler") { sent = a; o = { ok: true, id: "x1" }; } else if (f === "absence_eleve") o = [{ id: "a", genre: "absence", du: "2099-12-01", au: "2099-12-01", part: "j", motif: 2, vu: true }];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=absence"); await attendre(1200);
  /* 30 nov. (Jeremy : appareils partagés, « on exige le mot de passe ») : sans le NIP de cette carte, pas de formulaire */
  await p.evaluate(() => { document.getElementById("cxOv")?.remove(); window.nipVerifie = async () => false; return absences(); }); await attendre(300);
  vrai(/NIP requis/.test(await p.textContent("#app")) && !(await p.$("#abOk")), "Absences : formulaire montré sans NIP");
  await p.evaluate(() => { window.nipVerifie = async () => true; window.trouverEleve = async () => [{ ens: "jeremy.raymond", groupe: "2602PLCA1", profs: ["jeremy.raymond", "michel.beauchesne", "autre.prof"] }]; return absences(); }); await attendre(600);
  await p.click("#abOk"); await attendre(150); vrai(/motif/.test(await p.textContent("#abE")), "Absences : pas d'erreur sans motif");
  /* 28 nov. : motif « motivée selon le règlement » + le « i » qui affiche le règlement */
  vrai(!!(await p.$('[data-m="7"]')) && !(await p.$('[data-m="2"]')), "Absences : motif « motivée selon le règlement » absent (ou ancien motif encore offert)");
  /* 3 déc. (Jeremy : « on simplifie les motifs pour éviter de récolter toute donnée sur un élève ») : deux choix seulement */
  vrai(await p.evaluate(() => [...document.querySelectorAll(".abM [data-m]")].map(b => b.textContent.trim()).join("|")) === "Motivée selon le règlement|Non motivée", "Absences : il reste d'autres motifs que motivée / non motivée");
  await p.click("#abReg"); await attendre(150); vrai(/10 %/.test(await p.textContent("#abRegT")) && await p.isVisible("#abRegT"), "Absences : le « i » n'affiche pas le règlement");
  await p.click('[data-m="6"]'); await attendre(150); vrai(/non motivée/.test(await p.textContent(".abC:nth-of-type(4)") + await p.textContent("#app")), "Absences : pas d'avertissement pour « Autre »");
  await p.click('[data-e="jeremy.raymond"]'); await attendre(150); await p.click("#abOk"); await attendre(500);
  /* 3 déc. (Jeremy : Alexis absent la journée, Michel à l'horaire l'après-midi) : journée complète = tous les enseignants du groupe qui peuvent la recevoir */
  vrai(sent && sent.p_profs.slice().sort().join() === "jeremy.raymond,michel.beauchesne" && /^[ER]/.test(sent.p_data["michel.beauchesne"] || ""), "Absence d'une journée : pas envoyée à tous les enseignants du groupe " + JSON.stringify(sent && sent.p_profs));
  vrai(sent && sent.p_code === "48213" && sent.p_cle === "K7Q9X2" && sent.p_profs.includes("jeremy.raymond") && sent.p_motif === undefined && sent.p_genre === undefined
    && /^[ER]/.test(sent.p_data["jeremy.raymond"] || "") && sent.p_data._e, "Absences : signalement mal envoyé (doit être chiffré) " + JSON.stringify(sent));
  /* 27 nov. : le motif est chiffré; l'élève le relit avec la clé de sa carte */
  vrai(await p.evaluate(async d => { const u = b64d(d), o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:"AES-GCM", iv:u.subarray(0, 12) }, await cleAbs("48213", "K7Q9X2"), u.subarray(12)))); return o.m === 6 && o.g === "absence"; }, sent.p_data._e), "Absences : la copie de l'élève ne se déchiffre pas");
  vrai(/signalée/.test(await p.textContent("#app")), "Absences : pas de confirmation");
  vrai(!/Apporte ta preuve/.test(await p.textContent("#app")), "Absences : « Apporte ta preuve » pour un motif non motivé");
  await p.click("#abAutre"); await attendre(300); await p.click('[data-m="7"]'); await attendre(150); await p.click("#abOk"); await attendre(600);
  vrai(/Apporte ta preuve/.test(await p.textContent("#app")), "Absences : pas d'avertissement « Apporte ta preuve » après l'envoi (motivée)");
  vrai(!errs.length, errs.join(" | ")); await c.close();
});

test("Facture : l'élève (sa carte) fait une facture, importe ses raccords du magasin, le client signe, PDF", async b => {
  const c = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: "block", acceptDownloads: true }), S = {}, errs = [];
  /* groupe en DEP 2 aujourd'hui (début il y a 6 mois) : seule session où la facture est permise (reglages.json) */
  await c.addInitScript(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); const g = String(d.getFullYear() % 100) + String(d.getMonth() + 1).padStart(2, "0") + "PLCA1";
    localStorage.mpCarte = JSON.stringify({ c: "MP-48213-K7Q9X2", g, p: "Marc", t: 1 }); });
  await c.route(/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
    if (f === "coffre_lire") o = S[a.p_id] ? [{ data: S[a.p_id] }] : []; else if (f === "coffre_ecrire") { S[a.p_id] = a.p_data; o = true; }
    else if (f === "panier_materiel_eleve") o = a.p_code === "48213" ? [{ panier: "a1", jour: "2026-11-25", n: "ABS-C90-2", nom: "Coude 90° ABS 2 po", q: 6 }, { panier: "a1", jour: "2026-11-25", n: "CU-T-34", nom: "Té cuivre 3/4 po", q: 2 }, { panier: "b2", jour: "2026-11-20", n: "PEX-12", nom: "Tuyau PEX 1/2 po", q: 3 }] : [];
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const pub = require("crypto").createHash("sha256").update("metier+|coffres-pub|jeremy.raymond").digest("hex"), PUBC = t => JSON.stringify({ at:{}, cf:{ c1:{ nom:"Coffre 4", tour:t, eqc:["48213", "51234"] } } }); S[pub] = PUBC(2);
  const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "facture.html"); await attendre(1200);
  /* début : l'équipe crée son entreprise (coffre trouvé tout seul, équipier 51234) */
  vrai(/Notre entreprise/.test(await p.textContent("#app")) && /Coffre 4 · avec 51234/.test(await p.textContent("#app")), "Écran « Notre entreprise » / coffre non trouvé");
  await p.fill('[data-e="nom"]', "Plomberie Marc inc."); await p.click('[data-ic="flamme"]'); await p.click('[data-co="2"]'); await p.click("#eOk"); await attendre(600);
  await p.click("#nv"); await attendre(300);
  vrai(/@exemple\.com$/.test(await p.inputValue('[data-c="client.courriel"]')) && /418 555-/.test(await p.inputValue('[data-c="client.tel"]')), "Client fictif non tiré au hasard");
  await p.fill('[data-c="client.nom"]', "Mme Gagnon"); await p.press('[data-c="client.nom"]', "Tab");
  vrai(!!(await p.$(".fst.ok")), "Facture : l'étape Client n'est pas cochée");   /* 26 nov. : facture en 4 étapes */
  await p.click('.fnav [data-et="2"]'); await attendre(200);
  await p.fill('[data-l="mo.0.h"]', "3"); await p.press('[data-l="mo.0.h"]', "Tab"); await p.fill('[data-l="mo.0.taux"]', "95"); await p.press('[data-l="mo.0.taux"]', "Tab"); await attendre(200);
  await p.click('.fnav [data-et="3"]'); await attendre(200);
  await p.click("#imp"); await attendre(800); await p.check('[data-tout="0"]'); await p.click("#impOk"); await attendre(300);   /* coche la commande du 25 nov. seulement */
  vrai((await p.$$('[data-l^="mat."][data-l$=".d"]')).length === 2, "Raccords cochés non importés");
  vrai((await p.$$(".fm .fph")).length === 2 && !!(await p.$(".fm.sansprix")) && !!(await p.$(".avisP")), "Matériel : photos ou avis « prix manquant » absents");
  await p.click('[data-mq="1|1"]'); await attendre(200); vrai(await p.inputValue('[data-l="mat.1.q"]') === "3", "Matériel : le bouton + ne change pas la quantité"); await p.click('[data-mq="1|-1"]'); await attendre(200);
  await p.fill('[data-l="mat.0.prix"]', "4,50"); await p.press('[data-l="mat.0.prix"]', "Tab"); await attendre(200);
  const tot = await p.textContent("#barre"); vrai(/358,72/.test(tot.replace(/\s/g, "")), "Total faux : " + tot);   /* 3 h × 95 $ + 6 × 4,50 $ = 312 $ + TPS + TVQ */
  await p.click("#cat"); await attendre(500); await p.fill("#cQ", "té cuivre 1/2"); await attendre(200); await p.click("#cR [data-a]"); await p.click("#cX"); await attendre(300);
  vrai(/^\d+,\d\d$/.test(await p.inputValue('[data-l="mat.2.prix"]')), "Raccord de la liste du magasin : prix non prérempli");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/facture-materiel.png" });
  await p.click('.fnav [data-et="4"]'); await attendre(300);
  await (await p.$("#sig")).scrollIntoViewIfNeeded(); const bx = await (await p.$("#sig")).boundingBox(); await p.mouse.move(bx.x + 20, bx.y + 40); await p.mouse.down(); await p.mouse.move(bx.x + 200, bx.y + 100, { steps: 8 }); await p.mouse.up();
  await p.click("#sigOk"); await attendre(300); vrai(/Signée par Mme Gagnon/.test(await p.textContent("#app")), "Signature non enregistrée");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), p.click("#pdf")]);
  vrai(/Facture-F-\d{4}-001\.pdf/.test(dl.suggestedFilename()), "PDF : " + dl.suggestedFilename());
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/facture.png", fullPage: true });
  await attendre(1800); vrai(Object.keys(S).length === 3, "Copies chiffrées non enregistrées (" + Object.keys(S).length + ")");
  /* autre appareil (à la maison) : la facture revient avec la carte */
  const c2 = await b.newContext({ serviceWorkers: "block" }); await c2.addInitScript(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); localStorage.mpCarte = JSON.stringify({ c: "MP-48213-K7Q9X2", g: String(d.getFullYear() % 100) + String(d.getMonth() + 1).padStart(2, "0") + "PLCA1", p: "Marc", t: 1 }); });
  await c2.route(/rpc\/(\w+)/, r => { const a = JSON.parse(r.request().postData() || "{}"); r.fulfill({ body: JSON.stringify(S[a.p_id] ? [{ data: S[a.p_id] }] : []), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p2 = await c2.newPage(); await p2.goto(BASE + "facture.html"); await attendre(1200); vrai(/Mme Gagnon/.test(await p2.textContent("#app")), "Facture non retrouvée sur un autre appareil");
  /* l'équipier (51234) retrouve la même entreprise; au changement d'équipe (nouveau tour), elle recommence */
  const p3 = await c2.newPage(); await p3.addInitScript(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); localStorage.mpCarte = JSON.stringify({ c: "MP-51234-ZZZZ99", g: String(d.getFullYear() % 100) + String(d.getMonth() + 1).padStart(2, "0") + "PLCA1", p: "Léa", t: 1 }); }); await p3.goto(BASE + "facture.html"); await attendre(1500);
  vrai(/Plomberie Marc inc\./.test(await p3.textContent("#app")), "L'équipier ne voit pas l'entreprise de l'équipe");
  S[pub] = PUBC(3); await p3.reload(); await attendre(1500); vrai(/Notre entreprise/.test(await p3.textContent("#app")), "Nouveau tour du coffre : l'entreprise ne recommence pas");
  /* DEP 1 (groupe commencé ce mois-ci) : facture fermée */
  const p4 = await c2.newPage(); await p4.addInitScript(() => { const d = new Date(); localStorage.mpCarte = JSON.stringify({ c: "MP-51234-ZZZZ99", g: String(d.getFullYear() % 100) + String(d.getMonth() + 1).padStart(2, "0") + "PLCA1", p: "Léa", t: 1 }); });
  await p4.goto(BASE + "facture.html"); await attendre(900); vrai(/s'ouvre plus tard dans ton DEP \(tu es en DEP 1\)/.test(await p4.textContent("#app")), "Facture ouverte en DEP 1");
  vrai(!errs.length, errs.join(" | ")); await c.close(); await c2.close();
});

/* 28 nov. (sécurité, chantier A) */
test("Sécurité : identifiant de joueur malveillant refusé (Défi+ et simulateur), esc échappe & < > \" '", async b => {
  const mal = ['x"><img src=x onerror=alert(1)>', "__proto__", "constructor", "ab", "a b c d", "abc'de", 12345];
  for (const url of ["quiz.html", "simulateur.html"]) {
    const p = await page(b, { serviceWorkers: "block" }); await p.goto(BASE + url); await attendre(1200);   /* sans cache hors ligne : la version du disque */
    const r = await p.evaluate(mal => ({ bons: ["k3f9x2a", "abcd", "a_b-C9"].every(idOk), mauvais: mal.filter(idOk), esc: esc(`&<>"'`) }), mal);
    vrai(r.bons, url + " : un identifiant normal est refusé");
    vrai(!r.mauvais.length, url + " : identifiant malveillant accepté : " + r.mauvais.join(" | "));
    vrai(r.esc === "&amp;&lt;&gt;&quot;&#39;", url + " : esc incomplet : " + r.esc);
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  }
  const q = await page(b, { serviceWorkers: "block" }); await q.goto(BASE + "passeport.html"); await attendre(1200);
  vrai(await q.evaluate(() => esc(`&<>"'`)) === "&amp;&lt;&gt;&quot;&#39;", "passeport.html : esc incomplet");
  vrai(await q.evaluate(() => !/["<]/.test(sigSvg([[[0, '"/><script>'], [5, 5]]]).split('d="')[1].split('"')[0])), "passeport.html : signature non nettoyée");
  await q.context().close();
});

test("Sécurité : livre HTML perso sans script (le lecteur garde son chargement normal)", async b => {
  const p = await page(b, { serviceWorkers: "block" }); await p.goto(BASE + "index.html");
  await p.waitForFunction(() => typeof livreSansScripts === "function", null, { timeout: 15000 });
  const h = await p.evaluate(() => livreSansScripts('<html><head><script>x()</script><base href="https://exemple.com/"></head><body><h1 onclick="x()">Titre</h1><a href=" javascript:x()">a</a><iframe srcdoc="<script>x()</script>"></iframe><svg><a xlink:href="javascript:x()"><text>t</text></a></svg><p>Texte</p></body></html>'));
  vrai(/Titre/.test(h) && /Texte/.test(h), "Le contenu du livre a disparu");
  vrai(!/<script|onclick|javascript:|<iframe|<base/i.test(h), "Il reste du code exécutable : " + h);
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Sécurité : chaque pdfjsLib.getDocument du site a isEvalSupported:false (CVE-2024-4367)", async () => {
  const fs = require("fs"), path = require("path"), RAC = path.join(__dirname, "..", ".."), fautifs = [];
  const fouiller = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const f = path.join(d, e.name);
    if (e.isDirectory()) { if (!/^(lib|node_modules|\.git|livres|outils)$/.test(e.name)) fouiller(f); return; }
    if (!/\.(js|html)$/.test(e.name)) return;
    const s = fs.readFileSync(f, "utf8"); let i = -1;
    while ((i = s.indexOf("getDocument(", i + 1)) !== -1) { if (/function\s+$/.test(s.slice(Math.max(0, i - 10), i))) continue;
      const bout = s.slice(i, i + 250), appel = bout.slice(0, (bout.indexOf("})") + 1 || bout.length) + 1); if (!/isEvalSupported\s*:\s*false/.test(appel)) fautifs.push(path.relative(RAC, f) + " : " + appel.slice(0, 80)); } });
  fouiller(RAC);
  vrai(!fautifs.length, "getDocument sans isEvalSupported:false : " + fautifs.join(" | "));
});

test("Sécurité (28 nov.) : comptoir en pause après trop de mauvais NIP (magasin_cle_verifier → null), sans effacer la clé", async b => {
  const ctx = await b.newContext({ serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1];
    r.fulfill({ body: f === "magasin_cle_verifier" ? "null" : f === "magasin_pub" ? "null" : "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(1000);
  await p.fill("#nip", "12345"); await p.press("#nip", "Enter"); await attendre(300);
  vrai(/au complet/.test(await p.textContent("#nE")), "Un NIP trop court est envoyé");
  await p.fill("#nip", "Zz98yy76"); await p.press("#nip", "Enter"); await attendre(800);
  vrai(/Trop d'essais/.test(await p.textContent("#nE")) && !(await p.$("#mC")), "La pause du comptoir n'est pas annoncée : " + await p.textContent("#nE"));
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Sécurité (28 nov.) : la boîte se lit avec le compte + la clé d'approbation, la carte est publiée par un enseignant; repli si le SQL n'est pas installé", async b => {
  const ctx = await b.newContext({ serviceWorkers: "block" }), errs = [], A = []; let installe = true;
  await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.dernierId = "jeremy.raymond"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("j".repeat(32))); });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"), h = { "access-control-allow-origin": "*" };
    if (f === "boite_lire" || f === "carte_code_ecrire") { A.push([f, a]);
      if (!installe && "p_ens" in a) return r.fulfill({ status: 404, body: "{}", contentType: "application/json", headers: h });
      return r.fulfill({ body: f === "boite_lire" ? JSON.stringify([{ id: "b1", time: 1, event: "message", message: "DEMANDE-x" }]) : "true", contentType: "application/json", headers: h }); }
    r.fulfill({ body: "[]", contentType: "application/json", headers: h }); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "passeport.html"); await attendre(1500);
  const essai = () => p.evaluate(async () => [await (await mpBoite.lire("metierplus-signal-f3ce60fd2f6c0f46", 24)).text(), await ELEVE_CARTES.publierCode({ c: "12345", k: "ABCD" })]);
  A.length = 0; let [t, c] = await essai();
  const bl = A.find(x => x[0] === "boite_lire"), ce = A.find(x => x[0] === "carte_code_ecrire");
  vrai(/b1/.test(t) && bl && bl[1].p_ens === "jeremy.raymond" && bl[1].p_jeton === "j".repeat(32), "boite_lire sans le compte ni la clé d'approbation");
  vrai(c === true && ce && ce[1].p_ens === "jeremy.raymond" && ce[1].p_ens_jeton === "j".repeat(32) && ce[1].p_code === "12345", "carte_code_ecrire sans le compte enseignant");
  installe = false; A.length = 0; [t, c] = await essai();
  vrai(/b1/.test(t) && c === true && A.filter(x => !("p_ens" in x[1])).length === 2, "Pas de repli vers l'ancienne signature (404)");
  vrai(await p.evaluate(() => { const a = mpBoite.sansCle(); localStorage.removeItem("magJeton|jeremy.raymond"); return !a && mpBoite.sansCle(); }), "sansCle() ne dit pas si la clé manque");
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});
test("Sécurité (28 nov.) : avis seulement par mp_avis (secret partagé), la fonction panier-avis exige x-mp-secret et limite CORS", async () => {
  const fs = require("fs"), path = require("path"), RAC = path.join(__dirname, "..", "..");
  const sql = fs.readFileSync(path.join(RAC, "outils", "sql-archive", "securite-28nov.sql"), "utf8"), ts = fs.readFileSync(path.join(RAC, "outils", "supabase", "panier-avis", "index.ts"), "utf8");
  vrai((sql.match(/net\.http_post/g) || []).length === 1 && /function public\.mp_avis[\s\S]{0,600}x-mp-secret/.test(sql), "Un net.http_post n'utilise pas mp_avis");
  vrai(/x-mp-secret/.test(ts) && /MP_SECRET/.test(ts) && /"Access-Control-Allow-Origin": "https:\/\/metierplus\.app"/.test(ts) && !/err: String\(e\)/.test(ts), "panier-avis : secret, CORS ou message d'erreur");
  vrai(!/8f2f917e3d5a/.test(sql), "Le code d'essai (empreinte) est recopié dans securite-28nov.sql");
});

/* 28 nov. (refonte, étape 4b) : Gestion d'atelier, Registre et Coffres sous la coquille (js/atelier-mc.js, css/atelier-mc.css) */
test("Coquille (étape 4b) : Registre et Coffres refaits; élève, ancienne présentation et Administration inchangés", async b => {
  const D = { el: { a: { p: "Alex", c: "41000", g: "2608PLCA1", eq: 1 }, b: { p: "Léa", c: "41037", g: "2608PLCA1", eq: 2 }, z: { p: "Zoé", c: "41074", g: "2606PLC1" }, x: { p: "", g: "2606PLC1", x: 1 } },
    val: { "a|meuleuse": { d: 5, s: "x", m: 6, t: 5 } }, grp: { "2608PLCA1": { t: 1 }, "2606PLC1": { t: 1 } } };
  const p = await page(b, { viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(d => { localStorage.etaitConnecte = "1"; localStorage.passeportGroupe = "2608PLCA1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  /* 29 nov. : la Gestion d'atelier seule de l'administrateur est retirée (redirigée vers Gestion de classe) : partie du test retirée avec elle */
  for (const u of ["passeport.html", "coffres.html"]) { await p.goto(BASE + u); await p.waitForFunction(() => document.querySelectorAll(".hero .am-ico, .hero .am-chif").length >= 3, null, { timeout: 15000 }).catch(() => {});
    vrai(await p.evaluate(() => document.querySelectorAll(".hero .am-ico").length === 1 && document.querySelectorAll(".hero .am-chif").length === 3), u + " : en-tête de la coquille absent"); }
  /* élève (QR d'un outil ou d'un coffre) et ancienne présentation : rien ne change */
  for (const u of ["passeport.html?o=meuleuse", "coffres.html?c=c1"]) { await p.goto(BASE + u); await attendre(1500);
    vrai(await p.evaluate(() => !document.documentElement.classList.contains("mc") && !document.querySelector(".am-chifs,.am-ico") && !document.body.classList.contains("am-page")), u + " : la version élève a changé"); }
  await p.evaluate(() => { localStorage.removeItem("mpCoquille"); });
  /* 3 déc. : outils-atelier.html n'est plus qu'une redirection (page retirée) : plus de cadre à vérifier */
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (refonte, lot A) : les fenêtres de la bibliothèque ont le nouveau style (css/fenetres-mc.css), en clair et en foncé; la connexion aussi sans la coquille (élèves, visiteurs) */
test("Fenêtres (lot A) : connexion, menu, aide, bienvenue, Quoi de neuf, préférences, QR, Ajouter, Signaler et écran de fin dans le nouveau style", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } });
  const theme = c => p.evaluate(c => { document.body.classList.toggle("clair", c); document.documentElement.classList.toggle("clair", c); }, c);
  const fermer = () => p.evaluate(() => { ["accesOv", "bvOv", "bienOv", "qnOv", "qrOv"].forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true; }); const m = document.getElementById("accesMenu"); if (m) m.hidden = true; try { closeModal(); } catch(e){} document.querySelectorAll(".sg-ov").forEach(x => x.remove()); });
  const style = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e || !e.offsetParent && getComputedStyle(e).position !== "fixed" && getComputedStyle(e).position !== "absolute") return null; const c = getComputedStyle(e);
    return { fond: c.getPropertyValue("--f-fond").trim() || (c.getPropertyValue("--f").trim()), rayon: parseFloat(c.borderTopLeftRadius) }; }, sel);
  const verifier = async (nom, sel, ouvrir) => { for (const c of [false, true]) { await fermer(); await theme(c); await p.evaluate(ouvrir); await attendre(400);
    const s = await style(sel); vrai(s, nom + " : fenêtre absente (" + (c ? "clair" : "foncé") + ")");
    vrai(s.fond === (c ? "#f8f9fc" : "#1a2438"), nom + " : couleurs du nouveau style absentes en " + (c ? "clair" : "foncé") + " (" + s.fond + ")");
    vrai(s.rayon >= 24, nom + " : coins de " + s.rayon + " px"); } };
  await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 }).catch(() => {}); await attendre(800);
  vrai(await p.evaluate(() => document.documentElement.classList.contains("mc-el") && !document.getElementById("mpRail").offsetWidth), "Visiteur : coquille sans outils d'enseignant attendue (28 nov., lot B)");
  await verifier("Connexion (sans coquille)", "#accesBox", () => ACCES.dlgConnexion());
  vrai(await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById("acOui")).minHeight) >= 50), "Connexion : bouton trop petit pour le TNI");
  await verifier("Signaler (visiteur)", ".sg-b", () => mpSignaler());
  /* version allégée : aucun flou derrière les fenêtres */
  await fermer(); await p.evaluate(() => { document.documentElement.classList.add("leger"); ACCES.dlgConnexion(); }); await attendre(300);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("accesOv")).backdropFilter === "none"), "Version allégée : flou derrière la connexion");
  await p.evaluate(() => document.documentElement.classList.remove("leger"));
  /* enseignant connecté (coquille active) */
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.evaluate(() => { localStorage.etaitConnecte = "1"; }); await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session, null, { timeout: 15000 }); await attendre(1000);
  await verifier("Menu du compte", "#accesMenu", () => ACCES.menu());
  await verifier("Aide", "#bvOv>.bv-box", () => ouvrirBienvenue());
  await verifier("Bienvenue", "#bienOv>.bien-box", () => { document.getElementById("bienOv").hidden = false; });
  await verifier("Quoi de neuf", "#qnOv>.qn-box", () => document.getElementById("quoiNeuf").click());
  await verifier("Préférences", "#accesBox", () => dlgPrefs());
  await verifier("Code QR / Télécommande", "#qrOv>.qr-box", () => { document.getElementById("qrOv").hidden = false; });
  await verifier("Ajouter un document", "#panel", () => MESDOCS.dlgAjout("livre"));
  await verifier("Signaler", ".sg-b", () => mpSignaler());
  await verifier("Changer de compte", "#accesBox", () => { ACCES.menu(); document.querySelector("#accesMenu [data-a=changer]").click(); });
  /* l'administration garde son propre style (admin-coquille.css) */
  await fermer(); await theme(false);
  vrai(await p.evaluate(() => { const B = document.getElementById("accesBox"); B.classList.add("gestion"); const v = getComputedStyle(B).getPropertyValue("--f-fond").trim(); B.classList.remove("gestion"); return v === ""; }), "Administration : le style des fenêtres déborde sur le panneau");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 28 nov. (lot B) : bibliothèque côté élève (compte de groupe), visiteur et mode classe : nouveau style, UN seul en-tête (avant : « Métier+ › Bibliothèque » + l'ancien logo), aucun outil d'enseignant */
test("Bibliothèque élève et visiteur (lot B) : un seul en-tête, nouveau style, filtres et cadenas, aucun outil d'enseignant", async b => {
  const vu = sel => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; })()`;
  const etat = p => p.evaluate(`({ mc: document.documentElement.classList.contains("mc"), el: document.documentElement.classList.contains("mc-el"),
    logo: ${vu("#topbar>.logo")}, ariane: ${vu("#topbar .mc-ariane")}, carre: ${vu("#topbar .mc-logoCell")}, rail: ${vu("#mpRail")}, tabbar: ${vu("#tabbar")}, cherche: ${vu("#topbar .search")}, neuf: ${vu("#topbar .mc-neuf")}, theme: ${vu("#themeBtn")},
    h1: (document.querySelector("#hero.mch h1") || {}).textContent || "", seg: document.querySelectorAll("#filtres .mc-seg [data-seg]").length, cartes: document.querySelectorAll("#rows .mcg-livre").length,
    vieux: !!document.querySelector("#rows .row, #hero .hero-stack, .fchip"),
    outils: ["#planBtn", "#actBtn", "#simBtn", "#accueilBtn", "#wbBtn", ".mp-nav-tete", '[data-hp="preparer"]', '.mp-pied [data-pied="plans"]', '.mp-pied [data-pied="accueil"]'].filter(s => { const e = document.querySelector(s); return e && e.getClientRects().length > 0; }),
    permis: LIVRES.filter(l => !l.essai && !l.perso && l.fichier && l.fichier !== "tableau-blanc" && !ACCES.verrouille(l.fichier)).map(l => l.fichier).sort().join(","),
    vus: [...document.querySelectorAll("#rows .mcg-cv")].map(c => c.dataset.f).sort().join(","), verrouilles: [...document.querySelectorAll("#rows .mcg-cv")].some(c => ACCES.verrouille(c.dataset.f)),
    cadenas: [...document.querySelectorAll("#rows .mcg-cv")].every(c => !!c.querySelector(".cadenas") === ACCES.verrouille(c.dataset.f)), nbCadenas: document.querySelectorAll("#rows .cadenas, #mcVed .cadenas").length,
    ved: [...document.querySelectorAll("#mcVed [data-mcp]")].map(x => (LIVRES.find(l => l.titre === x.title) || {}).fichier || "?").concat(((document.getElementById("mcVed") || {}).dataset || {}).f || []),
    plc: [...document.querySelectorAll("#rows .mcg-cv")].filter(c => (LIVRES.find(l => l.fichier === c.dataset.f) || {}).categorie === "Plomberie et chauffage").length })`);
  /* 30 nov. : l'élève d'essai (groupe EGI) a la clé de 3 livres EGI seulement (aucun de plomberie) : il ne doit voir que ces 3 livres (grille, vedette, recherche) */
  const PERMIS = ["communiquer", "entretien-menager-egi", "travaux-mineurs-egi"];
  const comptesEleve = () => { const C = comptesEssai(); PERMIS.forEach(f => { vrai(C.livres[f], "Livre d'essai " + f + " absent de comptes.json"); C.livres[f].cles["2608egi1"] = "cle-essai"; }); return C; };
  /* élève : compte de groupe, TNI puis cellulaire */
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 500, isMobile: w < 500 }, "2608egi1");
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(comptesEleve()), contentType: "application/json" }));   /* clés de livres de l'élève (remplace la route de page()) */
    await p.goto(BASE + "index.html"); await attendre(400);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "2608egi1", priv: null }, "session"); t.oncomplete = ok; }; }));
    await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.eleve && /Bonjour/.test((document.querySelector("h1") || {}).textContent || ""), null, { timeout: 15000 }); await attendre(1000);
    const e = await etat(p), tel = w < 500;
    vrai(e.mc && e.el && !e.rail && !e.tabbar && !e.ariane && (tel ? e.carre && !e.logo : e.logo && !e.carre) && e.cherche && !e.neuf && !e.theme, "Élève " + w + " px : en-tête (un seul, sans rail ni barre du bas) " + JSON.stringify(e));
    vrai(/^Bonjour, 2608egi1 !$/.test(e.h1) && e.seg >= 2 && e.permis === PERMIS.join(",") && e.vus === e.permis && e.cartes === PERMIS.length && !e.verrouilles && !e.nbCadenas && !e.plc && !e.vieux && e.cadenas
      && e.ved.length && e.ved.every(f => PERMIS.includes(f)), "Élève " + w + " px : bonjour, filtres, cartes ou cadenas " + JSON.stringify(e));
    vrai(!e.outils.length, "Élève " + w + " px : outils d'enseignant visibles : " + e.outils.join(", "));
    if (!tel) { /* recherche plein texte : un index qui contient TOUS les livres ne doit donner des pages que des livres permis */
      const H = await p.evaluate(async () => { INDEX_TEXTE = Promise.resolve(Object.fromEntries(LIVRES.filter(l => l.fichier).map(l => [l.fichier, [{ t: "mot témoin", n: "mot temoin" }]])));
        await chercherDansLivres("mot temoin"); const t = [...document.querySelectorAll("#hits .hit-t")].map(x => x.textContent.replace(/ · page.*/, "")); document.getElementById("hits")?.remove(); INDEX_TEXTE = null; return t; });
      const titres = await p.evaluate(P => P.map(f => LIVRES.find(l => l.fichier === f).titre), PERMIS);
      vrai(H.length === PERMIS.length && H.every(t => titres.includes(t)), "Élève : la recherche montre des livres verrouillés " + JSON.stringify(H)); }
    if (!tel) { /* Ma liste depuis la vedette, puis filtre « Ma liste »; thème clair */
      await p.click('#mcVed [data-mcv="liste"]'); await attendre(500);
      vrai(!!(await p.$('#filtres [data-seg="fav"]')), "Élève : « Ma liste » absente des filtres après l'ajout");
      const T = {}; for (let i = 0; i < 2; i++) { await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-m="theme"]'); await p.keyboard.press("Escape"); await attendre(300);   /* 29 nov. : thème dans le menu; couleurs lues, pas écrites ici (la teinte peut changer) */
        const [c, f] = await p.evaluate(() => [document.body.classList.contains("clair"), getComputedStyle(document.body).getPropertyValue("--mc-fond").trim()]); T[c] = f; }
      vrai(T.true && T.false && T.true !== T.false, "Élève : la version claire / foncée ne suit pas " + JSON.stringify(T)); }
    vrai(!p.errs.length, p.errs.join(" | "));
  }
  /* visiteur (pas connecté) : présentation, essai gratuit en premier, pas de recherche ni de cadenas (décision du 8 nov.) */
  const v = await page(b, { viewport: { width: 1280, height: 720 }, serviceWorkers: "block" });
  await v.goto(BASE + "index.html"); await v.waitForFunction(() => document.querySelectorAll("#rows .mcg-livre").length > 5, null, { timeout: 15000 }); await attendre(800);
  const e = await etat(v);
  vrai(e.mc && e.el && e.logo && !e.ariane && !e.rail && !e.cherche && /Enseigner/.test(e.h1) && !e.vieux && !e.outils.length, "Visiteur : " + JSON.stringify(e));
  vrai(await v.evaluate(() => !!document.querySelector('#hero [data-hp="co"]') && !!document.querySelector(".mcg-prog.essai .mcg-livre") && !!document.querySelector(".mcg-vis")), "Visiteur : Se connecter, essai gratuit ou « Et aussi » absents");
  /* mode classe d'un enseignant : même présentation sans outils */
  await v.evaluate(() => document.body.classList.add("classe")); await attendre(300);
  vrai(await v.evaluate(() => document.documentElement.classList.contains("mc-el")), "Mode classe : la présentation sans outils ne s'applique pas");
  vrai(!v.errs.length, v.errs.join(" | "));
});

test("Pages élèves (version claire, 28 nov.) : Mon accès est clair; magasin élève, prof et comptoir, facture, récupérer et partage chargent eleve-clair.css", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }), errs = [];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\//, r => r.fulfill({ body: "null", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.magHeuresTest = "false"; });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const clair = () => p.evaluate(() => { const lum = c => { const m = c.match(/[\d.]+/g).map(Number); return m[3] === 0 ? 255 : (m[0] * .299 + m[1] * .587 + m[2] * .114); };
    return { ec: document.documentElement.classList.contains("ec") && [...document.styleSheets].some(s => /eleve-clair\.css/.test(s.href || "")),
      fond: lum(getComputedStyle(document.body).backgroundColor), txt: lum(getComputedStyle(document.body).color), theme: (document.querySelector('meta[name="theme-color"]') || {}).content }; });
  await p.goto(BASE + "carte.html#c=MP-12345-K7Q9X2&g=2608PLCA1&p=Lucas"); await attendre(700);
  let r = await clair(); vrai(r.ec && r.fond > 200 && r.txt < 80 && r.theme === "#f2f4f8", "Mon accès n'est pas clair " + JSON.stringify(r));
  vrai(await p.evaluate(() => { const c = getComputedStyle(document.querySelector("#vue .carte")), b = getComputedStyle(document.querySelector('#bBoutons .hero[href="magasin.html"]'));   /* 1er déc. : tuiles, Magasin = grande tuile orange */
    return parseFloat(c.borderTopLeftRadius) >= 24 && parseFloat(b.borderTopLeftRadius) >= 20 && /235, 106, 34/.test(b.backgroundImage); }), "Mon accès : carte ou boutons pas dans le nouveau style (arrondis, tuile Magasin orange)");
  vrai(await p.evaluate(() => !!document.querySelector("#vQr svg") && !!document.querySelector("#bFac") && !!document.querySelector("#oublier") && !!document.querySelector("#aide #inst")), "Mon accès : une fonction a disparu (QR, facture, oublier, installer)");
  for (const u of ["magasin.html", "magasin.html?mode=prof", "magasin.html?mode=magasin", "facture.html", "recuperer.html", "partage.html"]) {
    await p.goto(BASE + u); await attendre(600); r = await clair();
    vrai(r.ec && r.fond > 200, u + " : n'utilise pas eleve-clair.css (version claire) " + JSON.stringify(r));
    if (u.startsWith("magasin")) vrai(await p.evaluate(() => { const t = document.querySelector("body>.top"); return !!t && parseFloat(getComputedStyle(t).borderTopLeftRadius) >= 20 && !/metier-plus-blanc/.test(t.innerHTML); }), u + " : la barre du haut n'est pas la barre claire arrondie"); }
  vrai(!errs.length, errs.join(" | ")); await ctx.close();
});


/* 29 nov. (captures iPhone de Jeremy) : bande opaque du haut qui cachait l'en-tête de « Mon accès »; rectangle gris sous « Mes paniers envoyés » (ombre -40px de la recherche); bande beige au-dessus de « Les plus commandés » */
test("Pages élèves au cellulaire : rien ne couvre l'en-tête, carte des paniers propre, aucune teinte chaude", async b => {
  const CH = /#(f3eee8|5c524a|fbf8f4|f7f3ee|f1ece6|7a6e64|f4f1ec|e5dac6|f8f6f2|fff0e6)\b|rgba?\((26,\s*22,\s*19|255,\s*244,\s*232|120,\s*80,\s*50|241,\s*236,\s*230|40,\s*28,\s*18|29,\s*24,\s*20|40,\s*25,\s*10)\b/i;
  const fs = require("fs"), R = __dirname.endsWith("tests") ? __dirname + "/../../" : "";
  for (const f of ["css/eleve-clair.css", "carte.html", "magasin.html", "facture.html", "recuperer.html", "partage.html"]) { const m = fs.readFileSync(R + f, "utf8").match(CH); vrai(!m, f + " : teinte chaude " + (m && m[0])); }
  for (const [w, h] of [[390, 844], [375, 667]]) for (const pan of ["refuse", "aucun", "ouvert"]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: "block" }), errs = [];
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.fulfill({ body: JSON.stringify(/panier_etat/.test(r.request().url()) ? { etat: "refuse", motif: "Trop de coudes" } : null), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
    await ctx.addInitScript(pan => { localStorage.bienvenueVu = "1"; localStorage.magHeuresTest = "false"; localStorage.magSuiviOuv = pan === "ouvert" ? "true" : "false";
      localStorage.magEleve = JSON.stringify({ code: "12345", cle: "K7Q9X2", ens: "jeremy.raymond", groupe: "2608 EGI", profs: [], prenom: "Kaleb" });
      localStorage.magEnvois = JSON.stringify(pan === "aucun" ? [] : [{ id: "id0", t: Date.now(), code: "12345", n: 2, items: [] }]); }, pan);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); const tag = w + "×" + h + " " + pan;
    const bande = () => p.evaluate(() => getComputedStyle(document.body, "::before").content);
    for (const u of ["carte.html#c=MP-12345-K7Q9X2&g=2608PLCA1&p=Kaleb", "facture.html", "recuperer.html", "partage.html"]) {
      await p.goto(BASE + u); await attendre(500); await p.evaluate(() => scrollTo(0, 60)); await attendre(200);
      vrai(await bande() === "none", tag + " " + u + " : une bande opaque couvre le haut de la page (en-tête caché)"); }
    await p.goto(BASE + "magasin.html"); await attendre(1300);
    let r = await p.evaluate(() => { const c = document.querySelector("#app>.cherche"), m = document.querySelector(".mesP"), cs = getComputedStyle(c);
      return { bande: getComputedStyle(document.body, "::before").content, fond: cs.backgroundColor, ombre: cs.boxShadow, fondu: getComputedStyle(c, "::after").opacity,
        haut: c.getBoundingClientRect().top, bas: m ? m.getBoundingClientRect().bottom : 0, refus: !!document.querySelector(".mesP .rp.refuse"), suivi: [...document.querySelectorAll(".mesP[open] .suivi")].map(x => x.getBoundingClientRect().bottom) }; });
    vrai(r.bande === "none" && r.fond === "rgba(0, 0, 0, 0)" && r.ombre === "none" && r.fondu === "0", tag + " magasin en haut : bande, fond ou fondu visibles sans rien dessous " + JSON.stringify(r));
    vrai(r.haut >= r.bas, tag + " : la recherche recouvre la carte des paniers " + JSON.stringify(r));
    if (pan !== "aucun") vrai(r.refus, tag + " : pastille « refusé » absente");
    if (pan === "ouvert") vrai(r.suivi.length === 1 && r.suivi[0] <= r.haut, tag + " : panier refusé caché ou coupé " + JSON.stringify(r));
    await p.evaluate(() => scrollTo(0, 700)); await attendre(600);
    r = await p.evaluate(() => { const c = document.querySelector("#app>.cherche"), t = document.querySelector("body>.top").getBoundingClientRect();
      return { cl: document.documentElement.className, b: getComputedStyle(document.body, "::before").backgroundColor, bh: parseFloat(getComputedStyle(document.body, "::before").height), tb: t.bottom, fond: getComputedStyle(c).backgroundColor, fondu: getComputedStyle(c, "::after").opacity, img: getComputedStyle(c, "::after").backgroundImage }; });
    vrai(/ec-colle/.test(r.cl) && r.b === "rgb(242, 244, 248)" && r.fond === r.b && parseFloat(r.fondu) > .95 && /rgb\(242, 244, 248\)/.test(r.img) && r.bh >= r.tb - 1, tag + " magasin défilé : recherche collée mal masquée " + JSON.stringify(r));
    vrai(!errs.length, tag + " : " + errs.join(" | ")); await ctx.close(); }
});

test("Pages autonomes (28 nov.) : nouveau style pages-mc.css, s'ouvrent sans erreur en clair et en foncé", async b => {
  const PG = ["telecommande.html", "horaire.html", "confidentialite.html", "presentation.html", "404.html", "tests.html", "perf.html", "compat.html", "reseau.html", "sons.html", "ecran.html", "contact.html"];
  for (const clair of ["1", "0"]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(c => { localStorage.bienvenueVu = "1"; localStorage.accueilClair = c; }, clair);
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route(/garde-admin\.js/, r => r.fulfill({ body: "", contentType: "text/javascript" }));   /* pages d'essai : sans la garde de l'administrateur */
    await p.route(/supabase\.co/, r => r.fulfill({ status: 204, body: "" }));
    for (const u of PG) {
      await p.goto(BASE + u, { waitUntil: "load" }); await attendre(400);
      const r = await p.evaluate(() => ({ css: [...document.styleSheets].some(s => /pages-mc\.css/.test(s.href || "") && s.cssRules.length > 20),
        pmc: document.documentElement.classList.contains("pmc"), clair: document.documentElement.classList.contains("pm-clair"),
        fond: getComputedStyle(document.body).backgroundColor }));
      vrai(r.css && r.pmc, u + " : pages-mc.css absent ou pas appliqué");
      const attendu = u === "presentation.html" ? false : clair === "1";   /* la présentation (vitrine) reste foncée */
      vrai(r.clair === attendu, u + " : thème " + (clair === "1" ? "clair" : "foncé") + " pas suivi");
      vrai(!errs.length, u + " : " + errs.join(" | "));
    }
    await ctx.close();
  }
});

/* 28 nov. (refonte, les jeux) : chaque écran des jeux charge le nouveau style (css/jeux-mc.css sous html.jx) sans erreur; joueur clair, écran projeté foncé */
test("Jeux (refonte) : enseignant, projeté, joueur, simulateur élève et Loup-Garou chargent jeux-mc.css sans erreur", async b => {
  const L = [["quiz.html", 1280, 720], ["quiz.html?ecran=123456", 1280, 720, "#ecr", "rgb(17, 24, 39)"], ["quiz.html?j=123456", 390, 844, "#joueur", "rgb(242, 244, 248)"],
    ["simulateur.html?ecran=123456", 1280, 720, "#ecr", "rgb(17, 24, 39)"], ["simulateur.html?panneau=123456", 390, 844, "#pann", "rgb(242, 244, 248)"], ["simulateur.html", 390, 844],
    ["loup-garou.html", 1280, 720], ["loup-garou.html?lg=123456", 390, 844]];
  for (const [u, w, h, sel, fond] of L) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" }), errs = [];
    await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; });
    await ctx.route(/supabase\.co\/rest/, r => r.fulfill({ status: 204, body: "" }));
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto(BASE + u, { waitUntil: "load" }); await attendre(1800);
    const r = await p.evaluate(sel => ({ jx: document.documentElement.classList.contains("jx"), css: [...document.styleSheets].some(s => /jeux-mc\.css/.test(s.href || "") && s.cssRules.length > 100),
      police: /DM Sans/.test(getComputedStyle(document.body).fontFamily), fond: sel && document.querySelector(sel) ? getComputedStyle(document.querySelector(sel)).backgroundImage + getComputedStyle(document.querySelector(sel)).backgroundColor : "" }), sel);
    vrai(r.jx && r.css && r.police, u + " : nouveau style absent " + JSON.stringify(r));
    if (fond) vrai(r.fond.includes(fond), u + " : fond attendu " + fond + ", obtenu " + r.fond);
    vrai(!errs.length, u + " : " + errs.join(" | ")); await ctx.close();
  }
});

/* 29 nov. (Jeremy : « toute action et son inverse doivent être animées », vidéo iOS) : js/premium.js + css/premium.css */
test("Animations premium (aller et retour)", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; localStorage.mpLeger = "0"; localStorage.gaVisible = JSON.stringify({ id: "jeremy.raymond", v: true, t: Date.now() }); });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && window.mpPremium && mpPremium.pilule && document.querySelector('#mcVed [data-mcv="liste"]'), null, { timeout: 15000 }); await attendre(1500);
  const anims = sel => p.evaluate(sel => document.getAnimations().filter(a => a.playState === "running" && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(sel)).length, sel);
  /* Ma liste : ajouter puis retirer, l'icône bascule dans les deux sens */
  for (const sens of ["ajouter", "retirer"]) { await p.click('#mcVed [data-mcv="liste"]'); await attendre(60);
    vrai(await anims('#mcVed [data-mcv="liste"]') > 0, "Ma liste (" + sens + ") : pas d'animation"); await attendre(600); }
  /* filtres : la pastille (transform seulement) glisse à l'aller et au retour */
  for (const sel of ['#filtres [data-seg]:nth-of-type(2)', '#filtres [data-seg=""]']) { await p.click(sel); await attendre(60);
    const r = await p.evaluate(() => { const s = document.querySelector("#filtres .mc-sp"); return { pl: s.classList.contains("mp-pl"), an: s.getAnimations().map(a => a.transitionProperty) }; });
    vrai(r.pl && r.an.includes("transform") && !r.an.includes("width"), "Pastille des filtres : " + JSON.stringify(r)); await attendre(600); }
  /* points de la vedette : le point actif s'étire en pilule */
  if (await p.$('#mcVed [data-mcp="1"]')) { await p.click('#mcVed [data-mcp="1"]'); await attendre(600);
    vrai(await p.evaluate(() => getComputedStyle(document.querySelector('#mcVed [data-mcp="1"]'), "::after").transform !== "none"), "Point actif de la vedette : pas étiré"); }
  /* Aide : entre et repart en fondu (reste affichée pendant le fondu) */
  await p.evaluate(() => window.ouvrirBienvenue()); await attendre(60); vrai(await anims("#bvOv") > 0, "Aide : ouverture sans animation"); await attendre(500);
  await p.evaluate(() => { document.getElementById("bvOv").hidden = true; }); await attendre(60);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("bvOv")).display !== "none"), "Aide : fermeture sans fondu"); await attendre(400);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("bvOv")).display === "none"), "Aide : pas fermée après le fondu");
  /* appui long : la couverture reste enfoncée, puis remonte au relâchement */
  await p.evaluate(() => document.querySelector("#rows .mcg-cv").scrollIntoView({ block:"center" })); await attendre(300);
  const c = await p.locator("#rows .mcg-cv").first().boundingBox(); await p.mouse.move(c.x + 20, c.y + 20); await p.mouse.down(); await attendre(400);
  vrai(+(await p.evaluate(() => getComputedStyle(document.querySelector("#rows .mcg-cv")).scale)) < .99, "Appui long : la carte ne reste pas enfoncée");
  await p.mouse.move(c.x + 600, c.y - 300); await p.mouse.up(); await attendre(700);
  vrai(await p.evaluate(() => { const s = getComputedStyle(document.querySelector("#rows .mcg-cv")).scale; return s === "none" || +s === 1; }), "Appui long : la carte ne remonte pas");
  /* Labo : grand titre qui rétrécit; 29 nov. : le nom de la page reste TOUJOURS dans la barre (barre du haut identique partout dès la 1re image, coquille.css) */
  await p.goto(BASE + "labo.html"); await attendre(2500);
  const bar = () => p.evaluate(() => { const a = document.querySelector(".mc-ariane"); return { gt: a.classList.contains("mp-gt-bar"), vu: a.classList.contains("mp-gt-vu"), op: +getComputedStyle(a.querySelector("b")).opacity }; });
  let e = await bar(); vrai(e.gt && !e.vu && e.op > .9, "Labo, en haut : le nom de la page manque dans la barre " + JSON.stringify(e));
  await p.evaluate(() => scrollTo(0, 400)); await attendre(500); e = await bar(); vrai(e.vu && e.op > .9, "Labo, après défilement : nom absent de la barre " + JSON.stringify(e));
  vrai(await p.evaluate(() => /scale/.test(document.querySelector(".mp-gt").style.transform)), "Labo : le grand titre ne rétrécit pas");
  /* <details> : se referme en douceur (encore ouvert juste après le toucher, fermé ensuite); message du magasin qui repart en fondu */
  await p.goto(BASE + "magasin.html"); await attendre(1500);
  await p.evaluate(() => { const d = document.createElement("details"); d.id = "essaiD"; d.open = true; d.innerHTML = "<summary>Essai</summary><p>Contenu</p>"; document.body.prepend(d); });
  await p.click("#essaiD summary"); await attendre(50); vrai(await p.evaluate(() => document.getElementById("essaiD").open), "details : fermé sans animation");
  await attendre(450); vrai(await p.evaluate(() => !document.getElementById("essaiD").open), "details : ne se ferme pas");
  await p.evaluate(() => toast("Essai", true, 300)); await attendre(380);
  vrai(await p.evaluate(() => { const t = document.querySelector(".toast"); return !!t && t.getAnimations().length > 0; }), "Message du magasin : disparaît sans fondu");
  await attendre(500); vrai(await p.evaluate(() => !document.querySelector(".toast")), "Message du magasin : reste affiché");
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « toutes les barres d'outils uniformisées en une seule ») : lecteur, tableau blanc et plans = même pilule (css/barre-mc.css),
   outil actif orange (pastille qui glisse), menus qui se déploient et se replient (js/barre-mc.js), aucun flou, aucun bouton hors de l'écran */
test("Barre d'outils unique (lecteur, tableau blanc, plans)", async b => {
  const connecter = async p => { await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; })); };
  const horsEcran = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return r.width > 0 && cs.visibility !== "hidden" && !e.closest(".bm-fantome") && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map(e => e.id || e.className || e.tagName), sel);
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const p = await page(b, { viewport: { width: w, height: h }, hasTouch: w < 500 }, "jeremy.raymond");
    await p.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; localStorage.removeItem("tbLayout3"); localStorage.removeItem("tbLayoutTel"); });
    await connecter(p); await p.goto(BASE + "index.html"); await p.waitForFunction(() => typeof lire === "function" && typeof LIVRES !== "undefined" && window.mpBarre, null, { timeout: 15000 }); await attendre(600);
    await p.evaluate(() => lire(LIVRES.find(x => x.fichier === "essai-micro-ordinateur"))); await attendre(4000); await p.evaluate(() => afficherBarres()); await attendre(600);
    /* lecteur : pilule commune, sans flou, tout à l'écran */
    const l = await p.evaluate(() => { const cs = s => getComputedStyle(document.querySelector(s));
      return { mc: document.documentElement.classList.contains("mc"), coin: cs("#tb").borderTopLeftRadius, flou: cs("#tb").backdropFilter, flouH: cs("#reader .reader-bar").backdropFilter, h: document.getElementById("tbNext").getBoundingClientRect().height }; });
    vrai(l.mc && l.coin === "36px" && l.flou === "none" && l.flouH === "none" && l.h >= 44, w + " px, lecteur : " + JSON.stringify(l));
    let hors = await horsEcran(p, "#tb>button, #tb>input, #reader .reader-bar>button"); vrai(!hors.length, w + " px, lecteur : boutons hors de l'écran " + hors.join(", "));
    /* menu « Plus d'outils » : s'ouvre en se déployant, se replie (copie inerte retirée ensuite) */
    await p.click("#tbMore"); await attendre(60);
    const o = await p.evaluate(() => { const m = document.getElementById("tbPop"); return { ouvert: m.classList.contains("open"), anim: m.getAnimations().length > 0, flou: getComputedStyle(m).backdropFilter }; });
    vrai(o.ouvert && o.anim && o.flou === "none", w + " px, menu Plus (ouverture) : " + JSON.stringify(o));
    await attendre(500); hors = await horsEcran(p, "#tbPop button"); vrai(!hors.length, w + " px, menu Plus : boutons hors de l'écran " + hors.join(", "));
    await p.click("#tbMore"); await attendre(60);
    const f = await p.evaluate(() => ({ ferme: !document.getElementById("tbPop").classList.contains("open"), fantome: !!document.querySelector("#tb .bm-fantome") }));
    vrai(f.ferme && f.fantome, w + " px, menu Plus (fermeture animée) : " + JSON.stringify(f));
    await attendre(900); vrai(await p.evaluate(() => !document.querySelector(".bm-fantome") && document.querySelectorAll("#tbPop").length === 1), w + " px : la copie du menu n'est pas retirée");
    /* tableau blanc : même pilule, outil actif = pastille orange qui suit l'outil choisi */
    await p.evaluate(() => document.getElementById("tbWb").click()); await p.waitForFunction(() => document.getElementById("reader").classList.contains("wbon"), null, { timeout: 15000 }); await attendre(1200);
    await p.evaluate(() => document.getElementById("penSel").click()); await attendre(600);
    const t = await p.evaluate(() => { const bar = document.getElementById("penBar"), i = bar.querySelector(".bm-ind"), s = document.getElementById("penSel"), cs = getComputedStyle(bar);
      return { coin: cs.borderTopLeftRadius, flou: cs.backdropFilter, ind: i && getComputedStyle(i).backgroundColor, vu: i && i.classList.contains("vu"), place: i && i.style.transform.replace(/\s/g, "") === "translate(" + s.offsetLeft + "px," + s.offsetTop + "px)" }; });
    vrai(t.coin === (w < 641 ? "28px" : "36px") && t.flou === "none" && t.ind === "rgb(235, 106, 34)" && t.vu && t.place, w + " px, tableau blanc : " + JSON.stringify(t));
    await p.evaluate(() => document.getElementById("penE").click()); await attendre(600);
    vrai(await p.evaluate(() => { const i = document.querySelector("#penBar .bm-ind"), e = document.getElementById("penE"); return i.style.transform.replace(/\s/g, "") === "translate(" + e.offsetLeft + "px," + e.offsetTop + "px)"; }), w + " px : la pastille ne suit pas la gomme");
    await p.evaluate(() => document.getElementById("penSel").click()); await attendre(400);
    hors = await horsEcran(p, "#penBar>button, #penBar>.wbq>button, #reader .reader-bar>button"); vrai(!hors.length, w + " px, tableau blanc : boutons hors de l'écran " + hors.join(", "));
    /* couleurs du crayon en éventail (appui long), repli animé */
    if (w > 900) {
      const c = await p.locator("#penCol").boundingBox(); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await p.mouse.down(); await attendre(600); await p.mouse.up(); await attendre(80);
      const e = await p.evaluate(() => { const pc = document.getElementById("popCol"); return { ouvert: !pc.hidden, eventail: [...pc.querySelectorAll(".sw")].some(x => x.getAnimations().length) }; });
      vrai(e.ouvert && e.eventail, "Couleurs du crayon (éventail) : " + JSON.stringify(e));
      await p.keyboard.press("Escape"); await attendre(60);
      vrai(await p.evaluate(() => document.getElementById("popCol").hidden && !!document.querySelector("#penBar .bm-fantome")), "Couleurs du crayon : repli non animé");
      await attendre(900);
    }
    /* plans : même pilule, outils sur l'écran */
    await p.goto(BASE + "index.html?ouvrir=plans"); await p.waitForSelector('#plEmpty .pl-ex[data-ex="1"]', { timeout: 15000 }); await attendre(500);
    await p.click('#plEmpty .pl-ex[data-ex="1"]'); await p.waitForFunction(() => document.getElementById("plEmpty").hidden && !document.getElementById("plWorld").hidden, null, { timeout: 15000 }); await attendre(800);
    const pl = await p.evaluate(() => { const cs = getComputedStyle(document.getElementById("plBar")), i = document.querySelector("#plBar .bm-ind"); return { coin: cs.borderTopLeftRadius, flou: cs.backdropFilter, ind: i && getComputedStyle(i).backgroundColor }; });
    vrai(pl.coin === (w < 700 ? "30px" : "36px") && pl.flou === "none" && pl.ind === "rgb(235, 106, 34)", w + " px, plans : " + JSON.stringify(pl));
    hors = await horsEcran(p, "#plBar .pl-btn, #planOv .pl-top button"); vrai(!hors.length, w + " px, plans : boutons hors de l'écran " + hors.join(", "));
    await p.click("#plMoreBtn"); await attendre(500); hors = await horsEcran(p, "#plMenu button"); vrai(!hors.length, w + " px, menu « … » du plan : hors de l'écran " + hors.join(", "));
    await p.click("#plMoreBtn"); await attendre(60); vrai(await p.evaluate(() => document.getElementById("plMenu").hidden && !!document.querySelector("#planOv .bm-fantome")), w + " px, menu « … » du plan : repli non animé");
    vrai(!p.errs.length, p.errs.join(" | "));
    await p.context().close();
  }
});

test("Tirer pour actualiser : geste animé au cellulaire, sans rechargement natif; bloqué au quiz, à l'accueil projeté et dans le lecteur", async b => {   /* 29 nov. : js/tirer.js */
  const ouvrir = async f => { const p = await page(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); p.cdp = await p.context().newCDPSession(p);
    await p.goto(BASE + f); await attendre(2200); await p.evaluate(() => { window.__mark = 1; window.scrollTo(0, 0); }); return p; };
  const tirer = async (p, y, d, lacher) => { await p.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y }] });
    for (let k = 1; k <= 10; k++) { await p.cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: y + d * k / 10 }] }); await attendre(16); }
    if (lacher) await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  const ind = p => p.evaluate(() => { const i = document.querySelector(".mp-tirer"); return i ? i.className : ""; });
  let p = await ouvrir("index.html");
  const y = await p.evaluate(() => { for (let y = 200; y < 760; y += 20) { const t = document.elementFromPoint(195, y); if (t && !t.closest("input,textarea,button,a,select")) return y; } return 300; });
  vrai(await p.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY) === "contain", "Bibliothèque : rechargement natif pas coupé");
  await tirer(p, y, 60, true); await attendre(500); vrai(!/pret|tourne/.test(await ind(p)), "Sous le seuil : l'indicateur devait revenir");
  await tirer(p, y, 240, false); await attendre(300); vrai(/pret/.test(await ind(p)), "Au seuil : indicateur pas prêt (" + await ind(p) + ")");
  await p.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await attendre(200); vrai(/tourne/.test(await ind(p)), "Relâché : l'indicateur devait tourner");
  await attendre(1800); vrai(await p.evaluate(() => window.__mark === 1 && !document.querySelector(".mp-tirer.tourne")), "Bibliothèque : actualisée sans rechargement");
  await p.evaluate(() => { window.scrollTo(0, 0); document.getElementById("reader").classList.add("open"); }); await tirer(p, y, 240, true); await attendre(200);
  vrai(!/pret|tourne/.test(await ind(p)), "Lecteur ouvert : le geste ne doit pas agir");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  for (const f of ["quiz.html", "accueil.html"]) { p = await ouvrir(f);
    vrai(await p.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY) === "none", f + " : rechargement natif pas bloqué");
    await tirer(p, 300, 260, true); await attendre(600); vrai(await p.evaluate(() => window.__mark === 1 && !document.querySelector(".mp-tirer")), f + " : geste actif ou page rechargée");
    await p.context().close(); }
});

/* 29 nov. (Jeremy : « le mobile, c'est saccadé » : changements d'un coup) : au cellulaire, pas de mode léger d'office (il coupait toutes les transitions),
   pas de flou, transitions entre pages, fiche du livre qui monte et redescend, menu Plus qui repart en douceur, fond du magasin non « fixed » */
test("Nombre qui roule : jamais deux chiffres superposés quand une page coupe les animations (admin, 29 nov.)", async b => {
  for (const rm of ["no-preference", "reduce"]) {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block", reducedMotion: rm }); const p = await c.newPage();
    await p.goto(BASE + "index.html", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.mpPremium);
    const op = await p.evaluate(async () => { document.body.insertAdjacentHTML("beforeend", '<style>.zz-coupe *{animation:none!important}</style><div class="zz-coupe" style="font-size:80px"><b id="zzR">740</b></div>');
      const el = document.getElementById("zzR"); mpPremium.rouler(el, 746); await new Promise(r => setTimeout(r, 60)); const rv = el.querySelector(".mp-rv"); return rv ? getComputedStyle(rv).opacity : "0"; });
    vrai(op === "0", `${rm} : l'ancien chiffre reste visible par-dessus le nouveau (opacité ${op})`); await c.close(); }
});

test("Cellulaire fluide : transitions gardées, sans flou, fiche et menu du compte animés", async b => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }); const errs = [];
  await c.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.mpCarte = JSON.stringify({ c: "MP-48213-K7Q9X2", g: "2602PLCA1", p: "Marc", t: 1 }); localStorage.modeLegerMesure = "lent"; localStorage.mpLegerMesure = JSON.stringify({ l: true, t: Date.now() }); });
  await c.route(/supabase\.co\/rest\/v1\/rpc\//, r => r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
  const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message));
  const flous = () => p.evaluate(() => [...document.querySelectorAll("body *")].filter(e => !e.closest("#reader") && e.checkVisibility() && (getComputedStyle(e).backdropFilter || "none") !== "none").map(e => e.id || e.className));
  const vt = () => p.evaluate(() => [...document.styleSheets].some(s => { try { const v = r => r.cssText.startsWith("@view-transition") || (r.cssRules && [...r.cssRules].some(v)); return [...s.cssRules].some(v); } catch (e) { return false; } }));
  await p.goto(BASE + "index.html"); await attendre(3000);
  vrai(await p.evaluate(() => !document.documentElement.classList.contains("leger") && document.documentElement.classList.contains("cellu") && !document.body.classList.contains("leger")), "Bibliothèque : le cellulaire est encore en mode léger (transitions coupées)");
  let f = await flous(); vrai(!f.length, "Bibliothèque : flou au cellulaire : " + f.join(", "));
  vrai(await vt(), "Bibliothèque : pas de transition entre les pages au cellulaire");
  const livre = p.locator(".mcg-livre .book").first(); await livre.tap(); await attendre(70);
  const h1 = await p.evaluate(() => document.querySelector(".modal.open .panel").getBoundingClientRect().top); await attendre(700);
  const h2 = await p.evaluate(() => document.querySelector(".modal.open .panel").getBoundingClientRect().top);
  vrai(h1 > h2 + 20, "Fiche du livre : elle ne monte pas du bas (" + Math.round(h1) + " → " + Math.round(h2) + ")");
  await p.keyboard.press("Escape"); await attendre(70);
  vrai(await p.evaluate(h => { const pn = document.querySelector(".modal .panel"); return getComputedStyle(pn.closest(".modal")).display !== "none" && pn.getBoundingClientRect().top > h + 10; }, h2), "Fiche du livre : elle disparaît d'un coup au lieu de redescendre");
  /* enseignant : menu Plus de la barre du bas */
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.evaluate(() => { localStorage.dernierId = "jeremy.raymond"; localStorage.etaitConnecte = "1"; }); await p.reload(); await attendre(3500);
  /* 29 nov. (menu unique) : la feuille du compte remplace le menu Plus : elle redescend au lieu de disparaître */
  await p.tap("#compteBtn"); await attendre(450); await p.tap("#mcMenuVoile", { position: { x: 30, y: 60 } }); await attendre(60);
  vrai(await p.evaluate(() => { const m = document.getElementById("accesMenu"); return m.hidden && getComputedStyle(m).display !== "none"; }), "Menu du compte : il disparaît d'un coup"); await attendre(400);
  vrai(await p.evaluate(() => getComputedStyle(document.getElementById("accesMenu")).display === "none"), "Menu du compte : pas caché après sa sortie");
  /* Labo (coquille) : pas léger malgré une ancienne mesure « lente » */
  await p.goto(BASE + "labo.html"); await attendre(2500);
  vrai(await p.evaluate(() => !document.body.classList.contains("leger")), "Labo : version allégée au cellulaire (animations coupées)");
  f = await flous(); vrai(!f.length, "Labo : flou au cellulaire : " + f.join(", "));
  /* magasin de l'élève */
  await p.goto(BASE + "magasin.html"); await attendre(2000);
  f = await flous(); vrai(!f.length, "Magasin : flou au cellulaire : " + f.join(", "));
  vrai(await vt(), "Magasin : pas de transition entre les pages au cellulaire");
  vrai(!/fixed/.test(await p.evaluate(() => getComputedStyle(document.body).backgroundAttachment)), "Magasin : fond « fixed » (redessiné à chaque image du défilement)");
  vrai(!errs.length, errs.join(" | ")); await c.close();
});

/* 29 nov. : « Horaire du groupe » (menu du compte) : ENSEIGNANTS CONNECTÉS SEULEMENT (Jeremy : « pour protéger l'horaire »).
   Données chiffrées horaires/groupes.chiffre.json (outils/horaire-outlook.py, même format que les livres). Ici : petit horaire d'essai chiffré pour un compte d'essai. */
/* 30 nov. (Jeremy : « je projette seulement les horaires de groupe ») : au TNI, l'horaire de l'enseignant ne montre pas les absences */
test("Horaire (enseignant) : au TNI (Android, grand écran tactile), pas de pastilles d'absence", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, userAgent: "Mozilla/5.0 (Linux; Android 11; SMART GX) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0 Safari/537.36", hasTouch: true, screen: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); await p.goto(BASE + "index.html"); await attendre(800);
  const r = await p.evaluate(async () => { if (!window.mpHoraire) { await new Promise(ok => { const s = document.createElement("script"); s.src = "js/horaire-groupe.js?v=55" + Date.now(); s.onload = ok; document.head.appendChild(s); }); }
    return typeof window.mpHoraire === "object"; });
  const src = await p.evaluate(async () => (await (await fetch("js/horaire-groupe.js", { cache: "no-store" })).text()));
  const tni = await p.evaluate(() => { const ua = navigator.userAgent, t = "ontouchstart" in window || navigator.maxTouchPoints > 0; return t && /Android/.test(ua) && !/Mobile/.test(ua) && Math.max(screen.width, screen.height) >= 1280; });
  await ctx.close();
  if (!r || !tni || !/ecranClasse\(\)( \|\| discret\(\))?\)+ return ""/.test(src)) throw new Error(JSON.stringify({ r, tni }));
  return "TNI reconnu, absences cachées";
});
test("Horaire du groupe : enseignant seulement (semaine, mois, Non assigné, congé, filtre Mon horaire), rien en clair pour les autres", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), zlib = require("zlib"), nc = require("crypto"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey);
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(jwk.d, "base64url")));
  const C = comptesEssai();
  C.comptes["essai.prof"] = { nom: "Essai prof", pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  const c = (g, d, de, a, o) => Object.assign({ d, de, a }, o), G1 = "2608PLC1";
  const H = { maj: "2026-11-29", source: "Essai", groupes: { "2608PLC1": { nom: "DEP 1" }, "2508PLC1": { nom: "DEP 3" } },
    profs: { jeremy: { nom: "Jérémy", complet: "Jérémy Raymond", couleur: "#2f7fe0" }, michel: { nom: "Michel", complet: "Michel Beauchesne", couleur: "#12a39a" }, sylvain: { nom: "Sylvain", complet: "Sylvain Gagné", couleur: "#e8664f" }, jeanrene: { nom: "Jean-René", complet: "Jean-René Ouellet", couleur: "#d9961a" } },
    horaire: { "2608PLC1": [
      c(G1, "2026-10-12", "08:30", "16:00", { type: "conge", module: "Congé" }),
      c(G1, "2026-11-23", "13:00", "16:20", { type: "cours", module: "Composantes électriques", code: "307 435", prof: null }),
      c(G1, "2026-11-30", "08:30", "11:50", { type: "cours", module: "Santé sécurité", code: "254 992", local: "R-1024", prof: "sylvain" }),
      c(G1, "2026-11-30", "13:00", "16:20", { type: "cours", module: "Composantes électriques", code: "307 435", prof: "jeremy" }),
      c(G1, "2026-12-01", "08:30", "11:50", { type: "cours", module: "Matériaux équipements", local: "R-1024", prof: "michel" }),
      c(G1, "2026-12-02", "17:00", "21:00", { type: "cours", module: "Soudage", code: "307 485", prof: "jeanrene", soir: true }),
      c(G1, "2026-12-03", "13:00", "14:00", { type: "cours", module: "Mécanique tuyauterie", code: "307 428", prof: "michel" }),
      c(G1, "2026-12-03", "14:00", "16:00", { type: "plage", module: "Plage verte" }),
      c(G1, "2026-12-07", "08:30", "11:50", { type: "cours", module: "Mécanique tuyauterie", code: "307 428", prof: "michel" }),
      ...["2026-12-23", "2026-12-24", "2026-12-25"].map(d => c(G1, d, "08:30", "16:00", { type: "conge", module: "Congé" })),
      c(G1, "2026-12-30", "17:00", "21:00", { type: "cours", module: "Soudage", code: "307 485", prof: "jeanrene", soir: true }),
      c(G1, "2027-01-07", "08:30", "11:50", { type: "cours", module: "Mécanique tuyauterie", code: "307 428", prof: "michel" }),
      /* 29 nov. : autres fêtes (relâche = semaine de congé en mars, congé du Vendredi saint, dernier cours en juin = fin de session) */
      ...["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04", "2027-03-05", "2027-03-26"].map(d => c(G1, d, "08:30", "16:00", { type: "conge", module: "Congé" })),
      c(G1, "2027-06-16", "08:30", "11:50", { type: "cours", module: "Soudage", code: "307 485", prof: "jeanrene" }) ],
      "2508PLC1": [ c("", "2026-11-30", "08:30", "11:50", { type: "cours", module: "Radiant", code: "307 565", local: "R-1025", prof: "michel", note: "SYLVAIN remise temps" }),
        c("", "2026-12-01", "08:30", "11:50", { type: "cours", module: "Système périmétrique", code: "307 544", local: "R-1025", prof: "michel" }) ] } };   /* conflit voulu : Michel dans les deux groupes le 1er déc. AM */
  C.comptes["michel.beauchesne"] = Object.assign({}, C.comptes["essai.prof"], { nom: "Michel Beauchesne" });   /* compte d'essai (même clé) qui correspond au prof Michel */
  const cle = nc.randomBytes(32), eph = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const cible = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
  const iv2 = nc.randomBytes(12), c2 = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: iv2 }, k, cle)), ep = new Uint8Array(await sub.exportKey("raw", eph.publicKey));
  const iv3 = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", cle, iv3), z = zlib.gzipSync(Buffer.from(JSON.stringify(H)));
  const P = { v: 1, maj: H.maj, cles: { "essai.prof": "E" + B(Buffer.concat([ep, iv2, c2])), "michel.beauchesne": "E" + B(Buffer.concat([ep, iv2, c2])) }, d: B(Buffer.concat([iv3, ci.update(z), ci.final(), ci.getAuthTag()])) };
  const ouvrir = async (w, h, qui, clair, q) => {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 500, isMobile: w < 500 }, qui === "eleve" ? "2608egi1" : qui === "sans" ? "jeremy.raymond" : "");
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase/i.test(m.text())) p.errs.push(m.text()); });
    await p.context().addInitScript(() => localStorage.removeItem("hgProf"));
    /* 3 déc. : à l'ordinateur, « Mon horaire » (vue du cellulaire) est maintenant la vue par défaut d'un prof lié; ces essais visent la grille des groupes */
    if (w > 760 && !(q || "").includes("moi=1")) await p.context().addInitScript(() => { localStorage.hgModeEssai = "groupes"; });
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(P), contentType: "application/json" }));
    /* 30 nov. : absences signalées (enseignant, clé du magasin sur l'appareil) */
    await p.context().addInitScript(() => { localStorage.setItem("magJeton|essai.prof", JSON.stringify("JETON-ESSAI-0123456789")); localStorage.setItem("passeportOutils", JSON.stringify({ el: { x1: { c: "11111", p: "Kaleb Test" } } })); });
    await p.route(/rpc\/absence_prof_lire/, r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ id: "a1", code: "11111", groupe: "2608PLC1", genre: "absence", part: "j", motif: 2, du: "2026-12-01", au: "2026-12-01" }, { id: "a2", code: "22222", groupe: "2608PLC1", genre: "retard", heure: "13:20", motif: 8, du: "2026-12-01", au: "2026-12-01" }]) }));
    await p.route(/rpc\/absence_juger/, r => { p.juge = JSON.parse(r.request().postData()).p_statut; r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "true" }); });
    await p.route(/rpc\/absence_modifier/, r => { p.mod = JSON.parse(r.request().postData()); r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "true" }); });
    await p.goto(BASE + "index.html?leger=0&" + (q || "jour=2026-11-30")); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    if (qui === "michel") { await p.evaluate(() => ACCES.connexion("michel.beauchesne", "motdepasse1")); await p.waitForFunction(() => ACCES.session && ACCES.session.id === "michel.beauchesne", null, { timeout: 15000 }); }
    if (qui === "eleve" || qui === "sans") { const id = qui === "eleve" ? "2608egi1" : "jeremy.raymond";
      await p.evaluate(id => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id, priv: null }, "session"); t.oncomplete = ok; }; }), id);
      await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session, null, { timeout: 15000 }); }
    if (qui === "prof") { await p.evaluate(() => ACCES.connexion("essai.prof", "motdepasse1")); await p.waitForFunction(() => ACCES.session && ACCES.session.id === "essai.prof", null, { timeout: 15000 }); }
    await p.evaluate(c => document.body.classList.toggle("clair", c), !!clair); await attendre(500);
    return p; };
  const texte = p => p.locator("#hgOv .hg-zone").innerText();
  const CAP = process.env.CAPTURES;
  /* ordinateur, TNI et iPad : grille de la semaine */
  for (const [w, h, clair] of [[1280, 720, false], [1280, 720, true], [768, 1024, false]]) {
    const tag = w + " px " + (clair ? "clair" : "foncé"), p = await ouvrir(w, h, "prof", clair);
    await p.click("#compteBtn"); await attendre(300);
    vrai(await p.locator('#accesMenu [data-a="horaire"]').isVisible(), tag + " : « Horaire du groupe » absent du menu du compte de l'enseignant");
    if (w === 1280 && !clair) {   /* 23 déc. : Mon horaire du site = même vue que le Portail (plein écran, 5 jours), Échap ferme, la grille complète reste accessible */
      await p.evaluate(() => { localStorage.hmPC = "1"; }); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector(".hm-pcw .hm-car .hm-j", { timeout: 10000 }); await attendre(600);
      const r = await p.evaluate(() => { const c = document.querySelector(".hm-pcw .hm-car"), j = [...c.querySelectorAll(".hm-j")].filter(x => { const b = x.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1; });
        return { cl: document.querySelector(".hm-pcw .hm").className, vis: j.length, ov: getComputedStyle(document.getElementById("hgOv")).display, x: !!document.querySelector(".hm-pcw .hm-x"), h: Math.round(c.getBoundingClientRect().bottom), ih: innerHeight }; });
      if (CAP) await p.screenshot({ path: CAP + "/horaire-pc.png" });
      vrai(/hm-n5/.test(r.cl) && /hm-pc/.test(r.cl) && r.vis === 5 && r.ov === "none" && r.x && r.h <= r.ih, tag + " : Mon horaire du site, nouvelle vue : " + JSON.stringify(r));
      /* 23 déc. : Réglages = PDF (semaine, mois), plus de « grille complète »; calendrier « Mois » avec des points de couleur les jours de cours */
      { await p.click(".hm-pcw .hm-mod:not(.hm-cal):not(.hm-ex):not(.hm-x)"); await attendre(500);
        const g = await p.evaluate(() => ({ pdf: document.querySelectorAll(".hm-set [data-pdf]").length, gc: !!document.querySelector(".hm-set [data-gc]"), ed: !!document.querySelector(".hm-set [data-ed]") })); await p.click(".hm-set .hm-sok"); await attendre(400);
        await p.click(".hm-pcw .hm-cal"); await attendre(500); const m = await p.evaluate(() => ({ t: document.querySelector(".hm-set h3").textContent, pts: document.querySelectorAll(".hm-set .hm-pts u").length })); await p.click(".hm-set .hm-sok"); await attendre(400);
        vrai(g.pdf === 2 && !g.gc && !g.ed && m.t === "Mois" && m.pts > 0, tag + " : Réglages et mois de la nouvelle vue : " + JSON.stringify(g) + JSON.stringify(m)); }
      /* roulette de la souris = zoom (5 → 3 jours → 5) */
      { await p.mouse.move(640, 450); await p.mouse.wheel(0, -120); await attendre(600); const c1 = await p.evaluate(() => document.querySelector(".hm-pcw .hm").className);
        await p.mouse.wheel(0, 120); await attendre(600); const c2 = await p.evaluate(() => document.querySelector(".hm-pcw .hm").className);
        vrai(/hm-n3/.test(c1) && /hm-n5/.test(c2), tag + " : roulette = zoom : " + c1 + " / " + c2); }
      await p.click(".hm-pcw .hm-x"); await attendre(500);
      vrai(!(await p.evaluate(() => !!document.querySelector(".hm-pcw") || document.documentElement.classList.contains("hm-on"))), tag + " : la nouvelle vue ne se ferme pas");
      await p.evaluate(() => { localStorage.hmPC = "0"; }); await p.click("#compteBtn"); await attendre(300); }
    await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 }); await attendre(450);
    vrai(!(await p.locator("#hgOv .hg-m").count()), tag + " : version cellulaire au lieu de la grille");
    let t = await texte(p);
    vrai(/Santé sécurité[\s\S]*Sylvain/.test(t) && /Soudage/.test(t) && /Plage verte/.test(t) && /Cette semaine/.test(await p.locator("#hgOv .hg-nt").innerText()), tag + " : semaine du 30 nov. incomplète : " + t.slice(0, 200));
    vrai(await p.evaluate(() => { const e = [...document.querySelectorAll("#hgOv .hg-c")].find(x => /Soudage/.test(x.textContent)); return !!e && getComputedStyle(e.closest(".hg-cel")).gridRowStart === "4"; }), tag + " : Soudage pas dans la rangée Soir");
    vrai(await p.evaluate(() => { const e = [...document.querySelectorAll("#hgOv .hg-c.t-plage")][0]; return !!e && e.closest(".hg-cel").querySelectorAll(".hg-c").length === 2; }), tag + " : la plage verte ne partage pas la case PM du jeudi");
    /* 30 nov. (Jeremy : « La PM est plus grosse que le AM ») : rangées AM et PM de même hauteur, sans débordement */
    const hs = await p.evaluate(() => { const H = r => Math.max(...[...document.querySelectorAll("#hgOv .hg-sem .hg-cel")].filter(c => getComputedStyle(c).gridRowStart === String(r) && getComputedStyle(c).gridRowEnd !== "span 2").map(c => c.getBoundingClientRect().height));
      const deb = [...document.querySelectorAll("#hgOv .hg-sem .hg-cel")].filter(c => c.scrollHeight > c.clientHeight + 1).length; return { am: H(2), pm: H(3), deb }; });
    vrai(Math.abs(hs.am - hs.pm) <= 2 && !hs.deb, tag + " : AM et PM pas de même hauteur (ou débordement) " + JSON.stringify(hs));
    /* 30 nov. (Jeremy : « la pastille dans la bonne case; quand on clique, on peut modifier l'absence ») */
    if (w === 1280 && !clair) {
      const ab = await p.evaluate(() => { const c = [...document.querySelectorAll("#hgOv .hg-cel")].map(x => ({ c: getComputedStyle(x).getPropertyValue("--c").trim(), r: getComputedStyle(x).getPropertyValue("--r").trim(), a: [...x.querySelectorAll("[data-abs]")].map(b => b.dataset.abs) })).filter(x => x.a.length); return c; });
      vrai(JSON.stringify(ab) === JSON.stringify([{ c: "3", r: "2", a: ["a1"] }, { c: "3", r: "3", a: ["a1", "a2"] }]), tag + " : absences pas dans la bonne case (mardi AM : journée; PM : journée + retard 13 h 20) " + JSON.stringify(ab));
      vrai((await p.locator('#hgOv [data-abs="a1"]').first().getAttribute("title")) === "Kaleb · absent la journée" && /Kaleb/.test(await p.locator('#hgOv [data-abs="a1"] b').first().innerText()) && /absent la journée/.test(await p.locator('#hgOv [data-abs="a1"] em').first().innerText()), tag + " : prénom ou durée absent de la pastille");   /* 30 nov. */
      vrai(/retard.*arrivée 13 h 20/.test(await p.locator('#hgOv [data-abs="a2"]').innerText()), tag + " : heure d'arrivée du retard absente de la pastille");
      await p.click('#hgOv [data-abs="a2"]'); await attendre(300);
      vrai(/Retard/.test(await p.locator(".hg-absPop").innerText()), tag + " : la fiche de l'absence ne s'ouvre pas");
      vrai(!!(await p.$(".hg-absPop [data-ax]")), tag + " : fiche de l'absence sans « Annuler l'absence »");
      await p.click('.hg-absPop [data-aj="b"]'); await attendre(500);
      vrai(p.juge === "b" && !(await p.$(".hg-absPop")) && await p.$('#hgOv .hg-abs.s-b[data-abs="a2"]'), tag + " : « En attente de billet » n'est pas enregistré dans l'horaire");
      /* 14 déc. (Jeremy : « cacher les rendez-vous et les absences quand je regarde l'horaire avec les élèves ») */
      await p.click("#hgOv [data-disc]"); await attendre(400);
      vrai(!(await p.locator("#hgOv [data-abs]").count()) && await p.getAttribute("#hgOv [data-disc]", "aria-pressed") === "true", tag + " : « Cacher rendez-vous et absences » ne cache pas les absences");
      await p.click("#hgOv [data-disc]"); await attendre(400);
      vrai(await p.locator('#hgOv [data-abs="a2"]').count() > 0, tag + " : les absences ne reviennent pas");
      /* 30 nov. (Jeremy : « je modifie son absence sur l'horaire; ex. départ hâtif, 30 min de la dernière heure ») */
      await p.click('#hgOv [data-abs="a2"]'); await attendre(300); await p.click(".hg-absPop [data-am]"); await attendre(200);
      await p.click('.hg-absPop [data-g="depart"]'); await attendre(150); await p.fill(".hg-absPop [data-h]", "11:20"); await attendre(150);
      vrai(/Durée : Départ hâtif 30 min/.test(await p.locator(".hg-absPop").innerText()), tag + " : l'aperçu de la durée (départ 30 min) ne suit pas la modification");
      await p.click(".hg-absPop [data-ok]"); await attendre(1200);
      vrai(p.mod && p.mod.p_du === "2026-12-01" && /^E/.test((p.mod.p_data || {})["essai.prof"] || "") && !(await p.$(".hg-absPop")) && /départ hâtif 30 min/.test(await p.locator('#hgOv [data-abs="a2"]').innerText()), tag + " : la modification n'est pas enregistrée ou pas chiffrée " + JSON.stringify(Object.assign({}, p.mod, { p_data: Object.keys((p.mod || {}).p_data || {}) })));
    }
    if (CAP && w === 768) await p.screenshot({ path: CAP + "/mobile-ipad-768.png" });
    await p.click('#hgOv [data-dir="-1"]'); await attendre(600);
    vrai(/Non assigné/.test(await texte(p)) && await p.locator("#hgOv .hg-c.na").count() === 1, tag + " : « Non assigné » absent la semaine du 23 nov.");
    for (let i = 0; i < 6; i++) { await p.click('#hgOv [data-dir="-1"]'); await attendre(350); }
    vrai(await p.evaluate(() => [...document.querySelectorAll("#hgOv .hg-fete.f-action")].some(x => /Joyeuse Action de grâce/.test(x.textContent))), tag + " : congé du 12 oct. (Action de grâce) sans sa case de fête");
    await p.click('#hgOv .hg-ici'); await attendre(450); await p.click('#hgOv [data-vue="mois"]'); await attendre(500);
    vrai(await p.locator("#hgOv .hg-md").count() >= 20 && /novembre 2026/.test(await p.locator("#hgOv .hg-nt").innerText()), tag + " : vue Mois");
    await p.click('#hgOv [data-jour="2026-12-02"]'); await attendre(500);
    vrai(/Soudage/.test(await texte(p)), tag + " : toucher un jour du mois n'ouvre pas sa semaine");
    /* 17 déc. (Jeremy) : plus de tri par enseignant dans l'horaire des groupes */
    vrai(!(await p.locator("#hgOv [data-prof]").count()), tag + " : le tri par enseignant est encore là");
    vrai(!(await p.locator("#hgOv .hg-nowd").count()), tag + " : carte « Prochain cours » encore dans l'horaire des groupes");
    if (!tag.startsWith("390")) vrai(await p.locator("#hgOv .hg-c .hg-pic").count() >= 3, tag + " : pictogrammes des cours absents");
    /* 17 déc. : toucher une carte ouvre sa fiche; Échap la ferme; glisser la semaine change de semaine (ordinateur, TNI) */
    if (!tag.startsWith("390")) { await p.locator("#hgOv .hg-zone .hg-c[data-ci]").first().click(); await attendre(300);
      vrai(await p.isVisible("#hgOv .hg-fiche .hg-absC") && /Santé sécurité|Matériaux/.test(await p.locator("#hgOv .hg-fiche").innerText()), tag + " : la fiche du cours ne s'ouvre pas");
      await p.keyboard.press("Escape"); await attendre(200); vrai(!(await p.locator("#hgOv .hg-fiche").count()) && await p.locator("#hgOv").count(), tag + " : Échap ne ferme pas seulement la fiche");
      const av = await p.locator("#hgOv .hg-nt span").innerText(), z = await p.locator("#hgOv .hg-zone").boundingBox();
      await p.mouse.move(z.x + z.width * 0.7, z.y + 40); await p.mouse.down(); await p.mouse.move(z.x + z.width * 0.3, z.y + 45, { steps: 6 }); await p.mouse.up(); await attendre(800);
      vrai((await p.locator("#hgOv .hg-nt span").innerText()) !== av && !(await p.locator("#hgOv .hg-fiche").count()), tag + " : glisser ne change pas de semaine");
      await p.click('#hgOv [data-dir="-1"]'); await attendre(700); }
    { const w = await p.evaluate(() => [document.querySelector("#hgOv .hg-box").getBoundingClientRect().width, innerWidth]); vrai(w[1] - w[0] >= 20 && w[1] - w[0] <= 40, tag + " : horaire pas presque plein écran " + w); } if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/horaire-" + tag.replace(/\W+/g, "") + ".jpg", type: "jpeg", quality: 75 });
    await p.keyboard.press("Escape"); await attendre(400);
    vrai(!(await p.locator("#hgOv").count()), tag + " : la fenêtre ne se ferme pas");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
  /* cellulaire : Horaire des groupes = bande horizontale de jours qu'on fait défiler au doigt (29 nov., Jeremy : « tu défiles DANS la semaine avec ton doigt ») */
  for (const [w, h, clair] of [[360, 740, false], [390, 844, true], [390, 844, false]]) {
    const tag = w + " px " + (clair ? "clair" : "foncé"), p = await ouvrir(w, h, "prof", clair), cap = n => CAP ? p.screenshot({ path: CAP + "/v6-" + w + "-" + (clair ? "clair" : "fonce") + "-" + n + ".png" }) : null;
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-grs .hg-band .hg-dc", { timeout: 10000 }); await attendre(700);
    const aller = async d => { await p.evaluate(d => { const b = document.querySelector("#hgOv .hg-band"), c = b.querySelector('.hg-dc[data-d="' + d + '"]'); b.scrollLeft = c.offsetLeft; }, d); await attendre(450); };
    const col = d => p.locator('#hgOv .hg-dc[data-d="' + d + '"]').innerText();
    const z = await p.evaluate(() => { const B = document.querySelector("#hgOv .hg-box"), b = B.querySelector(".hg-band"), r = b.getBoundingClientRect();
      const vis = [...b.querySelectorAll(".hg-dc")].filter(c => { const q = c.getBoundingClientRect(); return Math.min(q.right, r.right) - Math.max(q.left, r.left) >= q.width * .9; }).length;
      const a = b.querySelector(".hg-dc.auj").getBoundingClientRect(), petits = [...b.querySelectorAll(".hg-gc *, .hg-gp, .hg-dh")].filter(x => x.getClientRects().length && parseFloat(getComputedStyle(x).fontSize) < 11).length;
      return { titre: B.querySelector("h2").textContent, vis, centre: Math.abs(a.left - r.left) < 30, large: document.documentElement.scrollWidth <= innerWidth && B.scrollWidth <= B.clientWidth + 1,
        rl: getComputedStyle(B.querySelector(".hg-rl3")).display !== "none", sem: B.querySelector(".hg-seml").textContent, ajd: B.querySelector(".hg-auj").hidden, petits,
        interdits: [...B.querySelectorAll('[data-vue], [data-prof], .hg-ici, [data-dir], .hg-flt')].filter(e => e.getClientRects().length).length }; });
    vrai(z.titre === "Horaire des groupes" && z.vis >= 2 && z.centre && z.large && z.rl && /30 nov\. – 4 déc\./.test(z.sem) && z.ajd && !z.petits && !z.interdits, tag + " : bande des jours " + JSON.stringify(z));
    let t = await col("2026-11-30"); vrai(/Santé sécurité/.test(t) && /Sylvain/.test(t) && /R-1024/.test(t) && /Composantes électriques[\s\S]*Jérémy/.test(t), tag + " : lundi 30 nov. : " + t);
    const hb = await p.evaluate(() => { const c = document.querySelector('#hgOv .hg-dc[data-d="2026-12-03"]'), h = s => c.querySelector(s).getBoundingClientRect().height;
      const deb = [...document.querySelectorAll("#hgOv .hg-dc[data-ok] .hg-dz")].filter(z => [...z.children].some(x => x.getBoundingClientRect().bottom > z.getBoundingClientRect().bottom + 1)).length;
      return { am: h(".z-am"), pm: h(".z-pm"), lam: document.querySelector("#hgOv .hg-rl3 .z-am").getBoundingClientRect().height, lpm: document.querySelector("#hgOv .hg-rl3 .z-pm").getBoundingClientRect().height, deb }; });
    vrai(Math.abs(hb.am - hb.pm) <= 2 && Math.abs(hb.lam - hb.lpm) <= 2 && !hb.deb, tag + " : bande, AM et PM pas de même hauteur (ou débordement) " + JSON.stringify(hb));   /* 30 nov. */
    await cap("lundi");
    await aller("2026-12-02"); t = await col("2026-12-02");
    vrai(/Soudage/.test(t) && /Jean-René/.test(t) && await p.evaluate(() => { const b = document.querySelector("#hgOv .hg-band"), c = b.querySelector('.hg-dc[data-d="2026-12-02"] .z-soir').getBoundingClientRect(), r = b.getBoundingClientRect(); return c.left >= r.left - 1 && c.right <= r.right + 1; }), tag + " : mercredi, Soudage le soir visible : " + t);
    t = await col("2026-12-03"); vrai(/Mécanique tuyauterie[\s\S]*Michel/.test(t) && /Plage verte/.test(t), tag + " : jeudi PM + plage verte : " + t);
    await cap("mercredi");
    await p.click('#hgOv .hg-dc[data-d="2026-12-02"] .hg-gc:has-text("Soudage")'); await attendre(400);
    t = await p.locator("#hgOv .hg-bulle").innerText();
    vrai(/Mercredi 2 décembre · 17 h – 21 h/.test(t) && /Soudage/.test(t) && /307 485/.test(t) && /Jean-René Ouellet/.test(t), tag + " : détail de la case : " + t);
    await cap("detail");
    await p.click("#hgOv .hg-seml"); await attendre(300);
    vrai(await p.locator("#hgOv .hg-bulle").isHidden(), tag + " : toucher ailleurs ne ferme pas le détail");
    await aller("2026-12-07");
    vrai(/7 déc\. – 11 déc\./.test(await p.locator("#hgOv .hg-seml").innerText()) && /Mécanique tuyauterie/.test(await col("2026-12-07")) && await p.locator('#hgOv .hg-ws:has-text("Semaine du 7 déc.")').count() === 1 && await p.isVisible("#hgOv .hg-auj"), tag + " : semaine suivante dans la même bande");
    await p.click("#hgOv .hg-auj"); await attendre(900);
    vrai(/30 nov\. – 4 déc\./.test(await p.locator("#hgOv .hg-seml").innerText()) && await p.isHidden("#hgOv .hg-auj"), tag + " : « Aujourd'hui » ne ramène pas au jour même");
    await aller("2026-11-23"); vrai(/Composantes électriques[\s\S]*Non assigné/.test(await col("2026-11-23")) && await p.locator('#hgOv .hg-dc[data-d="2026-11-23"] .hg-gc.na').count() === 1, tag + " : « Non assigné » le 23 nov.");
    await aller("2026-10-12"); vrai(/Joyeuse Action de grâce/.test(await col("2026-10-12")) && await p.locator('#hgOv .hg-dc[data-d="2026-10-12"] .hg-dfete.f-action').count() === 1, tag + " : congé du 12 oct. = Action de grâce");
    await aller("2026-11-30"); await p.click('#hgOv [data-grp="2508PLC1"]'); await attendre(700);
    t = await p.locator('#hgOv .hg-dc[data-d="2026-11-30"] .z-am').innerText();
    vrai(/Santé sécurité/.test(t) && /Radiant/.test(t) && /DEP 1/.test(t) && /DEP 3/.test(t) && await p.evaluate(() => mpHoraire.etat.mj === "2026-11-30" && JSON.parse(localStorage.hgGroupes).length === 2), tag + " : DEP 1 + DEP 3 superposés dans la même case : " + t);
    t = await p.locator('#hgOv .hg-dc[data-d="2026-12-01"] .z-am').innerText();
    vrai(/Même prof à deux endroits/.test(t) && await p.locator('#hgOv .hg-dc[data-d="2026-12-01"] .hg-gc.conf').count() === 2, tag + " : conflit « Même prof à deux endroits » le 1er déc. : " + t);
    await cap("deux-groupes");
    await p.click('#hgOv [data-grp="2608PLC1"]'); await attendre(600);
    t = await col("2026-11-30");
    vrai(/Radiant/.test(t) && !/Santé sécurité/.test(t) && await p.evaluate(() => localStorage.hgGroupe === "2508PLC1"), tag + " : DEP 1 désactivé, DEP 3 seul : " + t);
    await p.click('#hgOv [data-grp="2508PLC1"]'); await attendre(400);
    vrai(await p.locator('#hgOv .hg-dep [data-grp].on').count() === 1 && /Radiant/.test(await col("2026-11-30")), tag + " : le dernier groupe actif ne s'éteint pas");
    await cap("dep3");
    const r = await p.locator("#hgOv .hg-poi").boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + 2); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(r.x + r.width / 2, r.y + 2 + i * 30); await p.mouse.up(); await attendre(500);
    vrai(!(await p.locator("#hgOv").count()), tag + " : tirer la poignée vers le bas ne ferme pas");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
  /* 29 nov. (Jeremy) : vue Mois au cellulaire (Jours | Mois), groupes (2 groupes allumés) puis Mon horaire (Michel) */
  for (const [w, h, clair] of [[390, 844, true], [390, 844, false], [360, 740, false]]) {
    const tag = "Mois " + w + " px " + (clair ? "clair" : "foncé"), cap = n => CAP ? p.screenshot({ path: CAP + "/v8-" + w + "-" + (clair ? "clair" : "fonce") + "-" + n + ".png" }) : null;
    const glisse = async dx => { const r = await p.locator("#hgOv .hg-mw").boundingBox(), x = r.x + r.width / 2, y = r.y + 60;
      await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(x + dx * i / 8, y); await p.mouse.up(); await attendre(700); };
    const titre = () => p.locator("#hgOv .hg-mh2 .hg-seml").innerText();
    const pts = d => p.locator('#hgOv .hg-mjr[data-d="' + d + '"], #hgOv .hg-mjr[data-mjour="' + d + '"]').locator(".hg-dt").count();
    let p = await ouvrir(w, h, "prof", clair);
    await p.evaluate(() => { localStorage.hgGroupes = JSON.stringify(["2608PLC1", "2508PLC1"]); });
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-grs .hg-band", { timeout: 10000 }); await attendre(500);
    vrai(!(await p.locator("#hgOv .hg-pere:not([hidden])").count()) && !(await p.locator("#hgOv .hg-flk").count()), tag + " : père Noël ou flocons hors de la période des fêtes");
    await p.click('#hgOv [data-jm="mois"]'); await attendre(600);
    vrai(await p.locator("#hgOv .hg-mg").count() === 1 && await p.locator("#hgOv .hg-band").count() === 0 && /Novembre 2026/.test(await titre()) && await p.evaluate(() => localStorage.hgVueM === "mois"), tag + " : bascule Mois (groupes)");
    vrai(await pts("2026-11-30") >= 3 && await p.locator('#hgOv .hg-mjr.auj[data-mjour="2026-11-30"]').count() === 1, tag + " : 30 nov. (3 cours, aujourd'hui) : " + await pts("2026-11-30"));
    await cap("groupes-novembre");
    await glisse(-170);
    vrai(/Décembre 2026/.test(await titre()) && await pts("2026-12-01") >= 2 && await pts("2026-12-02") >= 1 && await p.locator('#hgOv .hg-mjr.fete[data-mjour="2026-12-24"] .hg-flk i').count() > 0 && await p.locator('#hgOv .hg-mjr.fete[data-mjour="2026-12-29"]').count() === 1 && /Joyeuses fêtes/.test(await p.locator("#hgOv .hg-fban").innerText()) && await pts("2026-12-30") === 1, tag + " : décembre, points du 1er déc., fêtes 24 et 29 déc. (animation), Soudage du 30 déc.");
    await cap("groupes-decembre");
    await glisse(-170); vrai(/Janvier 2027/.test(await titre()), tag + " : glisser → janvier");
    await p.click('#hgOv [data-mdir="-1"]'); await attendre(700); vrai(/Décembre 2026/.test(await titre()), tag + " : flèche ‹ → décembre");
    await p.click('#hgOv [data-mjour="2026-12-03"]'); await attendre(800);
    vrai(await p.locator("#hgOv .hg-band").count() === 1 && await p.evaluate(() => { const b = document.querySelector("#hgOv .hg-band"), c = b.querySelector('.hg-dc[data-d="2026-12-03"]'); return mpHoraire.etat.mj === "2026-12-03" && Math.abs(c.getBoundingClientRect().left - b.getBoundingClientRect().left) < 30; }) && await p.evaluate(() => localStorage.hgVueM === "jours"), tag + " : toucher le 3 déc. → bande sur jeu 3 déc.");
    for (const d of ["2026-12-24", "2026-12-29"]) { await p.evaluate(d => { const b = document.querySelector("#hgOv .hg-band"); b.scrollLeft = b.querySelector('.hg-dc[data-d="' + d + '"]').offsetLeft; }, d); await attendre(450);
      vrai(/Joyeuses fêtes/.test(await p.locator('#hgOv .hg-dc[data-d="' + d + '"]').innerText()) && await p.locator('#hgOv .hg-dc[data-d="' + d + '"] .hg-flk i').count() > 0, tag + " : Joyeuses fêtes le " + d + " (Jours)"); }
    vrai(/Joyeuses fêtes[\s\S]*Soudage/.test(await p.locator('#hgOv .hg-dc[data-d="2026-12-30"]').innerText()), tag + " : Soudage du 30 déc. toujours visible");
    await cap("groupes-fetes");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
    /* Mon horaire (Michel) */
    p = await ouvrir(w, h, "michel", clair, "jour=2026-11-30&heure=09:15");
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-moi .hg-now", { timeout: 10000 }); await attendre(500); if (process.env.CAPTURES) { await attendre(500); await p.screenshot({ path: process.env.CAPTURES + "/mon-horaire-" + (await p.evaluate(() => innerWidth)) + ".jpg", type: "jpeg", quality: 75 }); }
    /* 22 déc. : vue cellulaire du Portail (js/horaire-mobile.js), montée ici dans un #ccHor d'essai avec les mêmes données */
    if (w < 500) { await p.evaluate(() => new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-mobile.css"; document.head.appendChild(l); const s = document.createElement("script"); s.src = "js/horaire-mobile.js"; s.onload = ok; document.head.appendChild(s); }));
      const r = await p.evaluate(() => { const z = document.createElement("div"); z.id = "ccHor"; z.style.cssText = "position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#F2F3F7;padding:0 16px"; document.body.appendChild(z); [...document.body.children].forEach(x => { if (x !== z && !x.matches("script,link,style")) { x.dataset.hmCache = x.style.display; x.style.display = "none"; } }); z.style.display = "block"; window.mpHoraireModifier = () => {}; mpHoraireMobile.monter();
        return { j: document.querySelectorAll("#ccHor .hm-j").length, b: document.querySelectorAll("#ccHor .hm-b").length, seg: [...document.querySelectorAll("#ccHor .hm-seg button")].map(b => b.textContent).join(",") }; });
      await attendre(500); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/hm-" + w + "-" + (clair ? "c" : "f") + ".png" });
      vrai(r.j === 45 && r.b > 0, tag + " : vue cellulaire du Portail : " + JSON.stringify(r));
      /* 22 déc. : toucher un cours = sa fiche (remplacement, échange) en feuille */
      { const f = await p.evaluate(async () => { const b = document.querySelector("#ccHor .hm-b"); const r0 = mpHoraire.mobFiche(b.dataset.g, b.dataset.d, b.dataset.de); await new Promise(o => setTimeout(o, 400)); const bu = document.querySelector("#hgOv .hg-bulle");
          const out = { r0, cl: document.getElementById("hgOv").classList.contains("hm-bul"), vu: bu && bu.classList.contains("vu"), t: bu ? bu.innerText.slice(0, 40) : "" }; document.getElementById("hgOv").classList.remove("hm-bul"); if (bu) { bu.classList.remove("vu"); bu.hidden = true; } return out; });
        vrai(f.r0 && f.cl && f.vu && f.t, tag + " : fiche d'un cours au cellulaire : " + JSON.stringify(f)); }
      await p.evaluate(() => document.querySelectorAll("#ccHor .hm-wk button")[3].click()); await attendre(900);
      if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/hm2-" + w + "-" + (clair ? "c" : "f") + ".png" });
      { const avant = await p.locator("#ccHor .hm-wk button b").first().innerText(); await p.evaluate(() => { const c = document.querySelector("#ccHor .hm-car"); c.scrollLeft = c.scrollWidth; }); await attendre(1200);
        const apres = await p.locator("#ccHor .hm-wk button b").first().innerText(); vrai(avant !== apres, tag + " : glisser au bout ne change pas de semaine (" + avant + " → " + apres + ")"); }
      await p.evaluate(() => { document.getElementById("ccHor").remove(); document.documentElement.classList.remove("hm-on"); [...document.body.children].forEach(x => { if (x.dataset.hmCache !== undefined) { x.style.display = x.dataset.hmCache; delete x.dataset.hmCache; } }); }); }
    { const w = await p.evaluate(() => [document.querySelector("#hgOv .hg-box").getBoundingClientRect().width, innerWidth]); vrai(w[1] < 760 || (w[1] - w[0] >= 20 && w[1] - w[0] <= 40), "Mon horaire : pas la même taille que l'horaire des groupes " + w); }
    await p.click('#hgOv [data-jm="mois"]'); await attendre(600);
    vrai(await p.locator("#hgOv .hg-un").count() === 1 && await p.locator("#hgOv .hg-mg").count() === 1 && await pts("2026-11-30") === 1, tag + " : Mon horaire en Mois, carte gardée, 30 nov. = 1 cours");
    await cap("moi-novembre");
    await glisse(-170);
    vrai(/Décembre 2026/.test(await titre()) && await pts("2026-12-01") === 2 && await pts("2026-12-02") === 0 && await p.locator('#hgOv .hg-mjr.fete').count() >= 7, tag + " : Mon horaire décembre (1er déc. 2 cours, mercredi aucun, fêtes)");
    await cap("moi-decembre");
    /* 21 déc. : leger=0, sinon la mesure de fluidité (lente sur la machine de test) met le mode léger, qui retire le père Noël */
    await p.goto(BASE + "index.html?jour=2026-12-24&heure=10:00&leger=0"); await p.waitForFunction(() => window.ACCES && ACCES.estPret && ACCES.session, null, { timeout: 15000 }); await attendre(500); await p.evaluate(c => document.body.classList.toggle("clair", c), !!clair);
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-now", { timeout: 10000 }); await attendre(500);
    { const t = await p.locator("#hgOv .hg-now").innerText(); vrai(/Joyeuses fêtes/i.test(t) && /Mécanique tuyauterie/.test(t) && /7 janv/.test(t), tag + " : carte du 24 déc. : " + t); }
    /* flocons SVG et passage du père Noël (période des fêtes seulement) */
    vrai(await p.locator("#hgOv .hg-flk svg use").count() > 0 && await p.evaluate(() => !!document.querySelector("#hgFlocons symbol#hgFk1")), tag + " : flocons SVG absents");
    await p.waitForSelector("#hgOv .hg-pere:not([hidden])", { timeout: 3000 });
    { const pe = await p.evaluate(() => { const L = document.querySelector("#hgOv .hg-pere"); return { pe: getComputedStyle(L).pointerEvents, nez: !!L.querySelector(".nez"), rn: L.querySelectorAll(".rn").length }; });
      vrai(pe.pe === "none" && pe.nez && pe.rn >= 2, tag + " : père Noël " + JSON.stringify(pe)); }
    await attendre(2600); if (CAP) await p.screenshot({ path: CAP + "/v9-" + w + "-" + (clair ? "clair" : "fonce") + "-pere.png" });
    await p.waitForSelector("#hgOv .hg-pere[hidden]", { state: "attached", timeout: 9000 });
    await cap("moi-fetes");
    await p.click('#hgOv [data-mjour="2026-12-03"]'); await attendre(800);
    vrai(/Mécanique tuyauterie/.test(await p.locator('#hgOv .hg-dc[data-d="2026-12-03"]').innerText()) && await p.evaluate(() => mpHoraire.etat.mj === "2026-12-03"), tag + " : Mon horaire, toucher le 3 déc. → bande");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
  /* fêtes à l'ordinateur : cases « Joyeuses fêtes », flocons, père Noël qui traverse la semaine */
  for (const clair of [true, false]) {
    const p = await ouvrir(1280, 720, "michel", clair, "jour=2026-12-24&heure=10:00");
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 });
    await p.waitForSelector("#hgOv .hg-pere:not([hidden])", { timeout: 3000 });
    const r = await p.evaluate(() => { const L = document.querySelector("#hgOv .hg-pere").getBoundingClientRect(), G = document.querySelector("#hgOv .hg-sem").getBoundingClientRect(); return { fete: document.querySelectorAll("#hgOv .hg-fete").length, flk: document.querySelectorAll("#hgOv .hg-fete .hg-flk svg").length, large: Math.abs(L.width - G.width) < 2 && Math.abs(L.left - G.left) < 2 }; });
    vrai(r.fete >= 3 && r.flk > 0 && r.large, "Ordinateur fêtes " + (clair ? "clair" : "foncé") + " " + JSON.stringify(r));
    await attendre(3000); if (CAP) await p.screenshot({ path: CAP + "/v9-ordi-" + (clair ? "clair" : "fonce") + "-pere.png" });
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  }
  /* 3 déc. (Jeremy : « sur l'ordi, l'horaire du groupe devrait devenir Mon horaire, comme sur le cellulaire ») : vue du cellulaire dans un panneau centré, puis grille des groupes */
  for (const clair of [true, false]) {
    const p = await ouvrir(1280, 720, "michel", clair, "jour=2026-12-01&heure=09:15&moi=1");
    vrai(/Mon horaire/.test(await p.evaluate(() => { document.getElementById("compteBtn").click(); return document.getElementById("accesMenu") ? document.getElementById("accesMenu").textContent : document.body.textContent; })), "Menu : « Mon horaire » absent");
    /* 4 déc. (Gardien, journal de fluidité : 4,4 s dans horaire-groupe.js) : la bande ne doit plus lire offsetLeft après avoir inséré une colonne (mise en page forcée à chaque colonne) */
    await p.evaluate(() => { window.__hgIns = 0; window.__hgMal = 0; window.__hgN = 0; const ia = Element.prototype.insertAdjacentHTML;
      Element.prototype.insertAdjacentHTML = function(){ if (this.classList && this.classList.contains("hg-dc")) { window.__hgN++; if (!window.__hgIns) { window.__hgIns = 1; queueMicrotask(() => window.__hgIns = 0); } } return ia.apply(this, arguments); };
      const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetLeft"); Object.defineProperty(HTMLElement.prototype, "offsetLeft", { configurable: true, get(){ if (window.__hgIns) window.__hgMal++; return d.get.call(this); } }); });
    await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu.hg-om .hg-moi", { timeout: 10000 }); await attendre(700);
    const LM = await p.evaluate(() => [window.__hgN, window.__hgMal]);
    vrai(LM[0] > 5 && LM[1] === 0, "Bande de jours : offsetLeft lu après une insertion (mise en page forcée) : colonnes " + LM[0] + ", lectures fautives " + LM[1]);
    const r = await p.evaluate(() => { const B = document.querySelector("#hgOv .hg-box").getBoundingClientRect(); return { w: Math.round(B.width), x: Math.round(B.left), t: document.querySelector("#hgOv .hg-box").innerText.slice(0, 200) }; });
    const j5 = await p.evaluate(() => { const B = document.querySelector("#hgOv .hg-band").getBoundingClientRect(); return [...document.querySelectorAll("#hgOv .hg-band .hg-dc")].filter(d => { const r = d.getBoundingClientRect(); return r.left >= B.left - 2 && r.right <= B.right + 2; }).length; });
    /* 3 déc. (Jeremy : « juste les enseignants à l'horaire durant l'absence doivent la voir ») : Michel a DEP 1 le 1er déc. au matin seulement */
    const AP = await p.evaluate(() => [mpHoraire._absPourMoi({ groupe: "2608PLCA1", du: "2026-12-01", au: "2026-12-01", genre: "absence", part: "am", choisis: ["jeremy.raymond"] }),
      mpHoraire._absPourMoi({ groupe: "2608PLCA1", du: "2026-12-01", au: "2026-12-01", genre: "absence", part: "pm", choisis: ["jeremy.raymond"] }),
      mpHoraire._absPourMoi({ groupe: "2608PLCA1", du: "2026-12-02", au: "2026-12-02", genre: "absence", part: "j", choisis: ["jeremy.raymond"] }),
      mpHoraire._absPourMoi({ groupe: "2608PLCA1", du: "2026-12-02", au: "2026-12-02", genre: "absence", part: "j", choisis: null })]);
    vrai(AP.join() === "true,false,false,true", "Absence vue seulement par les enseignants à l'horaire (ou cochés) : " + AP.join());
    vrai(r.w > 1000 && r.x >= 12 &&  /Mon horaire/.test(r.t) && j5 >= 5, "Ordinateur : Mon horaire, toute la semaine d'un coup " + JSON.stringify(r) + " jours visibles " + j5);   /* 3 déc. (Jeremy : « voir la semaine au complet d'un coup ») */
    if (CAP) await p.screenshot({ path: CAP + "/v10-ordi-moi-" + (clair ? "clair" : "fonce") + ".png" });
    /* 3 déc. (Jeremy : « on ne peut pas défiler les semaines ») : flèches de semaine à l'ordinateur */
    const s0 = await p.textContent("#hgOv .hg-seml"); await p.click('#hgOv [data-semd="1"]'); await attendre(900); const s1 = await p.textContent("#hgOv .hg-seml");
    vrai(s0 !== s1 && /7 déc/.test(s1), "Ordinateur : semaine suivante " + s0 + " → " + s1);
    await p.click('#hgOv [data-semd="-1"]'); await attendre(900); vrai(await p.textContent("#hgOv .hg-seml") === s0, "Ordinateur : semaine précédente");
    await p.evaluate(() => { const b = document.querySelector('#hgOv [data-mode="groupes"]'); b.scrollIntoView(); b.click(); }); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 8000 });
    /* 3 déc. (Jeremy : « depuis l'horaire des groupes, on ne peut pas retourner à Mon horaire ») */
    vrai(!!(await p.$('#hgOv .hg-barre [data-mode="moi"]')), "Ordinateur : pas de bouton « Mon horaire » dans la grille des groupes");
    vrai(await p.evaluate(() => !document.getElementById("hgOv").classList.contains("hg-om")), "Ordinateur : la grille des groupes reste en mode Mon horaire");
    /* 3 déc. (Jeremy : « Mon horaire devrait toujours tomber de base sur l'horaire du prof ») : on rouvre après être allé aux groupes */
    await p.keyboard.press("Escape"); await attendre(700); await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]');
    await p.waitForSelector("#hgOv.vu.hg-om .hg-moi", { timeout: 8000 });
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  }
  /* 29 nov. (Jeremy : « fais les autres fêtes ») : une date simulée par fête → message, décor, passage animé (présent puis retiré, pointer-events none),
     à l'ordinateur (clair, semaine) et au cellulaire (foncé, Mon horaire : bande Jours puis Mois). Captures en plein passage si CAPTURES. */
  const FETES = [["2026-10-30", "Joyeuse Halloween", "halloween"], ["2027-02-12", "Bonne Saint-Valentin", "valentin"], ["2027-03-03", "Bonne relâche", "relache"],
    ["2027-03-26", "Joyeuses Pâques", "paques", true], ["2027-05-24", "Bonne fête des Patriotes", "patriotes", true], ["2027-06-15", "Bonne fin de session", "session"],
    ["2027-06-24", "Bonne Fête nationale", "stjean", true], ["2026-10-12", "Joyeuse Action de grâce", "action", true]];
  for (const [w, h, clair] of [[1280, 720, true], [390, 844, false]]) {
    const M = w < 500, sorte = M ? "cell-fonce" : "ordi-clair";
    for (const [jour, msg, id, grand] of FETES) {
      const tag = id + " " + sorte, p = await ouvrir(w, h, "michel", clair, "jour=" + jour + "&heure=10:00");
      await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector(M ? "#hgOv.vu .hg-moi .hg-band" : "#hgOv.vu .hg-sem", { timeout: 10000 });
      await p.waitForSelector('#hgOv .hg-pass[data-f="' + id + '"]:not([hidden])', { timeout: 4000 });
      const r = await p.evaluate(id => { const L = document.querySelector('#hgOv .hg-pass[data-f="' + id + '"]'), z = L.getBoundingClientRect();
        return { pe: getComputedStyle(L).pointerEvents, w: Math.round(z.width), seul: document.querySelectorAll("#hgOv .hg-pass:not([hidden]), #hgOv .hg-pere:not([hidden])").length,
          fx: document.querySelectorAll("#hgOv .hg-fx.fx-" + id + " use").length, autres: document.querySelectorAll("#hgOv .hg-fx:not(.fx-" + id + ")").length,
          grand: document.querySelectorAll("#hgOv .f-" + id + ":is(.hg-fete, .hg-dfete)").length, txt: document.querySelector("#hgOv .hg-box").innerText }; }, id);
      vrai(r.pe === "none" && r.w > 100 && r.seul === 1 && r.fx > 0 && (M || !r.autres) && new RegExp(msg).test(r.txt) && (!grand || r.grand > 0), tag + " : " + JSON.stringify(Object.assign(r, { txt: r.txt.slice(0, 160) })));
      await attendre(id === "stjean" ? 1600 : 2300); if (CAP) await p.screenshot({ path: CAP + "/" + id + "-" + sorte + ".png" });
      await p.waitForSelector('#hgOv .hg-pass[data-f="' + id + '"][hidden]', { state: "attached", timeout: 9000 });
      if (M) { await p.click('#hgOv [data-jm="mois"]'); await attendre(700);
        if (CAP) await p.screenshot({ path: CAP + "/" + id + "-cell-fonce-mois.png" });
        vrai(await p.locator("#hgOv .hg-mjr.f-" + id).count() > 0 && new RegExp(msg).test(await p.locator("#hgOv .hg-fban").innerText()), tag + " : vue Mois (case et bandeau)");
        await p.evaluate(() => { localStorage.hgVueM = "jours"; }); }
      vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close(); }
  }
  /* version allégée : décor fixe seulement, aucun passage; date ordinaire : aucune fête */
  { const p = await ouvrir(1280, 720, "michel", true, "jour=2026-10-30&heure=10:00");
    await p.evaluate(() => document.body.classList.add("leger"));
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 }); await attendre(2500);
    vrai(!(await p.locator("#hgOv .hg-pass:not([hidden])").count()) && await p.locator("#hgOv .hg-fx").count() > 0, "Halloween en version allégée : passage affiché ou décor absent");
    await p.context().close();
    const q = await ouvrir(1280, 720, "michel", false, "jour=2026-11-30&heure=10:00");
    await q.click("#compteBtn"); await attendre(300); await q.click('#accesMenu [data-a="horaire"]'); await q.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 }); await attendre(2500);
    vrai(!(await q.locator("#hgOv .hg-pass, #hgOv .hg-pere:not([hidden]), #hgOv .hg-flk, #hgOv .hg-ftag, #hgOv .fd").count()), "30 nov. (date ordinaire) : décor ou passage de fête affiché");
    await q.context().close(); }
  /* 29 nov. (Jeremy : « d'un clic, je dois savoir où je suis et si je travaille, tout groupe confondu ») : « Mon horaire » au cellulaire,
     prof déduit du compte (michel.beauchesne → Michel), carte « Maintenant / Prochain cours », bascule « Horaire des groupes » gardée */
  const moiOuvrir = async (p, q) => { await p.goto(BASE + "index.html?leger=0&" + q); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    if (!(await p.evaluate(() => ACCES.session && ACCES.session.id === "michel.beauchesne"))) { await p.evaluate(() => ACCES.connexion("michel.beauchesne", "motdepasse1")); await p.waitForFunction(() => ACCES.session && ACCES.session.id === "michel.beauchesne", null, { timeout: 15000 }); }
    await attendre(500); await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-now", { timeout: 10000 }); await attendre(500);
    return p.locator("#hgOv .hg-now").first().innerText(); };
  for (const clair of [false, true]) {
    const tag = "Mon horaire 390 px " + (clair ? "clair" : "foncé"), p = await ouvrir(390, 844, "michel", clair, "jour=2026-11-30&heure=09:15"), v3 = n => CAP ? p.screenshot({ path: CAP + "/v7-" + (clair ? "clair" : "fonce") + "-" + n + ".png" }) : null;
    await p.evaluate(c => { localStorage.accueilClair = c ? "1" : "0"; }, clair);
    let t = await moiOuvrir(p, "jour=2026-11-30&heure=09:15");
    vrai(await p.locator("#hgOv .hg-moi").count() === 1 && /Maintenant/i.test(t) && /Radiant/.test(t) && /DEP 3/.test(t) && /R-1025/.test(t) && /jusqu'à 11 h 50/.test(t), tag + " : carte Maintenant (9 h 15) : " + t);
    const tl = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#hgOv .hg-un-l b")).fontSize));
    vrai(tl >= 24, tag + " : local pas en très gros (" + tl + " px)");
    const mcol = d => p.locator('#hgOv .hg-dc[data-d="' + d + '"]').innerText();
    const z = await p.evaluate(() => { const b = document.querySelector("#hgOv .hg-band"), r = b.getBoundingClientRect(), a = b.querySelector(".hg-dc.auj");
      return { prem: a && Math.abs(a.getBoundingClientRect().left - r.left) < 30, pj: document.querySelectorAll("#hgOv .hg-pj, #hgOv .hg-mjour").length, rl: !!document.querySelector("#hgOv .hg-rl3"), ajd: document.querySelector("#hgOv .hg-auj").hidden }; });
    t = await mcol("2026-11-30");
    vrai(z.prem && !z.pj && z.rl && z.ajd && /Radiant/.test(t) && /DEP 3/.test(t) && /R-1025/.test(t) && !/Santé sécurité|Composantes|Sylvain|Jérémy|SYLVAIN|307 565/.test(t), tag + " : bande ouverte sur lundi (Radiant DEP 3 R-1025, aucun cours d'un autre prof) " + JSON.stringify(z) + " " + t);
    await v3("maintenant");
    await p.evaluate(() => { const b = document.querySelector("#hgOv .hg-band"); b.scrollLeft = b.querySelector('.hg-dc[data-d="2026-12-03"]').offsetLeft; }); await attendre(500);
    t = await mcol("2026-12-03");
    vrai(/Mécanique tuyauterie[\s\S]*DEP 1/.test(t) && /Plage verte/.test(t) && !/Jean-René|Soudage/.test(await mcol("2026-12-02")), tag + " : jeudi → Mécanique tuyauterie DEP 1 : " + t);
    await p.click('#hgOv .hg-dc[data-d="2026-12-03"] .hg-gc:has-text("Mécanique")'); await attendre(400);
    t = await p.locator("#hgOv .hg-bulle").innerText();
    vrai(/Jeudi 3 décembre · 13 h – 14 h/.test(t) && /DEP 1/.test(t) && /307 428/.test(t), tag + " : détail : " + t);
    await v3("jeudi");
    await p.click("#hgOv .hg-seml"); await attendre(300);
    vrai(await p.isVisible("#hgOv .hg-auj"), tag + " : bouton « Aujourd'hui » absent loin du jour même");
    await p.click('#hgOv [data-mode="groupes"]'); await attendre(500);
    vrai(await p.locator("#hgOv .hg-grs").count() === 1 && /Mécanique tuyauterie/.test(await p.locator("#hgOv .hg-band").innerText()) && await p.evaluate(() => localStorage.hgMode === "groupes"), tag + " : bascule vers l'horaire des groupes");
    await v3("groupes");
    await p.click('#hgOv [data-mode="moi"]'); await attendre(500);
    vrai(await p.locator("#hgOv .hg-moi").count() === 1 && await p.evaluate(() => localStorage.hgMode === "moi"), tag + " : retour à Mon horaire");
    t = await moiOuvrir(p, "jour=2026-11-30&heure=12:10");
    vrai(/Prochain cours/i.test(t) && /Matériaux équipements/.test(t) && /demain à 8 h 30/.test(t) && /R-1024/.test(t), tag + " : Prochain cours (12 h 10) : " + t);
    await v3("prochain");
    t = await moiOuvrir(p, "jour=2026-11-28&heure=10:00");
    vrai(/Pas de cours aujourd'hui/i.test(t) && /Radiant/.test(t) && /lundi 30 nov/.test(t) && /R-1025/.test(t), tag + " : samedi : " + t);
    await v3("samedi");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
  { const p = await ouvrir(1280, 720, "michel", false, "jour=2026-11-30&heure=09:15");
    await p.click("#compteBtn"); await attendre(300); await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 }); await attendre(500);
    /* 18 déc. (Jeremy) : à l'ordinateur, plus d'encadré « Maintenant » au-dessus de la grille */
    vrai(!(await p.locator("#hgOv .hg-nowd").count()) && await p.locator("#hgOv .hg-sem").count() === 1, "Ordinateur : encadré Maintenant revenu au-dessus de la grille");
    if (CAP) await p.screenshot({ path: CAP + "/v7-ordi.png" });
    await p.click('#hgOv .hg-grp [data-grp="2508PLC1"]'); await attendre(500);
    const sup = await p.evaluate(() => { const c = [...document.querySelectorAll("#hgOv .hg-cel")].filter(x => getComputedStyle(x).gridColumnStart === "2" && getComputedStyle(x).gridRowStart === "2")[0], m = [...document.querySelectorAll("#hgOv .hg-cel")].filter(x => getComputedStyle(x).gridColumnStart === "3" && getComputedStyle(x).gridRowStart === "2")[0];
      return { lun: c && c.innerText, mar: m && m.innerText, on: document.querySelectorAll("#hgOv .hg-grp .on").length }; });
    vrai(sup.on === 2 && /Santé sécurité/.test(sup.lun) && /Radiant/.test(sup.lun) && /DEP 3/.test(sup.lun) && /Même prof à deux endroits/.test(sup.mar), "Ordinateur : DEP 1 + DEP 3 superposés et conflit " + JSON.stringify(sup));
    if (CAP) await p.screenshot({ path: CAP + "/v7-ordi-deux-groupes.png" });
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close(); }
  /* élève (compte de groupe), visiteur et enseignant sans groupe (sans enveloppe) : aucune entrée; aucun horaire en clair servi par le site */
  for (const qui of ["eleve", "visiteur", "sans"]) {
    const p = await ouvrir(1280, 720, qui);
    if (qui !== "visiteur") { await attendre(500); await p.click("#compteBtn"); await attendre(300); vrai(await p.locator("#accesMenu").isVisible(), qui + " : menu du compte pas ouvert"); }
    vrai(!(await p.locator('[data-a="horaire"]').count()), qui + " : l'entrée « Horaire du groupe » est offerte");
    vrai(await p.evaluate(async () => { try { await ACCES.lireProtege("horaires/groupes.chiffre.json"); return false; } catch(e){ return true; } }), qui + " : l'horaire se déchiffre sans enveloppe pour ce compte");
    vrai(!p.errs.length, qui + " : " + p.errs.join(" | ")); await p.context().close();
  }
  const q = await page(b);
  const pub = await q.evaluate(async () => { const r = {}; for (const u of ["horaires/groupes.chiffre.json", "horaire-groupes.json", "outils/horaire-outlook-29nov.txt"]) { try { const x = await fetch(u, { cache: "no-store" }); r[u] = x.ok ? await x.text() : ""; } catch(e){ r[u] = ""; } } return r; });
  vrai(Object.values(pub).every(t => !/Système périmétrique|Mécanique tuyauterie|Beauchesne/.test(t)), "Horaire en clair servi publiquement : " + Object.keys(pub).filter(u => /Système|Mécanique/.test(pub[u])).join(", "));
  await q.context().close();
  /* Administration → Horaire (30 nov.; venait de Site) : date de mise à jour et couleur de chaque enseignant (reglages.json → horaireCouleurs) */
  const ad = await pageAdmin(b); await ad.onglet("horaire"); await attendre(1500);
  vrai(await ad.locator("#gPlus_horaire [data-hc]").count() === 4 && /mis à jour le \d/.test(await ad.locator("#gPlus_horaire .hs-regs").innerText()), "Administration : réglages de l'horaire incomplets");
  vrai(!(await ad.locator("#gSite [data-hc]").count()), "Administration → Site : réglages de l'horaire encore en double");
  if (process.env.CAPTURES) await ad.locator("#gPlus_horaire .hs-regs").screenshot({ path: process.env.CAPTURES + "/horaire-admin.png" });
  await ad.locator('#gPlus_horaire [data-hc="michel"]').evaluate(i => { i.value = "#2266aa"; i.dispatchEvent(new Event("change")); }); await attendre(400);
  vrai(await ad.locator('#gPlus_horaire [data-a="hcraz"]').count() === 1 && await ad.locator('#gPlus_horaire [data-hc="michel"]').inputValue() === "#2266aa", "Administration : la couleur de Michel n'est pas gardée");
  vrai(!ad.errs.length, ad.errs.join(" | ")); await ad.context().close();
});

/* 29 nov. (Jeremy : « sur Accès, les élèves pourraient voir leur horaire ») : compte de groupe d'élèves = horaire de SON groupe seulement, en lecture.
   Fichiers faits par le vrai outils/horaire-outlook.py (source et comptes d'essai dans /tmp), sinon (Python sans « cryptography ») au même format en JS. */
test("Horaire du groupe : élèves (Mon accès et menu du groupe) : leur groupe seulement, sans notes; autre groupe et fichier enseignants refusés; réglage; visiteur rien", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), zlib = require("zlib"), nc = require("crypto"), fs = require("fs"), cp = require("child_process"), path = require("path");
  const B = x => Buffer.from(x).toString("base64"), EC = { name: "ECDH", namedCurve: "P-256" };
  const compte = async (nom, eleve) => { const kp = await sub.generateKey(EC, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey);
    const sel = nc.randomBytes(16), iv = nc.randomBytes(12), cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(jwk.d, "base64url")));
    return { c: Object.assign({ nom, pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: ["Plomberie et chauffage"] }, eleve ? { eleve: true } : {}), d: jwk.d }; };
  const [PR, G1, G3] = [await compte("Michel Beauchesne"), await compte("2608plca1", true), await compte("2508plca1", true)];
  const C = comptesEssai(); C.comptes["michel.beauchesne"] = PR.c; C.comptes["2608plca1"] = G1.c; C.comptes["2508plca1"] = G3.c;
  /* 1er déc. : les vrais comptes des autres enseignants de l'horaire (sylvain.gagne créé ce jour) sont retirés : le fichier d'essai ne vise que michel */
  for (const i of ["sylvain.gagne", "jean-rene.ouellet", "jeanrene.ouellet"]) delete C.comptes[i];
  const T = fs.mkdtempSync("/tmp/hg-el-"), SRC = [
    "2608PLC1|2026-11-30|08:30|11:50|Santé sécurité 254 992 local R-1024 Sylvain Gagné",
    "2608PLC1|2026-11-30|13:00|16:20|Composantes électriques 307 435 local R-1030 Jérémy Raymond (SECRET remise des travaux)",
    "2608PLC1|2026-12-01|08:30|11:50|Matériaux équipements local R-1024 Michel Beauchesne (examen)",
    "2608PLC1|2026-12-03|14:00|16:00|Plage verte",
    "2608PLC1|2026-12-04|08:30|16:00|Pédagogique",
    "2608PLC1|2026-12-24|08:30|16:00|Congé",
    "2508PLC1|2026-11-30|08:30|11:50|Radiant 307 565 local R-1025 Michel Beauchesne (SYLVAIN remise temps)",
    "2508PLC1|2026-12-01|08:30|11:50|Système périmétrique 307 544 local R-1025 Michel Beauchesne" ].join("\n") + "\n";
  fs.writeFileSync(T + "/src.txt", SRC); fs.writeFileSync(T + "/comptes.json", JSON.stringify(C)); fs.writeFileSync(T + "/reglages.json", "{}");
  const racine = path.resolve(__dirname.endsWith("tests") ? __dirname + "/../.." : ".");
  let F = {};
  try { cp.execFileSync("python3", [racine + "/outils/horaire-outlook.py", T + "/src.txt", T + "/groupes.chiffre.json"], { env: Object.assign({}, process.env, { HORAIRE_COMPTES: T + "/comptes.json", HORAIRE_REGLAGES: T + "/reglages.json" }), stdio: "pipe" });
    for (const f of ["groupes.chiffre.json", "groupe-2608PLC1.chiffre.json", "groupe-2508PLC1.chiffre.json", "eleves.json"]) F[f] = fs.readFileSync(T + "/" + f, "utf8");
  } catch(e){ if (!/No module named|ModuleNotFoundError/.test(String(e.stderr || e.message))) throw new Error("horaire-outlook.py : " + String(e.stderr || e.message).slice(-300));
    /* repli : même format que le script (Python sans cryptography) */
    const env = async (cle, pub) => { const eph = await sub.generateKey(EC, true, ["deriveBits"]), cible = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: pub.x, y: pub.y }, EC, false, []);
      const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]), iv = nc.randomBytes(12);
      return "E" + B(Buffer.concat([new Uint8Array(await sub.exportKey("raw", eph.publicKey)), iv, new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, k, cle))])); };
    const prot = async (o, ids) => { const cle = nc.randomBytes(32), iv = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", cle, iv), z = zlib.gzipSync(Buffer.from(JSON.stringify(o)));
      const cles = {}; for (const i of ids) cles[i] = await env(cle, C.comptes[i].pub); return JSON.stringify({ v: 1, maj: o.maj, cles, d: B(Buffer.concat([iv, ci.update(z), ci.final(), ci.getAuthTag()])) }); };
    const L = g => SRC.trim().split("\n").filter(l => l.startsWith(g)).map(l => { const [, d, de, a, t] = l.split("|"); const m = /(.*?) local (R-\d+) (Sylvain|Jérémy|Michel)/.exec(t);
      return /Plage/.test(t) ? { d, de, a, type: "plage", module: "Plage verte" } : /Pédago/.test(t) ? { d, de, a, type: "pedago", module: "Pédagogique" } : /Congé/.test(t) ? { d, de, a, type: "conge", module: "Congé" }
        : { d, de, a, type: "cours", module: m[1].replace(/ \d{3} \d{3}/, ""), local: m[2], prof: { Sylvain: "sylvain", "Jérémy": "jeremy", Michel: "michel" }[m[3]] }; });
    const profs = { jeremy: { nom: "Jérémy", couleur: "#2f7fe0" }, michel: { nom: "Michel", couleur: "#12a39a" }, sylvain: { nom: "Sylvain", couleur: "#e8664f" } };
    const el = g => ({ maj: "2026-11-29", source: "Essai", eleve: true, groupes: { [g]: { nom: g === "2608PLC1" ? "DEP 1" : "DEP 3" } }, profs, horaire: { [g]: L(g) } });
    F["groupes.chiffre.json"] = await prot({ maj: "2026-11-29", source: "Essai", groupes: { "2608PLC1": { nom: "DEP 1" }, "2508PLC1": { nom: "DEP 3" } }, profs, horaire: { "2608PLC1": L("2608PLC1"), "2508PLC1": L("2508PLC1") } }, ["michel.beauchesne"]);
    F["groupe-2608PLC1.chiffre.json"] = await prot(el("2608PLC1"), ["michel.beauchesne", "2608plca1"]); F["groupe-2508PLC1.chiffre.json"] = await prot(el("2508PLC1"), ["michel.beauchesne", "2508plca1"]);
    F["eleves.json"] = JSON.stringify({ v: 1, maj: "2026-11-29", groupes: { "2508PLC1": { nom: "DEP 3", f: "horaires/groupe-2508PLC1.chiffre.json" }, "2608PLC1": { nom: "DEP 1", f: "horaires/groupe-2608PLC1.chiffre.json" } } }); }
  /* fichiers : qui a une enveloppe; contenu du groupe déchiffré avec la clé du compte de groupe (Node) */
  const P = k => JSON.parse(F[k]), cles = k => Object.keys(P(k).cles).filter(i => i !== "jeremy.raymond" && !/^\d{4}plc\d$/.test(i)).sort().join(",");   /* 30 nov. : les vrais comptes de groupe de comptes.json (ex. 2608plc1, activé par les cartes) sont ignorés */   /* jeremy.raymond : vrai compte enseignant de comptes.json */
  vrai(cles("groupes.chiffre.json") === "michel.beauchesne", "Fichier enseignants : enveloppes " + cles("groupes.chiffre.json"));
  vrai(cles("groupe-2608PLC1.chiffre.json") === "2608plca1,michel.beauchesne" && cles("groupe-2508PLC1.chiffre.json") === "2508plca1,michel.beauchesne", "Fichiers de groupe : enveloppes " + cles("groupe-2608PLC1.chiffre.json") + " / " + cles("groupe-2508PLC1.chiffre.json"));
  vrai(!/Santé|Radiant|SECRET|R-10/.test(F["eleves.json"]), "horaires/eleves.json contient des cours");
  const ouvrirN = async (k, compteD, id) => { const o = P(k), e = o.cles[id]; if (!e) throw new Error("pas d'enveloppe"); const u = Buffer.from(e.slice(1), "base64"), pub = C.comptes[id].pub;
    const priv = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: pub.x, y: pub.y, d: compteD }, EC, false, ["deriveBits"]);
    const k2 = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: await sub.importKey("raw", u.subarray(0, 65), EC, false, []) }, priv, 256)), "AES-GCM", false, ["decrypt"]);
    const cle = await sub.importKey("raw", await sub.decrypt({ name: "AES-GCM", iv: u.subarray(65, 77) }, k2, u.subarray(77)), "AES-GCM", false, ["decrypt"]), d = Buffer.from(o.d, "base64");
    return JSON.parse(zlib.gunzipSync(Buffer.from(await sub.decrypt({ name: "AES-GCM", iv: d.subarray(0, 12) }, cle, d.subarray(12)))).toString()); };
  const h1 = await ouvrirN("groupe-2608PLC1.chiffre.json", G1.d, "2608plca1"), t1 = JSON.stringify(h1);
  vrai(Object.keys(h1.horaire).join() === "2608PLC1" && /Santé sécurité/.test(t1) && /R-1024/.test(t1) && !/Radiant|SECRET|SYLVAIN|"note"|"examen"|"complet"|Raymond|Gagné|Beauchesne/.test(t1), "Groupe DEP 1 pour ses élèves : contenu " + t1.slice(0, 300));
  let refus = 0; for (const [k, d, id] of [["groupe-2508PLC1.chiffre.json", G1.d, "2608plca1"], ["groupes.chiffre.json", G1.d, "2608plca1"], ["groupe-2608PLC1.chiffre.json", G3.d, "2508plca1"]]) { try { await ouvrirN(k, d, id); } catch(e){ refus++; } }
  vrai(refus === 3, "Un compte de groupe ouvre un autre fichier que le sien (" + (3 - refus) + ")");
  const ens = await ouvrirN("groupes.chiffre.json", PR.d, "michel.beauchesne");
  vrai(/SECRET/.test(JSON.stringify(ens)) && Object.keys(ens.horaire).length === 2, "Fichier enseignants : notes ou groupes perdus");
  /* site */
  const CAP = "/tmp/hg-eleve"; try { fs.mkdirSync(CAP, { recursive: true }); } catch(e){}
  const servir = async (p, regl) => {
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.route(/horaires\/(groupes\.chiffre|groupe-\w+\.chiffre|eleves)\.json/, r => { const f = r.request().url().match(/horaires\/([\w.-]+\.json)/)[1]; r.fulfill({ body: F[f], contentType: "application/json" }); });
    if (regl) await p.route(/reglages\.json/, async r => { const o = JSON.parse(fs.readFileSync(racine + "/reglages.json", "utf8")); r.fulfill({ body: JSON.stringify(Object.assign(o, regl)), contentType: "application/json" }); });
    /* 30 nov. : ses propres absences signalées (chiffrées avec la clé de sa carte) dans son horaire */
    await p.context().addInitScript(() => sessionStorage.setItem("eleveMoi", JSON.stringify({ c: "12345", k: "ABC123" })));
    await p.route(/rpc\/absence_eleve/, r => { const k = nc.createHash("sha256").update("metier+|absence|12345|ABC123").digest(), iv = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", k, iv);
      const d = Buffer.concat([iv, ci.update(JSON.stringify({ g: "absence", m: 2, p: "am", h: "" })), ci.final(), ci.getAuthTag()]).toString("base64");
      r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ id: "e1", du: "2026-12-01", au: "2026-12-01", data: d, vu: true }]) }); }); };
  const biblio = async (w, h, qui, regl) => {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 900, isMobile: w < 500 }); await servir(p, regl);
    await p.goto(BASE + "index.html?jour=2026-11-30&heure=09:15"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    /* 30 nov. : un compte de groupe n'entre plus par mot de passe (carte + NIP) : sa session est posée dans IndexedDB, comme après le NIP */
    if (qui && C.comptes[qui].eleve) { await p.evaluate(async ([id, jwk]) => { const priv = await crypto.subtle.importKey("jwk", Object.assign({}, jwk, { ext: false }), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
        await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id, priv }, "session"); t.oncomplete = ok; }; }); },
        [qui, { kty: "EC", crv: "P-256", x: C.comptes[qui].pub.x, y: C.comptes[qui].pub.y, d: qui === "2608plca1" ? G1.d : G3.d }]);
      await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 }); }
    else if (qui) await p.evaluate(id => ACCES.connexion(id, "motdepasse1"), qui);
    if (qui) await p.waitForFunction(id => ACCES.session && ACCES.session.id === id, qui, { timeout: 15000 });
    await attendre(1200); return p; };
  const menuA = async p => { await p.click("#compteBtn"); await attendre(350); return p.evaluate(() => [...document.querySelectorAll("#accesMenu [data-a]")].map(x => x.dataset.a)); };
  /* bibliothèque, compte du groupe DEP 1 : cellulaire, iPad, ordinateur */
  for (const [w, h, nom] of [[390, 844, "cellulaire-390"], [820, 1180, "ipad-820"], [1280, 800, "ordinateur-1280"]]) {
    const p = await biblio(w, h, "2608plca1"), A = await menuA(p);
    vrai(A.includes("horaireEl") && !A.includes("horaire"), nom + " : menu du groupe " + A.join(","));
    await p.click('#accesMenu [data-a="horaireEl"]'); await p.waitForSelector("#hgOv.vu.hg-el", { timeout: 10000 }); await attendre(700);
    await p.screenshot({ path: CAP + "/biblio-" + nom + ".png" });
    if (w === 1280) { const ab = await p.evaluate(() => [...document.querySelectorAll("#hgOv .hg-cel")].filter(x => x.querySelector("[data-abs]")).map(x => getComputedStyle(x).getPropertyValue("--c").trim() + "/" + getComputedStyle(x).getPropertyValue("--r").trim()));
      vrai(ab.join() === "3/2", nom + " : son absence signalée (mardi avant-midi) n'est pas dans sa case " + ab.join());
      await p.click('#hgOv [data-abs="e1"]'); await attendre(300);
      vrai(/Absence signalée/.test(await p.locator(".hg-absPop").innerText()) && !(await p.$(".hg-absPop [data-aj]")), nom + " : fiche de l'absence (élève) : texte ou boutons de l'enseignant");
      await p.click(".hg-absPop .hg-absX"); await attendre(200); }
    const v = await p.evaluate(() => { const o = document.getElementById("hgOv"), cs = getComputedStyle(o.querySelector(".hg-box"));
      return { t: o.innerText, h2: o.querySelector("h2").textContent, flt: o.querySelectorAll(".hg-flt,.hg-dep,.hg-ens,[data-prof],[data-mode],[data-grp]").length, sem: !!o.querySelector(".hg-sem"), bande: !!o.querySelector(".hg-bd"), now: !!o.querySelector(".hg-now"), fond: cs.backgroundColor }; });
    vrai(v.h2 === "Mon horaire" && !v.flt && v.now, nom + " : fenêtre élève " + JSON.stringify(Object.assign({}, v, { t: v.t.slice(0, 200) })));
    vrai(w < 761 ? v.bande : v.sem, nom + " : vue attendue (bande au cellulaire, semaine ailleurs)");
    vrai(/Maintenant/i.test(v.t) && /R-1024/.test(v.t) && !/Radiant|SECRET|SYLVAIN|DEP 3/.test(v.t), nom + " : contenu " + v.t.slice(0, 400).replace(/\n/g, " / "));
    vrai(/248, 249, 252|255, 255, 255/.test(v.fond), nom + " : pas clair (" + v.fond + ")");
    if (w === 390) { await p.click('#hgOv [data-jm="mois"]'); await attendre(600); vrai(await p.locator("#hgOv .hg-mw").count() === 1 && /Maintenant/i.test(await p.locator("#hgOv").innerText()), "Cellulaire : vue Mois de l'élève"); await p.screenshot({ path: CAP + "/biblio-cellulaire-390-mois.png" }); await p.click('#hgOv [data-jm="jours"]'); await attendre(300); }
    const r = await p.evaluate(async () => { const o = {}; for (const u of ["horaires/groupe-2508PLC1.chiffre.json", "horaires/groupes.chiffre.json"]) { try { await ACCES.lireProtege(u); o[u] = "ouvert"; } catch(e){ o[u] = "refusé"; } } return o; });
    vrai(Object.values(r).every(x => x === "refusé"), nom + " : l'élève ouvre un autre horaire " + JSON.stringify(r));
    vrai(!p.errs.length, nom + " : " + p.errs.join(" | ")); await p.context().close(); }
  /* réglage désactivé : pas d'entrée; enseignant inchangé; visiteur : rien */
  { const p = await biblio(1280, 800, "2608plca1", { horaireEleves: false }); const A = await menuA(p); vrai(!A.includes("horaireEl"), "Réglage désactivé : l'élève a l'entrée"); await p.context().close(); }
  { const p = await biblio(1280, 800, "michel.beauchesne"); const A = await menuA(p); vrai(A.includes("horaire") && !A.includes("horaireEl"), "Enseignant : menu " + A.join(","));
    await p.evaluate(() => { localStorage.hgModeEssai = "groupes"; });   /* 3 déc. (Gardien) : « Mon horaire » ouvre sur l'horaire du prof; la grille des groupes est voulue ici */
    await p.click('#accesMenu [data-a="horaire"]'); await p.waitForSelector("#hgOv.vu .hg-sem", { timeout: 10000 }); await attendre(400);
    vrai(!(await p.evaluate(() => document.getElementById("hgOv").classList.contains("hg-el"))) && !(await p.locator("#hgOv [data-prof]").count()), "Enseignant : vue enseignant changée (ou tri par enseignant revenu)"); await p.context().close(); }
  { const p = await biblio(1280, 800, ""); vrai(!(await p.locator('[data-a="horaireEl"],[data-a="horaire"],#hgOv').count()), "Visiteur : horaire offert"); await p.context().close(); }
  /* Mon accès (carte.html) : 30 nov. : l'horaire s'ouvre avec la session du compte de groupe obtenue par carte + NIP (IndexedDB « acces », comme la bibliothèque);
     l'ancienne copie « carte seule » du coffre n'est plus lue */
  const carte = { c: "MP-48213-K7Q9X2", g: "2608PLCA1", p: "Kaleb", t: 1 }, COFFRE_LU = [];
  const PARTAGES = new Set(Object.keys(comptesEssai().comptes).map(id => require("crypto").createHash("sha256").update("metier+|partage-passeport|" + id).digest("hex")));
  const acces = async (w, h, K, regl, sansSession) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 900, isMobile: w < 500 }); const errs = [];
    await c.addInitScript(k => { localStorage.bienvenueVu = "1"; if (k) localStorage.mpCarte = JSON.stringify(k); }, K);
    /* 30 nov. (Gardien) : la lecture du registre partagé (metier+|partage-passeport|<enseignant>, completerPrenom) est permise; seule une autre rangée du coffre compte */
    await c.route(/rpc\/coffre_lire/, r => { let id = ""; try { id = JSON.parse(r.request().postData() || "{}").p_id || ""; } catch(e){}
      if (!PARTAGES.has(id)) COFFRE_LU.push(id); r.fulfill({ body: "[]", contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    await c.route(/rpc\/carte_acces_debut/, r => r.fulfill({ body: JSON.stringify({ r: "nip", sel: "AAAAAAAAAAAAAAAAAAAAAA==", compte: "2608plca1" }), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
    const p = await c.newPage(); p.errs = errs; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => { errs.push("alerte : " + d.message()); d.dismiss(); }); await servir(p, regl);
    await p.goto(BASE + "carte.html?jour=2026-11-30&heure=09:15");
    if (!sansSession) await p.evaluate(async ([jwk]) => { const priv = await crypto.subtle.importKey("jwk", Object.assign({}, jwk, { ext: false }), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
      await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "2608plca1", priv }, "session"); t.oncomplete = ok; }; }); },
      [{ kty: "EC", crv: "P-256", x: G1.c.pub.x, y: G1.c.pub.y, d: G1.d }]);
    await attendre(1500); return p; };
  for (const [w, h, nom] of [[390, 844, "cellulaire-390"], [820, 1180, "ipad-820"], [1280, 800, "ordinateur-1280"]]) {
    const p = await acces(w, h, carte); vrai(await p.locator("#bHor").isVisible(), nom + " : « Horaire de mon groupe » absent de Mon accès");
    if (w === 390) await p.screenshot({ path: CAP + "/acces-" + nom + "-menu.png", fullPage: true });
    await p.click("#bHor"); await p.waitForSelector("#hgOv.vu.hg-el", { timeout: 10000 }); await attendre(700);
    const t = await p.locator("#hgOv").innerText();
    vrai(/Mon horaire/.test(t) && /Maintenant/i.test(t) && /R-1024/.test(t) && !/SECRET|Radiant|DEP 3/.test(t) && !(await p.locator("#hgOv [data-prof],#hgOv [data-mode],#hgOv .hg-dep,#hgOv .hg-ens").count()), nom + " : Mon accès, horaire " + t.slice(0, 200));
    await p.screenshot({ path: CAP + "/acces-" + nom + ".png" });
    vrai(!p.errs.length, nom + " (Mon accès) : " + p.errs.join(" | ")); await p.context().close(); }
  { const p = await acces(390, 844, carte, { horaireEleves: false }); vrai(!(await p.locator("#bHor").isVisible()), "Mon accès : entrée offerte malgré le réglage désactivé"); await p.context().close(); }
  { const p = await acces(390, 844, Object.assign({}, carte, { g: "2608EGI1" })); vrai(!(await p.locator("#bHor").isVisible()), "Mon accès : entrée offerte à un groupe sans horaire"); await p.context().close(); }
  { const p = await acces(390, 844, null); vrai(!(await p.locator("#bHor").isVisible()) && !(await p.locator("#hgOv").count()), "Mon accès sans carte : horaire offert"); await p.context().close(); }
  /* pas connecté sur cet appareil : la ligne mène à la connexion (carte de Mon accès → « Ton NIP »), pas à l'ancienne copie du coffre */
  { const p = await acces(390, 844, carte, null, true); await p.click("#bHor"); await p.waitForFunction(() => /Ton NIP/.test(document.querySelector("#cxOv h2")?.textContent || ""), null, { timeout: 15000 });
    vrai(!(await p.locator("#hgOv").count()) && !p.errs.length, "Mon accès sans session : " + p.errs.join(" | ")); await p.context().close(); }
  vrai(!COFFRE_LU.length, "Mon accès lit encore l'ancienne copie « carte seule » du coffre");
  /* Administration → Horaire (30 nov.; venait de Site) : interrupteur (activé par défaut) */
  const ad = await pageAdmin(b); await ad.onglet("horaire"); await attendre(1500);
  vrai(await ad.locator('#gPlus_horaire [data-a="hel1"].prim').count() === 1, "Administration : interrupteur élèves pas activé par défaut");
  await ad.click('#gPlus_horaire [data-a="hel0"]'); await attendre(300);
  vrai(await ad.locator('#gPlus_horaire [data-a="hel0"].prim').count() === 1 && await ad.evaluate(() => ACCES_ADMIN.regl().horaireEleves === false), "Administration : « Désactivé » ne se garde pas");
  await ad.locator("#gPlus_horaire .hs-regs").screenshot({ path: CAP + "/admin-site.png" });
  vrai(!ad.errs.length, ad.errs.join(" | ")); await ad.context().close();
  fs.rmSync(T, { recursive: true, force: true });
});

/* ===== 29 nov. : ménage TNI (minuteries, images, Administration à la demande) et bogues avant la bêta ===== */
async function pageSes(b, id, opt) {
  const p = await page(b, opt || {}, id || "");
  await p.goto(BASE + "robots.txt");
  await p.evaluate(id => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); const st = t.objectStore("s"); if (id) st.put({ id, priv: null }, "session"); else st.delete("session"); t.oncomplete = ok; }; }), id || "");
  return p;
}
const cacher = (p, h) => p.evaluate(h => { if (h) { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event("visibilitychange")); }, h);

test("Bibliothèque au repos : rien n'est réécrit sans cesse (boutons de retour, minuteries du tableau blanc)", async b => {
  const p = await pageSes(b, "jeremy.raymond"); await p.goto(BASE + "index.html"); await attendre(3000);
  const r = await p.evaluate(() => new Promise(ok => { let n = 0; const mo = new MutationObserver(l => { n += l.length; });
    ["readerBack", "plClose", "actBack"].forEach(id => { const e = document.getElementById(id); if (e) mo.observe(e, { childList: true, subtree: true, characterData: true, attributes: true }); });
    const t0 = window.__tsTours; setTimeout(() => { mo.disconnect(); ok({ n, tours: window.__tsTours - t0 }); }, 2500); }));
  vrai(r.n === 0, "Les boutons « ‹ Bibliothèque » ont été réécrits " + r.n + " fois en 2,5 s au repos");
  vrai(r.tours === 0, "Les minuteries de tableau-simple.js tournent sans tableau blanc ni livre (" + r.tours + ")");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Tableau blanc : la palette d'objets est dessinée à sa première ouverture seulement", async b => {
  const p = await page(b); await p.goto(BASE + "index.html");
  await p.waitForFunction(() => typeof ouvrirTableauBlanc === "function" && typeof VIG_TB !== "undefined", null, { timeout: 15000 }); await attendre(500);
  vrai(await p.evaluate(() => VIG_TB.length) > 50, "Les vignettes de la palette sont dessinées dès le chargement");
  await p.evaluate(() => ouvrirTableauBlanc()); await p.waitForFunction(() => document.getElementById("reader")?.classList.contains("wbon"), null, { timeout: 15000 }); await attendre(600);
  await p.evaluate(() => { RD.obj = true; refreshTools(); majObjUI(); }); await attendre(300);
  const r = await p.evaluate(() => { const c = [...document.querySelectorAll("#objBar .cgrid canvas")]; const plein = c.filter(x => { const d = x.getContext("2d").getImageData(0, 0, x.width, x.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }).length; return { reste: VIG_TB.length, n: c.length, plein }; });
  vrai(r.reste === 0 && r.plein > r.n * 0.8, "Palette mal dessinée à l'ouverture : " + JSON.stringify(r));
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Onglet caché : l'horloge de l'accueil s'arrête et reprend au retour", async b => {
  const p = await page(b); await p.goto(BASE + "accueil.html"); await attendre(2500);
  await cacher(p, true); const s0 = await p.locator("#v-s").textContent(); await attendre(2300);
  vrai(await p.locator("#v-s").textContent() === s0, "L'horloge tourne encore quand l'onglet est caché");
  await cacher(p, false); await attendre(200);
  vrai(await p.locator("#v-s").textContent() !== s0, "L'horloge ne reprend pas au retour");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Labo : les vignettes prennent les petites images (pas les couvertures pleine taille)", async b => {
  const p = await pageSes(b, "jeremy.raymond"); const lourdes = [], manquantes = [];
  p.on("response", r => { const u = r.url(); if (/img\/couvertures\/[^/]+\.jpg|img\/labo\/(incendie-immeuble|quiz\/electricite-couv|quiz\/multimetre-couv)\.jpg/.test(u) && !/petites/.test(u)) lourdes.push(u); if (r.status() === 404) manquantes.push(u); });
  await p.goto(BASE + "labo.html"); await attendre(3500);
  const n = await p.evaluate(() => [...document.querySelectorAll(".lbm-mini")].filter(i => i.complete && i.naturalWidth).length);
  vrai(n > 5, "Les vignettes du Labo ne s'affichent pas (" + n + ")");
  vrai(!lourdes.length, "Images pleine taille téléchargées pour des vignettes : " + lourdes.slice(0, 3).join(", "));
  vrai(!manquantes.length, "Images manquantes : " + manquantes.slice(0, 3).join(", "));
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Administration chargée à la demande : rien pour un visiteur, tout à l'ouverture, dans le même ordre", async b => {
  const v = await pageSes(b, ""); await v.goto(BASE + "index.html"); await attendre(2500);
  vrai(await v.evaluate(() => !window.ADMIN_PLUS && !document.querySelector('link[href*="admin-coquille"]')), "Un visiteur télécharge l'Administration");
  vrai(!v.errs.length, v.errs.join(" | ")); await v.context().close();
  const p = await pageAdmin(b);
  const r = await p.evaluate(() => { const L = [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute("href").split("?")[0]), i = L.indexOf("css/acces.css");
    return { plus: !!window.ADMIN_PLUS, suivi: !!window.ADMIN_SUIVI, comptes: !!window.ADMIN_COMPTES, livres: !!window.ADMIN_SEC_LIVRES, atelier: !!window.SEC_ATELIER, branche: !!(window.ADMIN_PLUS && ADMIN_PLUS.__sa), suite: L.slice(i + 1, i + 7) }; });
  vrai(r.plus && r.suivi && r.comptes && r.livres && r.atelier && r.branche, "Modules de l'Administration absents : " + JSON.stringify(r));
  vrai(r.suite.join() === "css/admin-coquille.css,css/admin-sec-suivi.css,css/admin-sec-comptes.css,css/admin-sec-livres.css,css/admin-sec-atelier.css,css/admin-sec-magasin.css", "Feuilles de l'Administration pas au bon rang : " + r.suite.join());
  vrai(await p.locator(".ad-app").count() === 1, "Le panneau ne s'ouvre pas");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

/* 7 déc. (Jeremy : « 4 iPad, le classement au tableau; à 100 % cette interface; pas sur Métier+, seulement sur sa page ») :
   mythes.html = partie à plusieurs (TNI hôte, iPad ?j=code). Relais remplacé par BroadcastChannel pour l'essai.
   Bogue corrigé : la pente plantait si on changeait de scène avant la fin (#pr disparu). */
test("mythes.html : partie à plusieurs (2 iPad), points à la vitesse, classement final, iPad rechargé qui revient; pas dans Défi+", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(`Object.defineProperty(window,"supabase",{writable:false,value:{createClient:()=>({channel(t){const bc=new BroadcastChannel(t);let f=null;return{on(_,__,cb){f=cb;bc.onmessage=e=>f&&f({payload:e.data});return this},subscribe(cb){setTimeout(()=>cb("SUBSCRIBED"),50);return this},send(o){bc.postMessage(o.payload);return Promise.resolve()}}},removeChannel(){}})}});`);
  await ctx.route("**/lib/supabase/**", r => r.fulfill({ body: "", contentType: "text/javascript" }));
  const h = await ctx.newPage(); h.on("pageerror", e => errs.push("TNI " + e.message)); await h.goto(BASE + "mythes.html"); await attendre(1200);
  await h.click("#multi"); await attendre(500); const code = (await h.textContent(".code")).trim(), J = [];
  /* 8 déc. : numéro d'iPad (entré une fois, gardé) à la place des initiales; le 2e iPad le reçoit par l'adresse (même stockage dans l'essai) */
  { const p = await ctx.newPage(); p.on("pageerror", e => errs.push("iPad 1 " + e.message)); await p.goto(BASE + "mythes.html?j=" + code); await attendre(500); await p.click('[data-l="1"]'); await p.click("[data-ok]"); await attendre(400); J.push(p); }
  { const p = await ctx.newPage(); p.on("pageerror", e => errs.push("iPad 2 " + e.message)); await p.goto(BASE + "mythes.html?j=" + code + "&ipad=2"); await attendre(900); J.push(p); }
  vrai(/iPad 1/.test(await h.textContent("#jrs")) && /iPad 2/.test(await h.textContent("#jrs")), "Joueurs absents de la salle");
  await h.click("#go"); await attendre(1500); await J[0].click('[data-c="1"]'); await J[1].click('[data-c="0"]'); await attendre(2200);
  vrai(/Bonne réponse/.test(await J[0].textContent("#scene")) && /Raté/.test(await J[1].textContent("#scene")), "Résultat sur l'iPad");
  await h.click("#suiv"); await attendre(1500); await J[1].reload(); await attendre(1200); vrai(/Question 2/.test(await J[1].textContent("#scene")), "iPad rechargé : question perdue");
  /* 8 déc. : pas seulement des vrai ou faux (question 2 = 4 choix), et « Recommencer » remet les points à zéro avec les mêmes joueurs */
  vrai(await J[1].locator(".jvf.qcm [data-c]").count() === 4, "Question 2 : 4 choix attendus");
  for (let i = 0; i < 6; i++) { await h.click("#suiv"); await attendre(700); } await attendre(4500);
  vrai(/Classement final/.test(await h.textContent("#scene")) && /iPad 1/.test(await h.textContent(".board")) && /iPad 1 connaît/.test(await h.textContent("#gagn")), "Classement final au TNI");
  vrai(await h.evaluate(() => document.querySelector("#scene .s").getBoundingClientRect().bottom <= innerHeight + 2), "La scène finale déborde");
  vrai(/Partie terminée/.test(await J[0].textContent("#scene")), "Fin sur l'iPad");
  await h.click("#reco"); await J[0].waitForSelector("[data-c]", { timeout: 8000 }); vrai(/Question 1 sur 7/.test(await h.textContent("#scene")) && !(await h.locator(".minicl").count()), "Recommencer");
  await h.click("#qrB"); vrai(await h.locator("#qrO .qrb img, #qrO .qrb canvas").count() > 0 && (await h.textContent("#qrO .code")).trim() === code, "Bouton Code QR en cours de partie"); await h.click("#qrO");
  /* 8 déc. : « Groupe suivant » = même code, joueurs vidés, chaque iPad revient seul aux initiales */
  await h.click("#grpB"); await attendre(800); vrai((await h.textContent(".code")).trim() === code, "Le code doit rester le même"); await attendre(1500);
  { const t = await h.textContent("#jrs"); vrai(/iPad 1/.test(t) && /iPad 2/.test(t) && !(await J[0].locator("[data-l]").count()), "Groupe suivant : les iPad doivent se rebrancher seuls (" + t + ")"); }
  const dansDefi = await h.evaluate(async () => { await new Promise(ok => { const s = document.createElement("script"); s.src = "quiz-livres.js?v=" + Date.now(); s.onload = ok; document.head.append(s); }); return window.QUIZ_LIVRES.some(x => x.id === "plombier-vrai-faux"); });
  vrai(!dansDefi, "Le vrai ou faux ne doit pas être dans Défi+"); vrai(!errs.length, errs.join(" | ")); await ctx.close();
});

/* 12 déc. (Jeremy : « un quiz de Noël style Bye Bye / Trivia Crack pour le party, adultes ») */
test("Défi+ « Le Bye Bye de Noël 2026 » : 46 questions de 8 types avec catégorie, bonne réponse valide, couverture trouvée, mélangé", async b => {
  const p = await b.newPage(); await p.goto(BASE + "labo.html"); await attendre(800);
  const r = await p.evaluate(async () => { await new Promise(ok => { const s = document.createElement("script"); s.src = "quiz-livres.js?v=" + Date.now(); s.onload = ok; document.head.append(s); });
    const q = window.QUIZ_LIVRES.find(x => x.id === "bye-bye-noel-2026"); if (!q) return null;
    const C = q.qs.filter(x => !x.t), I = q.qs.filter(x => x.img).map(x => x.img).concat(q.couv), T = new Set(q.qs.map(x => x.zoom ? "zoom" : x.t || "choix"));
    return { n: q.qs.length, ok: C.every(x => x.ch.length === 4 && x.ch[x.bon] && x.expl) && q.qs.every(x => / · /.test(x.q)), types: T.size, mel: q.reg.melange, nb: q.reg.nb, img: (await Promise.all(I.map(u => fetch(u).then(r => r.ok)))).every(Boolean) }; });
  /* 12 déc. (« varier les types de question, avec photo ») : zoom mystère, ordre, associer, plusieurs réponses, erreur, nombre, estimation */
  vrai(r && r.n === 46 && r.ok && r.types >= 8 && r.nb === "20" && r.mel === "oui" && r.img, "Bye Bye de Noël : " + JSON.stringify(r)); await p.close();
  if (process.env.CAPTURES) { const e = await page(b, { viewport: { width: 1400, height: 820 } }, "jeremy.raymond"); await e.goto(BASE + "quiz.html"); await attendre(2500);
    for (const [k, mot] of [["erreur", "Trouve l'erreur"], ["osé", "testis"]]) {
      await e.evaluate(async m => { await new Promise(ok => { const s = document.createElement("script"); s.src = "quiz-livres.js?v=" + Date.now(); s.onload = ok; document.head.append(s); });
        const Q = window.QUIZ_LIVRES.find(x => x.id === "bye-bye-noel-2026").qs.find(x => x.q.includes(m)); const d = document.getElementById("apQ"); if (d && d.open) d.close(); apercuQ(Q); }, mot);
      await attendre(2500); await e.screenshot({ path: process.env.CAPTURES + "/byebye-" + k + ".png" }); }
    await e.close(); }
});

test("Défi+ : couvertures des livres trouvées (pas de 404 sous css/)", async b => {
  const p = await page(b); const r404 = []; p.on("response", r => { if (r.status() === 404) r404.push(r.url()); });
  await p.goto(BASE + "quiz.html"); await attendre(3500);
  vrai(!r404.length, "Images introuvables : " + r404.slice(0, 3).join(", "));
  vrai(await p.evaluate(() => [...document.querySelectorAll(".cq .im.livre")].some(e => /^https?:/.test((getComputedStyle(e).getPropertyValue("--u").match(/url\(['"]?([^'")]+)/) || [])[1] || ""))), "Les couvertures de livres n'ont pas d'adresse absolue");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Présentation : aucune image manquante", async b => {
  const p = await page(b); const r404 = []; p.on("response", r => { if (r.status() === 404) r404.push(r.url()); });
  await p.goto(BASE + "presentation.html"); await attendre(2500);
  vrai(!r404.length, "Images introuvables : " + r404.join(", ")); vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Pages d'essai hors connexion : page cachée, sans erreur JavaScript", async b => {
  for (const pg of ["compat.html", "contact.html", "ecran.html", "perf.html", "sons.html", "tests.html", "reseau.html", "horaire.html"]) {
    const p = await pageSes(b, ""); await p.goto(BASE + pg); await attendre(1800);
    vrai(await p.locator("#gaOv").isVisible(), pg + " : l'avis « Réservé à l'administrateur » n'est pas affiché");
    vrai(!p.errs.length, pg + " : " + p.errs.join(" | ")); await p.context().close();
  }
});

test("Changement de page au cellulaire (transition) : aucune erreur JavaScript", async b => {
  const p = await pageSes(b, "jeremy.raymond", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.goto(BASE + "labo.html"); await attendre(1500);
  for (const u of ["outils-atelier.html", "labo.html", "./"]) { await p.evaluate(u => { location.href = u; }, u); await attendre(1500); }
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
});

test("Versions : js/qrcode.js a le même ?v= dans toutes les pages et dans sw.js", async b => {
  const p = await page(b); await p.goto(BASE + "robots.txt");
  const v = await p.evaluate(async () => { const S = new Set(); for (const u of ["index.html", "carte.html", "magasin.html", "passeport.html", "sw.js"]) { const t = await (await fetch(u)).text(); (t.match(/js\/qrcode\.js(\?v=\d+)?(?=["'])/g) || []).forEach(x => S.add(x)); } return [...S]; });
  vrai(v.length === 1 && /\?v=/.test(v[0]), "Versions différentes : " + v.join(", ")); await p.context().close();
});

/* 29 nov. : dossier de l'élève en tableau de bord + rapport imprimable (js/dossier-eleve.js, css/dossier-eleve.css) */
test("Dossier élève : tableau de bord et rapport imprimable", async b => {
  const J = n => new Date(Date.now() - n * 864e5), jd = n => { const d = J(n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const debut = (() => { const n = new Date(), x = (n.getFullYear() - 2026) * 12 + n.getMonth() - 7; return new Date(2026, 7 + Math.floor(Math.max(0, x) / 6) * 6, 1); })();
  const avant = new Date(debut.getTime() - 40 * 864e5), av = avant.toISOString(), avd = av.slice(0, 10);
  const ABS = [{ id: "a1", t: J(3).toISOString(), du: jd(3), au: jd(3), genre: "absence", part: "j", motif: 7, vu: true },
    { id: "a2", t: J(10).toISOString(), du: jd(10), au: jd(10), genre: "retard", part: "j", heure: "9:35", motif: 8, vu: true },
    { id: "a3", t: J(45).toISOString(), du: jd(45), au: jd(45), genre: "absence", part: "am", motif: 10, vu: true },
    { id: "a4", t: av, du: avd, au: avd, genre: "absence", part: "j", motif: 6, vu: true }].filter(a => a.du >= debut.toISOString().slice(0, 10) || a.id === "a4");
  const AVIS = [{ id: "v1", t: J(2).toISOString(), regle: 2, panier: "p1", vu: true, vus: 1 }, { id: "v2", t: J(40).toISOString(), regle: 4, panier: null, vu: false, vus: 0 }, { id: "v3", t: av, regle: 6, panier: null, vu: false, vus: 1 }];
  const CMD = [{ id: "p1", t: J(2).toISOString(), etat: "remis", items: [{ nom: "Coude 90° 1/2 po", q: 2 }] }, { id: "p2", t: J(20).toISOString(), etat: "refuse", motif: "mauvais diamètre", items: [{ nom: "Té 3/4 po", q: 1 }] }, { id: "p3", t: av, etat: "remis", items: [{ nom: "Manchon 1/2 po", q: 4 }] }];
  /* 29 nov. : manquements santé-sécurité signalés par un enseignant (sst_dossier, Centre de contrôle) */
  const SS = [{ id: "s1", t: J(1).toISOString(), regle: 1, note: null, ens: "jeremy.raymond" }, { id: "s2", t: J(35).toISOString(), regle: 9, note: "Meuleuse sans protecteur", ens: "sylvain.gagne" }];
  const dansSes = l => l.filter(x => new Date(x.t || x.du) >= debut), d30 = l => l.filter(x => new Date(x.t || x.du + "T12:00:00") >= J(30));
  const attendu = { session: [dansSes(ABS).length, dansSes(AVIS).length, dansSes(CMD).length, dansSes(SS).length], "30": [d30(ABS).length, d30(AVIS).length, d30(CMD).length, d30(SS).length], tout: [ABS.length, AVIS.length, CMD.length, SS.length] };
  const D = { el: { a: { p: "Kaleb", c: "41000", k: "K7Q9X2", g: "2608PLCA1", eq: 1 }, b: { p: "Noé", c: "41037", g: "2608PLCA1", eq: 2 } }, val: { "a|meuleuse": { d: 5, s: "x", m: 6, t: 5 } }, grp: { "2608PLCA1": { t: 1 } } };
  for (const [vp, nom] of [[{ width: 1280, height: 720 }, "tni"], [{ width: 390, height: 844 }, "cell"]]) {
    const p = await page(b, Object.assign({ viewport: vp, serviceWorkers: "block" }, nom === "cell" ? { isMobile: true, hasTouch: true } : {}), "jeremy.raymond");
    const cons = []; p.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) cons.push(m.text()); });
    await p.context().addInitScript(d => { localStorage.etaitConnecte = "1"; localStorage.passeportGroupe = "2608PLCA1"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("j")); localStorage.removeItem("dossierPeriode"); if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(absence_prof_eleve|panier_eleve|panier_dossier_avis|panier_eleve_avis|sst_dossier)$/, r => { const f = r.request().url().split("/").pop();
      r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(f === "absence_prof_eleve" ? ABS : f === "panier_eleve" ? CMD : f === "sst_dossier" ? SS : AVIS) }); });
    await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
    /* 30 nov. : le dossier s'ouvre dans Administration → Comptes → Gestion de classe › Dossiers (section du panneau, js/admin-sec-classe.js), dans un tiroir;
       index.html#dossier=<id> (« Dossier complet ») y mène directement */
    await p.goto(BASE + "index.html?d=1#dossier=a");
    await p.waitForFunction(() => document.querySelector(".ad-tiroir.cl-tir.on .cl-dlg.de .de-frise li:not(.de-vide)"), null, { timeout: 20000 }); await attendre(1200);
    const chif = () => p.evaluate(() => ["abs", "avis", "cmd", "sst"].map(k => +document.querySelector(`[data-tu="${k}"] [data-n]`).textContent.replace(/\D/g, "")));
    for (const per of ["session", "30", "tout"]) {
      if (per !== "session") { await p.click(`[data-per="${per}"]`); await attendre(1100); }
      const c = await chif(); vrai(JSON.stringify(c) === JSON.stringify(attendu[per]), `Dossier (${nom}, ${per}) : tuiles ${c} au lieu de ${attendu[per]}`);
      const fr = await p.evaluate(() => document.querySelectorAll(".de-frise li:not(.de-vide):not(.de-plus)").length);
      vrai(fr === Math.min(8, attendu[per][0] + attendu[per][1] + attendu[per][3]), `Dossier (${nom}, ${per}) : frise ${fr} entrées`);
      vrai(await p.evaluate(() => document.querySelectorAll(".de-frise li.ss").length) === Math.min(attendu[per][3], 8), `Dossier (${nom}, ${per}) : santé-sécurité absent de la frise`);
    }
    const g = await p.evaluate(() => ({ h: document.querySelector(".cl-dlg .de-qui h3").textContent, s: document.querySelector(".cl-dlg .de-qui small").textContent, fo: document.querySelector('[data-tu="fo"]').textContent,
      acces: !document.querySelector('[data-slot="acces"]').hidden, hist: !!document.querySelector("[data-imp]"), mod: !!document.querySelector("[data-mod]"), vus: document.querySelector('[data-tu="avis"] [data-s]').textContent,
      motifs: document.querySelector(".de-motifs").textContent, deb: document.querySelector(".cl-dlg .de-b").scrollWidth <= document.querySelector(".cl-dlg .de-b").clientWidth + 1 }));
    vrai(g.h === "Kaleb" && /2608PLCA1/.test(g.s) && /DEP \d/.test(g.s) && /41000/.test(g.s), "Dossier : en-tête " + JSON.stringify(g));
    vrai(g.acces && g.mod && g.hist && /1/.test(g.fo), "Dossier : accès de l'élève, historique ou formations disparus " + JSON.stringify(g));
    vrai(/1 vu · 2 non vus/.test(g.vus) && /Motivée selon le règlement/.test(g.motifs) && g.deb, "Dossier : vus/non vus, motifs ou débordement " + JSON.stringify(g));
    await p.screenshot({ path: `/tmp/dossier-agent/dossier-${nom}-fonce.png` });
    await p.click('[data-per="session"]'); await attendre(300);
    await p.evaluate(() => { if (document.documentElement.classList.contains("mc")) { localStorage.accueilClair = "1"; document.documentElement.classList.add("clair"); } }); await attendre(700);   /* 29 nov. : plus de bouton thème dans la barre (menu de l'avatar) : version claire posée comme le fait le menu (la fiche ouverte reste ouverte) */
    await p.screenshot({ path: `/tmp/dossier-agent/dossier-${nom}-clair.png` });
    if (nom === "cell") { await p.evaluate(() => document.querySelector(".ad-tiroir .ad-tl").scrollTop = 600); await attendre(400); await p.screenshot({ path: `/tmp/dossier-agent/dossier-cell-clair-bas.png` }); }
    /* 30 nov. : code QR de la carte de l'élève dans son dossier (bouton « Code QR ») */
    if (await p.$("[data-qr]")) { await p.click("[data-qr]"); await p.waitForFunction(() => { const i = document.querySelector(".de-qr img"); return i && i.complete && i.naturalWidth > 0 && /^data:image\/svg/.test(i.src) && /Numéro d'élève \d{5}/.test(document.querySelector(".de-qr").textContent); }, null, { timeout: 8000 }); await p.click("[data-qr]"); }
    else throw new Error("Dossier : bouton « Code QR » absent");
    /* rapport : rien n'est envoyé, seul le rapport s'imprime */
    await p.evaluate(() => { window.__imp = 0; window.print = () => { window.__imp++; }; });
    await p.click("[data-rap]"); await attendre(400);
    vrai(await p.isVisible(".de-imp [data-go]"), "Rapport : options absentes");
    const req = []; p.on("request", r => req.push(r.url()));
    await p.click(".de-imp [data-go]"); await attendre(400);
    await p.emulateMedia({ media: "print" }); await attendre(300);
    const r = await p.evaluate(() => { const R = document.getElementById("mpRapport"), vis = el => !!el && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
      return { imp: window.__imp, rap: vis(R), fiche: vis(document.querySelector(".cl-dlg")), main: vis(document.querySelector("main")), autres: [...document.body.children].filter(x => x !== R && vis(x)).map(x => x.tagName + "#" + x.id),
        t: R.textContent, tabs: [...R.querySelectorAll(".rp-tab")].map(t => t.tBodies[0].rows.length), h2: [...R.querySelectorAll("h2")].map(h => h.textContent), sig: R.querySelectorAll(".rp-sig span").length }; });
    vrai(r.imp === 1 && r.rap && !r.fiche && !r.main && !r.autres.length, "Rapport : autre chose que le rapport s'imprime " + JSON.stringify(r).slice(0, 300));
    vrai(/Rapport de l'élève/.test(r.t) && /Kaleb/.test(r.t) && /41000/.test(r.t) && /2608PLCA1/.test(r.t) && /Document confidentiel — usage pédagogique/.test(r.t) && /Imprimé le/.test(r.t) && /Cette session/.test(r.t), "Rapport : contenu " + r.t.slice(0, 200));
    vrai(/Manquements santé-sécurité signalés/.test(r.t) && /Lunettes de sécurité/.test(r.t) && /J[ée]r[ée]my/.test(r.t) && !/Raymond/.test(r.t), "Rapport : section santé-sécurité (prénom de l'enseignant seulement) " + r.t.slice(-400));
    vrai(JSON.stringify(r.tabs) === JSON.stringify([attendu.session[0], attendu.session[1], attendu.session[3]]) && r.sig === 4 && /Commande du/.test(r.t) && /Total/.test(r.t), "Rapport : tableaux " + JSON.stringify(r.tabs));
    vrai(!req.length, "Rapport : requêtes réseau pendant l'impression " + req.join(", "));
    /* 30 nov. (Jeremy : « le rapport sort tout croche ») : css/biblio.css mettait l'en-tête <header> du rapport en position fixe par-dessus Élève/Code; marges foncées (color-scheme) */
    const geo = await p.evaluate(() => { const R = document.getElementById("mpRapport"), t = R.querySelector(".rp-t"), id = R.querySelector(".rp-id"), it = id.getBoundingClientRect(), H = document.documentElement;
      const sup = [...t.querySelectorAll("*")].concat(t).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > it.top + 0.5 && r.top < it.bottom && r.right > it.left && r.left < it.right; }).map(e => e.tagName);
      const pale = [t, id, ...t.querySelectorAll("img,h1,p"), ...id.querySelectorAll("th,td")].filter(e => { const c = getComputedStyle(e); let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o < 1 || c.filter !== "none" || (e.tagName !== "IMG" && c.color !== "rgb(0, 0, 0)"); }).map(e => e.tagName);
      return { sup, pale, pos: getComputedStyle(t).position, cs: getComputedStyle(H).colorScheme, deb: R.scrollWidth <= R.clientWidth + 1, sous: t.textContent, ths: [...id.querySelectorAll("th")].map(x => x.textContent) }; });
    vrai(!geo.sup.length && geo.pos === "static" && !geo.pale.length && geo.cs === "light", "Rapport (" + nom + ") : en-tête par-dessus l'identité ou texte pâle " + JSON.stringify(geo));
    vrai(/Gestion de classe/.test(geo.sous) && !/Gestion d'atelier/.test(geo.sous) && geo.ths.includes("Numéro d'élève") && !geo.ths.includes("Code"), "Rapport : sous-titre ou « Numéro d'élève » " + JSON.stringify(geo));
    if (nom === "tni") { await p.pdf({ path: "/tmp/dossier-agent/rapport.pdf", format: "Letter", printBackground: true });
      /* PDF : la marge de la feuille reste blanche (pixel du coin), une seule page */
      const pdf = require("fs").readFileSync("/tmp/dossier-agent/rapport.pdf", "latin1"); vrai((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length === 1, "Rapport : plus d'une page");
      const { execFileSync } = require("child_process"); try { execFileSync("pdftoppm", ["-r", "20", "-png", "-f", "1", "-l", "1", "-singlefile", "/tmp/dossier-agent/rapport.pdf", "/tmp/dossier-agent/rapport"]);
        const pp = await p.context().newPage(); await pp.setContent('<img id="i" src="data:image/png;base64,' + require("fs").readFileSync("/tmp/dossier-agent/rapport.png").toString("base64") + '">');
        const px = await pp.evaluate(() => { const i = document.getElementById("i"), c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return [...x.getImageData(1, 1, 1, 1).data].slice(0, 3); }); await pp.close();
        vrai(px.every(v => v > 240), "Rapport : marge de la feuille foncée " + px); } catch (x) { if (/foncée/.test(x.message)) throw x; } }
    await p.emulateMedia({ media: "screen" }); await p.evaluate(() => dispatchEvent(new Event("afterprint")));
    await p.uncheck('[data-incl="a"]'); await p.click(".de-imp [data-go]"); await attendre(300);
    const h2 = await p.evaluate(() => [...document.querySelectorAll("#mpRapport h2")].map(h => h.textContent));
    vrai(h2.length === 2 && /contrevenance/.test(h2[0]) && /santé-sécurité/.test(h2[1]), "Rapport : l'option « Absences » ne retire pas les absences " + h2);
    vrai(!p.errs.length && !cons.length, nom + " : " + p.errs.concat(cons).join(" | "));
    await p.context().close();
  }
});

/* 29 nov. (Jeremy : « l'onglet Raccords sortis est laid et pas à jour; on veut imprimer un rapport ») : tableau de bord (js/admin-sec-sorties.js), rapport Lettre */
test("Administration : Raccords sortis (tableau de bord et rapport)", async b => {
  const p = await pageAdmin(b), cons = [];
  p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|supabase/i.test(m.text())) cons.push(m.text()); });
  const auj = await p.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth(), d.getDate(), d.getDay()]; });
  const jr = k => { const d = new Date(auj[0], auj[1], auj[2] - k, 12); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const CAT = JSON.parse(require("fs").readFileSync(__dirname + "/../../magasin-catalogue.json", "utf8")).raccords.filter(a => a.img).slice(0, 12);
  const S = [];   /* table magasin_sorties fictive : { jour, panier, groupe, n, nom, q } — aucun code ni prénom */
  for (let k = 0; k < 45; k++) for (let c = 0; c < (k % 3) + 1; c++) { const pa = "p" + k + "-" + c; for (let i = 0; i < 3; i++) { const a = CAT[(k * 3 + c + i * 5) % CAT.length]; S.push({ jour: jr(k), panier: pa, groupe: k % 2 ? "2608PLCA1" : "2602PLCA2", n: a.n, nom: a.nom, q: 1 + ((k + i) % 4) }); } }
  const dans = (a) => S.filter(x => x.jour >= a.p_depuis && x.jour <= (a.p_jusqua || jr(0)) && (!a.p_groupe || x.groupe === a.p_groupe));
  const stats = a => { const M = new Map(); dans(a).forEach(x => { const r = M.get(x.n) || { n: x.n, nom: x.nom, q: 0, P: new Set() }; r.q += x.q; r.P.add(x.panier); M.set(x.n, r); }); return [...M.values()].map(r => ({ n: r.n, nom: r.nom, q: r.q, fois: r.P.size })).sort((a, b) => b.q - a.q); };
  const resume = a => { const L = dans(a), J = new Map(); L.forEach(x => { const r = J.get(x.jour) || { j: x.jour, q: 0, P: new Set() }; r.q += x.q; r.P.add(x.panier); J.set(x.jour, r); });
    return { q: L.reduce((s, x) => s + x.q, 0), c: new Set(L.map(x => x.panier)).size, art: new Set(L.map(x => x.n)).size, jours: [...J.values()].map(r => ({ j: r.j, q: r.q, c: r.P.size })) }; };
  const req = []; let suivre = false;
  p.on("request", r => { if (suivre && ["fetch", "xhr"].includes(r.resourceType()) && !/\/livres\//.test(r.url())) req.push(r.url()); });   /* page.pdf charge les images « lazy » du reste de la page et les livres se téléchargent d'avance : pas des requêtes du rapport */
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(panier_stats|panier_sorties_resume|panier_stats_groupes)$/, r => { const f = r.request().url().split("/").pop(), a = JSON.parse(r.request().postData() || "{}");
    const body = f === "panier_stats" ? stats(a) : f === "panier_sorties_resume" ? resume(a) : [{ groupe: "2602PLCA2", commandes: 9 }, { groupe: "2608PLCA1", commandes: 9 }];
    r.fulfill({ body: JSON.stringify(body), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  const chiffre = async id => +((await p.locator(id).innerText()).replace(/\D/g, ""));
  const lundi = (auj[3] + 6) % 7, sem = resume({ p_depuis: jr(lundi) }), mois = resume({ p_depuis: jr(auj[2] - 1) });
  for (const clair of [false, true]) {
    await p.evaluate(c => document.body.classList.toggle("clair", c), clair);
    await p.onglet("magasin"); await p.click('.mg-carte[data-mgo="sort"]'); await attendre(2200);
    vrai(await p.evaluate(() => document.querySelector('.acces-pane[data-pane="mgsort"]:not([hidden]) .sr-vue') && !document.querySelector(".ad-tiroir")), "Raccords sortis : la carte n'ouvre pas l'onglet dans le panneau");
    vrai(await chiffre("#srQ") === sem.q && await chiffre("#srC") === sem.c && await chiffre("#srA") === sem.art, "Cette semaine : chiffres faux (" + [await chiffre("#srQ"), await chiffre("#srC"), await chiffre("#srA")] + " au lieu de " + [sem.q, sem.c, sem.art] + ")");
    const g = [await p.locator("#srBars .su-b").count(), await p.locator("#srL .sr-r").count(), await p.locator("#srL .sr-ph img, #srL .sr-ph .sr-pv").count()];
    vrai(g[0] >= 1 && g[1] === Math.min(8, stats({ p_depuis: jr(lundi) }).length) && g[2] === g[1], "Cette semaine : graphique, top ou vignettes absents (" + g + ")");
    await p.screenshot({ path: "/tmp/sorties-agent/onglet-" + (clair ? "clair" : "fonce") + ".png" });
  }
  /* filtre de période, recherche */
  await p.click('[data-srp="mois"]'); await attendre(2000);
  vrai(await chiffre("#srQ") === mois.q && await chiffre("#srC") === mois.c, "Ce mois : chiffres faux (" + await chiffre("#srQ") + " au lieu de " + mois.q + ")");
  const Lm = stats({ p_depuis: jr(auj[2] - 1) }), mot = Lm[Lm.length - 1].nom.split(/\s+/)[0];
  await p.fill("#srQr", mot.toLowerCase()); await attendre(300);
  const att = Lm.filter(r => r.nom.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(mot.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))).length;
  vrai(await p.locator("#srL .sr-r").count() === att, "Recherche « " + mot + " » : " + await p.locator("#srL .sr-r").count() + " lignes au lieu de " + att);
  await p.fill("#srQr", ""); await attendre(200);
  /* une nouvelle remise au comptoir : visible au retour dans l'onglet */
  S.push({ jour: jr(0), panier: "nouveau", groupe: "2608PLCA1", n: CAT[0].n, nom: CAT[0].nom, q: 7 });
  await p.onglet("magasin"); await p.onglet("mgsort"); await attendre(2000);
  vrai(await chiffre("#srQ") === mois.q + 7 && await chiffre("#srC") === mois.c + 1, "Nouvelle remise : l'onglet n'est pas à jour (" + await chiffre("#srQ") + " au lieu de " + (mois.q + 7) + ")");
  await p.screenshot({ path: "/tmp/sorties-agent/onglet-mois.png" }); await p.locator(".sr-liste").scrollIntoViewIfNeeded(); await attendre(1200); await p.screenshot({ path: "/tmp/sorties-agent/onglet-liste.png" });
  /* impression : seul le rapport, tableau complet, aucune requête */
  await p.evaluate(() => { window.__imp = 0; window.print = () => { window.__imp++; }; });
  await p.click("#srImp"); await attendre(400); suivre = true;
  await p.emulateMedia({ media: "print" }); await attendre(300);
  const r = await p.evaluate(() => { const R = document.getElementById("srRapport"); return { imp: window.__imp, vu: getComputedStyle(R).display !== "none", autres: [...document.body.children].filter(e => e !== R && getComputedStyle(e).display !== "none").map(e => e.id || e.className || e.tagName),
    lignes: R.querySelectorAll(".sr-it:not(.sr-icat) tbody tr").length, t: R.innerText, svg: !!R.querySelector("svg.sr-isvg rect"), logos: [...R.querySelectorAll("img")].filter(i => i.complete && i.naturalWidth).length }; });
  vrai(r.imp === 1 && r.vu && !r.autres.length, "Impression : rapport pas seul (" + r.autres.join(",") + ")");
  const nL = stats({ p_depuis: jr(auj[2] - 1) }).length;
  vrai(r.lignes === nL && r.svg && r.logos === 2, "Rapport : tableau, graphique ou logos incomplets (" + r.lignes + "/" + nL + ", logos " + r.logos + ")");
  vrai(/Rapport des raccords sortis/.test(r.t) && /Imprimé le/.test(r.t) && /Ce mois/.test(r.t) && /Total/.test(r.t) && r.t.includes(String(mois.q + 7).replace(/\B(?=(\d{3})+(?!\d))/g, " ")), "Rapport : contenu " + r.t.slice(0, 200));
  vrai(!/\b\d{5}\b/.test(r.t.replace(/\d{4}-\d{2}-\d{2}/g, "")), "Rapport : un nombre de 5 chiffres (numéro d'élève ?) apparaît");
  require("fs").mkdirSync("/tmp/sorties-agent", { recursive: true }); await p.pdf({ path: "/tmp/sorties-agent/rapport.pdf", format: "Letter", printBackground: true });
  vrai(!req.length, "Impression : requêtes pendant l'impression " + req.join(", "));
  suivre = false; await p.emulateMedia({ media: "screen" });
  vrai(!p.errs.length && !cons.length, p.errs.concat(cons).join(" | "));
  await p.context().close();
});

/* 29 nov. (Jeremy : « le raccourci Commandes devient leur centre de contrôle »; « l'élève reçoit un rappel ET c'est ajouté au dossier ») */
test("Centre de contrôle : commandes, horaire, signaler (rappel + dossier, aucun prénom envoyé)", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), zlib = require("zlib"), nc = require("crypto"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey);
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(jwk.d, "base64url")));
  const C = comptesEssai();
  C.comptes["essai.prof"] = { nom: "Essai prof", pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  const H = { maj: "2026-11-29", source: "Essai", groupes: { "2608PLC1": { nom: "DEP 1" } }, profs: { jeremy: { nom: "Jérémy", complet: "Jérémy Raymond", couleur: "#2f7fe0" }, sylvain: { nom: "Sylvain", complet: "Sylvain Gagné", couleur: "#e8664f" } },
    horaire: { "2608PLC1": [{ d: "2026-11-30", de: "08:30", a: "11:50", type: "cours", module: "Santé sécurité", code: "254 992", local: "R-1024", prof: "sylvain" }, { d: "2026-11-30", de: "13:00", a: "16:20", type: "cours", module: "Composantes électriques", prof: "jeremy" }] } };
  const cle = nc.randomBytes(32), eph = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const cible = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
  const iv2 = nc.randomBytes(12), c2 = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: iv2 }, k, cle)), ep = new Uint8Array(await sub.exportKey("raw", eph.publicKey));
  const iv3 = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", cle, iv3), z = zlib.gzipSync(Buffer.from(JSON.stringify(H)));
  const P = { v: 1, maj: H.maj, cles: { "essai.prof": "E" + B(Buffer.concat([ep, iv2, c2])), "jeremy.raymond": "E" + B(Buffer.concat([ep, iv2, c2])) }, d: B(Buffer.concat([iv3, ci.update(z), ci.final(), ci.getAuthTag()])) };
  C.comptes["jeremy.raymond"] = Object.assign({}, C.comptes["essai.prof"], { nom: "Jeremy Raymond" });   /* compte d'essai (même clé) qui correspond au prof Jérémy (« Mon horaire ») */
  const D = { el: { a: { p: "Alexis Tremblay", c: "41000", k: "K7Q9X2", g: "2608PLC1", eq: 1 }, b: { p: "Noé Gagnon", c: "41037", k: "ABCD12", g: "2608PLC1", eq: 2 }, c: { p: "Kaleb Ouellet", c: "41052", g: "2602PLC2", eq: 3 } } };
  const CAP = "/tmp/cc-agent"; require("fs").mkdirSync(CAP, { recursive: true });
  const ouvrir = async (w, h, fonce, avecEnv, id = "essai.prof", q = "jour=2026-11-30") => {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 500, isMobile: w < 500, colorScheme: fonce ? "dark" : "light" }, "");
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase/i.test(m.text())) p.errs.push(m.text()); });
    p.sst = []; p.corps = [];
    await p.context().addInitScript(([d, f]) => { localStorage.passeportOutils = d; localStorage.accueilClair = f ? "0" : "1"; sessionStorage.removeItem("ccOnglet"); }, [JSON.stringify(D), fonce]);
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(avecEnv ? P : Object.assign({}, P, { cles: {} })), contentType: "application/json" }));
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); p.corps.push(f + " " + (r.request().postData() || ""));
      let o = [];
      if (f === "panier_prof_regler") o = true;
      else if (f === "panier_prof_lire") o = [{ id: "c1", etat: "attente", t: new Date().toISOString(), ens: "essai.prof", groupe: "2608PLC1", code: "41000", items: [{ n: "X", nom: "Coude 90°", q: 2 }] }];
      else if (f === "sst_signaler_c") { p.sst.push(a); o = { ok: true, id: "s" + p.sst.length, avise: p.sst.length >= 2 }; }
      else if (f === "absence_prof_lire" && process.env.ABS_ESSAI) o = [{ id: "a1", t: new Date().toISOString(), code: "41000", groupe: "2608PLC1", genre: "absence", du: "2026-11-30", au: "2026-11-30", motif: 2 }, { id: "a2", t: new Date().toISOString(), code: "41037", groupe: "2608PLC1", genre: "retard", du: "2026-11-30", au: "2026-11-30", statut: "b" }];   /* pour voir les cartes d'absence (captures) */
      else if (f === "rdv_envoyer_eleve") o = { ok: true, id: 700 + (p.nrdv = (p.nrdv || 0) + 1) };
      else if (f === "rdv_liste_prof") o = [];
      else if (f === "echange_banque") o = [{ id: 1, statut: "accepte", type: "remplacement", de_ens: "jeremy.raymond", a_ens: "michel.beauchesne", groupe: "2608PLC1", d: "2026-11-20", h1: "08:00", h2: "11:30", module: "Soudage" }].concat(p.bq || []);
      else if (f === "echange_ajuster") { p.bq = p.bq || []; p.bq.push({ id: 90 + p.bq.length, statut: "accepte", type: "ajustement", de_ens: a.p_de, a_ens: a.p_a, heures: a.p_h, module: a.p_note || "Ajustement", d: "2026-12-22", h1: "00:00", h2: "00:00", groupe: "-" }); o = { ok: true }; }
      else if (f === "echange_proposer") { p.ech = p.ech || []; const q = a.p_o || {}; p.ech.push({ id: 50 + p.ech.length, statut: "accepte", type: q.type, de_ens: a.p_ens, a_ens: q.a, groupe: q.groupe, d: q.d, h1: q.h1, h2: q.h2, module: q.module, aviser: !!q.aviser }); o = { ok: true, id: 50 }; }   /* 4 déc. */
      else if (f === "echange_lire") o = (p.ech || []).concat([{ id: 1, statut: "accepte", type: "remplacement", de_ens: "jeremy.raymond", a_ens: "michel.beauchesne", groupe: "2608PLC1", d: "2026-11-20", h1: "08:00", h2: "11:30", module: "Soudage", aviser: false },
        { id: 2, statut: "accepte", type: "remplacement", de_ens: "michel.beauchesne", a_ens: "jeremy.raymond", groupe: "2608PLC1", d: "2026-12-10", h1: "13:00", h2: "15:30", module: "Brasage", aviser: true }]);
      r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    await p.evaluate(id => ACCES.connexion(id, "motdepasse1"), id); await p.waitForFunction(id => ACCES.session && ACCES.session.id === id, id, { timeout: 15000 });
    await p.evaluate(id => { localStorage.dernierId = id; localStorage.setItem("magJeton|" + id, JSON.stringify("j")); }, id);
    await p.goto(BASE + "magasin.html?mode=prof&" + q); await p.waitForSelector("#ccBar", { timeout: 15000 }); await attendre(1500);
    return p; };
  const pastille = p => p.evaluate(() => { const b = document.querySelector("#ccBar [aria-current]"), x = document.querySelector("#ccBar .cc-pill"); if (getComputedStyle(x).display === "none") return b.dataset.cc; /* 20 déc. : barre iOS au cellulaire, sans pastille */ const a = b.getBoundingClientRect(), c = x.getBoundingClientRect(); return Math.abs(a.left - c.left) < 3 && Math.abs(a.width - c.width) < 3 ? b.dataset.cc : "decalee"; });
  for (const [w, h, fonce] of [[390, 844, false], [390, 844, true], [1280, 720, false], [1280, 720, true]]) {
    const tag = w + " px " + (fonce ? "foncé" : "clair"), p = await ouvrir(w, h, fonce, true);
    const e = await p.evaluate(() => ({ t: document.querySelector("#tTitre").textContent, dt: document.title, n: [...document.querySelectorAll("#ccBar [data-cc]")].filter(x => !x.hidden).map(x => x.textContent), app: document.querySelector("#app").innerText, man: document.querySelector('link[rel="manifest"]').href }));
    vrai(e.t === "Portail" && e.dt === "Portail" && /magasin-prof\.webmanifest/.test(e.man), tag + " : titre " + JSON.stringify(e));
    vrai(e.n.join(",") === "Aujourd'hui,Commandes,Horaire,Dossiers", tag + " : onglets " + e.n);
    vrai(/En attente/.test(e.app) && /Coude 90°/.test(e.app) && /Alexis/.test(e.app) && !/Tremblay/.test(e.app), tag + " : onglet Commandes changé " + e.app.slice(0, 200));
    { const r = await p.evaluate(() => [!!document.querySelector("#ccLT #ccRegB .cc-ini"), (document.querySelector("#ccRegB") || {}).textContent, getComputedStyle(document.querySelector(".top")).display, (document.getElementById("ccLTt") || {}).textContent]);
      vrai(r[0] && /^[A-Z]{1,2}$/.test((r[1] || "").trim()) && r[2] === "none" && r[3] === "Commandes", tag + " (20 déc.) : grand titre + pastille du compte, sans barre du haut " + r); }
    if (w === 390) {   /* 20 déc. : toucher une commande en attente = fiche qui monte du bas */
      await p.click("#app .cmd[data-cid] .pr"); await attendre(600);
      const fi = await p.evaluate(() => { const f = document.getElementById("ccFi"); return f && !f.hidden && f.classList.contains("vu") ? f.innerText : ""; });
      vrai(/Coude 90°/.test(fi) && /Approuver/.test(fi) && /Refuser/.test(fi), tag + " (20 déc.) : la fiche de commande ne s'ouvre pas " + fi.slice(0, 120));
      if (CAP) await p.screenshot({ path: CAP + "/cc-390-fiche.png" });
      await p.click("#ccFi .fi-x"); await attendre(450); vrai(await p.evaluate(() => document.getElementById("ccFi").hidden), tag + " (20 déc.) : la fiche ne se ferme pas"); }
    if (w === 390) {   /* 20 déc. (idée 5) : depuis la fiche, « Dossier de l'élève » ouvre son dossier (ou dit qu'il n'est pas dans ses groupes) */
      await p.click("#app .cmd[data-cid] .pr"); await attendre(600); await p.click("#ccFi .fi-dos"); await attendre(1500);
      const d = await p.evaluate(() => ({ dlg: !!document.querySelector("dialog.cc-dos[open]"), toast: (document.querySelector(".toast") || {}).textContent || "" }));
      vrai(d.dlg || /pas dans tes groupes/.test(d.toast), tag + " (20 déc.) : Dossier de l'élève ne fait rien " + JSON.stringify(d));
      if (d.dlg) await p.evaluate(() => document.querySelector("dialog.cc-dos[open]").close()); await attendre(300); }
    if (w === 390) { await p.evaluate(() => window.scrollTo(0, 300)); await attendre(450);
      const nv = await p.evaluate(() => [getComputedStyle(document.getElementById("ccNav")).opacity, document.getElementById("ccNavT").textContent, getComputedStyle(document.querySelector("#ccSeg")).getPropertyValue("--n").trim()]);
      vrai(nv[0] === "1" && nv[1] === "Commandes" && /^[23]$/.test(nv[2]), tag + " (20 déc.) : barre compacte au défilement / pastille du segment " + nv);
      if (CAP) await p.screenshot({ path: CAP + "/cc-390-replie.png" }); await p.evaluate(() => window.scrollTo(0, 0)); await attendre(300); }
    vrai(await pastille(p) === "cmd", tag + " : pastille pas sous Commandes");
    await p.screenshot({ path: `${CAP}/cc-${w}-${fonce ? "fonce" : "clair"}-commandes.png` });
    /* Horaire */
    await p.click('#ccBar [data-cc="hor"]'); await p.waitForSelector("#ccHor #hgOv .hg-box", { state: "attached", timeout: 10000 }); await attendre(700);
    vrai(await pastille(p) === "hor" && await p.isHidden("#app"), tag + " : Horaire pas affiché ou pastille");
    const hz = await p.evaluate(() => ({ t: document.querySelector("#ccHor").innerText, m: !!document.querySelector("#ccHor .hg-m"), x: !!document.querySelector("#ccHor .hg-x") && getComputedStyle(document.querySelector("#ccHor .hg-x")).display !== "none",
      defile: [...document.querySelectorAll("#ccHor *")].some(el => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 2), fixe: getComputedStyle(document.getElementById("hgOv")).position }));
    vrai(/Santé sécu/.test(hz.t) && /Sylvain/.test(hz.t) && hz.m === (w < 500) && !hz.x && hz.fixe === "static", tag + " : horaire intégré " + JSON.stringify(hz).slice(0, 300));
    vrai(!hz.defile, tag + " : une zone défile dans l'horaire (la page doit défiler)");
    await p.screenshot({ path: `${CAP}/cc-${w}-${fonce ? "fonce" : "clair"}-horaire.png` });
    /* Signaler (29 nov., v2 : recherche par prénom seulement) */
    await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="sig"]').click())); await p.waitForSelector("#ccNoms .cc-nom", { timeout: 10000 }); await attendre(500);
    vrai(await pastille(p) === "dos" && (await p.getAttribute('#ccSeg2 [data-cs="sig"]', "aria-pressed")) === "true", tag + " : pastille pas sous Dossiers (Signaler)");
    const v0 = await p.evaluate(() => ({ n: [...document.querySelectorAll("#ccNoms .cc-nom")].filter(b => b.offsetParent).length, champs: [...document.querySelectorAll("#ccSig input")].filter(i => i.offsetParent).map(i => i.id), txt: document.querySelector("#ccSig").innerText }));
    vrai(v0.n === 3 && v0.champs.join() === "ccCh" && !/41000|41052|carte|code/i.test(v0.txt) && /2602PLC2/.test(v0.txt) && /Équipe 3/.test(v0.txt), tag + " : liste complète sans rien taper, un seul champ, aucun code " + JSON.stringify(v0).slice(0, 300));
    if (fonce === false) await p.screenshot({ path: `${CAP}/sig-v2-${w}-liste.png` });
    await p.fill("#ccCh", "kal"); await attendre(200);
    const vis = await p.evaluate(() => [...document.querySelectorAll("#ccNoms .cc-nom")].filter(b => b.offsetParent).map(b => b.querySelector("b").textContent));
    vrai(vis.join() === "Kaleb", tag + " : « kal » ne donne pas Kaleb seul : " + vis);
    await p.click('#ccNoms .cc-nom[data-c="41052"]'); await attendre(300);
    vrai(await p.locator("#ccSig [data-r]").count() === 10 && await p.isDisabled("#ccGo") && /Kaleb/.test(await p.textContent("#ccEl")) && !/41052/.test(await p.textContent("#ccEl")), tag + " : carte de l'élève, 10 manquements ou bouton actif sans choix");
    vrai(!(await p.locator("#ccSig button", { hasText: /^Rappel$/ }).count()), tag + " : bouton « Rappel » sans archive encore là");
    await p.click('#ccSig [data-r="1"]'); await attendre(300);
    if (w === 390) { const r = await p.evaluate(() => ({ go: document.getElementById("ccGo").getBoundingClientRect().bottom, barre: document.getElementById("ccBar").getBoundingClientRect().top, y: scrollY }));
      vrai(r.go <= r.barre && r.y === 0, tag + " : le flux ne tient pas sans défilement à 390×844 " + JSON.stringify(r)); }
    if (fonce === false) await p.screenshot({ path: `${CAP}/sig-v2-${w}-choisi.png` });
    await p.click("#ccGo"); await attendre(800);
    const t1 = await p.evaluate(() => [...document.querySelectorAll(".toast")].map(x => x.textContent).join(" "));
    /* 3 déc. (Jeremy : « les renseignements santé-sécurité devraient être chiffrés ») : manquement et note chiffrés, une enveloppe par enseignant */
    const ouvrirSst = env => p.evaluate(env => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onsuccess = () => { const t = r.result.transaction("s").objectStore("s").get("session"); t.onsuccess = async () => { try { ok(JSON.parse(await ouvrirEnv(env, t.result.priv))); } catch(e){ ok("ERR " + e.message); } }; }; }), env);
    vrai(p.sst.length === 1 && p.sst[0].p_code === "41052" && p.sst[0].p_groupe === "2602PLC2" && !("p_regle" in p.sst[0]) && !("p_note" in p.sst[0]) && /^[ER]/.test((p.sst[0].p_data || {})["essai.prof"] || "") && !("2608plc1" in p.sst[0].p_data) && !("claude.assistant" in p.sst[0].p_data), tag + " : appel sst_signaler_c " + JSON.stringify(p.sst).slice(0, 300));
    const o1 = await ouvrirSst(p.sst[0].p_data["essai.prof"]); vrai(o1 && o1.r === 1, tag + " : enveloppe illisible " + JSON.stringify(o1));
    vrai(/Ajouté au dossier de l'élève\./.test(t1), tag + " : message « " + t1 + " »");
    await attendre(300);
    vrai(await p.evaluate(() => { const b = document.querySelector("#ccNoms .cc-nom"); return b && b.dataset.c === "41052" && /Dernier/.test(b.previousElementSibling.textContent); }), tag + " : le dernier élève signalé n'est pas en haut");
    /* « Autre » exige une note */
    await p.fill("#ccCh", "no"); await attendre(200); await p.click('#ccNoms .cc-nom[data-c="41037"]'); await attendre(200);
    await p.click('#ccSig [data-r="9"]'); await attendre(200);
    vrai(await p.isDisabled("#ccGo") && /aucun détail de santé ni aucun nom/i.test(await p.textContent("#ccSig .cc-note")), tag + " : « Autre » sans note accepté ou avertissement absent");
    await p.fill("#ccNote", "Meuleuse sans protecteur"); await p.click("#ccGo"); await attendre(800);
    const t2 = await p.evaluate(() => [...document.querySelectorAll(".toast")].map(x => x.textContent).join(" "));
    const o2 = p.sst.length === 2 ? await ouvrirSst(p.sst[1].p_data["essai.prof"]) : null;
    vrai(p.sst.length === 2 && p.sst[1].p_code === "41037" && o2 && o2.r === 9 && o2.n === "Meuleuse sans protecteur" && !/Meuleuse/.test(JSON.stringify(p.sst[1])) && /Ajouté au dossier/.test(t2) && !/Rappel/.test(t2), tag + " : 2e signalement " + JSON.stringify(o2) + " " + t2);
    vrai(!p.corps.some(x => /Alexis|Tremblay|No[ée]\b|Gagnon|Kaleb|Ouellet/.test(x)), tag + " : un prénom est envoyé au serveur : " + p.corps.filter(x => /Alexis|Tremblay|No[ée]|Gagnon/.test(x)).join(" | ").slice(0, 200));
    await p.click('#ccBar [data-cc="cmd"]'); await attendre(500);
    vrai(await pastille(p) === "cmd" && await p.isVisible("#app") && /Commandes à approuver/.test(await p.textContent("#app")), tag + " : retour à Commandes");
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | "));
    await p.context().close();
  }
  /* 20 déc. : onglet « Aujourd'hui » (ouvert par défaut) : commandes à approuver, prochain cours (horaire chiffré), absences, raccourcis */
  { const p = await ouvrir(390, 844, false, true, "jeremy.raymond", "jour=2026-11-30&heure=09:15");
    await p.evaluate(() => { sessionStorage.__aujTest = "1"; localStorage.removeItem("mpPortailDefaut"); sessionStorage.removeItem("ccOnglet"); }); await p.reload();
    /* 20 déc. (« on voit l'ancienne interface à l'ouverture ») : avant la nouvelle interface, la barre du haut et le contenu restent invisibles */
    { const vis = []; for (let i = 0; i < 12; i++) { vis.push(await p.evaluate(() => { const t = document.querySelector(".top"); const lt = document.getElementById("ccLT"), az = document.getElementById("ccAuj"); if (lt && getComputedStyle(lt).visibility === "visible" && az && !az.children.length) return "VIDE"; return document.documentElement.classList.contains("cc-on") ? "on" : t && getComputedStyle(t).visibility === "visible" && t.offsetHeight ? "VIEILLE" : "cache"; })); await attendre(120); }
      vrai(!vis.includes("VIEILLE") && !vis.includes("VIDE"), "Ouverture du Portail : l'ancienne barre du haut ou un écran vide paraît " + vis.join(",")); }
    await p.evaluate(() => { window.__ajN = 0; const go = () => { const z = document.getElementById("ccAuj"); if (!z) return setTimeout(go, 20); new MutationObserver(m => { if (m.some(r => r.type === "childList" && r.target === z)) window.__ajN++; }).observe(z, { childList:true }); }; go(); });
    await p.waitForSelector("#ccAuj:not([hidden]) .aj-t", { timeout: 12000 }); await attendre(2500);
    /* 20 déc. (« quand ça ouvre, les infos réapparaissent deux fois ») : une seule image à l'ouverture */
    vrai(await p.evaluate(() => window.__ajN) <= 1, "Aujourd'hui : dessiné plusieurs fois à l'ouverture (" + await p.evaluate(() => window.__ajN) + ")");
    const r = await p.evaluate(() => ({ t: document.getElementById("ccLTt").textContent, cur: document.querySelector("#ccBar [aria-current]").dataset.cc, txt: document.getElementById("ccAuj").innerText,
      hero: !!document.querySelector("#ccAuj .aj-ciel"), seg: document.getElementById("ccSeg").hidden }));
    vrai(r.t === "Aujourd'hui" && r.cur === "auj" && r.hero && r.seg, "Aujourd'hui : pas ouvert par défaut " + JSON.stringify(r).slice(0, 200));
    vrai(/Composantes électriques|Prochain cours|En cours/.test(r.txt) && /[Aa]bsence/.test(r.txt) && /Chercher une pièce/.test(r.txt), "Aujourd'hui : cours, absences ou raccourcis manquants " + r.txt.slice(0, 300));
    await p.screenshot({ path: CAP + "/cc-390-aujourdhui.png" });
    /* 20 déc. (« même effet quand je change d'onglet ») : en revenant à un onglet, rien n'est redessiné et aucune carte ne rejoue d'entrée en plus de l'onglet */
    { await p.evaluate(() => { window.__ajN = 0; }); await p.click('#ccBar [data-cc="dos"]'); await attendre(900); await p.click('#ccBar [data-cc="auj"]'); await attendre(100);
      const an = await p.evaluate(() => [window.__ajN, document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(".cc-p,#app") && a.effect.target.closest(".cc-p,#app") !== a.effect.target && !/ajScint|ajReflet|ccPre/.test(a.animationName || "")).map(a => a.animationName + ":" + (a.effect.target.className || "").toString().slice(0, 20))]);
      vrai(an[0] === 0 && !an[1].length, "Changement d'onglet : contenu redessiné ou cartes qui rejouent leur entrée " + JSON.stringify(an)); }
    await p.click('#ccAuj [data-aj="rech"]'); await attendre(500);
    vrai(await p.evaluate(() => document.querySelector("#ccBar [aria-current]").dataset.cc === "cmd" && !document.getElementById("ccRech").hidden), "Aujourd'hui : le raccourci Chercher n'ouvre pas Chercher");
    /* 21 déc. (« ça devrait toujours ouvrir à Aujourd'hui ») : même après avoir changé d'onglet, rouvrir le Portail revient à Aujourd'hui */
    await p.reload(); await p.waitForSelector("#ccAuj:not([hidden]) .aj-t", { timeout: 12000 });
    vrai(await p.evaluate(() => document.querySelector("#ccBar [aria-current]").dataset.cc) === "auj", "Aujourd'hui : rouvrir le Portail ne revient pas à Aujourd'hui");
    vrai(!p.errs.length, "Aujourd'hui : " + p.errs.join(" | "));
    await p.context().close(); }
  /* 29 nov. : « Mon horaire » dans l'onglet Horaire au cellulaire (compte jeremy.raymond → Jérémy) : carte Prochain cours, bascule vers les groupes */
  { const p = await ouvrir(390, 844, false, true, "jeremy.raymond", "jour=2026-11-30&heure=09:15");
    await p.evaluate(() => localStorage.setItem("mpRdvProf|jeremy.raymond", JSON.stringify([{ id: 9, groupe: "2608PLC1", rdv: { d: "2026-12-02", de: "15:30", a: "16:00", type: "Récupération", avec: "Jeremy", c: "41000" } }])));
    await p.click('#ccBar [data-cc="hor"]'); await p.waitForSelector("#ccHor #hgOv .hg-box", { state: "attached", timeout: 10000 }); await attendre(600);
    /* 3 déc. (Jeremy : « enlever l'info sur ton cours aujourd'hui » dans le Portail) : la carte Prochain cours est cachée */
    vrai(!(await p.isVisible("#ccHor .hg-now")), "Centre de contrôle : la carte Prochain cours paraît encore (ou pas d'horaire)");
    await p.screenshot({ path: CAP + "/cc-390-mon-horaire.png" });
    /* 3 déc. : échanges d'horaire (outils/echanges.sql) : bouton « Échanges » (1 demande reçue), solde « Tu dois 3,5 h à Michel » */
    vrai(await p.evaluate(() => { const b = document.querySelector("#ccHor .hg-ech i"); return !!b && b.hidden; }), "Échanges : bouton absent ou pastille sans demande " + JSON.stringify(await p.evaluate(() => [mpHoraire._ech().length, !!document.querySelector("#ccHor .hg-tete"), !!document.querySelector("#ccHor .hg-tete .hg-x"), !!document.querySelector("#ccHor .hg-pdf"), p => 0])));
    await p.evaluate(() => document.querySelector("#ccHor .hg-ech").click()); await attendre(500);
    { const tx = await p.locator("#ccHor .hg-bulle").innerText(); vrai(/Michel[\s\S]*Tu lui dois 1 h/.test(tx) && /Changements à venir/.test(tx) && /Jeremy\s*remplace\s*Michel/.test(tx) && /Annuler/.test(tx), "Échanges : panneau " + tx.replace(/\s+/g, " ").slice(0, 300)); }
    if (CAP) { await p.evaluate(() => mpHoraire.mobEch()); await attendre(500); await p.screenshot({ path: CAP + "/echanges.png" }); }
    /* 22 déc. : banque d'heures (administrateur) : changer le solde Jeremy–Michel à 0 */
    { await p.evaluate(() => mpHoraire.banque()); await attendre(300); if (CAP) { await attendre(500); await p.screenshot({ path: CAP + "/banque.png" }); await p.evaluate(() => document.querySelector('#ccHor .hg-bulle [data-bqk="michel.beauchesne"]').click()); await attendre(300); await p.screenshot({ path: CAP + "/banque2.png" });  }
      const t1 = await p.locator("#ccHor .hg-bulle").innerText();
      await p.evaluate(() => { const b = document.querySelector('#ccHor .hg-bulle [data-bqp="jeremy.raymond"]'); if (b && !b.classList.contains("on")) b.click(); }); await attendre(600);
      await p.evaluate(() => { document.querySelector('#ccHor .hg-bulle [data-bqk="michel.beauchesne"]').click(); document.querySelector("#ccHor .hg-bqe [data-z]").click(); document.querySelector("#ccHor .hg-bqe [data-ok]").click(); }); await attendre(900);
      const t2 = await p.locator("#ccHor .hg-bulle").innerText(), aj = p.corps.filter(x => /^echange_ajuster/.test(x)).pop() || "";
      vrai(/Banque d'heures/.test(t1) && /"p_h":3\.5/.test(aj) && /"p_de":"michel\.beauchesne"/.test(aj) && /Balancé avec 7 collègues/i.test(t2) && /Tout est balancé/i.test(t2), "Banque d'heures (admin) : " + aj + " | " + t2.replace(/\s+/g, " ").slice(0, 300));
      await p.evaluate(() => document.querySelector("#ccHor .hg-bulle [data-bqr]").click()); await attendre(400); }
    /* 23 déc. : page Dossiers refaite (en-tête marine, recherche, cartes par groupe) */
    { await p.evaluate(() => { document.querySelector('#ccBar [data-cc="dos"]').click(); }); await attendre(500); await p.evaluate(() => { const b = document.querySelector('#ccSeg2 [data-cs="dos"]'); if (b) b.click(); }); await attendre(1500);
      const r = await p.evaluate(() => ({ dn: document.documentElement.classList.contains("cc-dn"), ch: !!document.querySelector("#ccDos .cc-dh #ccDch"), n: document.querySelectorAll("#ccDnoms .cc-dgr .cc-nom").length, vide: !!document.querySelector("#ccDnoms .cc-vide"), lt: getComputedStyle(document.getElementById("ccLT")).backgroundColor }));
      /* 23 déc. (capture de Jeremy) : la pastille blanche des onglets couvre exactement l'onglet choisi (l'onglet Signaler caché ne compte pas) */
      { const g = await p.evaluate(() => { const sg = document.getElementById("ccSeg2"), b = sg.querySelector('[aria-pressed="true"]').getBoundingClientRect(), n = +getComputedStyle(sg).getPropertyValue("--n"), w = (sg.clientWidth - 4) / n; return { n, ecart: Math.round(Math.abs(w - b.width)) }; });
        vrai(g.n === 2 && g.ecart <= 6, "Onglets Absences / Dossiers : pastille mal placée " + JSON.stringify(g)); }
      if (CAP) await p.screenshot({ path: CAP + "/dossiers.png" });
      if (CAP) { await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="abs"]').click()); await attendre(900); await p.screenshot({ path: CAP + "/dos-abs.png" });
        await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="sig"]').click()); await attendre(900); await p.screenshot({ path: CAP + "/dos-sig.png" });
        await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="dos"]').click()); await attendre(600); await p.evaluate(() => document.querySelector("#ccDnoms .cc-nom").click()); await attendre(2500); await p.screenshot({ path: CAP + "/dos-eleve.png" });
        await p.evaluate(() => { const x = document.querySelector(".de-x, [data-de-x], .cl-x, dialog[open] button[aria-label='Fermer'], [aria-label='Fermer']"); if (x) x.click(); }); await attendre(600); await p.screenshot({ path: CAP + "/dos-apres.png" }); }
      /* 23 déc. : Signaler se fait à partir du dossier de l'élève (l'onglet est caché) */
      { await p.evaluate(() => { document.querySelectorAll("dialog.cc-dos").forEach(d => d.close()); document.querySelector('#ccSeg2 [data-cs="dos"]').click(); }); await attendre(500); await p.evaluate(() => document.querySelector("#ccDnoms .cc-nom").click());
        await p.waitForSelector("dialog.cc-dos [data-sig]", { timeout: 8000 });
        /* 24 déc. (capture de Jeremy) : le dossier ne s'ouvre qu'avec sa mise en page (icônes à leur taille, feuille chargée) */
        { const m = await p.evaluate(() => { const l = document.querySelector('link[href^="css/dossier-eleve.css"]'), i = document.querySelector("dialog.cc-dos .de-bt svg"); return { css: !!(l && l.sheet && l.sheet.cssRules.length), ico: i ? Math.round(i.getBoundingClientRect().width) : -1 }; });
          vrai(m.css && m.ico > 0 && m.ico <= 32, "Dossier d'un élève ouvert sans sa mise en page : " + JSON.stringify(m)); }
        const c0 = await p.evaluate(() => document.querySelector("#ccDnoms .cc-nom").dataset.c);
        const vis = await p.evaluate(() => { const L = [...document.querySelectorAll("dialog.cc-dos [data-sig]")], b = L[L.length - 1], r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const o = { n: L.length, dlg: document.querySelectorAll("dialog.cc-dos").length, vu: !!b.offsetParent && r.width > 20 && r.top >= 0 && r.bottom <= innerHeight, dessus: h === b || b.contains(h) }; b.click(); return o; }); await attendre(900);
        const r2 = await p.evaluate(() => ({ dlg: !!document.querySelector("dialog.cc-dos"), b: !document.querySelector("#ccSig .cc-b").hidden, el: (document.querySelector("#ccEl") || {}).textContent || "", onglet: !!document.querySelector('#ccSeg2 [data-cs="sig"]').offsetParent }));
        { const f = await p.evaluate(() => { const R = [...document.querySelectorAll("#ccSig .cc-r")].map(b => b.textContent), d = document.getElementById("ccDate"); return { cell: R.indexOf("Utilisation du cellulaire"), autre: R.indexOf("Autre"), n: R.length, d: d && d.value === d.max && d.min < d.max }; });
          vrai(f.cell >= 0 && f.cell < f.autre && f.n === 10 && f.d, "Signaler : cellulaire ou date passée absents " + JSON.stringify(f)); }   /* 24 déc. */
        vrai(vis.vu && vis.dessus && !r2.dlg && r2.b && r2.el.length > 2 && !r2.onglet, "Signaler depuis le dossier (" + c0 + ") : " + JSON.stringify(vis) + JSON.stringify(r2)); }
      vrai(r.dn && r.ch && (r.n > 0 || r.vide) && r.lt === "rgb(30, 42, 68)", "Page Dossiers refaite : " + JSON.stringify(r));
      await p.evaluate(() => document.querySelector('#ccBar [data-cc="hor"]').click()); await attendre(900);
      vrai(!(await p.evaluate(() => document.documentElement.classList.contains("cc-dn"))), "En-tête marine des Dossiers encore là dans l'horaire"); }
    /* 23 déc. : appui long → Rendez-vous avec un élève : envoyé à l'élève et ajouté à Mon horaire */
    { await p.evaluate(() => { window.CLASSE = { pret: async () => 1, groupes: async () => [{ g: "2608PLC1" }], eleves: async () => [{ c: "12345", p: "Alex" }, { c: "23456", p: "Béa" }] }; mpHoraireRdv({ g: "2608PLC1", d: "2026-12-02", p: "pm", vide: true }); }); await attendre(900);
      if (CAP) await p.screenshot({ path: CAP + "/rdv.png" });
      await p.evaluate(() => { document.querySelector('.hm-rdv [data-c="12345"]').click(); document.querySelector(".hm-rdv [data-env]").click(); }); await attendre(1200);
      const r = await p.evaluate(() => { const L = JSON.parse(localStorage.getItem("mpRdvProf|jeremy.raymond") || "[]"); return { n: L.length, d: L.length && L[L.length - 1].rdv.d, de: L.length && L[L.length - 1].rdv.de, bloc: [...document.querySelectorAll("#ccHor .hm-b[data-rdv]")].map(b => b.textContent).join(" | ").slice(0, 120) }; });
      const env = p.corps.filter(x => /^rdv_envoyer_eleve/.test(x)).pop() || "";
      vrai(r.n >= 1 && r.d === "2026-12-02" && r.de === "13:00" && /"p_code":"12345"/.test(env) && /"p_groupe":"2608PLC1"/.test(env), "Rendez-vous par appui long : " + JSON.stringify(r) + " " + env.slice(0, 200)); }
    /* demander un remplacement : toucher un de mes cours à venir */
    await p.evaluate(() => { document.querySelector("#ccHor .hg-bulle .hg-bx").click(); mpHoraire.voir("2026-11-30"); }); await attendre(600);
    await p.evaluate(() => { const c = [...document.querySelectorAll("#ccHor [data-ce]")].find(x => /Composantes/.test(x.textContent)); if (c) c.click(); }); await attendre(400);
    await p.evaluate(() => { const b = document.querySelector("#ccHor .hg-bulle [data-echp]"); if (b) b.click(); }); await attendre(600);
    /* 22 déc. : nouvelle vue cellulaire : la fiche s'ouvre par mpHoraire.mobFiche (toucher un cours ou appui long → Changer l'enseignant) */
    if (!(await p.evaluate(() => !!document.querySelector("#ccHor .hg-bulle:not([hidden]) [data-echp]")))) {
      await p.evaluate(() => { mpHoraire.voir && mpHoraire.voir("2026-11-30"); }); await attendre(600);
      await p.evaluate(() => { const b = [...document.querySelectorAll("#ccHor .hm-b")].find(x => /Composantes/.test(x.textContent)); if (b) mpHoraire.mobFiche(b.dataset.g, b.dataset.d, b.dataset.de); }); await attendre(400);
      await p.evaluate(() => { const b = document.querySelector("#ccHor .hg-bulle [data-echp]"); if (b) b.click(); }); await attendre(600); }
    if (CAP) { await p.evaluate(() => document.querySelector("#ccHor .hg-bulle").scrollIntoView({ block: "end" })); await attendre(300); await p.screenshot({ path: CAP + "/echange-form.png" }); }
    const fo = await p.evaluate(() => ({ b: !!document.querySelector("#ccHor .hg-bulle [data-echp]"), n: document.querySelectorAll("#ccHor .hg-bulle [data-ec] option").length }));
    vrai(fo.b && fo.n >= 1, "Échanges : formulaire de demande " + JSON.stringify(fo));
    /* 4 déc. (Jeremy : « un cours passé, on devrait pouvoir le faire ») : le même cours, vu une semaine plus tard (cours passé) : bouton présent, sans « Aviser les élèves » */
    await p.evaluate(() => { history.replaceState(null, "", location.pathname + location.search.replace(/jour=\d{4}-\d\d-\d\d/, "jour=2026-12-07") + location.hash); document.querySelector("#ccHor .hg-bulle .hg-bx") && document.querySelector("#ccHor .hg-bulle .hg-bx").click(); mpHoraire.voir("2026-11-30"); }); await attendre(600);
    await p.evaluate(() => { const c = [...document.querySelectorAll("#ccHor [data-ce]")].find(x => /Composantes/.test(x.textContent)); if (c) c.click(); }); await attendre(400);
    await p.evaluate(() => { const b = document.querySelector("#ccHor .hg-bulle:not([hidden]) [data-echp]"); if (b) b.click(); }); await attendre(600);
    const fp = await p.evaluate(() => ({ b: !!document.querySelector("#ccHor .hg-bulle:not([hidden]) [data-echp]"), av: !!document.querySelector("#ccHor .hg-bulle:not([hidden]) [data-ea]"), tx: /Cours passé/.test((document.querySelector("#ccHor .hg-bulle:not([hidden])") || {}).textContent || "") && /Créditer les heures/.test((document.querySelector("#ccHor .hg-bulle:not([hidden]) [data-eok]") || {}).textContent || "") && !document.querySelector('#ccHor .hg-bulle:not([hidden]) [data-et="echange"]') }));
    vrai(fp.b && !fp.av && fp.tx, "Échanges : cours passé " + JSON.stringify(fp));
    /* 4 déc. (Jeremy, choix 2) : « Créditer les heures » (Sylvain) → mon cours passé en gris, « Remplacé par Sylvain », dans mon horaire */
    await p.evaluate(() => { const f = document.querySelector("#ccHor .hg-bulle:not([hidden]) .hg-echf"); const s = f && f.querySelector("[data-ec]"); if (s) { s.value = "sylvain"; s.dispatchEvent(new Event("change")); } const b = f && f.querySelector("[data-eok]"); if (b) b.click(); }); await attendre(1500);
    const rp = await p.evaluate(() => [...document.querySelectorAll("#ccHor .hg-gc.rempm")].map(x => x.textContent));
    vrai((rp.length === 1 && /Composantes/.test(rp[0]) && /Remplacé par Sylvain/.test(rp[0])) || await p.evaluate(() => document.documentElement.classList.contains("hm-on")), "Échanges : mon cours remplacé pas en gris « Remplacé par Sylvain » " + JSON.stringify(rp) + " " + JSON.stringify(p.ech) + " " + await p.evaluate(() => [...document.querySelectorAll("#ccHor .hg-bulle:not([hidden])")].map(x => x.textContent.slice(0, 300)).join(" // ")));
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close(); }
  /* compte sans enveloppe dans l'horaire : pas d'onglet Horaire */
  const q = await ouvrir(390, 844, false, false); await attendre(500);
  vrai(await q.evaluate(() => document.querySelector('#ccBar [data-cc="hor"]').hidden) && await q.isVisible('#ccBar [data-cc="dos"]'), "Sans enveloppe : l'onglet Horaire paraît");
  vrai(!q.errs.length, q.errs.join(" | ")); await q.context().close();
  /* 1er déc. (« chez Michel, Signaler est tout blanc ») : sans dossier sur l'appareil, la Gestion de classe est chargée en arrière-plan (partage), sans erreur */
  { const Dsv = JSON.stringify(D); for (const k in D.el) delete D.el[k];
    const p = await ouvrir(390, 844, false, true); await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="sig"]').click()));
    await p.waitForFunction(() => window.CLASSE && window.CLASSE.pret, null, { timeout: 20000 });
    await p.waitForFunction(() => /apparaissent ici/.test((document.querySelector("#ccNoms") || {}).textContent || ""), null, { timeout: 45000 });
    vrai(!p.errs.length, "Signaler sans dossier : erreurs " + p.errs.join(" | ")); Object.assign(D, JSON.parse(Dsv)); await p.close(); }
});

/* 29 nov. (Jeremy : « il me bloque pour effacer un groupe » : groupe 2608 de 4 élèves, sans fiche dans D.grp) */
test("Gestion de classe : élève retiré = sa carte est listée pour être désactivée (retires), sauf si son code est repris", async b => {   /* 18 déc. */
  const D = { el: { a: { p: "Alex", c: "41000", k: "AAAAAA", g: "2608PLC1", t: 1 }, b: { p: "Béa", c: "42000", k: "BBBBBB", g: "2608PLC1", t: 1 }, c: { p: "Cam", c: "43000", k: "CCCCCC", g: "2608PLC1", t: 1, x: 1 }, d: { p: "Cam", c: "43000", k: "DDDDDD", g: "2609PLC1", t: 1 } }, val: {}, grp: { "2608PLC1": { t: 1 } }, vus: {}, mv: {} };
  const p = await page(b, { serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(d => { if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.goto(BASE + "passeport.html"); await p.waitForFunction(() => window.CLASSE && window.PASS, null, { timeout: 15000 }); await attendre(800);
  const r = await p.evaluate(async () => { const r0 = await CLASSE.retires(); await CLASSE.retirerEleve("a"); return { r0, r1: await CLASSE.retires() }; });
  vrai(r.r0.length === 0 && r.r1.length === 1 && r.r1[0].c === "41000" && r.r1[0].k === "AAAAAA", "Élève retiré : carte à désactiver " + JSON.stringify(r));
  await p.close();
});
test("Gestion de classe : effacer un groupe qui n'existe que par ses élèves (sans fiche de groupe)", async b => {
  const D = { el: { a: { p: "Alex", c: "41000", g: "2608PLC1" }, b: { p: "Léa", c: "41037", g: "2608PLC1" }, z: { p: "Zoé", c: "41074", g: "2606PLC1" } },
    val: {}, grp: { "2606PLC1": { t: 1 } } };
  const p = await page(b, { viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(d => { localStorage.etaitConnecte = "1"; localStorage.passeportGroupe = "2608PLC1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  /* 30 nov. : Administration → Gestion de classe (section du panneau, js/admin-sec-classe.js) : « Effacer ce groupe » sous Fin d'année, code du groupe à écrire */
  await p.goto(BASE + "index.html?e=1#classe=groupe");
  await p.waitForFunction(() => window.ADMIN_CLASSE && ADMIN_CLASSE.groupe === "2608PLC1" && document.querySelector('.cl [data-a="effacer"]'), null, { timeout: 20000 });
  await p.evaluate(() => document.querySelector('.cl [data-a="effacer"]').click()); await p.waitForSelector(".ad-tiroir.on #clEf");
  vrai(await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").disabled), "Effacer : actif avant d'écrire le code du groupe");
  await p.fill("#clEf", "2608plc1"); await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").click());
  await p.waitForFunction(() => !document.querySelector('.cl-seg [data-g="2608PLC1"]'), null, { timeout: 6000 }).catch(() => {});
  const r = await p.evaluate(async () => ({ gr: (await CLASSE.groupes()).map(x => x.g), seg: [...document.querySelectorAll(".cl-seg [data-g]")].map(x => x.dataset.g), toast: (document.querySelector(".cl-toast") || {}).textContent || "" }));
  vrai(!r.gr.includes("2608PLC1") && !r.seg.includes("2608PLC1"), "Le groupe 2608PLC1 n'a pas été effacé : " + JSON.stringify(r));
  vrai(r.gr.includes("2606PLC1"), "Un autre groupe a été effacé : " + JSON.stringify(r));
  vrai(/effacé/.test(r.toast) && !/Impossible/.test(r.toast), "Message : " + r.toast);
});
test("Gestion de classe : module de données CLASSE (groupes, élèves, équipes, locaux, effacer), même stockage que le registre", async b => {
  const D = { el: { a: { p: "Alex", c: "41000", k: "AAAAAA", g: "2608PLC1", t: 1, eq: 2, cfa: { at1: 4 } } }, val: {}, grp: { "2608PLC1": { t: 1, at: "at0" } }, vus: {}, mv: {} };
  const p = await page(b, { serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(d => { if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.goto(BASE + "passeport.html"); await p.waitForFunction(() => window.CLASSE && window.PASS, null, { timeout: 15000 }); await attendre(800);
  const r = await p.evaluate(async () => {
    const c = await CLASSE.creerGroupe(' 2611<PLC1> '), aj = await CLASSE.ajouterEleves("2611PLC1", "Zoé Tremblay\nx\nMarc B.");
    const L = await CLASSE.eleves("2611PLC1"), memeCopie = PASS.D === CLASSE._.D;
    await CLASSE.placerEquipes("2608PLC1", { a: 0 }); await CLASSE.reglerLocaux("2608PLC1", ["at1", "at2"]);
    const S = JSON.parse(localStorage.passeportOutils), G = await CLASSE.groupes();
    const ef = await CLASSE.effacerGroupe("2611PLC1"), S2 = JSON.parse(localStorage.passeportOutils);
    return { c, aj, L, memeCopie, a: S.el.a, g: S.grp["2608PLC1"], G, ef, efface: S2.grp["2611PLC1"], restes: Object.values(S2.el).filter(e => e.g === "2611PLC1" && !e.x).length };
  });
  vrai(r.c.ok && r.c.g === "2611PLC1", "Création du groupe : " + JSON.stringify(r.c));
  vrai(r.aj.ids.length === 2 && r.L.map(e => e.p).join() === "Marc B.,Zoé" && r.L.every(e => /^\d{5}$/.test(e.c) && /^[A-Z0-9]{6}$/.test(e.k)), "Ajout des élèves (prénom seulement, code, clé) : " + JSON.stringify(r.L));
  vrai(r.memeCopie, "Le registre de la page et CLASSE ne sont pas la même copie");
  vrai(!("eq" in r.a) && !r.a.cfa && JSON.stringify(r.g.ats) === '["at1","at2"]' && !("at" in r.g), "Équipe ou locaux mal enregistrés : " + JSON.stringify([r.a, r.g]));
  vrai(r.G.some(x => x.g === "2608PLC1" && x.nb === 1 && x.prog === "plomberie" && x.locaux.length === 2), "groupes() : " + JSON.stringify(r.G));
  vrai(r.ef.ok && r.efface.x && !r.restes, "Effacer le groupe : " + JSON.stringify(r.ef));
  /* 30 nov. : code du groupe corrigé, sans fusion (nouveau code libre) */
  const rn = await p.evaluate(async () => { const ap = await CLASSE.apercuRenommer("2608PLC1", " 2607plc1 "), r = await CLASSE.renommerGroupe("2608PLC1", "2607plc1"), S = JSON.parse(localStorage.passeportOutils);
    return { ap, r, a: S.el.a, g7: S.grp["2607PLC1"], g8: S.grp["2608PLC1"], G: (await CLASSE.groupes()).map(x => x.g), mauvais: await CLASSE.apercuRenommer("2607PLC1", "2607!") }; });
  vrai(rn.ap.ok && !rn.ap.fusion && rn.ap.nouveau === "2607PLC1" && rn.r.ok && rn.a.g === "2607PLC1" && JSON.stringify(rn.g7.ats) === '["at1","at2"]' && rn.g8.x && rn.g8.vers === "2607PLC1"
    && !rn.G.includes("2608PLC1") && rn.G.includes("2607PLC1") && !rn.mauvais.ok, "Renommer sans fusion : " + JSON.stringify(rn));
  vrai(!p.errs.length, p.errs.join(" | "));
});

/* 29 nov. (Jeremy : « je trouve juste ça bizarre comment Gestion d'atelier est fait », « c'est comme une autre page qui s'ouvre ») :
   vue d'ensemble du groupe + sections (js/atelier-sections.js, css/atelier-sections.css); fiche de l'élève en tiroir / feuille du bas */
/* 29 nov. (Jeremy : « pas de duplicata d'interface, tout passe par le panneau d'administration ») : la Gestion d'atelier ouverte seule (sections Élèves /
   Formations / Coffres / Groupe, test « navigation par sections » retiré avec elle) mène l'administrateur à Administration → Gestion de classe (bon onglet),
   le chef de groupe à la Gestion de classe limitée; coffres.html?gestion=1&admin=1 → Gestion de classe › Coffre; l'élève (coffres.html?c=) ne change pas. */
test("Anciennes adresses → Gestion de classe : Gestion d'atelier seule, Coffres en mode gestion (administrateur, chef de groupe); élève inchangé", async b => {
  const essai = async (id, url, attendu) => { const p = await page(b, { serviceWorkers: "block" }, id);
    await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; });
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => localStorage.accesCopie, null, { timeout: 15000 });
    if (id === "chef.essai") await p.evaluate(() => { const C = JSON.parse(localStorage.accesCopie); C.comptes["chef.essai"] = { nom: "Chef Essai", chef: true, pub: {} }; localStorage.accesCopie = JSON.stringify(C); });
    await p.goto(BASE + url).catch(() => {}); await attendre(1500);
    const u = p.url(); await p.context().close(); vrai(attendu.test(u), id + " : " + url + " → " + u); };
  await essai("jeremy.raymond", "outils-atelier.html#coffres", /index\.html(#classe=coffre)?$/);
  await essai("jeremy.raymond", "outils-atelier.html#eleve-a", /index\.html(#classe=dossiers=a)?$/);
  await essai("jeremy.raymond", "coffres.html?gestion=1&admin=1&ong=valider", /index\.html(#classe=coffre=valider)?$/);
  /* 30 nov. : la Gestion de classe est une section du panneau (js/admin-sec-classe.js) : outils-atelier.html?gestion=1 seule redirige aussi;
     chef de groupe → index.html#classe (la même section, limitée, ouverte seule) */
  await essai("jeremy.raymond", "outils-atelier.html?gestion=1#coffre", /index\.html(#classe=coffre)?$/);
  await essai("chef.essai", "outils-atelier.html#formations", /index\.html(#classe=formations)?$/);
  await essai("chef.essai", "coffres.html?gestion=1&admin=1", /index\.html(#classe=coffre)?$/);
  await essai("jeremy.raymond", "coffres.html?c=c1", /coffres\.html\?c=c1$/);
  /* chef de groupe : la section Gestion de classe limitée (sans Dossiers, Horaire ni cartes), sans panneau d'administration, sans cadre */
  const C = comptesEssai(); C.comptes["chef.essai"] = { nom: "Chef Essai", chef: true, prog: ["Plomberie et chauffage"], pub: C.comptes["jeremy.raymond"].pub };
  const p = await page(b, { serviceWorkers: "block", viewport: { width: 1280, height: 800 } }, "chef.essai");
  await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => r.fulfill({ body: /lire|liste/.test(r.request().url()) ? "[]" : "true", contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = JSON.stringify({ el: { a: { p: "Kaleb", c: "41000", k: "K7Q9X2", g: "2608PLCA1", eq: 1 } }, val: {}, grp: { "2608PLCA1": { t: 1 } } }); });
  await p.goto(BASE + "confidentialite.html"); await attendre(200);
  await p.evaluate(async () => { const k = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])).privateKey;
    await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "chef.essai", priv: k }, "session"); t.oncomplete = ok; }; }); });
  await p.goto(BASE + "index.html#classe=coffre"); await p.waitForFunction(() => document.querySelector(".cl-seul .cl.cl-lim .cl-ong .on"), null, { timeout: 25000 }); await attendre(800);
  const e = await p.evaluate(() => ({ ong: [...document.querySelectorAll(".cl-seul .cl-ong [data-o]")].map(x => x.textContent).join(","), panneau: !!document.querySelector("#accesBox.gestion"), cadre: document.querySelectorAll(".cl-seul iframe").length,
    cartes: !!document.querySelector('.cl-seul [data-a="cartes"]'), on: (document.querySelector(".cl-seul .cl-ong .on") || {}).textContent }));
  vrai(e.ong === "Groupe,Formations,Coffre" && !e.panneau && !e.cadre && !e.cartes && e.on === "Coffre", "Chef de groupe : Gestion de classe limitée " + JSON.stringify(e));
  vrai(!p.errs.length, "Chef de groupe : " + p.errs.join(" | "));
});
test("Gestion d'atelier : retirée du menu principal, gardée dans le menu du compte (chef de groupe)", async b => {
  for (const [id, v, attendu] of [["michel.beauchesne", true, true], ["michel.beauchesne", false, false], ["jeremy.raymond", true, false]]) {
    const p = await page(b, { viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }, id);
    await p.context().addInitScript(([id, v]) => { localStorage.etaitConnecte = "1"; localStorage.gaVisible = JSON.stringify({ id, v, t: Date.now() }); }, [id, v]);
    await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(id => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id, priv: null }, "session"); t.oncomplete = ok; }; }), id);
    await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && document.getElementById("mpRail"), null, { timeout: 20000 }); await attendre(800);
    const r = await p.evaluate(() => ({ rail: [...document.querySelectorAll('#mpRail [data-mc="outils"],#mpRail [data-nav="outils"]')].length,
      vis: [...document.querySelectorAll('[data-nav="outils"],[data-pied="outils"],a[href="outils-atelier.html"]')].filter(a => a.offsetParent).length }));
    vrai(!r.rail && !r.vis, `${id} : Gestion d'atelier encore dans le menu principal ${JSON.stringify(r)}`);
    await p.click("#compteBtn"); await attendre(400);
    const m = await p.evaluate(() => !!document.querySelector('#accesMenu:not([hidden]) :is([data-a="atelier"],[data-a="groupes"])'));   /* 3 déc. : « Mes groupes » pour les enseignants, Gestion d'atelier pour les chefs */
    vrai(m === attendu, `${id} (${v ? "groupe partagé ou chef" : "sans groupe"}) : entrée « Gestion d'atelier » du menu du compte ${m ? "présente" : "absente"}`);
    vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  }
});

/* 29 nov. (capture de Jeremy : pastille des filtres plus courte que « DEP 5333 · Plomberie », bout droit détaché) */
test("Bibliothèque : la pastille des filtres suit la largeur du bouton quand la police ou la taille change", async b => {
  /* 29 nov. 13 h 25 : 2e capture de Jeremy (Edge, zoom 125 %) : barre trop courte → on teste avec un écran à 1,25 */
  const p = await page(b, { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25, serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "Jeremy Raymond"; localStorage.removeItem("filtreProg"); });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => document.querySelectorAll("#filtres [data-seg]").length > 2, null, { timeout: 15000 });
  await p.waitForFunction(() => { const x = document.querySelectorAll("#filtres [data-seg]")[2]; return x && x.offsetWidth > 0; }, null, { timeout: 15000 });
  await (await p.$$("#filtres [data-seg]"))[2].click(); await attendre(900);
  await p.addStyleTag({ content: "#filtres [data-seg]{font-size:19px!important;letter-spacing:.04em}" }); await attendre(900);
  const r = await p.evaluate(() => { const s = document.querySelector("#filtres .mc-sp"), bt = document.querySelector("#filtres .sur"), a = s.getBoundingClientRect(), q = bt.getBoundingClientRect(), f = getComputedStyle(s, "::after"), w = parseFloat(getComputedStyle(s).getPropertyValue("--pl-d")) + parseFloat(getComputedStyle(s).getPropertyValue("--pl-h"));
    const br = s.querySelector("b").getBoundingClientRect(), fin = br.right - q.left, attendu = q.width - parseFloat(getComputedStyle(s).getPropertyValue("--pl-h")) / 2;
    return { g: Math.round(a.left - q.left), w: Math.round(w), bw: Math.round(q.width), fin: Math.round(fin), attendu: Math.round(attendu) }; });
  vrai(Math.abs(r.fin - r.attendu) <= 2, "Barre de la pastille trop courte (écran 1,25) : " + JSON.stringify(r));
  vrai(Math.abs(r.g) <= 1 && Math.abs(r.w - r.bw) <= 1, "Pastille décalée : " + JSON.stringify(r));
});

/* 29 nov. (Jeremy : « déduire à qui envoyer les notifications des commandes et des absences avec l'horaire ») : réglage serveur dans Administration → Site */
test("Administration : Horaire, avis au prof selon l'horaire (réglage serveur, date de l'horaire, refus et SQL absent)", async b => {   /* 30 nov. : déménagé de Site à Horaire */
  const ouvrir = async (rep) => { const ad = await pageAdmin(b), appels = [];
    await ad.evaluate(() => localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-essai")));
    await ad.route(/supabase\.co\/rest\/v1\/rpc\/horaire_avis_(etat|regler)/, r => { const f = r.request().url().match(/horaire_avis_(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); appels.push([f, a]);
      const x = rep(f, a); r.fulfill({ status: x[0], body: JSON.stringify(x[1]), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    await ad.onglet("horaire"); await attendre(1500); ad.appels = appels; return ad; };
  let ok = true;
  const ad = await ouvrir(f => f === "etat" ? [200, { actif: true, maj: "2026-11-29", n: 194 }] : [200, ok]);
  const etat = async () => ad.evaluate(() => ({ on: !!document.querySelector('[data-a="ha1"].prim'), off: !!document.querySelector('[data-a="ha0"].prim'), t: (document.querySelector("#haTxt") || {}).textContent || "" }));
  let e = await etat();
  vrai(e.on && !e.off && /29 novembre 2026 \(194 cours\)/.test(e.t), "Avis selon l'horaire : état ou date absents " + JSON.stringify(e));
  vrai(ad.appels.some(([f, a]) => f === "etat" && a.p_ens === "jeremy.raymond" && a.p_jeton === "jeton-essai"), "Avis selon l'horaire : l'état n'est pas demandé avec la clé d'approbation");
  await ad.click('[data-a="ha0"]'); await attendre(600); e = await etat();
  vrai(e.off && !e.on && ad.appels.some(([f, a]) => f === "regler" && a.p_actif === false && a.p_jeton === "jeton-essai"), "Avis selon l'horaire : Désactivé pas envoyé au serveur " + JSON.stringify(e));
  ok = false; await ad.click('[data-a="ha1"]'); await attendre(600); e = await etat();
  vrai(e.off && /Pas enregistré/.test(e.t), "Avis selon l'horaire : un refus du serveur n'est pas montré " + JSON.stringify(e));
  vrai(!ad.errs.length, ad.errs.join(" | ")); await ad.context().close();
  const ad2 = await ouvrir(() => [404, { message: "absent" }]);
  const t2 = await ad2.evaluate(() => ({ t: document.querySelector("#haTxt").textContent, dis: [...document.querySelectorAll('[data-a="ha1"],[data-a="ha0"]')].every(x => x.disabled) }));
  vrai(/Pas encore installé/.test(t2.t) && t2.dis, "Avis selon l'horaire : SQL absent mal signalé " + JSON.stringify(t2));
  vrai(!ad2.errs.length, ad2.errs.join(" | ")); await ad2.context().close();
});

/* 29 nov. (Jeremy : « les originaux des livres sont perdus », « un one package deal », « tout, tout, tout », « ne mets pas de données »,
   « ne pas laisser une faille pour déchiffrer ») : Administration → Livres → « Télécharger tout (sauvegarde complète) » + « Original » par livre.
   Compte admin d'essai avec une vraie clé, livre / PDF / horaire / coffre d'essai chiffrés; faux arbre GitHub (point d'injection : la route). */
test("Administration : télécharger les originaux des livres (sauvegarde complète, aucune clé ni donnée d'élève)", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), zlib = require("zlib"), nc = require("crypto"), fs = require("fs"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse-orig-7Q"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(jwk.d, "base64url")));
  const ID = "essai.orig", C = comptesEssai();
  C.comptes[ID] = { nom: "Essai original", admin: true, pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  const cible = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const env = async brut => { const eph = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
    const i2 = nc.randomBytes(12), c2 = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: i2 }, k, brut)); return "E" + B(Buffer.concat([new Uint8Array(await sub.exportKey("raw", eph.publicKey)), i2, c2])); };
  const gcm = (cle, donnees) => { const i3 = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", cle, i3); return Buffer.concat([i3, ci.update(donnees), ci.final(), ci.getAuthTag()]); };
  /* livre d'essai (même format que outils/chiffrer.py) */
  const F = "livre-essai-orig", HTML = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Original</title></head><body><div class="page mp">Page un é à</div><div class="page mp">Deux <img src="../img/absente.png"></div></body></html>';
  const kL = nc.randomBytes(32), kP = nc.randomBytes(32), kH = nc.randomBytes(32), brut = nc.randomBytes(64);
  C.livres[F] = { cles: { [ID]: await env(kL) } };
  const LIV = gcm(kL, zlib.gzipSync(Buffer.from(HTML))), PDF = Buffer.from("%PDF-1.4\n% essai original\n%%EOF\n"), PDFC = gcm(kP, PDF);
  const H = { maj: "2026-11-29", groupes: { "2608PLC1": { nom: "DEP 1" } }, horaire: { "2608PLC1": [{ d: "2026-11-30", de: "08:30", a: "11:50", module: "Soudage essai" }] } };
  const HP = { v: 1, cles: { [ID]: await env(kH) }, d: B(gcm(kH, zlib.gzipSync(Buffer.from(JSON.stringify(H))))) };
  /* coffre du compte : quiz, réglages (avec des secrets qui ne doivent PAS sortir), coffres d'outils (avec un élève qui ne doit PAS sortir) */
  const ELEVE = "Quenouillette", CODE = "97531", GH = "ghp_SECRETESSAIoriginal123", MJ = "jeton-magasin-secret-essai";
  const QZ = { id: "q777", titre: "Quiz essai sauvegarde", sujet: "Essai", maj: 5, qs: [{ q: "Combien ?", ch: ["1", "2"], bon: 1, s: 20 }] };
  const paquets = { quiz: { t: 10, v: { quizMaison: JSON.stringify([QZ]), quizReglages: "{}" } },
    biblio: { t: 10, v: { favs: JSON.stringify(["communiquer"]), ghJeton: JSON.stringify(GH), ["magJeton|" + ID]: JSON.stringify(MJ), signalements: JSON.stringify([{ t: ELEVE }]) } },
    coffres: { t: 10, v: { coffresAtelier: JSON.stringify({ cf: { c1: { nom: "Coffre 1", at: "A", liste: [{ n: "Clé à tuyau" }], af: { e: ELEVE } } }, at: { a1: { eleve: ELEVE, code: CODE } }, ev: {}, vus: {}, part: {}, reg: {} }) } } };
  const hex = s => nc.createHash("sha256").update(s).digest("hex"), envC = await env(brut), ROWS = {};
  for (const so in paquets) ROWS[hex("metier+|" + ID + "|" + so + "|0")] = { env: envC, data: B(gcm(brut.subarray(0, 32), zlib.gzipSync(Buffer.from(JSON.stringify(paquets[so]))))) };
  const ARBRE = { truncated: false, tree: [{ path: "index.html", type: "blob", size: 9000 }, { path: "comptes.json", type: "blob", size: 900 }, { path: "format/livre-mp.css", type: "blob", size: 900 },
    { path: "plans/dossier-1.png", type: "blob", size: 900 }, { path: "quiz-livres.js", type: "blob", size: 900 }, { path: "plans", type: "tree" }, { path: "absent/rien.txt", type: "blob", size: 10 }] };
  const ouvrir = async (w, h, clair) => {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 500, isMobile: w < 500, acceptDownloads: true }, "");
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase|github/i.test(m.text())) p.errs.push(m.text()); });
    p.reseau = [];
    p.on("request", r => p.reseau.push([r.method(), r.url().split("?")[0], r.postData() || ""]));
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.route(new RegExp("livres/" + F + "\\.chiffre"), r => r.fulfill({ body: LIV, contentType: "application/octet-stream" }));
    await p.route(/pdf\/cles\.json/, async r => r.fulfill({ body: JSON.stringify({ [F]: { [ID]: await env(kP) } }), contentType: "application/json" }));
    await p.route(new RegExp("pdf/" + F + "\\.chiffre"), r => r.fulfill({ body: PDFC, contentType: "application/octet-stream" }));
    await p.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(HP), contentType: "application/json" }));
    await p.route(/api\.github\.com\/repos\/cfppaplc\/bibliotheque\/git\/trees/, r => r.fulfill({ body: JSON.stringify(ARBRE), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }));
    await p.route(/supabase\.co\/rest\/v1\/rpc\/coffre_(lire|ecrire)/, r => { const a = JSON.parse(r.request().postData() || "{}"), row = /lire/.test(r.request().url()) && ROWS[a.p_id];
      r.fulfill({ body: /ecrire/.test(r.request().url()) ? "true" : JSON.stringify(row ? [row] : []), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    await p.evaluate(id => ACCES.connexion(id, "motdepasse-orig-7Q"), ID); await p.waitForFunction(id => ACCES.session && ACCES.session.id === id && ACCES.session.admin, ID, { timeout: 15000 });
    await p.waitForEvent("load", { timeout: 8000 }).catch(() => {});   /* le coffre du compte arrive : la bibliothèque se recharge une fois (index.html, recharger) */
    await p.waitForFunction(id => window.ACCES && ACCES.estPret && ACCES.session && ACCES.session.id === id, ID, { timeout: 15000 }); await attendre(1500);
    await p.evaluate(f => { LIVRES.push({ titre: "Livre essai original", fichier: f, categorie: "Essai", version: "7", couleurs: ["#333", "#555"], pages: 2 }); document.body.classList.toggle("clair", false); }, F);
    await p.evaluate(c => document.body.classList.toggle("clair", c), !!clair); await attendre(400);
    await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => { const g = document.querySelector("button[data-a=gerer]"); if (g) g.click(); else throw new Error("pas de bouton Administration : " + document.body.innerText.slice(0, 200)); });
    await p.waitForFunction(() => window.ADMIN_SEC_LIVRES && window.ACCES_ADMIN && document.querySelector(".acces-onglets"), null, { timeout: 20000 }); await attendre(800);
    await p.evaluate(() => ACCES_ADMIN.aller("livvue")); try { await p.waitForSelector("#slSvGo", { timeout: 10000 }); } catch(e){ throw new Error("Pas de carte : " + JSON.stringify(await p.evaluate(() => ({ s: !!ACCES.session, ad: ACCES.session && ACCES.session.admin, o: typeof ACCES.original, m: typeof ADMIN_SEC_LIVRES, v: !!document.getElementById("gLivVue"), t: (document.getElementById("gLivVue")||{}).textContent }))) + p.errs.join("|")); } await attendre(800);
    return p; };
  const p = await ouvrir(1440, 900, true);
  await p.waitForFunction(() => /environ|inconnue/.test((document.getElementById("slEst") || {}).textContent || ""), null, { timeout: 15000 }).catch(() => {});
  const est = await p.evaluate(() => (document.getElementById("slEst") || {}).textContent || "(carte absente) " + document.querySelector('.acces-pane:not([hidden])').innerText.slice(0, 300));
  vrai(/Taille estimée : environ/.test(est), "Taille estimée absente : " + est);
  { const gl = await p.evaluate(() => Object.keys(window).filter(k => /original|dechiffr|zip/i.test(k)).concat(Object.keys(ADMIN_SEC_LIVRES).filter(k => !["vue", "choisirVedette", "liste"].includes(k)))); vrai(!gl.length, "Une fonction globale permet de déchiffrer sans la garde : " + gl.join(",")); }
  await p.click("#slSvGo"); await attendre(200);
  vrai(await p.evaluate(() => document.getElementById("slSvAv").classList.contains("on") && /lancer/.test(document.getElementById("slSvGo").textContent)), "Pas d'avertissement avant de lancer");
  fs.mkdirSync("/tmp/originaux", { recursive: true });
  p.reseau = [];
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 90000 }), p.click("#slSvGo")]);
  vrai(/^metierplus-originaux-\d{4}-\d{2}-\d{2}\.zip$/.test(dl.suggestedFilename()), "Nom du .zip : " + dl.suggestedFilename());
  const zp = "/tmp/originaux/essai.zip"; await dl.saveAs(zp); await attendre(400);
  await p.screenshot({ path: "/tmp/originaux/livres-admin.png" });
  const fin = await p.evaluate(() => (document.getElementById("slSvE") || {}).textContent || "(absent)");
  vrai(/Terminé/.test(fin), "Fin de la sauvegarde pas affichée : " + fin);
  const py = require("child_process").execFileSync("python3", ["-I", "-c", `
import zipfile, json, sys
z = zipfile.ZipFile(sys.argv[1]); bad = z.testzip(); n = z.namelist()
out = {"bad": bad, "noms": n, "tout": ""}
g = lambda k: z.read(k).decode("utf-8", "replace") if k in n else None
out["livre"] = g("originaux/livres/${F}.html"); out["lis"] = g("LISEZMOI.txt"); out["hor"] = g("originaux/horaire/groupes.json")
out["pdf"] = z.read("originaux/pdf/${F}.pdf").decode("latin-1") if "originaux/pdf/${F}.pdf" in n else None
out["quiz"] = [g(k) for k in n if k.startswith("originaux/quiz/") and k.endswith(".quiz.json")]
out["tout"] = "".join(z.read(k).decode("latin-1") for k in n)
print(json.dumps(out))`, zp], { maxBuffer: 512 << 20 }).toString();
  const Z = JSON.parse(py);
  vrai(Z.bad === null, "Le .zip est abîmé (CRC) : " + Z.bad);
  vrai(Z.livre === HTML, "Livre d'essai : l'original déchiffré n'est pas identique");
  vrai(Z.lis && /aucune donnée d'élève/.test(Z.lis) && /chiffrer\.py/.test(Z.lis) && /Livre essai original/.test(Z.lis) && /CONTENU/.test(Z.lis) && /GitHub Pages/.test(Z.lis), "LISEZMOI.txt absent ou incomplet");
  vrai(Z.hor && JSON.parse(Z.hor).horaire["2608PLC1"][0].module === "Soudage essai", "Horaire pas déchiffré dans le .zip");
  vrai(Z.pdf === PDF.toString("latin1"), "PDF d'essai pas déchiffré dans le .zip");
  vrai(Z.quiz.some(t => { const o = JSON.parse(t); return o.type === "quiz-pavillon" && o.quiz && o.quiz.titre === QZ.titre; }) && Z.quiz.some(t => JSON.parse(t).type === "quiz-pavillon-lot"), "Quiz d'essai du coffre absent de originaux/quiz/");
  vrai(["site/index.html", "site/comptes.json", "site/plans/dossier-1.png", "site/format/livre-mp.css", "originaux/format/livre-mp.css", "originaux/compte/biblio.json", "originaux/compte/coffres-outils.json"].every(k => Z.noms.includes(k)), "Parties manquantes : " + Z.noms.filter(k => !/^originaux\/livres/.test(k)).join(","));
  vrai(/absent\/rien\.txt/.test(Z.lis), "Fichier du site introuvable : pas signalé dans LISEZMOI");
  /* balayage : aucune clé, aucun jeton, aucun mot de passe, aucune donnée d'élève */
  const secrets = { "mot de passe": "motdepasse-orig-7Q", "clé privée": jwk.d, "clé du livre": B(kL), "clé du livre (hex)": kL.toString("hex"), "clé du PDF": B(kP), "clé de l'horaire": B(kH), "clé du coffre": B(brut),
    "jeton GitHub": GH, "jeton du magasin": MJ, "prénom d'élève": ELEVE, "numéro d'élève": CODE };
  const fuites = Object.keys(secrets).filter(k => Z.tout.includes(secrets[k]));
  vrai(!fuites.length, "Le .zip contient : " + fuites.join(", "));
  /* rien du contenu déchiffré ne sort; aucune écriture vers un autre site que ceux déjà utilisés par la page */
  const sorties = p.reseau.filter(([m, u, d]) => ["Page un", "essai original", "Soudage essai", QZ.titre].some(x => d.includes(x)) || (m !== "GET" && !/^http:\/\/localhost|supabase\.co\/rest\/v1\/rpc\/(coffre_|boite_|journal_|stats_)/.test(u)));
  vrai(!sorties.length, "Envoi au réseau pendant la sauvegarde : " + sorties.map(x => x[0] + " " + x[1]).join(" | "));
  vrai(p.reseau.filter(([m, u]) => /api\.github\.com/.test(u)).every(([m]) => m === "GET"), "GitHub : autre chose qu'une lecture");
  vrai(await p.evaluate(async () => !(await caches.keys()).length || !(await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).some(r => /\.html$/.test(r.url) && /livre-essai-orig/.test(r.url))))).some(Boolean)), "Un original est mis en cache");
  /* le quiz exporté se réimporte dans quiz.html */
  const qf = "/tmp/originaux/quiz-essai.quiz.json"; fs.writeFileSync(qf, Z.quiz.find(t => JSON.parse(t).type === "quiz-pavillon"));
  const q = await p.context().newPage(); await q.goto(BASE + "quiz.html"); await attendre(1500);
  await q.setInputFiles("#fImport", qf); await attendre(800);
  vrai(await q.evaluate(t => JSON.parse(localStorage.getItem("quizMaison") || "[]").some(x => x.titre === t), QZ.titre), "Le quiz exporté ne se réimporte pas dans quiz.html"); await q.close();
  /* bouton « Original » d'un livre : un seul .html identique */
  await p.evaluate(() => ACCES_ADMIN.aller("livres")); await p.waitForSelector('[data-orig="' + F + '"]', { timeout: 8000 });
  const [d2] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.click('[data-orig="' + F + '"]')]);
  const hp = "/tmp/originaux/original.html"; await d2.saveAs(hp);
  vrai(d2.suggestedFilename() === F + ".html" && fs.readFileSync(hp, "utf8") === HTML, "Bouton « Original » : fichier pas identique (" + d2.suggestedFilename() + ")");
  vrai(!p.errs.length, p.errs.join(" | ")); await p.context().close();
  /* cellulaire foncé : une colonne, boutons d'au moins 44 px; un compte non admin ne voit rien */
  const m = await ouvrir(390, 844, false);
  const g = await m.evaluate(() => { const b = document.getElementById("slSvGo").getBoundingClientRect(), c = document.querySelector(".sl-sv").getBoundingClientRect(); return { h: b.height, dep: c.right > innerWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1 }; });
  vrai(g.h >= 44 && !g.dep, "Cellulaire : bouton trop petit ou carte qui déborde " + JSON.stringify(g));
  await m.evaluate(() => document.querySelector(".sl-sv").scrollIntoView({ block: "center" })); await attendre(300);
  await m.screenshot({ path: "/tmp/originaux/livres-admin-cellulaire.png" });
  vrai(!m.errs.length, m.errs.join(" | ")); await m.context().close();
});

/* 29 nov. (Jeremy : « il y a comme un double menu : celui du profil et les 3 petits points, tant sur mobile que sur le site. Rassemble ça. ») :
   une seule porte d'entrée (l'avatar), mêmes entrées regroupées, feuille du bas au cellulaire, même menu sur les autres pages */
test("Un seul menu (profil) : ordinateur et cellulaire, enseignant/admin/élève/visiteur", async b => {
  const ATT = { admin: [["gerer", "prefs", "changer", "sortir", "theme", "leger", "neuf", "aide", "confid"], ["atelier", "connexion"]],
    enseignant: [["prefs", "changer", "sortir", "theme", "neuf", "aide", "confid"], ["gerer", "connexion"]],
    eleve: [["sortir", "theme", "neuf", "aide", "confid"], ["gerer", "horaire", "ajout", "nav:accueil", "nav:tableau", "connexion", "atelier"]],
    visiteur: [["connexion", "theme", "leger", "neuf", "aide", "confid"], ["sortir", "prefs", "gerer", "nav:accueil"]] };
  for (const [qui, id] of [["admin", "jeremy.raymond"], ["enseignant", "michel.beauchesne"], ["eleve", "2608egi1"], ["visiteur", ""]]) for (const mob of [false, true]) {
    const tag = qui + (mob ? " (cellulaire)" : " (ordinateur)");
    const p = await page(b, Object.assign({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 720 }, serviceWorkers: "block" }, mob ? { hasTouch: true, isMobile: true } : {}), id);
    if (id && qui !== "eleve") await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; });
    await p.goto(BASE + "index.html"); await attendre(300);
    if (id) { await p.evaluate(id => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id, priv: null }, "session"); t.oncomplete = ok; }; }), id); await p.reload(); }
    await p.waitForFunction(() => window.ACCES && window.mpMenu && document.getElementById("compteBtn").textContent.trim(), null, { timeout: 20000 }); await attendre(1200);
    const portes = () => p.evaluate(() => [...document.querySelectorAll('#compteBtn, .mc-av, #mpRail [data-mc="plus"], .mp-plus, #mcPlus')].filter(x => x.offsetParent && x.getBoundingClientRect().width > 0).map(x => x.id || x.className));
    let v = await portes(); vrai(v.length === 1, tag + " : " + v.length + " déclencheurs de menu visibles " + JSON.stringify(v));
    if (mob) await p.tap("#compteBtn"); else await p.click("#compteBtn"); await attendre(500);
    const e = await p.evaluate(() => { const m = document.getElementById("accesMenu"), r = m.getBoundingClientRect();
      const L = [...m.querySelectorAll("[data-a],[data-m]")].filter(x => x.offsetParent);
      return { vu: !m.hidden && getComputedStyle(m).display !== "none", feuille: m.classList.contains("mc-feuille"), k: L.map(x => x.dataset.m && x.dataset.m.startsWith("a:") ? x.dataset.m.slice(2) : x.dataset.a || x.dataset.m),
        sansIco: L.filter(x => !x.querySelector("svg")).map(x => x.textContent.trim()), t: L.map(x => x.textContent.trim()), petit: L.filter(x => x.getBoundingClientRect().height < 44).map(x => x.textContent.trim()),
        dep: r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < 0 || m.scrollWidth > m.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, h: Math.round(r.height), sh: m.scrollHeight > m.clientHeight + 1 }; });
    vrai(e.vu, tag + " : le menu ne s'ouvre pas");
    vrai(!mob || !e.sansIco.length, tag + " : entrées sans icône " + JSON.stringify(e.sansIco));   /* 4 déc. : « Face ID et empreinte » avait un carré orange */
    vrai(e.feuille === mob, tag + " : " + (mob ? "pas en feuille du bas" : "en feuille du bas à l'ordinateur"));
    const [oui, non] = ATT[qui], av = oui.concat(mob && (qui === "admin" || qui === "enseignant") ? ["nav:accueil", "nav:tableau"] : []);
    const manque = av.filter(k => !e.k.includes(k)), trop = non.filter(k => e.k.includes(k));
    vrai(!manque.length && !trop.length, tag + " : entrées manquantes " + JSON.stringify(manque) + ", en trop " + JSON.stringify(trop) + " (" + e.k.join(", ") + ")");
    const dbl = e.t.filter((x, i) => e.t.indexOf(x) !== i); vrai(!dbl.length, tag + " : entrées en double " + JSON.stringify(dbl));
    vrai(!e.petit.length, tag + " : boutons de moins de 44 px " + JSON.stringify(e.petit));
    vrai(!e.dep && !e.sh, tag + " : le menu déborde de l'écran " + JSON.stringify({ h: e.h, defile: e.sh }));
    if (mob && qui === "admin") { await p.goBack(); await attendre(450);
      vrai(await p.evaluate(() => document.getElementById("accesMenu").hidden && /index\.html$/.test(location.pathname)), tag + " : le bouton Retour ne ferme pas la feuille (ou quitte la page)"); }
    else { const n0 = await p.evaluate(() => history.length); await p.keyboard.press("Escape"); await attendre(400); vrai(await p.evaluate(() => document.getElementById("accesMenu").hidden), tag + " : Échap ne ferme pas le menu");
      if (mob) vrai(await p.evaluate(() => !(history.state && history.state.mpMenu)), tag + " : l'entrée « menu ouvert » reste dans l'historique après Échap"); }
    /* autre page de la coquille (enseignant) : même menu, mêmes entrées; une entrée du compte s'ouvre à la bibliothèque */
    if (qui === "admin" || qui === "enseignant") {
      await p.goto(BASE + "labo.html"); await p.waitForFunction(() => window.mpMenu && document.querySelector(".mc-av"), null, { timeout: 15000 }); await attendre(800);
      v = await portes(); vrai(v.length === 1, tag + " (Labo) : " + v.length + " déclencheurs de menu visibles " + JSON.stringify(v));
      if (mob) await p.tap(".mc-av"); else await p.click(".mc-av"); await attendre(500);
      const k2 = await p.evaluate(() => { const m = document.getElementById("accesMenu"); return !m.hidden ? [...m.querySelectorAll("[data-m]")].map(x => x.dataset.m.replace(/^a:/, "")) : null; });
      vrai(k2 && av.every(k => k2.includes(k)), tag + " (Labo) : menu différent de la bibliothèque " + JSON.stringify(k2));
      if (qui === "admin" && !mob) { await p.click('#accesMenu [data-m="a:gerer"]'); await p.waitForURL(/index\.html|\/$/, { timeout: 10000 });
        await p.waitForSelector("#accesBox.gestion", { timeout: 15000 }).catch(() => {}); vrai(await p.evaluate(() => !!document.querySelector("#accesOv:not([hidden]) #accesBox.gestion")), tag + " : « Administration » du menu du Labo n'ouvre pas l'Administration"); }
    }
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
  /* bogue trouvé en cours de route : au cellulaire, le retour arrière qui retire la feuille annulait le départ vers Gestion d'atelier (chef de groupe) */
  const c = await page(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }, "michel.beauchesne");
  await c.context().addInitScript(() => { localStorage.etaitConnecte = "1"; localStorage.gaVisible = JSON.stringify({ id: "michel.beauchesne", v: true, t: Date.now() }); });
  await c.goto(BASE + "index.html"); await attendre(300);
  await c.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "michel.beauchesne", priv: null }, "session"); t.oncomplete = ok; }; }));
  await c.reload(); await c.waitForFunction(() => window.ACCES && ACCES.session && window.mpMenu, null, { timeout: 20000 }); await attendre(1000);
  await c.tap("#compteBtn"); await attendre(500); await c.tap('#accesMenu [data-a="groupes"]');   /* 3 déc. : « Mes groupes » (panneau) remplace la page */
  await c.waitForSelector("#mgOv", { timeout: 8000 }).catch(() => {}); vrai(!!(await c.$("#mgOv")), "Cellulaire : « Mes groupes » du menu ne s'ouvre pas");
  vrai(!c.errs.length, c.errs.join(" | ")); await c.context().close();
});

/* 29 nov. (Jeremy : retirer les doublons de la barre du haut) : Quoi de neuf, thème et plein écran sont dans le menu de l'avatar seulement;
   le point « nouveau » de Quoi de neuf passe sur l'avatar et sur la tuile; le plein écran reste dans le lecteur / tableau blanc; l'ancienne barre ne change pas */
test("Barre du haut sans doublons : Quoi de neuf, thème et plein écran dans le menu, point « nouveau » sur l'avatar", async b => {
  const ext = () => ({ vus: [...document.querySelectorAll(".mc-neuf, .mc-theme, #themeBtn, #fsBtn")].filter(x => x.getClientRects().length && getComputedStyle(x).visibility !== "hidden").map(x => x.id || x.className),
    pt: getComputedStyle(document.querySelector("#compteBtn, .mc-av"), "::after").content !== "none" && !!document.querySelector("html.mc-neufPt") });
  for (const mob of [false, true]) for (const vu of ["2000-01-01", "2999-01-01"]) {
    const tag = (mob ? "cellulaire" : "TNI") + (vu < "2500" ? ", du neuf" : ", tout vu");
    const p = await page(b, Object.assign({ viewport: mob ? { width: 390, height: 844 } : { width: 1280, height: 720 }, serviceWorkers: "block" }, mob ? { hasTouch: true, isMobile: true } : {}), "jeremy.raymond");
    await p.context().addInitScript(v => { localStorage.etaitConnecte = "1"; localStorage.nouvVu = JSON.stringify(v); }, vu);
    await p.goto(BASE + "index.html"); await attendre(300);
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
    for (const u of ["index.html", "labo.html"]) {
      await p.goto(BASE + u); await p.waitForFunction(() => window.mpMenu && document.querySelector("html.mc") && (document.getElementById("compteBtn") || document.querySelector(".mc-av")), null, { timeout: 20000 }); await attendre(1500);
      const e = await p.evaluate(ext);
      vrai(!e.vus.length, `${tag}, ${u} : doublons encore dans la barre ${JSON.stringify(e.vus)}`);
      vrai(e.pt === vu < "2500", `${tag}, ${u} : point « nouveau » sur l'avatar ${e.pt ? "présent" : "absent"}`);
      if (mob) await p.tap("#compteBtn:not([hidden]), .mc-av"); else await p.click(u === "index.html" ? "#compteBtn" : ".mc-av"); await attendre(500);
      const m = await p.evaluate(() => { const M = document.getElementById("accesMenu"); return { k: [...M.querySelectorAll("[data-m]")].map(x => x.dataset.m), pt: !!M.querySelector('[data-m="neuf"] .mc-pt') }; });
      vrai(["theme", "neuf"].every(k => m.k.includes(k)) && (mob || m.k.includes("plein")), `${tag}, ${u} : thème, Quoi de neuf ou plein écran absents du menu ${JSON.stringify(m.k)}`);
      vrai(m.pt === vu < "2500", `${tag}, ${u} : point de la tuile Quoi de neuf ${m.pt ? "présent" : "absent"}`);
      await p.keyboard.press("Escape"); await attendre(300);
    }
    if (!mob && vu < "2500") {
      /* Quoi de neuf ouvert par le menu (bibliothèque) : le point disparaît de l'avatar */
      await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.mpMenu && document.querySelector("html.mc-neufPt"), null, { timeout: 20000 }); await attendre(800);
      await p.click("#compteBtn"); await attendre(400); await p.click('#accesMenu [data-m="neuf"]'); await attendre(600);
      vrai(await p.evaluate(() => !document.getElementById("qnOv").hidden && !document.documentElement.classList.contains("mc-neufPt")), "Quoi de neuf (menu) : fenêtre fermée ou point encore sur l'avatar");
      /* lecteur / tableau blanc : le bouton plein écran reste */
      await p.goto(BASE + "index.html"); await p.waitForFunction(() => typeof ouvrirTableauBlanc === "function", null, { timeout: 15000 }); await attendre(500);
      await p.evaluate(() => ouvrirTableauBlanc()); await p.waitForFunction(() => document.getElementById("reader")?.classList.contains("wbon"), null, { timeout: 15000 }); await attendre(500);
      vrai(await p.evaluate(() => { const f = document.getElementById("fsBtn"); return !!f && f.getClientRects().length > 0; }), "Tableau blanc : le bouton plein écran a disparu");
      /* ancienne barre (mpCoquille = "0") : inchangée, le petit bouton plein écran est là */
      await p.evaluate(() => { localStorage.mpCoquille = "0"; }); await p.goto(BASE + "labo.html"); await attendre(1500);
      vrai(await p.evaluate(() => !document.documentElement.classList.contains("mc") && !!document.getElementById("fsBtn") && document.getElementById("fsBtn").getClientRects().length > 0), "mpCoquille = 0 : le bouton plein écran de l'ancienne barre a disparu");
      await p.evaluate(() => { localStorage.removeItem("mpCoquille"); });
    }
    vrai(!p.errs.length, tag + " : " + p.errs.join(" | ")); await p.context().close();
  }
});

/* 29 nov. (Jeremy : chaque élève entre avec SA carte ou son numéro d'élève + un NIP de 4 chiffres; outils/carte-connexion.sql).
   Serveur simulé ici (mêmes règles que le SQL : 10 erreurs de suite = carte bloquée, 20 erreurs / heure par appareil = pause, code d'activation
   à usage unique). CARTE_PG="<dossier>:<port>" : vrai Postgres local (psql) avec outils/carte-connexion.sql. */
/* 30 nov. (Jeremy : « Gestion de classe » = VRAIE section du panneau, « pas outils-atelier.html dans un cadre », « pas de duplicata d'interface ») :
   js/admin-sec-classe.js + css/admin-sec-classe.css. Aucun cadre dans la section; chaque onglet affiche ses données d'essai; nouveau groupe + élèves
   → cartes prêtes (serveur des cartes simulé : CARTE_CX d'essai) → une publication (simulée); dossier en tiroir à droite; formation validée (démonstration);
   horaire intégré (mpHoraire dans la section); coffre : inventaire approuvé (COFFRES + CF_ADMIN); cellulaire 390 / 360 sans débordement; une seule zone de défilement. Prénoms fictifs. */
test("Administration : Gestion de classe, vraie section du panneau (aucun cadre) : 4 onglets (Horaire retiré), nouveau groupe → cartes prêtes → publication, dossier en tiroir, formations, coffre, cellulaire", async b => {
  const t0 = Date.now() - 3600e3;
  const D = { el: { a: { p: "Kaleb", c: "41000", k: "K7Q9X2", g: "2608PLCA1", eq: 1 }, b: { p: "Noé", c: "41037", k: "QW12ER", g: "2608PLCA1", eq: 2 }, d: { p: "Zoé", c: "42001", k: "ZZ12ER", g: "2602PLCA2" } },
    val: { "a|escabeau": { d: t0, s: [[[10, 50], [80, 20], [150, 60]]], n: 5, t: t0 }, "b|meuleuse": { d: t0, m: t0, t: t0 } }, grp: { "2608PLCA1": { t: 1, ats: ["at1"] }, "2602PLCA2": { t: 1 } } };
  const K = { at: { at1: { nom: "Atelier DEP1", t: 1 } }, cf: { c1: { nom: "Coffre 1", at: "at1", liste: [{ q: 1, n: "Coupe-tube" }], af: { eq: [1] }, t: 1 } }, part: {}, vus: {}, reg: {},
    ev: { s1: { cf: "c1", k: "ok", d: t0, t: t0, va: 1, c: "41000" } } };
  /* serveur des cartes simulé : groupes activés, une publication par activation */
  const CX = `window.CARTE_CX = (() => { const fait = new Set(); window.__pub = 0; window.__act = [];
    const pas = L => L.filter(x => x.eleves.some(e => !fait.has(x.g + "|" + e.c)));
    return { aActiver: async L => pas(L), activerTous: async (A, o) => { if (o && o.etape) o.etape("Préparation des cartes…"); A.forEach(x => { window.__act.push(x.g); x.eleves.forEach(e => fait.add(x.g + "|" + e.c)); });
        const pub = await ACCES._cx.publier(); return { faits: A.map(x => ({ g: x.g, n: x.eleves.length })), pub }; },
      etatGroupe: async (g, el) => ({ active: el.filter(e => fait.has(g + "|" + e.c)).length, attente: 0, bloquee: 0, sans: el.filter(e => !fait.has(g + "|" + e.c)).length, actif: el.some(e => fait.has(g + "|" + e.c)) }),
      oublierEtat: () => {}, hpCle: g => String(g).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(\\d{4}PLC).*/, "$1"), idGroupe: g => String(g).toLowerCase().replace(/[^a-z0-9]/g, ""),
      admin: async (dlg, o) => { dlg.innerHTML = "<h3>Cartes · " + o.g + "</h3><p>" + o.eleves.length + " élèves</p><button data-x>Fermer</button>"; dlg.querySelector("[data-x]").onclick = () => dlg.close(); return true; } }; })();`;
  const ouvrir = async (W, H, th, mob) => {
    const S = {}, p = await page(b, Object.assign({ viewport: { width: W, height: H }, serviceWorkers: "block" }, mob ? { isMobile: true, hasTouch: true } : {}), "jeremy.raymond");
    await p.context().addInitScript(([th, d, k]) => { localStorage.etaitConnecte = "1"; localStorage.accueilClair = th === "clair" ? "1" : "0"; localStorage.passeportGroupe = "2608PLCA1";
      if (!localStorage.passeportOutils) localStorage.passeportOutils = d; if (!localStorage.coffresAtelier) localStorage.coffresAtelier = k;
      if (window !== top) Object.defineProperty(window, "mpImprimerQrs", { configurable: true, get() { return n => { top.__imp = { n, nb: document.querySelectorAll("#qrs .ce2, #qrs .ce4, #qrs .qc").length }; }; }, set(v) {} });   /* impression (cadre caché) : comptée, pas de PDF */
      window.mpHoraire = { ouvrir: async o => { window.__hor = { dans: o.dans.className, g: o.groupe, ens: o.enseignant, dansCl: !!o.dans.closest(".cl") }; o.dans.insertAdjacentHTML("beforeend", "<div class='hg-essai'>Horaire d'essai</div>"); return true; } }; },
      [th, JSON.stringify(D), JSON.stringify(K)]);
    await p.route(/js\/carte-connexion\.js/, r => r.fulfill({ body: CX, contentType: "application/javascript" }));
    await p.route(/horaires\/eleves\.json/, r => r.fulfill({ body: JSON.stringify({ groupes: { "2608PLC1": { nom: "DEP 1", f: "horaires/groupe-2608PLC1.chiffre.json" } } }), contentType: "application/json" }));
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
      if (f === "coffre_lire") o = S[a.p_id] ? [{ data: S[a.p_id] }] : []; else if (f === "coffre_ecrire") { S[a.p_id] = a.p_data; o = true; } else o = /lire|liste|dossier|eleve|avis/.test(f) ? [] : true;
      r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
    await p.goto(BASE + "confidentialite.html"); await attendre(200);
    await p.evaluate(async () => { const k = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])).privateKey;
      await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: k }, "session"); t.oncomplete = ok; }; }); });
    await p.goto(BASE + "index.html#classe=groupe");
    await p.waitForFunction(() => window.ADMIN_CLASSE && document.querySelector(".cl .cl-el"), null, { timeout: 25000 });
    await p.evaluate(() => { ACCES._cx.publier = async () => { window.__pub++; return "publie"; }; }); await attendre(1200);
    return p; };
  const aller = async (p, k) => { await p.evaluate(k => document.querySelector('.cl-ong [data-o="' + k + '"]').click(), k); await attendre(900); };
  const verifier = (p, ici) => p.evaluate(ici => { const vis = x => !!x && !!x.offsetParent;
    const scr = [...document.querySelectorAll("*")].filter(x => { const o = getComputedStyle(x).overflowY; return (o === "auto" || o === "scroll") && x.scrollHeight > x.clientHeight + 2 && vis(x); }).map(x => x.tagName + "." + x.className);
    const deb = [...document.querySelectorAll(".cl *")].filter(vis).filter(x => x.getBoundingClientRect().right > innerWidth + 1 || x.getBoundingClientRect().left < -1).map(x => x.tagName + "." + x.className).slice(0, 4);
    const petits = [...document.querySelectorAll(".cl-ong button,.cl-a,.cl-tu,.cl-nv,.cl-seg button,.cl-sel,.cl-el,.cl-d,.cl-fc button,.cl-q input,.cfa-a,.cl .btn")].filter(vis).filter(x => x.getBoundingClientRect().height < 43.5).map(x => x.className || x.tagName).slice(0, 4);
    return { ici, cadre: document.querySelectorAll(".cl iframe, .ap-plein").length, scr, deb, petits, larg: document.scrollingElement.scrollWidth - innerWidth }; }, ici);
  const ok = (e, m) => vrai(!e.cadre && e.scr.every(s => /ad-scene/.test(s)) && !e.deb.length && !e.petits.length && e.larg <= 0, m + " : cadre, 2e zone de défilement, débordement ou bouton < 44 px " + JSON.stringify(e));
  /* ---------- ordinateur, clair ---------- */
  const p = await ouvrir(1280, 800, "clair");
  let e = await p.evaluate(() => ({ ong: [...document.querySelectorAll(".cl-ong [data-o]")].map(x => x.textContent).join(","), tu: document.querySelectorAll(".cl-tu").length, el: [...document.querySelectorAll(".cl-el b")].map(x => x.textContent).join(","),
    seg: [...document.querySelectorAll(".cl-seg [data-g]")].map(x => x.textContent).join(","), ancien: !!document.querySelector("#gcCo, .gc-ong, iframe[src*='outils-atelier'], iframe[src*='coffres.html']"), hash: location.hash, n: document.getElementById("clN").textContent }));
  vrai(e.ong === "Groupe,Dossiers,Formations,Coffre" && e.tu === 4 && e.el === "Kaleb,Noé" && /2608PLCA1/.test(e.seg) && !e.ancien && e.hash === "#classe=groupe", "Groupe : présentation " + JSON.stringify(e));
  ok(await verifier(p, "1280 groupe"), "1280 Groupe");
  /* 30 nov. (« un petit graphique ou une animation ») : titre propre au sous-onglet, anneau « Cartes », mini-barre « Formations signées » */
  await p.waitForFunction(() => /^\d+\/\d+$/.test(document.getElementById("clCa").textContent), null, { timeout: 10000 }).catch(() => {}); await attendre(1300);
  e = await p.evaluate(() => ({ titre: document.getElementById("adTitre").textContent, desc: document.getElementById("adDesc").textContent, arcs: document.querySelectorAll(".cl-hero .cl-ann .cl-arc").length,
    a: document.querySelector(".cl-ann .cl-arc.a").getAttribute("stroke-dasharray"), ca: document.getElementById("clCa").textContent, la: document.getElementById("clLa").textContent, fo: document.getElementById("clFo").textContent,
    bar: getComputedStyle(document.getElementById("clFoBar")).clipPath, w: document.querySelector(".cl-ann svg").getBoundingClientRect().width }));
  vrai(e.titre === "Gestion de classe" && /groupes, leurs élèves/.test(e.desc) && e.arcs === 3 && parseFloat(e.a) > 50 && /^\d+\/\d+$/.test(e.ca) && /^\d+$/.test(e.la) && /^\d+ %$/.test(e.fo) && /inset/.test(e.bar) && e.w > 80,
    "Graphiques du groupe (titre, anneau, barre) " + JSON.stringify(e));
  /* Dossiers : liste, puis le dossier dans un tiroir à droite */
  await aller(p, "dossiers");
  vrai(await p.evaluate(() => location.hash === "#classe=dossiers" && /Kaleb/.test(document.querySelector('.cl-p[data-p="dossiers"]').textContent)), "Dossiers : liste absente");
  e = await p.evaluate(() => { const f = document.querySelector('.cl-p[data-p="dossiers"] .cl-fr svg.cl-frs'); return { f: !!f, n: f ? f.querySelectorAll(".cl-fpi").length : 0, w: f ? Math.round(f.getBoundingClientRect().width) : 0 }; });
  vrai(e.f && e.n === 30 && e.w > 600, "Dossiers : frise des 30 jours absente " + JSON.stringify(e));
  ok(await verifier(p, "1280 dossiers"), "1280 Dossiers");
  await p.evaluate(() => document.querySelector('.cl-d[data-dos="a"]').click());
  await p.waitForFunction(() => document.querySelector(".ad-tiroir.cl-tir.on .cl-dlg.de h3"), null, { timeout: 15000 }); await attendre(600);
  e = await p.evaluate(() => { const t = document.querySelector(".ad-tiroir.cl-tir"), r = t.getBoundingClientRect(); return { nom: t.querySelector(".de-qui h3").textContent, r: Math.round(r.right), l: Math.round(r.left), w: innerWidth, fo: /1/.test(t.querySelector('[data-tu="fo"]').textContent), cle: !!t.querySelector("[data-cle]") }; });
  vrai(e.nom === "Kaleb" && e.r >= e.w - 40 && e.l > 300 && e.fo && e.cle, "Dossier : pas en tiroir à droite " + JSON.stringify(e));
  await p.evaluate(() => document.querySelector(".ad-tiroir.cl-tir [data-x]").click()); await attendre(700);
  vrai(!(await p.$(".ad-tiroir")), "Dossier : le tiroir ne se ferme pas");
  /* 1er déc. : Apparences du groupe (à côté de Sondages) → reglages.json themes[groupe] */
  if (await p.$('[data-a="themes"]')) { await p.evaluate(() => document.querySelector('[data-a="themes"]').click()); await p.waitForSelector(".ad-tiroir.on [data-th]", { timeout: 8000 });
    await p.evaluate(() => { document.querySelector('.ad-tiroir.on [data-th="milwaukee"]').click(); document.querySelector('.ad-tiroir.on [data-th="rose"]').click(); document.querySelector(".ad-tiroir.on [data-ok]").click(); }); await attendre(500);
    const R = await p.evaluate(() => JSON.stringify(ACCES_ADMIN.regl().themes || null));
    vrai(Object.values(JSON.parse(R || "{}")).some(L => L.includes("fonce") && !L.includes("milwaukee") && !L.includes("rose")), "Apparences : reglages.themes " + R); }   /* 2 déc. : les autres groupes gardent leurs vrais réglages */
  else vrai(false, "Apparences : action absente de la fiche du groupe");
  /* 1er déc. : Élève du mois → code OR-XXXX, seulement l'empreinte dans reglages.json */
  if (await p.$('[data-a="or"]')) { await attendre(400); await p.evaluate(() => document.querySelector('[data-a="or"]').click()); await p.waitForSelector(".ad-tiroir.on [data-n]", { timeout: 8000, state: "attached" });
    await p.evaluate(() => document.querySelector(".ad-tiroir.on [data-n]").click()); await attendre(800);
    const O = await p.evaluate(() => ({ or: ACCES_ADMIN.regl().or, codes: localStorage.mpOrCodes }));
    vrai(O.or && /^\d{4}-\d\d$/.test(O.or.mois) && Object.values(O.or.h || {}).every(h => /^[0-9a-f]{64}$/.test(h)) && /OR-[A-Z0-9]{4}/.test(O.codes || "") && !JSON.stringify(O.or).includes("OR-"), "Élève du mois : code mal publié " + JSON.stringify(O));
    vrai(await p.evaluate(() => !!document.querySelector(".ad-tiroir.on .cl-orq svg path")), "Élève du mois : code QR absent sous le code");   /* 2 déc. */
    /* 2 déc. : choisir l'élève → empreinte de sa carte dans or.e (aucun nom ni numéro), bouton marqué; Retirer */
    if (await p.$(".ad-tiroir.on [data-oe]")) { await p.evaluate(() => document.querySelector(".ad-tiroir.on [data-oe]").click()); await attendre(900);
      const E = await p.evaluate(() => ({ e: ACCES_ADMIN.regl().or.e, on: !!document.querySelector(".ad-tiroir.on [data-oe].on"), c: document.querySelector(".ad-tiroir.on [data-oe]") && document.querySelector(".ad-tiroir.on [data-oe]").dataset.oe }));
      vrai(E.e && Object.values(E.e).every(h => /^[0-9a-f]{64}$/.test(h)) && E.on && !JSON.stringify(E.e).includes(E.c), "Élève du mois choisi : " + JSON.stringify(E));
      vrai(await p.evaluate(() => (window.MP_APRES_REGLAGES || []).filter(f => f.orG).length === 1), "Élève du mois : la nouvelle n'attend pas « Publier »");
      const nE = Object.keys(E.e).length; await p.evaluate(() => document.querySelector(".ad-tiroir.on [data-ox]").click()); await attendre(500);   /* 2 déc. : les autres groupes gardent leur élève du mois (vrais réglages) */
      vrai(await p.evaluate(n => Object.keys((ACCES_ADMIN.regl().or || {}).e || {}).length === n - 1, nE) && await p.evaluate(() => !(window.MP_APRES_REGLAGES || []).some(f => f.orG)), "Élève du mois : Retirer ne l'enlève pas (ou la nouvelle partirait quand même) " + await p.evaluate(() => JSON.stringify([(ACCES_ADMIN.regl().or || {}).e, (window.MP_APRES_REGLAGES || []).map(f => f.orG)]))); }
    else vrai(false, "Élève du mois : pas de liste d'élèves à choisir"); }
  else vrai(false, "Élève du mois : action absente de la fiche du groupe");
  /* 1er déc. : modèle « Souper de Noël » (note, ouverture demain 8 h, date à suggérer) → données envoyées à vote_ouvrir */
  await p.evaluate(() => document.querySelectorAll(".ad-tiroir .ad-tf").forEach(x => x.click())); await attendre(700);   /* le tiroir de l'élève du mois se rouvre avec le code */
  if (await p.$('[data-a="vote"]')) { const VO = []; await p.route(/rpc\/vote_(ouvrir|liste|resultats)/, r => { const f = r.request().url().match(/vote_(\w+)/)[1]; if (f === "ouvrir") VO.push(JSON.parse(r.request().postData() || "{}"));
      r.fulfill({ body: JSON.stringify(f === "liste" ? [] : f === "ouvrir" ? { ok: true } : { ok: true, existe: true, ouvert: true, t: "op", q: "x", o: ["a", "b"], n: "Chaque élève paie son propre repas.", d: new Date(Date.now() + 864e5).toISOString(), dq: "Suggère une date", dates: { "2026-12-18": 2 }, votes: {}, inscrits: 3, total: 0 }), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    await attendre(400); await p.evaluate(() => document.querySelector('[data-a="vote"]').click()); await p.waitForSelector('.ad-tiroir.on [data-v="nouveau"]', { timeout: 8000 });
    await p.evaluate(() => document.querySelector('.ad-tiroir.on [data-v="nouveau"]').click()); await p.waitForSelector(".ad-tiroir.on [data-m]", { timeout: 5000 });
    await p.evaluate(() => [...document.querySelectorAll(".ad-tiroir.on [data-m]")].find(b => /Souper/.test(b.textContent)).click()); await attendre(200);
    const okb = await p.$(".ad-tiroir.on #voOk:not([disabled])");
    if (okb) { await p.evaluate(() => document.querySelector(".ad-tiroir.on #voOk").click()); await attendre(1200);
      const D = VO[0] && VO[0].p_data; vrai(D && D.o.length === 7 && /propre repas/.test(D.n) && D.d && new Date(D.d) > new Date() && D.dq && /-12-23$/.test(D.dmax), "Souper de Noël : données " + JSON.stringify(D && { o: D.o, n: D.n, d: D.d, dq: D.dq, dmin: D.dmin, dmax: D.dmax }));
      vrai(/Programmé/.test(await p.textContent(".ad-tiroir.on")) && /18 décembre/.test(await p.textContent(".ad-tiroir.on")), "Souper de Noël : résultats sans « Programmé » ni dates"); }
    else vrai(false, "Souper de Noël : bouton « Ouvrir le sondage » désactivé");
    await p.evaluate(() => document.querySelectorAll(".ad-tiroir .ad-tf").forEach(x => x.click())); await attendre(700);
    await p.unroute(/rpc\/vote_(ouvrir|liste|resultats)/); }
  /* Formations : registre du groupe; démonstration validée (même écriture que le registre) */
  await aller(p, "formations");
  e = await p.evaluate(() => ({ n: document.querySelectorAll(".cl-fe").length, ch: document.querySelectorAll(".cl-fc button").length, f: document.querySelectorAll(".cl-fc button.f").length, d: document.querySelectorAll(".cl-fc button.d").length, af: document.querySelectorAll(".cl-af").length }));
  vrai(e.n === 2 && e.ch > 2 && e.f === 1 && e.d === 1 && e.af === 1, "Formations : registre " + JSON.stringify(e));
  vrai(await p.evaluate(() => document.querySelectorAll(".cl-fe .cl-fep[role=progressbar] i").length === 2), "Formations : barre de progression par élève absente");
  /* version allégée : changement de groupe et d'onglet sans aucune animation, valeurs finales tout de suite */
  e = await p.evaluate(async () => { document.body.classList.add("leger"); ADMIN_CLASSE.choisir("2602PLCA2"); await new Promise(r => setTimeout(r, 400));
    document.querySelector('.cl-ong [data-o="groupe"]').click(); await new Promise(r => setTimeout(r, 120));
    const an = document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(".cl")).length, r = { an, n: document.getElementById("clN").textContent, roule: !!document.querySelector(".cl .mp-roule") };
    document.body.classList.remove("leger"); ADMIN_CLASSE.choisir("2608PLCA1"); document.querySelector('.cl-ong [data-o="formations"]').click(); return r; });
  await attendre(1500);
  vrai(e.an === 0 && e.n === "1" && !e.roule, "Version allégée : animations dans la Gestion de classe " + JSON.stringify(e));
  ok(await verifier(p, "1280 formations"), "1280 Formations");
  await p.evaluate(() => document.querySelector('.cl-af[data-fo="a|escabeau"]').click()); await p.waitForSelector(".ad-tiroir.on .cl-dm input", { timeout: 8000 });
  vrai(await p.evaluate(() => !!document.querySelector(".ad-tiroir .cl-sig path") && document.querySelector(".ad-tiroir [data-ok]").disabled), "Démonstration : signature absente ou bouton actif avant les cases");
  await p.evaluate(() => document.querySelectorAll(".ad-tiroir .cl-dm input").forEach(c => { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }));
  await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").click()); await attendre(900);
  e = await p.evaluate(() => { const v = JSON.parse(localStorage.passeportOutils).val["a|escabeau"]; return { m: !!v.m, s: !!v.s, f: document.querySelectorAll(".cl-fc button.f").length, af: document.querySelectorAll(".cl-af").length }; });
  vrai(e.m && e.s && e.f === 2 && e.af === 0, "Démonstration validée : registre pas à jour " + JSON.stringify(e));
  /* 30 nov. (Jeremy : « Enlève l'onglet Horaire des groupes dans l'admin ») : plus d'onglet Horaire; l'ancienne adresse #classe=horaire mène à Groupe */
  e = await p.evaluate(async () => { ADMIN_CLASSE.aller("horaire"); await new Promise(r => setTimeout(r, 300)); return { o: ADMIN_CLASSE.onglet, h: location.hash, b: !!document.querySelector('.cl-ong [data-o="horaire"], .cl-p[data-p="horaire"]') }; });
  vrai(e.o === "groupe" && e.h === "#classe=groupe" && !e.b, "Onglet Horaire encore là ou adresse pas redirigée " + JSON.stringify(e));
  /* Coffre : le composant des coffres (CF_ADMIN), atelier du groupe; inventaire approuvé */
  await aller(p, "coffre"); await p.waitForFunction(() => document.querySelector('.cl-cf .cfa-v [data-vok="s1"]'), null, { timeout: 15000 });
  vrai(await p.evaluate(() => CF_ADMIN.atelier === "at1" && location.hash === "#classe=coffre" && !document.querySelector(".cl iframe")), "Coffre : pas l'atelier du groupe ou cadre présent");
  ok(await verifier(p, "1280 coffre"), "1280 Coffre");
  await p.evaluate(() => document.querySelector('.cl-cf [data-vok="s1"]').click()); await attendre(500);
  e = await p.evaluate(() => { const s = COFFRES._.etat(COFFRES._.cfDe("c1")); return { der: s.der && s.der.c, att: s.attente.length, v: document.querySelectorAll(".cl-cf .cfa-v").length }; });
  vrai(e.der === "41000" && !e.att && !e.v, "Coffre : inventaire pas approuvé " + JSON.stringify(e));
  /* codes QR des coffres : impression par coffres.html chargée cachée (même COFFRES), hors de la section */
  await p.evaluate(() => document.querySelector('.cl-cf [data-act="qr"]').click()); await p.waitForSelector(".cfa-fo.cl-pal [data-f=ok]"); await p.evaluate(() => document.querySelector('.cfa-fo [data-f="ok"]').click());
  await p.waitForFunction(() => window.__imp, null, { timeout: 20000 });
  e = await p.evaluate(() => ({ imp: window.__imp, cadre: document.querySelectorAll(".cl iframe").length, meme: (() => { const f = document.querySelector("iframe.cl-cache"); try { return f.contentWindow.COFFRES === window.COFFRES; } catch (x) { return false; } })() }));
  vrai(e.imp.n === "metierplus-codes-coffres" && e.imp.nb === 1 && !e.cadre && e.meme, "Codes QR des coffres : " + JSON.stringify(e)); await p.evaluate(() => { window.__imp = null; });
  /* Nouveau groupe + élèves → cartes prêtes toutes seules → une publication; puis + Ajouter des élèves → nouvelle publication */
  await aller(p, "groupe");
  const pub0 = await p.evaluate(() => window.__pub);
  await p.evaluate(() => document.querySelector('.cl [data-a="nouveau"]').click()); await p.waitForSelector(".ad-tiroir.on #clNg");
  await p.fill("#clNg", "2610plca9"); await p.fill("#clNe", "Léa Tremblay\nSam B."); await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").click());
  await p.waitForFunction(() => /Cartes prêtes pour 1 groupe/.test(document.querySelector(".cl-ban").textContent), null, { timeout: 15000 });
  e = await p.evaluate(async () => ({ g: ADMIN_CLASSE.groupe, gr: (await CLASSE.groupes()).find(x => x.g === "2610PLCA9"), el: (await CLASSE.eleves("2610PLCA9")).map(x => x.p).join(","), act: window.__act.slice(), pub: window.__pub, seg: !!document.querySelector('.cl-seg [data-g="2610PLCA9"].on') }));
  vrai(e.g === "2610PLCA9" && e.gr && e.gr.nb === 2 && e.el === "Léa,Sam B." && e.act.includes("2610PLCA9") && e.pub === pub0 + 1 && e.seg, "Nouveau groupe → cartes prêtes → publication " + JSON.stringify(e));
  await p.evaluate(() => document.querySelector('.cl [data-a="ajouter"]').click()); await p.waitForSelector(".ad-tiroir.on #clAe");
  await p.fill("#clAe", "Tom"); await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").click());
  await p.waitForFunction(p0 => window.__pub === p0 + 2, pub0, { timeout: 15000 }).catch(() => {});
  e = await p.evaluate(async () => ({ n: (await CLASSE.eleves("2610PLCA9")).length, pub: window.__pub, ca: document.getElementById("clCa").textContent }));
  vrai(e.n === 3 && e.pub === pub0 + 2 && e.ca === "3/3", "Ajouter des élèves → cartes → publication " + JSON.stringify(e));
  /* Étiquettes : choix ici (format, élèves), impression du registre (passeport.html caché, même CLASSE) */
  await p.evaluate(() => document.querySelector('.cl [data-a="etiquettes"]').click()); await p.waitForSelector(".ad-tiroir.on [name=clFmt]");
  await p.evaluate(() => { document.querySelector('.ad-tiroir [name=clFmt][value="5160"]').click(); document.querySelector(".ad-tiroir .cl-ck input").click(); document.querySelector(".ad-tiroir [data-ok]").click(); });
  await p.waitForFunction(() => window.__imp, null, { timeout: 20000 });
  e = await p.evaluate(() => ({ imp: window.__imp, cadre: document.querySelectorAll(".cl iframe").length, meme: (() => { const f = [...document.querySelectorAll("iframe.cl-cache")].find(x => /passeport/.test(x.src)); try { return f.contentWindow.CLASSE === window.CLASSE; } catch (x) { return false; } })() }));
  vrai(e.imp.n === "metierplus-codes-eleves" && e.imp.nb === 2 && !e.cadre && e.meme, "Étiquettes : " + JSON.stringify(e));
  /* Cartes et NIP : la fenêtre de js/carte-connexion.js dans un tiroir */
  await p.evaluate(() => document.querySelector('.cl-a[data-a="cartes"]').click()); await p.waitForFunction(() => /Cartes · 2610PLCA9/.test((document.querySelector(".ad-tiroir.on .cl-dlg") || {}).textContent || ""), null, { timeout: 8000 });
  await p.evaluate(() => document.querySelector(".ad-tiroir .cl-dlg [data-x]").click()); await attendre(600);
  vrai(!p.errs.length, "1280 : " + p.errs.join(" | "));
  await p.context().close();
  /* ---------- cellulaire foncé (390 et 360) : une colonne, menu des groupes, aucun débordement ---------- */
  for (const W of [390, 360]) {
    const q = await ouvrir(W, 844, "fonce", true);
    e = await q.evaluate(() => ({ sel: !!document.querySelector(".cl-sel").offsetParent, seg: !!document.querySelector(".cl-seg").offsetParent, col: getComputedStyle(document.querySelector(".cl-els")).gridTemplateColumns.split(" ").length }));
    vrai(e.sel && !e.seg && e.col === 1, W + " : menu des groupes ou une colonne " + JSON.stringify(e));
    for (const k of ["groupe", "dossiers", "formations", "coffre"]) { await aller(q, k); if (k === "coffre") await q.waitForSelector(".cl-cf .cfa-t", { timeout: 15000 }); await attendre(400); ok(await verifier(q, W + " " + k), W + " " + k); }
    await aller(q, "dossiers"); await q.evaluate(() => document.querySelector('.cl-d[data-dos="a"]').click()); await q.waitForFunction(() => document.querySelector(".ad-tiroir.cl-tir.on .cl-dlg.de"), null, { timeout: 15000 }); await attendre(600); const CAP = process.env.CAPTURES; if (CAP) { await q.screenshot({ path: CAP + "/dossier-" + W + ".png" }); for (let i = 1; i < 6; i++) { await q.evaluate(i => { document.querySelectorAll(".ad-tiroir.cl-tir.on *").forEach(x => { if (x.scrollHeight > x.clientHeight + 20 && getComputedStyle(x).overflowY !== "visible") x.scrollTop = i * 640; }); }, i); await attendre(250); await q.screenshot({ path: CAP + "/dossier-" + W + "-" + i + ".png" }); } }
    e = await q.evaluate(() => { const r = document.querySelector(".ad-tiroir.cl-tir").getBoundingClientRect(); return { b: Math.round(r.bottom), l: Math.round(r.left), h: innerHeight, deb: [...document.querySelectorAll(".ad-tiroir *")].filter(x => x.offsetParent && x.getBoundingClientRect().right > innerWidth + 1).length }; });
    vrai(e.l <= 1 && e.b >= e.h - 2 && !e.deb, W + " : le dossier n'est pas une feuille du bas " + JSON.stringify(e));
    vrai(!q.errs.length, W + " : " + q.errs.join(" | "));
    await q.context().close();
  }
});
/* 30 nov. (Jeremy : groupe « 2609… » créé par erreur, c'est le 2608 = DEP 1, horaire 2608PLC1) : Gestion de classe › Groupe › « Corriger le code du groupe ».
   A) interface + données : aperçu (rien d'écrit), fusion dans 2608PLC1 existant, prénom en double signalé (pas fusionné), équipes et coffres gardés,
      signatures intactes, aucune donnée orpheline, enseignants partagés suivis, ancien code → nouveau groupe (signature tardive), cartes déplacées (1 publication).
   B) vrai js/carte-connexion.js, serveur des cartes simulé : cartes de 2609plc1 déplacées vers 2608plc1 (NIP à rechoisir), carte d'un élève absent
      désactivée, ancien compte retiré, horaire 2608PLC1 au nouveau compte (retiré de l'ancien), élève entre ensuite avec sa carte → compte 2608plc1. */
test("Gestion de classe : renommer / fusionner un groupe (2609PLC1 → 2608PLC1 existant : élèves fusionnés, équipes gardées, cartes suivent, horaire OK)", async b => {
  const nc = require("crypto"), t0 = Date.now() - 3600e3;
  const D = { el: { a: { p: "Kaleb", c: "41000", k: "K7Q9X2", g: "2609PLC1", eq: 1, t: 1 }, b: { p: "Noé", c: "41037", k: "QW12ER", g: "2609PLC1", eq: 2, cfa: { at1: 3 }, t: 1 },
      l: { p: "Léa", c: "42001", k: "ZZ12ER", g: "2608PLC1", eq: 1, t: 1 }, n: { p: "Noé", c: "42002", k: "ZZ34ER", g: "2608PLC1", t: 1 }, z: { p: "Zoé", c: "43001", k: "ZZ56ER", g: "2602PLCA2", t: 1 } },
    val: { "a|escabeau": { d: t0, s: [[[10, 50], [80, 20]]], n: 5, t: t0 }, "l|meuleuse": { d: t0, m: t0, t: t0 } },
    grp: { "2609PLC1": { t: 1, ats: ["at1"] }, "2608PLC1": { t: 1, ats: ["at2"] }, "2602PLCA2": { t: 1 } }, vus: {}, mv: { m1: { e: "b", o: "fileteuse", k: "sortie", d: t0, t: t0 } } };
  const S = {}, idPart = "" + nc.createHash("sha256").update("metier+|partage-passeport|jeremy.raymond").digest("hex");
  S[idPart] = JSON.stringify({ grp: ["2602PLCA2", "2608PLC1", "2609PLC1"], part: { "2609PLC1": ["michel.beauchesne"] } });
  const CX = `window.CARTE_CX = (() => { window.__pub = 0;
    return { aActiver: async () => [], activerTous: async () => ({ faits: [] }), etatGroupe: async (g, el) => ({ active: el.length, attente: 0, bloquee: 0, sans: 0, actif: true }),
      etatDeplacer: async (g, el) => ({ cartes: el.length, nip: 1, compte: true }),
      deplacerGroupe: async (g0, g1, el, o) => { window.__dep = { g0, g1, c: el.map(e => e.c).sort() }; if (o && o.etape) o.etape("Cartes…"); const pub = await ACCES._cx.publier(); return { deplacees: 2, nip: 1, pub }; },
      oublierEtat: () => {}, hpCle: g => String(g).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(\\d{4}PLC).*/, "$1"), idGroupe: g => String(g).toLowerCase().replace(/[^a-z0-9]/g, ""),
      admin: async dlg => { dlg.innerHTML = "<button data-x>Fermer</button>"; return true; } }; })();`;
  const p = await page(b, { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(d => { localStorage.etaitConnecte = "1"; localStorage.passeportGroupe = "2609PLC1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.route(/js\/carte-connexion\.js/, r => r.fulfill({ body: CX, contentType: "application/javascript" }));
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); let o = null;
    if (f === "coffre_lire") o = S[a.p_id] ? [{ data: S[a.p_id] }] : []; else if (f === "coffre_ecrire") { S[a.p_id] = a.p_data; o = true; } else o = /lire|liste|dossier|eleve|avis/.test(f) ? [] : true;
    r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
  await p.goto(BASE + "confidentialite.html"); await attendre(200);
  await p.evaluate(async () => { const k = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])).privateKey;
    await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: k }, "session"); t.oncomplete = ok; }; }); });
  await p.goto(BASE + "index.html#classe=groupe");
  await p.waitForFunction(() => window.ADMIN_CLASSE && document.querySelector(".cl .cl-el") && ADMIN_CLASSE.groupe === "2609PLC1", null, { timeout: 25000 });
  await p.evaluate(() => { ACCES._cx.publier = async () => { window.__pub++; return "publie"; }; }); await attendre(1500);
  const avant = await p.evaluate(() => localStorage.passeportOutils);
  await p.evaluate(() => document.querySelector('.cl [data-a="renommer"]').click()); await p.waitForSelector(".ad-tiroir.on #clRn");
  await p.fill("#clRn", "2609PLC1"); await p.waitForFunction(() => /déjà le code/.test(document.querySelector(".cl-rn-ap").textContent), null, { timeout: 5000 });
  await p.fill("#clRn", "2608plc1"); await p.waitForFunction(() => /existe déjà/.test(document.querySelector(".cl-rn-ap").textContent) && /NIP/.test(document.querySelector(".cl-rn-ap").textContent), null, { timeout: 8000 });
  let e = await p.evaluate(() => ({ t: document.querySelector(".cl-rn-ap").textContent, ok: !document.querySelector(".ad-tiroir [data-ok]").disabled }));
  vrai(e.ok && /2 élèves de 2609PLC1 le rejoignent/.test(e.t) && /Même prénom[^.]*Noé/.test(e.t) && /Équipe 1 déjà utilisée/.test(e.t) && /1 élève a déjà choisi un NIP/.test(e.t) && /nouveau/.test(e.t), "Aperçu : " + e.t);
  vrai(await p.evaluate(() => localStorage.passeportOutils) === avant, "L'aperçu a écrit dans le registre");
  const pub0 = await p.evaluate(() => window.__pub);
  await p.evaluate(() => document.querySelector(".ad-tiroir [data-ok]").click());
  await p.waitForFunction(() => window.__dep && /prêtes/.test(document.querySelector(".cl-ban").textContent), null, { timeout: 15000 }); await attendre(2500);
  e = await p.evaluate(async () => { const S2 = JSON.parse(localStorage.passeportOutils);
    return { S2, G: ADMIN_CLASSE.groupe, gr: await CLASSE.groupes(), dep: window.__dep, pub: window.__pub, grpDe: CLASSE._.groupeDe("2609 plc1", "Inconnu"), choisi: localStorage.passeportGroupe,
      els: [...document.querySelectorAll(".cl-el b")].map(x => x.textContent).sort().join(), seg: [...document.querySelectorAll(".cl-seg [data-g]")].map(x => x.dataset.g).join() }; });
  const S2 = e.S2, A0 = JSON.parse(avant);
  vrai(["a", "b", "l", "n", "z"].every(i => S2.el[i] && !S2.el[i].x) && Object.keys(S2.el).length === 5, "Élève perdu ou ajouté " + JSON.stringify(Object.keys(S2.el)));
  vrai(S2.el.a.g === "2608PLC1" && S2.el.b.g === "2608PLC1" && S2.el.z.g === "2602PLCA2" && S2.el.a.eq === 1 && S2.el.b.eq === 2 && S2.el.b.cfa.at1 === 3 && S2.el.a.c === "41000" && S2.el.a.k === "K7Q9X2", "Élèves mal déplacés " + JSON.stringify(S2.el));
  vrai(S2.el.n.p === "Noé" && S2.el.b.p === "Noé" && S2.el.n.c !== S2.el.b.c, "Prénom en double fusionné");
  vrai(JSON.stringify(S2.val) === JSON.stringify(A0.val) && JSON.stringify(S2.mv) === JSON.stringify(A0.mv), "Signatures ou sorties changées");
  vrai(Object.keys(S2.val).every(k => S2.el[k.split("|")[0]]) && Object.values(S2.mv).every(m => S2.el[m.e]) && !Object.values(S2.el).some(x => !x.x && x.g === "2609PLC1"), "Donnée orpheline");
  vrai(S2.grp["2609PLC1"].x && S2.grp["2609PLC1"].vers === "2608PLC1" && S2.grp["2608PLC1"].ats.slice().sort().join() === "at1,at2" && !S2.grp["2608PLC1"].x, "Fiches des groupes " + JSON.stringify(S2.grp));
  vrai(!e.gr.some(x => x.g === "2609PLC1") && e.gr.find(x => x.g === "2608PLC1").nb === 4 && e.G === "2608PLC1" && e.choisi === "2608PLC1" && e.els === "Kaleb,Léa,Noé,Noé" && !/2609/.test(e.seg), "Groupes après fusion " + JSON.stringify([e.gr, e.G, e.els, e.seg]));
  vrai(e.grpDe === "2608PLC1", "Signature tardive avec l'ancien code : " + e.grpDe);
  vrai(e.dep && e.dep.g0 === "2609PLC1" && e.dep.g1 === "2608PLC1" && e.dep.c.join() === "41000,41037,42001,42002" && e.pub === pub0 + 1, "Cartes pas déplacées " + JSON.stringify([e.dep, e.pub, pub0]));
  const P = JSON.parse(S[idPart]).part; vrai(JSON.stringify(P) === '{"2608PLC1":["michel.beauchesne"]}', "Enseignants partagés : " + JSON.stringify(P));
  vrai(!p.errs.length, p.errs.join(" | "));
  await p.context().close();

  /* ---------- B) vraies cartes (js/carte-connexion.js), serveur simulé ---------- */
  const sub = crypto.subtle, enc = new TextEncoder(), B = x => Buffer.from(x).toString("base64"), zlib = require("zlib");
  const EC = { name: "ECDH", namedCurve: "P-256" };
  const paire = async () => { const kp = await sub.generateKey(EC, true, ["deriveBits"]); return { jwk: await sub.exportKey("jwk", kp.privateKey), raw: new Uint8Array(await sub.exportKey("raw", kp.publicKey)) }; };
  const A = await paire(), sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const envPour = async (brut, raw) => { const x = await sub.generateKey(EC, true, ["deriveBits"]), pub = await sub.importKey("raw", raw, EC, false, []);
    const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: pub }, x.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
    const i = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: i }, k, brut)), ep = new Uint8Array(await sub.exportKey("raw", x.publicKey));
    return "E" + B(Buffer.concat([ep, i, c])); };
  const chiffrerGz = async (brut, txt) => { const k = await sub.importKey("raw", brut, "AES-GCM", false, ["encrypt"]), i = crypto.getRandomValues(new Uint8Array(12));
    return Buffer.concat([i, Buffer.from(await sub.encrypt({ name: "AES-GCM", iv: i }, k, zlib.gzipSync(Buffer.from(txt))))]); };
  const HOR = {}; for (const g of ["2608PLC1", "2609PLC1"]) { const k = crypto.getRandomValues(new Uint8Array(32)); HOR["horaires/groupe-" + g + ".chiffre.json"] = JSON.stringify({ v: 1, cles: { "essai.admin": await envPour(k, A.raw) }, d: B(await chiffrerGz(k, JSON.stringify({ groupe: g }))) }); }
  const C = comptesEssai(); let C2 = null; const HOR2 = {};
  C.comptes["essai.admin"] = { nom: "Essai admin", admin: true, pub: { kty: "EC", crv: "P-256", x: A.jwk.x, y: A.jwk.y }, priv: { s: B(sel), i: B(iv), c: B(new Uint8Array(48)) }, prog: [] };
  const T = { groupe: {}, carte: {}, audit: [] }, adm = a => a.p_ens === "essai.admin" && a.p_jeton === "bon";
  const parCode = h => Object.entries(T.carte).find(([, c]) => c.code_h === h) || [null, null];
  const SIM = {
    carte_acces_debut: a => { const [id, c] = parCode(a.p_code_h); if (!c || c.etat === "desactivee" || (a.p_id && a.p_id !== id)) return { r: "non" };
      if (c.etat === "attente") return a.p_id === id && c.attente ? { r: "choisir", a: c.attente } : { r: "activation", compte: c.compte }; return { r: "nip", sel: c.sel, compte: c.compte }; },
    carte_acces_activer: a => { const [id, c] = parCode(a.p_code_h); if (!c || c.etat !== "attente" || !(a.p_preuve === id && c.attente)) return { r: "non" };
      Object.assign(c, { etat: "active", attente: null, sel: a.p_sel, nip: a.p_verif, env: a.p_env, echecs: 0 }); return { r: "ok", env: a.p_env, g: T.groupe[c.compte].g }; },
    carte_groupe_lire: a => adm(a) ? { groupes: Object.entries(T.groupe).map(([compte, g]) => ({ compte, env: g.env, g: g.g, emp: g.emp, cartes: Object.entries(T.carte).filter(([, c]) => c.compte === compte).map(([id, c]) => ({ id, etat: c.etat, bloquee: false, echecs: 0 })) })) } : null,
    carte_groupe_ecrire: a => { if (!adm(a)) return false; T.groupe[a.p_compte] = { env: a.p_env, g: a.p_g, emp: a.p_emp }; return true; },
    carte_acces_preparer: a => { if (!adm(a) || !T.groupe[a.p_compte]) return -1; let n = 0;
      for (const x of a.p_cartes) { const neuve = { code_h: x.code_h, compte: a.p_compte, etat: "attente", attente: x.a, echecs: 0 };
        if (a.p_forcer) { for (const [i, c] of Object.entries(T.carte)) if (c.code_h === x.code_h && i !== x.id) delete T.carte[i]; T.carte[x.id] = neuve; n++; }
        else if (!T.carte[x.id] && !parCode(x.code_h)[0]) { T.carte[x.id] = neuve; n++; } }
      return n; },
    carte_acces_desactiver: a => { if (!adm(a)) return -1; let n = 0; for (const [id, c] of Object.entries(T.carte)) if (c.etat !== "desactivee" && ((a.p_ids || []).includes(id) || (!a.p_ids && c.compte === a.p_compte))) { Object.assign(c, { etat: "desactivee", attente: null, nip: null, env: null }); n++; } return n; },
    carte_noter: a => { if (!adm(a)) return false; T.audit.push(a.p_action + " " + a.p_cible); return true; } };
  const prep = async (pg, comptes) => {
    await pg.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(comptes()), contentType: "application/json" }));
    await pg.route(/horaires\/eleves\.json/, r => r.fulfill({ body: JSON.stringify({ groupes: { "2608PLC1": { nom: "DEP 1", f: "horaires/groupe-2608PLC1.chiffre.json" }, "2609PLC1": { nom: "Erreur", f: "horaires/groupe-2609PLC1.chiffre.json" } } }), contentType: "application/json" }));
    await pg.route(/horaires\/groupe-\w+\.chiffre\.json/, r => { const f = r.request().url().match(/horaires\/groupe-\w+\.chiffre\.json/)[0]; r.fulfill({ body: HOR2[f] || HOR[f], contentType: "application/json" }); });
    await pg.route(/api\.github\.com/, r => r.abort());
    await pg.route(/\/coffre\.js/, r => r.fulfill({ body: "", contentType: "application/javascript" }));
    await pg.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      if (!SIM[f]) return r.fulfill({ status: 200, body: /lire|liste/.test(f) ? "[]" : "true", contentType: "application/json", headers: h });
      r.fulfill({ body: JSON.stringify(SIM[f](a)), contentType: "application/json", headers: h }); }); };
  const q = await page(b, { serviceWorkers: "block", viewport: { width: 1280, height: 800 } }, "essai.admin"); await prep(q, () => C); q.setDefaultNavigationTimeout(90000);
  await q.context().addInitScript(() => { localStorage["magJeton|essai.admin"] = JSON.stringify("bon"); });
  await q.goto(BASE + "index.html"); await attendre(400);
  await q.evaluate(async jwk => { const priv = await crypto.subtle.importKey("jwk", Object.assign({}, jwk, { ext: false }), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
    await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "essai.admin", priv }, "session"); t.oncomplete = ok; }; }); }, A.jwk);
  await q.goto(BASE + "index.html?essai=1#dossier=rien"); await q.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.admin && ACCES._cx.brouillon(), null, { timeout: 30000 }); await attendre(1200);
  await q.evaluate(async () => { await ACCES._cx.charger(); window.__pub = 0; ACCES._cx.publier = async () => { window.__pub++; return "publie"; }; });
  const K = { c: "12345", k: "K7Q9X2", p: "Kaleb" }, N = { c: "23456", k: "QW12ER", p: "Noé" }, L = { c: "34567", k: "ZZ12ER", p: "Léa" }, X = { c: "45678", k: "XX12ER", p: "Parti" };
  await q.evaluate(async ([K, N, L, X]) => { await CARTE_CX.activerTous([{ g: "2609PLC1", eleves: [K, N, X] }, { g: "2608PLC1", eleves: [L] }]); }, [K, N, L, X]);
  const idDe = o => q.evaluate(o => CARTE_CX._t.idDe(o), o), iK = await idDe(K), iN = await idDe(N), iL = await idDe(L), iX = await idDe(X);
  vrai(T.carte[iK].compte === "2609plc1" && T.carte[iL].compte === "2608plc1", "Préparation des cartes d'essai");
  Object.assign(T.carte[iK], { etat: "active", attente: null, nip: "x", env: "x" });   /* Kaleb avait déjà choisi son NIP dans 2609 */
  const r = await q.evaluate(async E => { const p0 = window.__pub, r = await CARTE_CX.deplacerGroupe("2609PLC1", "2608PLC1", E); const br = ACCES._cx.brouillon(), X = ACCES._cx.extra();
    const cles = f => Object.keys(JSON.parse(X[f] || "{}").cles || {});
    return { r, pub: window.__pub - p0, ancien: !!br.comptes["2609plc1"], neuf: !!(br.comptes["2608plc1"] && br.comptes["2608plc1"].eleve), h8: cles("horaires/groupe-2608PLC1.chiffre.json"), h9: cles("horaires/groupe-2609PLC1.chiffre.json"),
      livres: Object.values(br.livres).some(l => l.cles && l.cles["2609plc1"]) }; }, [K, N, L]);
  vrai(r.r.nip === 1 && r.r.deplacees === 2 && r.r.ancienRetire && !r.r.err && r.pub === 1, "deplacerGroupe : " + JSON.stringify(r));
  vrai(["2608plc1"].every(c => [iK, iN, iL].every(i => T.carte[i].compte === c)) && T.carte[iK].etat === "attente" && T.carte[iN].etat === "attente" && T.carte[iX].etat === "desactivee", "Cartes : " + JSON.stringify(T.carte));
  vrai(!r.ancien && r.neuf && !r.livres && r.h8.includes("2608plc1") && !r.h9.includes("2609plc1"), "Ancien compte, horaire : " + JSON.stringify(r));
  vrai(T.audit.some(x => /groupe_renomme 2609plc1>2608plc1/.test(x)), "Journal : " + T.audit);
  C2 = await q.evaluate(() => JSON.parse(JSON.stringify(ACCES._cx.brouillon()))); Object.assign(HOR2, await q.evaluate(() => ACCES._cx.extra()));
  vrai(!q.errs.length, q.errs.join(" | "));
  await q.context().close();
  /* l'élève (Kaleb) entre avec sa carte : il rechoisit son NIP, puis il est dans le compte du groupe 2608plc1 */
  const s = await page(b, { serviceWorkers: "block", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await prep(s, () => C2); s.setDefaultNavigationTimeout(90000);
  await s.goto(BASE + "index.html"); await s.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 }); await attendre(400);
  await s.evaluate(() => { ACCES.connexionCarte("MP-12345-K7Q9X2").catch(e => { window.__e = e.message; }); });
  for (let i = 0; i < 2; i++) { await s.waitForFunction(i => document.querySelector("#cxOv #cxNip") && (i === 0 ? /Choisis ton NIP/ : /Confirme ton NIP/).test(document.getElementById("cxOv").textContent), i, { timeout: 30000 });
    await s.fill("#cxOv #cxNip", "TRW86"); await s.press("#cxOv #cxNip", "Enter"); await attendre(300); }
  await s.waitForFunction(() => ACCES.session && ACCES.session.id, null, { timeout: 30000 });
  vrai(await s.evaluate(() => ACCES.session.id) === "2608plc1", "Élève : compte " + await s.evaluate(() => ACCES.session.id));
  vrai(!s.errs.length, s.errs.join(" | "));
  await s.context().close();
});
test("Connexion élève par carte : groupe de l'atelier activé, élève de vendredi (Mon accès) → NIP, numéro d'élève seul refusé sur un nouvel appareil, carte + NIP, code d'activation, blocage à 10, Débloquer, limite par appareil, NIP remis à zéro, désactivée, horaire DEP 1 seulement, carte d'essai, aucun prénom envoyé, mot de passe de groupe coupé ou retiré", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), B = x => Buffer.from(x).toString("base64"), zlib = require("zlib"), CAP = process.env.CAPTURES;
  const EC = { name: "ECDH", namedCurve: "P-256" };
  const paire = async () => { const kp = await sub.generateKey(EC, true, ["deriveBits"]); return { jwk: await sub.exportKey("jwk", kp.privateKey), raw: new Uint8Array(await sub.exportKey("raw", kp.publicKey)) }; };
  const L = await paire(), A = await paire(), rawDe = pub => Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(L.jwk.d, "base64url")));
  const envPour = async (brut, raw) => { const e = await sub.generateKey(EC, true, ["deriveBits"]), pub = await sub.importKey("raw", raw, EC, false, []);
    const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: pub }, e.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
    const i = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: i }, k, brut)), ep = new Uint8Array(await sub.exportKey("raw", e.publicKey));
    return "E" + B(Buffer.concat([ep, i, c])); };
  const chiffrerGz = async (brut, txt) => { const k = await sub.importKey("raw", brut, "AES-GCM", false, ["encrypt"]), i = crypto.getRandomValues(new Uint8Array(12));
    return Buffer.concat([i, Buffer.from(await sub.encrypt({ name: "AES-GCM", iv: i }, k, zlib.gzipSync(Buffer.from(txt))))]); };
  const kLivre = crypto.getRandomValues(new Uint8Array(32)), LIVRE = await chiffrerGz(kLivre, "<html><body><h1>Livre d'essai du groupe</h1></body></html>");
  const HOR = {}; for (const g of ["2608PLC1", "2508PLC1"]) { const k = crypto.getRandomValues(new Uint8Array(32)); HOR["horaires/groupe-" + g + ".chiffre.json"] = JSON.stringify({ v: 1, cles: { "essai.admin": await envPour(k, A.raw) }, d: B(await chiffrerGz(k, JSON.stringify({ groupe: g }))) }); }
  const C = comptesEssai(); let C2 = null; const HOR2 = {};
  C.comptes["essai.groupe"] = { nom: "Essai groupe", eleve: true, pub: { kty: "EC", crv: "P-256", x: L.jwk.x, y: L.jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  C.comptes["2602egi1"] = Object.assign({}, C.comptes["essai.groupe"], { nom: "Groupe 2602EGI1 (ancien, mot de passe)" });   /* 29 nov. : ancien compte de groupe à remplacer */
  C.comptes["essai.admin"] = { nom: "Essai admin", admin: true, pub: { kty: "EC", crv: "P-256", x: A.jwk.x, y: A.jwk.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, prog: [] };
  C.livres["essai-carte"] = { cles: { "essai.admin": await envPour(kLivre, A.raw) } };
  /* ---- serveur simulé (mêmes règles que outils/carte-connexion.sql) ou vrai Postgres ---- */
  const PG = process.env.CARTE_PG, cp = require("child_process");
  const T = { groupe: {}, carte: {}, dev: [], mdp: true, audit: [], boite: [] };
  const parCode = h => Object.entries(T.carte).find(([, c]) => c.code_h === h) || [null, null];
  const pause = app => app && T.dev.filter(e => e.app === app && e.t > Date.now() - 3600000).length >= 20 ? 3600 : 0;
  const adm = a => a.p_ens === "essai.admin" && a.p_jeton === "bon";
  const apresEchec = (c, app) => { T.dev.push({ t: Date.now(), app }); c.echecs++; if (c.echecs === 10) T.boite.push("Carte bloquée"); if (c.echecs >= 10) return { r: "bloquee" }; return pause(app) ? { r: "pause", s: 3600 } : { r: "mauvais" }; };
  const SIM = {
    carte_acces_debut: a => { if (pause(a.p_app)) return { r: "pause", s: 3600 }; const [id, c] = parCode(a.p_code_h);
      if (c && c.etat === "active" && c.echecs >= 10) return { r: "bloquee" };
      if (!c || c.etat === "desactivee" || (a.p_id && a.p_id !== id)) { T.dev.push({ t: Date.now(), app: a.p_app }); return { r: "non" }; }
      if (c.etat === "attente") return a.p_id === id && c.attente ? { r: "choisir", a: c.attente } : { r: "activation", compte: c.compte };
      return { r: "nip", sel: c.sel, compte: c.compte }; },
    carte_acces_code_activation: a => { const [, c] = parCode(a.p_code_h); if (!c || c.etat !== "attente" || !c.act) return { r: "non" };
      if (c.act !== a.p_act) { if (++c.actE >= 5) { c.act = null; return { r: "non" }; } return { r: "mauvais" }; } return { r: "choisir", a: c.actBlob }; },
    carte_acces_activer: a => { if (pause(a.p_app)) return { r: "pause", s: 3600 }; const [id, c] = parCode(a.p_code_h); if (!c || c.etat !== "attente") return { r: "non" };
      if (!(a.p_preuve === id && c.attente) && !(c.act && c.act === a.p_preuve)) return { r: "mauvais" };
      Object.assign(c, { etat: "active", attente: null, act: null, sel: a.p_sel, nip: a.p_verif, env: a.p_env, echecs: 0 }); return { r: "ok", env: a.p_env, g: T.groupe[c.compte].g }; },
    carte_acces_ouvrir: a => { if (pause(a.p_app)) return { r: "pause", s: 3600 }; const [, c] = parCode(a.p_code_h); if (!c || c.etat !== "active") return { r: "non" };
      if (c.echecs >= 10) return { r: "bloquee" }; if (c.nip !== a.p_verif) return apresEchec(c, a.p_app);
      c.echecs = 0; c.derniere = new Date().toISOString(); return { r: "ok", env: c.env, g: T.groupe[c.compte].g, compte: c.compte }; },
    carte_acces_nip_changer: a => { if (pause(a.p_app)) return { r: "pause", s: 3600 }; const [, c] = parCode(a.p_code_h); if (!c || c.etat !== "active") return { r: "non" };   /* 4 déc. : outils/carte-nip.sql */
      if (c.echecs >= 10) return { r: "bloquee" }; if (c.nip !== a.p_verif) return apresEchec(c, a.p_app); Object.assign(c, { sel: a.p_sel, nip: a.p_verif_nv, env: a.p_env, echecs: 0 }); return { r: "ok" }; },
    carte_mdp_groupe: () => T.mdp,
    carte_groupe_lire: a => adm(a) ? { mdp_groupe: T.mdp, groupes: Object.entries(T.groupe).map(([compte, g]) => ({ compte, env: g.env, g: g.g, emp: g.emp, cartes: Object.entries(T.carte).filter(([, c]) => c.compte === compte).map(([id, c]) => ({ id, etat: c.etat, derniere: c.derniere, bloquee: c.etat === "active" && c.echecs >= 10, echecs: c.echecs, act: !!c.act })) })) } : null,
    carte_groupe_ecrire: a => { if (!adm(a)) return false; T.groupe[a.p_compte] = { env: a.p_env, g: a.p_g, emp: a.p_emp }; return true; },
    carte_acces_preparer: a => { if (!adm(a) || !T.groupe[a.p_compte]) return -1; let n = 0;
      for (const x of a.p_cartes) { const neuve = { code_h: x.code_h, compte: a.p_compte, etat: "attente", attente: x.a, echecs: 0, actE: 0 };
        if (a.p_forcer) { for (const [i, c] of Object.entries(T.carte)) if (c.code_h === x.code_h && i !== x.id) delete T.carte[i]; T.carte[x.id] = neuve; n++; }
        else if (!T.carte[x.id] && !parCode(x.code_h)[0]) { T.carte[x.id] = neuve; n++; } }
      return n; },
    carte_acces_activation: a => { const c = T.carte[a.p_id]; if (!adm(a) || !c || c.etat !== "attente") return false; Object.assign(c, { act: a.p_act, actBlob: a.p_blob, actE: 0 }); return true; },
    carte_acces_debloquer: a => { const c = T.carte[a.p_id]; if (!adm(a) || !c || c.etat !== "active") return false; c.echecs = 0; return true; },
    carte_acces_desactiver: a => { if (!adm(a)) return -1; let n = 0; for (const [id, c] of Object.entries(T.carte)) if (c.etat !== "desactivee" && ((a.p_ids || []).includes(id) || (!a.p_ids && c.compte === a.p_compte))) { Object.assign(c, { etat: "desactivee", attente: null, nip: null, env: null }); n++; } return n; },
    carte_acces_purger: a => adm(a) ? 0 : -1,
    carte_mdp_groupe_regler: a => { if (!adm(a)) return false; T.mdp = !!a.p_on; return true; },
    carte_noter: a => { if (!adm(a)) return false; T.audit.push(a.p_action); return true; },
  };
  const TYPES = { p_cartes: "jsonb", p_forcer: "boolean", p_on: "boolean", p_jours: "int", p_ids: "text[]" };
  const psql = sql => { const [h, port] = PG.split(":"); return cp.execFileSync("psql", ["-h", h, "-p", port, "-U", "postgres", "-d", "t", "-tAq", "-v", "ON_ERROR_STOP=1", "-f", "-"], { input: sql }).toString().trim(); };
  const pgAppel = (f, a) => { if (f === "carte_groupe_lire" || f === "carte_groupe_ecrire" || /^carte_(acces_(preparer|activation|debloquer|desactiver|purger)|mdp_groupe_regler|noter)$/.test(f)) a = Object.assign({}, a, { p_ens: a.p_ens === "essai.admin" && a.p_jeton === "bon" ? "jeremy.raymond" : a.p_ens });
    const j = JSON.stringify(a).replace(/'/g, "''"), args = Object.keys(a).map(k => k + " => " + (TYPES[k] === "text[]" ? "(select array_agg(x) from jsonb_array_elements_text(j.v->'" + k + "') x)" : TYPES[k] ? "(j.v->'" + k + "')::text::" + TYPES[k] : "(j.v->>'" + k + "')"));
    const out = psql("set request.headers = '{\"x-forwarded-for\":\"10.0.0.7\"}';\nselect public." + f + "(" + args.join(", ") + ")::text from (select '" + j + "'::jsonb v) j;"); return out === "" ? null : JSON.parse(out); };
  const ENVOIS = [];
  const prep = async (pg, comptes) => {
    await pg.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(comptes()), contentType: "application/json" }));
    await pg.route(/livres\/essai-carte\.chiffre/, r => r.fulfill({ body: LIVRE, contentType: "application/octet-stream" }));
    await pg.route(/horaires\/eleves\.json/, r => r.fulfill({ body: JSON.stringify({ groupes: { "2608PLC1": { nom: "DEP 1", f: "horaires/groupe-2608PLC1.chiffre.json" }, "2508PLC1": { nom: "DEP 3", f: "horaires/groupe-2508PLC1.chiffre.json" } } }), contentType: "application/json" }));
    await pg.route(/horaires\/groupe-\w+\.chiffre\.json/, r => { const f = r.request().url().match(/horaires\/groupe-\w+\.chiffre\.json/)[0]; r.fulfill({ body: HOR2[f] || HOR[f], contentType: "application/json" }); });
    await pg.route(/api\.github\.com/, r => r.abort());
    await pg.route(/\/coffre\.js/, r => r.fulfill({ body: "", contentType: "application/javascript" }));   /* sans le coffre : pas de rechargement de la page après chaque connexion (machine lente) */
    await pg.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], a = JSON.parse(r.request().postData() || "{}"); ENVOIS.push(f + " " + (r.request().postData() || ""));
      const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      if (!/^carte_/.test(f) || !SIM[f]) return r.fulfill({ status: 200, body: /lire|liste/.test(f) ? "[]" : "true", contentType: "application/json", headers: h });
      let o; try { o = PG ? pgAppel(f, a) : SIM[f](a); } catch (e) { return r.fulfill({ status: 500, body: JSON.stringify({ message: e.message }), headers: h }); }
      r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: h }); }); };
  /* ---- administrateur (clé réelle dans IndexedDB; panneau d'administration ouvert = brouillon) ---- */
  const p = await page(b, { serviceWorkers: "block", viewport: { width: 1280, height: 800 } }, "essai.admin"); await prep(p, () => C); p.setDefaultNavigationTimeout(90000);
  await p.context().addInitScript(() => { localStorage["magJeton|essai.admin"] = JSON.stringify("bon"); });
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(async jwk => { const priv = await crypto.subtle.importKey("jwk", Object.assign({}, jwk, { ext: false }), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
    await new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "essai.admin", priv }, "session"); t.oncomplete = ok; }; }); }, A.jwk);
  await p.goto(BASE + "index.html?essai=1#dossier=rien"); await p.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.admin && ACCES._cx.brouillon(), null, { timeout: 30000 }); await attendre(1200);
  const cliquer = sel => p.waitForFunction(s => { const b = document.querySelector(s); if (!b || b.disabled) return false; b.click(); return true; }, sel, { timeout: 30000 });   /* clic sans attendre la fin des animations (machine chargée) */
  const EL = [{ c: "12345", k: "K7Q9X2", p: "Kaleb" }, { c: "23456", k: "QW12ER", p: "Léa" }];
  const dlgTxt = () => p.evaluate(() => document.getElementById("cxEssaiDlg").textContent);
  const attendreDlg = re => p.waitForFunction(r => new RegExp(r).test(document.getElementById("cxEssaiDlg").textContent), re, { timeout: 30000 });
  const ouvrirAdmin = async o => { await p.evaluate(async o => { let d = document.getElementById("cxEssaiDlg"); if (!d) { d = document.createElement("dialog"); d.id = "cxEssaiDlg"; document.body.appendChild(d); }
    await ACCES._cx.charger(); await CARTE_CX.admin(d, Object.assign({ toast: t => { window._toast = t; } }, o)); }, o); await attendre(300); };
  const ADM1 = { g: "2608PLCA1", eleves: EL };
  /* 29 nov. (Jeremy : « plus d'étape Activer les cartes ») : activation automatique en une action (compte du groupe, programme du code, cartes, horaire, UNE publication) */
  await p.evaluate(async () => { await ACCES._cx.charger(); window.__pub = 0; ACCES._cx.publier = async () => { window.__pub++; return "publie"; }; });
  vrai(JSON.stringify(await p.evaluate(async E => (await CARTE_CX.aActiver([{ g: "2608PLCA1", eleves: E }])).map(x => x.g), EL)) === '["2608PLCA1"]', "Groupe pas encore activé : pas repéré");
  const ra = await p.evaluate(async E => { const r = await CARTE_CX.activerTous([{ g: "2608PLCA1", eleves: E }]); return { n: r.faits[0].n, hor: r.faits[0].hor, pub: r.pub, err: r.err, nPub: window.__pub }; }, EL);
  vrai(ra.n === 2 && ra.hor === "DEP 1" && ra.pub === "publie" && !ra.err && ra.nPub === 1, "Activation en un clic (cartes + horaire + 1 publication) : " + JSON.stringify(ra));
  vrai(await p.evaluate(() => { const c = ACCES._cx.brouillon().comptes["2608plca1"]; return !!(c && c.eleve && !c.priv && c.prog.length && c.prog.every(x => /plomberie/i.test(x))); }), "Compte de groupe 2608plca1 pas créé, avec un mot de passe ou sans le programme déduit du code");
  vrai(!(await p.evaluate(async E => (await CARTE_CX.aActiver([{ g: "2608PLCA1", eleves: E }])).length, EL)), "Groupe déjà activé : activé de nouveau");
  /* fenêtre des cartes : la liste et les actions par élève seulement (plus d'Activer, de mot de passe de groupe ni d'interrupteur) */
  await ouvrirAdmin(ADM1);
  vrai(/Kaleb[\s\S]*NIP pas encore choisi/.test(await dlgTxt()) && !(await p.$("#cxEssaiDlg [data-ok], #cxEssaiDlg #cxT, #cxEssaiDlg #cxM, #cxEssaiDlg [data-retmdp], #cxEssaiDlg [data-off]")), "Fenêtre des cartes : liste ou anciens réglages " + (await dlgTxt()).slice(0, 200));
  if (CAP) await p.screenshot({ path: CAP + "/admin-cartes.png" });
  /* carte d'essai : « Activer ma carte d'essai » en bas (horaire DEP 1 par défaut) */
  await p.fill("#cxEssaiDlg #cxX", "MP-69696-ESS4I9"); await cliquer("#cxEssaiDlg [data-essai]"); await attendreDlg("Carte d'essai prête · horaire DEP 1");
  /* « Publier » simulé : comptes.json = brouillon (+ livre d'essai pour les groupes), fichiers d'horaire joints */
  const publier = async () => { const D = await p.evaluate(() => JSON.parse(JSON.stringify(ACCES._cx.brouillon()))), X = await p.evaluate(() => ACCES._cx.extra());
    for (const id of ["2608plca1", "essai"]) if (D.comptes[id]) D.livres["essai-carte"].cles[id] = await envPour(kLivre, rawDe(D.comptes[id].pub));
    C2 = D; Object.assign(HOR2, X); return { D, X }; };
  let { X } = await publier();
  vrai(X["horaires/groupe-2608PLC1.chiffre.json"] && !X["horaires/groupe-2508PLC1.chiffre.json"], "Horaire : fichiers joints " + Object.keys(X));
  vrai(Object.keys(JSON.parse(X["horaires/groupe-2608PLC1.chiffre.json"]).cles).sort().join() === "2608plca1,essai,essai.admin", "Enveloppes de l'horaire DEP 1");
  /* ---- élève de vendredi : Mon accès déjà sur son cellulaire → « Choisis ton NIP » (4 chiffres) ---- */
  const eleve = async (mpCarte, vp) => { const q = await page(b, { serviceWorkers: "block", viewport: vp || { width: 390, height: 844 }, hasTouch: true, isMobile: !vp, colorScheme: "light" }); await prep(q, () => C2 || C); q.setDefaultNavigationTimeout(90000);
    if (mpCarte) await q.context().addInitScript(m => { localStorage.mpCarte = JSON.stringify(m); }, mpCarte);
    await q.goto(BASE + "index.html"); await q.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 }); await attendre(400); return q; };
  let q = await eleve({ c: "MP-12345-K7Q9X2", g: "2608PLCA1", p: "Kaleb", t: 1 });
  const touche = (pg, x) => pg.waitForFunction(x => { const b = document.querySelector('#cxOv [data-n="' + x + '"]'); if (!b || b.disabled) return false; b.click(); return true; }, x, { timeout: 30000 });
  const pave = async (pg, n) => { for (const x of n) await touche(pg, x); if (n.length !== 5) await touche(pg, "ok"); };
  /* 30 nov. : NIP de 5 lettres et chiffres (clavier normal, champ #cxNip, Entrée) */
  const nip = async (pg, v) => { await pg.waitForSelector("#cxOv #cxNip", { timeout: 30000 }); await pg.fill("#cxOv #cxNip", v); await pg.press("#cxOv #cxNip", "Enter"); };
  const titre = (pg, re) => pg.waitForFunction(r => { const h = document.querySelector("#cxOv h2"); return h && new RegExp(r).test(h.textContent); }, re, { timeout: 30000 });
  const err = (pg, re) => pg.waitForFunction(r => new RegExp(r).test(document.querySelector("#cxOv .cx-err:not([hidden])")?.textContent || ""), re, { timeout: 30000 }).catch(async x => { throw new Error("attendu « " + re + " », vu « " + await pg.evaluate(() => (document.querySelector("#cxOv h2")?.textContent || "") + " / " + (document.querySelector("#cxOv .cx-err")?.textContent || "")) + " »"); });
  const session = (pg, id) => pg.waitForFunction(i => ACCES.session && ACCES.session.id === i, id, { timeout: 30000 });
  const stable = async pg => { await attendre(3500); await pg.waitForLoadState("load"); await pg.waitForFunction(() => window.ACCES && ACCES.estPret && document.getElementById("accesOv").hidden, null, { timeout: 30000 }).catch(() => {}); };
  const dlg = async pg => { await stable(pg); if (await pg.evaluate(async () => { document.getElementById("cxOv")?.remove(); if (!ACCES.session) return false; await ACCES.deconnexion(); return true; })) await stable(pg);   /* la déconnexion peut aussi recharger */
    await pg.evaluate(() => { document.getElementById("cxOv")?.remove(); ACCES.dlgConnexion(); }); await attendre(300); };
  await dlg(q); vrai(/Kaleb/.test(await q.textContent("#acMaCarte")), "Mon accès : bouton « Entrer avec Mon accès (Kaleb) » absent");
  await q.evaluate(() => document.getElementById("acMaCarte").click()); await titre(q, "Choisis ton NIP");
  /* 30 nov. (Jeremy) : 5 lettres et chiffres, au moins 2 lettres; 4 ou 5 chiffres refusés; trop simples refusés; minuscules = majuscules */
  await nip(q, "1472"); await err(q, "5 lettres et chiffres, au moins 2 lettres");
  await nip(q, "14725"); await err(q, "5 lettres et chiffres, au moins 2 lettres");
  await nip(q, "A1472"); await err(q, "au moins 2 lettres");
  await nip(q, "ÉB147"); await err(q, "sans accent");
  await nip(q, "ABCD7"); await err(q, "trop facile");
  await nip(q, "KAL47"); await err(q, "trop facile");   /* début du prénom (Kaleb, Mon accès) */
  await nip(q, "QW234"); await err(q, "trop facile");   /* 3 chiffres du numéro d'élève (12345) */
  await nip(q, "AB123"); await err(q, "trop facile");   /* « 123 » est dans 12345 (AB123 est accepté pour Léa, 23456, plus bas) */
  await nip(q, "12345"); await err(q, "c'est ton numéro d'élève");
  await nip(q, "KQ741"); await titre(q, "Confirme"); await nip(q, "KQ742"); await titre(q, "Choisis ton NIP"); await err(q, "pas pareils");
  await nip(q, "kq741"); await titre(q, "Confirme"); if (CAP) await q.screenshot({ path: CAP + "/cellulaire-nip.png" }); await nip(q, "KQ741");
  await session(q, "2608plca1");
  const lire = pg => pg.evaluate(async () => { try { const h = await ACCES.ouvrir({ fichier: "essai-carte" }); const o = await ACCES.lireProtege("horaires/groupe-2608PLC1.chiffre.json");
    let d3 = "refusé"; try { await ACCES.lireProtege("horaires/groupe-2508PLC1.chiffre.json"); d3 = "ouvert"; } catch (e) {}
    return /Livre d'essai/.test(h) && o.groupe === "2608PLC1" && d3 === "refusé" ? "ok" : "contenu " + d3; } catch (e) { return e.message; } });
  vrai(await lire(q) === "ok", "Kaleb : livre, horaire DEP 1 (et pas DEP 3) : " + await lire(q));
  /* 30 nov. : Mon accès (carte.html) → « Horaire de mon groupe » s'ouvre avec la session carte + NIP (horaire-groupe.js remplacé par un témoin) */
  const monAcces = async pg => { await pg.addInitScript(() => { window.mpHoraire = { async ouvrir(o){ window.__hg = { g: o.groupe, f: o.fichier, el: o.eleve, d: await o.acces.lireProtege(o.fichier) }; return true; } }; });
    await pg.goto(BASE + "carte.html"); await pg.waitForSelector("#bHor:not([hidden])", { timeout: 15000 }); await pg.click("#bHor");
    await pg.waitForFunction(() => window.__hg, null, { timeout: 15000 }); return pg.evaluate(() => window.__hg); };
  { const h = await monAcces(q); vrai(h.g === "2608PLC1" && h.el && h.d.groupe === "2608PLC1", "Mon accès (élève activé par NIP) : horaire " + JSON.stringify(h)); }
  await q.goto(BASE + "index.html"); await q.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 });
  /* ---- même appareil : numéro d'élève retenu → seulement « Ton NIP »; 9 erreurs + bon = ok; 10 = bloquée; Débloquer ---- */
  await dlg(q); await q.evaluate(() => document.getElementById("acCode").click()); await titre(q, "Ton NIP"); vrai(await q.$("#cxOv #cxLien"), "« Pas toi ? » absent");
  for (let i = 0; i < 9; i++) { await nip(q, "ZZ999"); await err(q, "Numéro d'élève ou NIP incorrect"); await q.evaluate(() => { const e = document.querySelector("#cxOv .cx-err"); e.hidden = true; e.textContent = ""; }); }
  await nip(q, "kq741"); await session(q, "2608plca1");   /* minuscules = majuscules */
  await dlg(q); await q.evaluate(() => document.getElementById("acCode").click()); await titre(q, "Ton NIP");
  for (let i = 0; i < 10; i++) { await nip(q, "ZZ999"); await err(q, i < 9 ? "incorrect" : "bloquée"); if (i < 9) await q.evaluate(() => { const e = document.querySelector("#cxOv .cx-err"); e.hidden = true; e.textContent = ""; }); }
  if (CAP) await q.screenshot({ path: CAP + "/cellulaire-bloquee.png" });
  await dlg(q); await q.evaluate(() => document.getElementById("acCode").click()); await err(q, "bloquée");
  vrai(T.boite.length === 1 || PG, "Pas d'avis « Carte bloquée » dans la boîte");
  const idDe = async ca => Buffer.from(await sub.digest("SHA-256", enc.encode("metier+|carte-acces|" + ca.c + "|" + ca.k))).toString("hex"), id1 = await idDe(EL[0]), id2 = await idDe(EL[1]);
  await ouvrirAdmin(ADM1); vrai(/bloquée/i.test(await dlgTxt()), "Admin : carte bloquée pas affichée");
  await cliquer('#cxEssaiDlg [data-deb="' + id1 + '"]'); await attendreDlg("débloquée");
  await dlg(q); await q.evaluate(() => document.getElementById("acCode").click()); await titre(q, "Ton NIP");
  /* 19 erreurs sur cet appareil jusqu'ici : la 20e → pause d'une heure pour l'appareil, même avec le bon NIP */
  await nip(q, "ZZ999"); await err(q, "Trop d'essais sur cet appareil");
  await nip(q, "KQ741"); await err(q, "Trop d'essais sur cet appareil");
  vrai(!(await q.evaluate(() => ACCES.session)), "Appareil en pause : NIP accepté");
  /* ---- nouvel appareil : le numéro d'élève seul est refusé; la carte scannée + NIP passe ---- */
  const r2 = await eleve(null); await dlg(r2); await r2.evaluate(() => document.getElementById("acCode").click()); await titre(r2, "Ton numéro d'élève");
  await pave(r2, "99999"); await err(r2, "Numéro d'élève inconnu");
  /* 29 nov. (Jeremy : carte obligatoire) : numéro d'élève tapé sur un nouvel appareil = refusé (le code n'est pas secret); la carte scannée passe */
  await pave(r2, "12345"); await err(r2, "nouvel appareil, scanne ta carte"); vrai(!(await r2.evaluate(() => ACCES.session)), "Nouvel appareil : numéro d'élève seul accepté");
  if (CAP) await r2.screenshot({ path: CAP + "/cellulaire-nouvel-appareil.png" });
  await r2.evaluate(() => { document.getElementById("cxOv")?.remove(); ACCES.connexionCarte("MP-12345-K7Q9X2").catch(() => {}); }); await titre(r2, "Ton NIP"); await nip(r2, "12345"); await err(r2, "c'est ton numéro d'élève");
  await nip(r2, "KQ741"); await session(r2, "2608plca1");
  /* ---- Léa n'a pas sa carte : code d'activation (8 chiffres, usage unique) puis NIP ---- */
  await dlg(r2); await r2.evaluate(() => { localStorage.removeItem("cxCode"); }); await r2.evaluate(() => document.getElementById("acCode").click()); await titre(r2, "Ton numéro d'élève"); await pave(r2, "23456"); await titre(r2, "bien toi"); await r2.click("#cxOui"); await titre(r2, "Code d'activation");
  await ouvrirAdmin(ADM1); await cliquer('#cxEssaiDlg [data-act="' + id2 + '"]'); await attendreDlg("Code d'activation de Léa : \\d{4} \\d{4}");
  const act = (await dlgTxt()).match(/Code d'activation de Léa : (\d{4}) (\d{4})/).slice(1).join("");
  await pave(r2, act.replace(/^(.)/, d => String((+d + 1) % 10))); await err(r2, "incorrect");
  await pave(r2, act); await titre(r2, "Choisis ton NIP"); await nip(r2, "AB123"); await titre(r2, "Confirme"); await nip(r2, "AB123"); await session(r2, "2608plca1");
  /* ---- NIP remis à zéro (Kaleb) puis carte désactivée ---- */
  const r3 = await eleve({ c: "MP-12345-K7Q9X2", g: "2608PLCA1", p: "Kaleb", t: 1 });
  await ouvrirAdmin(ADM1); await cliquer('#cxEssaiDlg [data-zero="' + id1 + '"]'); await attendreDlg("remis à zéro");
  await dlg(r3); await r3.evaluate(() => document.getElementById("acMaCarte").click()); await titre(r3, "Choisis ton NIP"); await nip(r3, "PQ258"); await titre(r3, "Confirme"); await nip(r3, "PQ258"); await session(r3, "2608plca1");
  /* 4 déc. : Mon accès → Paramètres → Changer mon NIP (vraie cryptographie, faux serveur) */
  if (!PG) { const ch = (a0, a1) => r3.evaluate(([a0, a1]) => CARTE_CX.changerNip("12345", a0, a1), [a0, a1]);
    vrai(await ch("PQ258", "ZK741") === "", "Changer le NIP : refusé");
    vrai(/NIP actuel incorrect/.test(await ch("PQ258", "MW963")), "Changer le NIP : l'ancien NIP marche encore");
    vrai(await ch("ZK741", "PQ258") === "", "Changer le NIP : le nouveau NIP n'ouvre pas la clé du groupe"); }
  /* 30 nov. : « … » → « Désactiver la carte » (confirmation au 2e toucher) dans la fenêtre des cartes */
  await ouvrirAdmin(ADM1); vrai(await p.locator('#cxEssaiDlg details.cxa-fin').count() === 1, "Fin de formation absente de la fenêtre des cartes");
  await p.evaluate(id => document.querySelector('#cxEssaiDlg details.cxa-m:has([data-des="' + id + '"]) summary').click(), id1);
  await cliquer('#cxEssaiDlg [data-des="' + id1 + '"]'); vrai(/Confirmer : Kaleb/.test(await dlgTxt()) && (PG || T.carte[id1].etat === "active"), "Désactiver sans confirmation");
  await cliquer('#cxEssaiDlg [data-des="' + id1 + '"]'); await attendreDlg("Carte de Kaleb désactivée");
  vrai(!(await p.$('#cxEssaiDlg [data-des="' + id1 + '"]')) && /Désactivée/.test(await dlgTxt()), "Carte désactivée : encore un menu ou état absent");
  await dlg(r3); await r3.evaluate(() => document.getElementById("acMaCarte").click()); await err(r3, "n'ouvre pas");
  /* 30 nov. : carte perdue (fiche de l'élève) : nouvelle carte préparée, ancienne refusée; plus de copie « carte seule » au coffre */
  await p.addScriptTag({ url: BASE + "js/eleve-cartes.js" }); const avant = ENVOIS.length;
  vrai(await p.evaluate(() => ELEVE_CARTES.transferer("23456", "QW12ER", "NV23LE")) === 0, "Nouvelle carte : transfert");
  const idN = await idDe({ c: "23456", k: "NV23LE" }), nouv = ENVOIS.slice(avant);
  vrai(PG || (!T.carte[id2] && T.carte[idN] && T.carte[idN].etat === "attente"), "Nouvelle carte : ancienne pas retirée ou nouvelle pas préparée");
  vrai(!nouv.some(x => /^coffre_ecrire/.test(x)) && nouv.some(x => /^carte_acces_preparer/.test(x)), "Nouvelle carte : ancienne copie « carte seule » encore transférée");
  const lb = await eleve({ c: "MP-23456-QW12ER", g: "2608PLCA1", p: "Léa", t: 1 }); await dlg(lb); await lb.evaluate(() => document.getElementById("acMaCarte").click()); await err(lb, "n'ouvre pas");
  await lb.evaluate(() => { document.getElementById("cxOv")?.remove(); ACCES.connexionCarte("MP-23456-NV23LE").catch(() => {}); }); await titre(lb, "Choisis ton NIP"); await lb.context().close();
  /* ---- carte d'essai : horaire DEP 1 seulement ---- */
  const e = await eleve({ c: "MP-69696-ESS4I9", g: "ESSAI", p: "Essai", t: 1 }); await dlg(e); await e.evaluate(() => document.getElementById("acMaCarte").click()); await titre(e, "Choisis ton NIP");
  await nip(e, "XY582"); await titre(e, "Confirme"); await nip(e, "XY582"); await session(e, "essai");
  vrai(await lire(e) === "ok", "Carte d'essai : horaire DEP 1 (et pas DEP 3) : " + await lire(e));
  { const h = await monAcces(e); vrai(h.g === "2608PLC1" && h.d.groupe === "2608PLC1", "Mon accès (carte d'essai) : horaire DEP 1 " + JSON.stringify(h)); }
  await e.goto(BASE + "index.html"); await e.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 });
  /* 30 nov. : Fin de formation : toutes les cartes du groupe désactivées; effacement (Loi 25) */
  await ouvrirAdmin(ADM1); await p.evaluate(() => { document.querySelector("#cxEssaiDlg details.cxa-fin").open = true; });
  await cliquer("#cxEssaiDlg [data-destous]"); await cliquer("#cxEssaiDlg [data-destous]"); await attendreDlg("désactivée");
  vrai(PG || Object.values(T.carte).filter(c => c.compte === "2608plca1").every(c => c.etat === "desactivee"), "Fin de formation : carte encore active");
  await p.evaluate(() => { document.querySelector("#cxEssaiDlg details.cxa-fin").open = true; }); await cliquer("#cxEssaiDlg [data-purger]"); await cliquer("#cxEssaiDlg [data-purger]"); await attendreDlg("30 jours|effacée");
  /* ---- ancien système retiré : le mot de passe de groupe ne marche plus; l'ancien compte est remplacé sans demander son mot de passe ---- */
  const parMdp = pg => pg.evaluate(async () => { document.getElementById("cxOv")?.remove(); if (ACCES.session) await ACCES.deconnexion(); try { await ACCES.connexion("2602egi1", "motdepasse1"); return "ok"; } catch (e) { return e.message; } });
  let r = await parMdp(e); vrai(/carte/.test(r), "Mot de passe de groupe accepté (" + r + ")");
  const vieux = C.comptes["2602egi1"].pub.x;
  const r2b = await p.evaluate(async () => { const r = await CARTE_CX.activerTous([{ g: "2602EGI1", eleves: [{ c: "34567", k: "ZZ34AB", p: "Zoé" }] }]); return { n: r.faits[0].n, err: r.err }; });
  vrai(r2b.n === 1 && !r2b.err, "Ancien compte : activation " + JSON.stringify(r2b));
  await publier(); vrai(!C2.comptes["2602egi1"].priv && C2.comptes["2602egi1"].pub.x !== vieux && /entretien/i.test(C2.comptes["2602egi1"].prog.join()), "Ancien compte pas remplacé (mot de passe, clé ou programme)");
  r = await parMdp(e); vrai(/carte/.test(r), "Ancien compte remplacé : connexion par mot de passe acceptée (" + r + ")");
  /* ---- iPad : écrans ---- */
  if (CAP) { const ip = await eleve(null, { width: 820, height: 1180 }); await dlg(ip); await ip.screenshot({ path: CAP + "/ipad-connexion.png" }); await ip.evaluate(() => document.getElementById("acCode").click()); await attendre(400); await pave(ip, "123"); await ip.screenshot({ path: CAP + "/ipad-code-eleve.png" }); await ip.context().close(); }
  /* ---- aucun prénom ni code de carte en clair au serveur ---- */
  const fuite = ENVOIS.filter(x => /^carte_/.test(x) && /Kaleb|L[ée]a\b|Zo[ée]|K7Q9X2|QW12ER|ESS4I9|"12345"|"23456"|"69696"/.test(x.replace(/[A-Za-z0-9+\/=_-]{40,}/g, "")));   /* 2 déc. (Gardien) : on ignore les longues chaînes chiffrées (base64 au hasard pouvait contenir « Zoe », échec GitHub) */
  vrai(!fuite.length, "Envoyé au serveur en clair : " + fuite.join(" | ").slice(0, 200));
  vrai(PG || T.audit.includes("mdp_groupe_retire") && T.audit.includes("horaire_donne"), "Actions non journalisées : " + T.audit);
  const errs = [p, q, r2, r3, e].flatMap(x => x.errs).filter(m => !/COFFRE is not defined/.test(m)); vrai(!errs.length, errs.join(" | "));   /* coffre.js retiré exprès (voir prep) */
  for (const x of [p, q, r2, r3, e]) await x.context().close();
});

/* 29 nov. (sécurité, faille 2) : clés des enseignants au serveur (outils/comptes-serveur.sql, simulé ici). Avant la migration : ancienne connexion +
   inscription automatique; Administration → Comptes : aperçu → Confirmer → Publier (comptes.json sans sel ni enveloppe); ensuite connexion par le serveur,
   pause après 5 erreurs, session hors ligne gardée, 1re connexion hors ligne refusée avec un message clair, changement de mot de passe (ancienne preuve). */
/* 30 nov. (Jeremy : « ça dit scanne ta carte, pas moyen d'ouvrir l'appareil photo ») : sans BarcodeDetector (iPad), la caméra s'ouvre quand même et jsQR lit le code QR (avec le logo) */
test("Connexion élève : « Scanner ma carte » sans BarcodeDetector (iPad) : caméra ouverte, code QR avec logo lu par jsQR", async b => {
  const p = await b.newPage(); const req = [];
  await p.route("**/rpc/**", r => { req.push(r.request().url()); r.fulfill({ status: 400, body: '{"message":"essai"}' }); });
  await p.addInitScript(() => { localStorage.bienvenueVu = "1"; delete window.BarcodeDetector;
    navigator.mediaDevices.getUserMedia = async () => { await window.__qrPret; const c = document.createElement("canvas"); c.width = c.height = 480; const x = c.getContext("2d");
      const dessine = () => { x.fillStyle = "#cfc8b8"; x.fillRect(0, 0, 480, 480); x.drawImage(window.__qr, 90, 90, 300, 300); }; dessine(); setInterval(dessine, 100); return c.captureStream(10); }; });
  await p.goto(BASE + "passeport.html");
  await p.evaluate(async () => { if (!window.QRLib) { const s = document.createElement("script"); s.src = "js/qrcode.js?v=2"; document.head.appendChild(s); await new Promise(r => s.onload = r); }
    await QRLib.logoPret(); const im = new Image(); im.src = QRLib.url("https://metierplus.app/carte.html#MP-12345-ABC123", { logo: true });
    window.__qr = im; window.__qrPret = new Promise(r => im.onload = r);
    const s = document.createElement("script"); s.src = "js/carte-connexion.js?v=14"; document.head.appendChild(s); await new Promise(r => s.onload = r);
    CARTE_CX.entrer(null, { scan: true }).catch(() => {}); });
  await p.waitForFunction(() => window.jsQR, null, { timeout: 10000 });
  for (let i = 0; i < 40 && !req.some(u => /carte_acces_debut/.test(u)); i++) await p.waitForTimeout(250);
  const ok = req.some(u => /carte_acces_debut/.test(u)); await p.close();
  if (!ok) throw new Error("code QR non lu : " + JSON.stringify(req));
  return "jsQR chargé, carte lue";
});

/* 30 nov. (Jeremy, capture de « Mon accès » sur iPhone : « c'est écrit scanne la carte, aucun moyen de la scanner ») : bouton « Scanner ma carte » sur carte.html */
test("Mon accès (carte.html) : bouton « Scanner ma carte » : caméra dans la page, carte lue, puis demande au serveur (NIP)", async b => {
  const p = await b.newPage(); const req = [];
  await p.route("**/rpc/**", r => { req.push(r.request().url()); r.fulfill({ status: 400, body: '{"message":"essai"}' }); });
  await p.addInitScript(() => { delete window.BarcodeDetector;
    navigator.mediaDevices.getUserMedia = async () => { const im = new Image(); im.src = QRLib.url("https://metierplus.app/carte.html#c=MP-12345-ABC123&g=2608PLC1&p=Kaleb", { logo: true }); await new Promise(r => im.onload = r);
      const c = document.createElement("canvas"); c.width = c.height = 480; const x = c.getContext("2d");
      const dessine = () => { x.fillStyle = "#cfc8b8"; x.fillRect(0, 0, 480, 480); x.drawImage(im, 90, 90, 300, 300); }; dessine(); setInterval(dessine, 100); return c.captureStream(10); }; });
  await p.goto(BASE + "carte.html"); await p.evaluate(() => QRLib.logoPret());
  const vis = await p.evaluate(() => { const s = document.getElementById("scan"); return !!s && !document.getElementById("vide").hidden && s.offsetHeight > 30; });
  await p.click("#scan");
  for (let i = 0; i < 60 && !req.some(u => /carte_acces_debut/.test(u)); i++) await p.waitForTimeout(250);
  const ok = req.some(u => /carte_acces_debut/.test(u)), brut = await p.evaluate(() => window.CARTE_CX.dernierScan()); await p.close();
  /* 30 nov. (Jeremy : « pourquoi il écrit le nom du groupe à la place du nom de l'élève ») : le prénom du code QR est gardé */
  if (!vis || !ok || !/&p=Kaleb/.test(brut)) throw new Error(JSON.stringify({ vis, ok, brut, req }));
  return "bouton visible, carte lue";
});

/* 30 nov. (Jeremy : « si je modifie le nom de l'élève, ça se modifie sur sa carte ? » / « Mon accès devrait être relié ») */
test("Mon accès (carte.html) : prénom et groupe repris du registre de l'enseignant (prénom chiffré avec la clé de la carte)", async b => {
  const nc = require("crypto"), te = new TextEncoder();
  const k = nc.createHash("sha256").update("metier+|carte|12345|ABC123").digest(), iv = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([iv, ci.update("Mathis"), ci.final(), ci.getAuthTag()]).toString("base64");
  const p = await b.newPage();
  await p.route("**/comptes.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ comptes: { "essai.prof": { nom: "Prof" }, "2608plc1": { nom: "Groupe 2608PLC1", eleve: true } } }) }));
  await p.route("**/rpc/coffre_lire", r => r.fulfill({ contentType: "application/json", body: JSON.stringify([{ data: JSON.stringify({ codes: { "2608PLC1": ["12345"] }, noms: { "12345": enc } }) }]) }));
  await p.route("**/rpc/**", r => r.fallback ? r.fallback() : r.continue());
  await p.addInitScript(() => { if (!sessionStorage.fait) { sessionStorage.fait = 1; localStorage.mpCarte = JSON.stringify({ c: "MP-12345-ABC123", g: "Groupe 2608PLC1", p: "Ancien", t: 1 }); } });
  await p.goto(BASE + "carte.html");
  await p.waitForFunction(() => document.getElementById("vP").textContent === "Mathis", null, { timeout: 10000 }).catch(() => {});
  const r = await p.evaluate(() => ({ p: document.getElementById("vP").textContent, g: document.getElementById("vG").textContent, L: JSON.parse(localStorage.mpCarte) })); await p.close();
  if (r.p !== "Mathis" || r.g !== "2608PLC1" || r.L.p !== "Mathis") throw new Error(JSON.stringify(r));
  return "prénom mis à jour";
});

/* 30 nov. (Jeremy : « quand tu te déconnectes, on devrait voir la dernière connexion pour une reconnexion rapide ») */
test("Mon accès (carte.html) : « Changer d'élève » : deux accès gardés sur l'appareil (équipe de deux sur un iPad), reprise en un toucher, Oublier", async b => {
  const p = await b.newPage();
  await p.route("**/rpc/**", r => r.fulfill({ contentType: "application/json", body: "[]" }));
  await p.addInitScript(() => { if (!sessionStorage.fait) { sessionStorage.fait = 1; localStorage.mpCarte = JSON.stringify({ c: "MP-12345-ABC123", g: "2608PLC1", p: "Kaleb", t: 1 });
    localStorage.mpCartes = JSON.stringify([{ c: "MP-54321-XYZ789", g: "2608PLC1", p: "Mathis", t: 1 }]); } });
  await p.goto(BASE + "carte.html"); await regOuvrir(p); await p.click("#oublier"); await attendre(300);
  const a = await p.evaluate(() => ({ vide: !document.getElementById("vide").hidden, noms: [...document.querySelectorAll("#dern [data-rep]")].map(x => x.textContent) }));
  await p.screenshot({ path: "/tmp/mon-acces-derniere.png" });
  await p.click("#dern [data-rep='1']"); await attendre(300);
  const r = await p.evaluate(() => ({ vue: !document.getElementById("vue").hidden, p: document.getElementById("vP").textContent }));
  await regOuvrir(p); await p.click("#oublier"); await attendre(200); await p.click("#dern [data-oub='0']"); await attendre(200);
  const x = await p.evaluate(() => ({ noms: [...document.querySelectorAll("#dern [data-rep]")].map(x => x.textContent) })); await p.close();
  if (!a.vide || a.noms.length !== 2 || !/Kaleb · 2608PLC1/.test(a.noms.join()) || !/Mathis/.test(a.noms.join()) || !r.vue || !r.p || x.noms.length !== 1) throw new Error(JSON.stringify({ a, r, x }));
  return "deux accès, reprise en un toucher";
});

/* 30 nov. (Jeremy : « quand je clique sur Mes livres, il me redemande de scanner ma carte ») */
test("Mon accès → Mes livres : la carte gardée sur l'appareil passe directement au NIP (pas de nouveau scan)", async b => {
  const p = await b.newPage(); const req = [];
  await p.route("**/rpc/carte_acces_debut", r => { req.push(r.request().url()); r.fulfill({ status: 400, body: '{"message":"essai"}' }); });
  await p.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.mpCarte = JSON.stringify({ c: "MP-12345-ABC123", g: "2608PLC1", p: "Kaleb", t: 1 }); });
  await p.goto(BASE + "index.html?macarte");
  for (let i = 0; i < 40 && !req.length; i++) await attendre(250);
  const cam = await p.evaluate(() => !!document.querySelector("#cxOv #cxScan") && /Entrer avec ma carte/.test(document.getElementById("cxOv").textContent)); await p.close();
  if (!req.length) throw new Error("la carte gardée n'a pas été utilisée" + (cam ? " (écran de scan)" : ""));
  return "NIP demandé avec la carte gardée";
});

/* 30 nov. (Jeremy : « un son à l'entrée d'une commande », iPad) : le son se débloque au premier toucher; la pastille le rappelle au comptoir */
/* 30 nov. (Jeremy : « côté élève, il écrit encore va chercher ta commande ») : une commande acceptée n'est pas encore prête */
/* 30 nov. (Jeremy : « un élève a fait une nouvelle commande et le panier la prend comme une modification ») */
test("Magasin (élève) : une modification restée en mémoire d'une commande déjà acceptée n'empêche pas une nouvelle commande", async b => {
  const p = await b.newPage();
  await p.route("**/rpc/**", r => r.fulfill({ contentType: "application/json", body: "null" }));
  await p.addInitScript(() => { if (sessionStorage.fait) return; sessionStorage.fait = 1; const J = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    J("magEleve", { code: "12345", cle: "ABC123", ens: "jeremy.raymond", groupe: "2608PLC1", prenom: "Kaleb" });
    J("magEnvois", [{ id: "x1", t: Date.now(), code: "12345", n: 1, items: [] }, { id: "x2", t: Date.now(), code: "12345", n: 1, items: [] }]);
    J("magEtats", { x1: "approuve", x2: "attente" }); J("magEdit", "x1"); });
  await p.goto(BASE + "magasin.html"); await attendre(1200);
  const a = await p.evaluate(() => { panier(); return { edX: !!document.getElementById("pEdX"), edit: JSON.parse(localStorage.magEdit || '""') }; });
  /* une commande qui attend encore son enseignant reste modifiable, avec « Faire plutôt une nouvelle commande » */
  const c = await p.evaluate(() => { localStorage.magEdit = JSON.stringify("x2"); panier(); const n = document.getElementById("pEdN"); const avant = !!document.getElementById("pEdX"); n && n.click(); return { avant, n: !!n, edit: JSON.parse(localStorage.magEdit || '""'), edX: !!document.getElementById("pEdX") }; });
  await p.close();
  if (a.edX || a.edit || !c.avant || !c.n || c.edit || c.edX) throw new Error(JSON.stringify({ a, c }));
  return "nouvelle commande possible";
});

/* 30 nov. (capture d'un élève : page ouverte depuis le matin = ancienne version) */
test("Magasin : la page revenue à l'écran se recharge si le site a été publié depuis", async b => {
  const p = await b.newPage(); let v = "A";
  await p.route("**/version.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ v }) }));
  await p.route("**/rpc/**", r => r.fulfill({ contentType: "application/json", body: "null" }));
  await p.goto(BASE + "magasin.html"); await attendre(1200); await p.evaluate(() => { window.__marque = 1; });
  v = "B"; await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await attendre(1500);
  const recharge = await p.evaluate(() => !window.__marque); await p.close();
  if (!recharge) throw new Error("pas rechargée");
  return "rechargée";
});

/* 30 nov. (Jeremy : « juger moi-même si c'est motivé ou non à la place de Vu » : motivée, non motivée, en attente de billet) */
/* 18 déc. (Jeremy : « les commandes du magasinier dans mon Portail, nouvel onglet, seulement mon compte administrateur ») */
test("Portail : onglet Comptoir (administrateur) = commandes du magasinier, en consultation", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" }), errs = [], cles = [], MJ = [];
  const now = Date.now(), L = [{ id: "c1", t: new Date(now - 30 * 60000).toISOString(), ens: "jeremy.raymond", groupe: "2608PLC1", code: "12345", prenom: null, items: [{ nom: "Coude 90° ABS 1 1/2", q: 2 }, { nom: "Té sanitaire ABS 3", q: 1 }], note: "", etat: "approuve", t_app: new Date(now - 12 * 60000).toISOString(), t_remis: null },
    { id: "c2", t: new Date(now - 90 * 60000).toISOString(), ens: "jeremy.raymond", groupe: "2608PLC1", code: "99999", prenom: null, items: [{ nom: "Manchon cuivre 1/2", q: 4 }], note: "", etat: "remis", t_app: new Date(now - 80 * 60000).toISOString(), t_remis: new Date(now - 5 * 60000).toISOString() }];
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], h = { "access-control-allow-origin": "*" };
    if (f === "panier_magasin_c") { cles.push(JSON.parse(r.request().postData()).p_cle); return r.fulfill({ contentType: "application/json", headers: h, body: JSON.stringify(L) }); }
    if (f === "magasin_acommander_liste_c") return r.fulfill({ contentType: "application/json", headers: h, body: JSON.stringify([{ id: 7, t: new Date(now - 3600000).toISOString(), n: "P2A0201", nom: "Adaptateur 1 1/4 M × 1 po à souder PEX-A", q: 20, note: "Il en reste 3", fait: false }, { id: 8, t: new Date().toISOString(), nom: "Vieux", q: 1, fait: true }]) });
    if (f === "magasin_acommander_maj_c") { MJ.push(JSON.parse(r.request().postData())); return r.fulfill({ contentType: "application/json", headers: h, body: "true" }); }
    r.fulfill({ contentType: "application/json", headers: h, body: "[]" }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("JETON-ESSAI-0123456789")); localStorage.setItem("passeportOutils", JSON.stringify({ el: { x1: { c: "12345", p: "Kaleb Test", g: "2608PLC1" } } })); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
  /* 18 déc. (« quand je glisse vers le haut, ça bogue ») : après un changement d'onglet, « tirer pour actualiser » déplace la page ET les boutons du haut ensemble */
  { await p.click('#ccSeg [data-cs="mag"]'); await attendre(600); await p.click('#ccSeg [data-cs="cmd"]'); await attendre(600);
    const T = (type, y) => p.evaluate(([type, y]) => { const t = new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y }); window.dispatchEvent(new TouchEvent(type, { touches: type === "touchend" ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); }, [type, y]);
    await T("touchstart", 200); for (let y = 210; y <= 420; y += 15) { await T("touchmove", y); await attendre(16); }
    const d = await p.evaluate(() => [document.querySelector("#ccSeg").getBoundingClientRect().bottom, (document.querySelector("#app .sec, #app .cmd, #app .videC")).getBoundingClientRect().top]);
    vrai(d[1] > d[0], "Portail : en tirant pour actualiser, le titre passe sous les boutons du haut " + d);
    await T("touchend", 420); await attendre(2500); }
  vrai(await p.locator('#ccSeg [data-cs="mag"]').count() === 1 && await p.locator('#ccBar [data-cc]').count() <= 6, "Portail : pas de bouton Comptoir (dans Commandes) pour l'administrateur, ou trop d'onglets");
  await p.click('#ccSeg [data-cs="mag"]'); await p.waitForSelector("#ccMag .cc-mc", { timeout: 6000 });
  const r = await p.evaluate(() => ({ n: document.querySelectorAll("#ccMag .cc-mc").length, a: document.querySelector("#ccMag .cc-mc:not(.pret)").textContent, pr: !!document.querySelector("#ccMag .cc-mc.pret"), badge: document.querySelector('#ccSeg [data-cs="mag"] .cc-n').textContent, pill: document.querySelector('#ccBar [data-cc="cmd"]').getAttribute("aria-current"), boutons: document.querySelectorAll("#ccMag .cc-mc button").length }));
  vrai(r.n === 2 && /Kaleb/.test(r.a) && /Coude 90/.test(r.a) && /approuvée il y a 12 min/.test(r.a) && r.pr && r.badge === "1" && r.pill === "page" && !/Commandé/.test(r.a), "Portail, Comptoir : " + JSON.stringify(r));
  vrai(/^prof:jeremy\.raymond:JETON-ESSAI/.test(cles[0] || ""), "Portail, Comptoir : clé enseignant pas envoyée " + cles[0]);
  await p.waitForSelector("#ccMag [data-acf]", { timeout: 4000 });
  vrai(await p.locator("#ccMag .cc-acl").count() === 1 && /Adaptateur 1 1\/4 M[\s\S]*Case Z-69[\s\S]*P2A0201[\s\S]*Il en reste 3/.test(await p.locator("#ccMag .cc-ac").innerText()) && /× 20/.test(await p.locator("#ccMag .cc-ac").innerText()), "Portail, Comptoir : liste « À commander » incomplète");
  await p.click("#ccMag [data-acf]"); await attendre(700);
  vrai(MJ.length === 1 && MJ[0].p_id === 7 && MJ[0].p_fait === true && !MJ[0].p_retirer && /^prof:/.test(MJ[0].p_cle) && !(await p.locator("#ccMag .cc-acl").count()), "Portail, Comptoir : « Commandé » " + JSON.stringify(MJ));
  await p.click('#ccSeg [data-cs="cmd"]'); await attendre(400); vrai(!(await p.isVisible("#ccMag")) && await p.isVisible("#app"), "Portail : « Mes commandes » ne revient pas");
  /* 18 déc. (« un nouvel onglet dans Commandes pour rechercher un article du magasin ») */
  await p.click('#ccSeg [data-cs="rech"]'); await p.waitForSelector("#ccRq"); await p.fill("#ccRq", "P2A0201"); await attendre(600);
  vrai(/Adaptateur 1 1\/4 M[\s\S]*P2A0201[\s\S]*Case Z-69/.test(await p.locator("#ccRr").innerText()) && (await p.getAttribute('#ccBar [data-cc="cmd"]', "aria-current")) === "page", "Chercher : P2A0201 pas trouvé " + (await p.locator("#ccRr").innerText()).slice(0, 200));
  await p.fill("#ccRq", "coude abs"); await attendre(600); vrai(await p.locator("#ccRr .cc-art").count() >= 3 && /Coude/i.test(await p.locator("#ccRr").innerText()), "Chercher : « coude abs » ne trouve rien");
  await p.fill("#ccRq", "Z69"); await attendre(600); vrai(/Case Z69/i.test(await p.locator("#ccRr").innerText()) && await p.locator("#ccRr .cc-art").count() >= 2, "Chercher : la case Z69 ne liste pas ses pièces");
  /* 23 déc. : catégories (tuiles à l'accueil, pastilles, « Afficher plus ») et modification par l'administrateur (clic droit / appui long) */
  { await p.fill("#ccRq", ""); await attendre(500); const nt = await p.locator("#ccRr .cc-rcat button").count();
    await p.click("#ccRr .cc-rcat button >> nth=0"); await attendre(500);
    const r = await p.evaluate(() => ({ n: document.querySelectorAll("#ccRr .cc-art").length, pr: (document.querySelector('#ccRc [aria-pressed="true"]') || {}).textContent || "", plus: !!document.querySelector("#ccRr .cc-rplus"), mat: !document.getElementById("ccRm").hidden, adm: !!(typeof COMPTES !== "undefined" && COMPTES[ENS] && COMPTES[ENS].admin) }));
    vrai(nt >= 5 && r.n === 40 && /Raccords/.test(r.pr) && r.plus && r.mat, "Chercher : catégories " + nt + " " + JSON.stringify(r));
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/chercher.png" });
    await p.locator("#ccRr .cc-art >> nth=0").click({ button: "right" }); await attendre(500);
    const f = await p.evaluate(() => { const d = document.querySelector(".cc-aset"); return d ? d.querySelector('[data-k="nom"]').value : ""; });
    vrai(r.adm ? f.length > 2 : !f, "Chercher : modification d'un article (admin " + r.adm + ") : « " + f + " »");
    if (process.env.CAPTURES && f) await p.screenshot({ path: process.env.CAPTURES + "/chercher-modifier.png" });
    await p.evaluate(() => { const x = document.querySelector(".cc-aset .hm-sx"); if (x) x.click(); document.querySelector('#ccRc [data-rc=""]').click(); }); await attendre(400); }
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-chercher.jpg", type: "jpeg", quality: 80 });
  await p.click('#ccSeg [data-cs="cmd"]'); await attendre(300);
  /* 18 déc. : Signaler dans l'onglet Dossiers pour l'administrateur */
  vrai(!(await p.isVisible('#ccBar [data-cc="sig"]')) && !(await p.isVisible('#ccBar [data-cc="abs"]')) && !(await p.isVisible("#ccSeg2")), "Portail : Signaler ou Absences encore dans la barre");
  await p.click('#ccBar [data-cc="dos"]'); await attendre(500); await p.click('#ccSeg2 [data-cs="dos"]'); await attendre(400); vrai(await p.isVisible("#ccSeg2") && await p.isVisible("#ccDos") && !(await p.isVisible("#ccSeg")), "Portail : pas de « Dossiers / Signaler » dans l'onglet Dossiers");
  await p.evaluate(() => document.querySelector('#ccSeg2 [data-cs="sig"]').click()); await attendre(600);
  vrai(await p.isVisible("#ccSig") && !(await p.isVisible("#ccDos")) && (await p.getAttribute('#ccBar [data-cc="dos"]', "aria-current")) === "page", "Portail : Signaler ne s'ouvre pas depuis Dossiers");
  await p.click('#ccBar [data-cc="cmd"]'); await attendre(400);
  if (process.env.CAPTURES) await attendre(800), await p.screenshot({ path: process.env.CAPTURES + "/portail-comptoir-390.jpg", type: "jpeg", quality: 80 });
  /* pas d'onglet pour un enseignant non administrateur */
  await p.close(); const p2 = await ctx.newPage(); await p2.addInitScript(() => { localStorage.setItem("dernierId", "michel.beauchesne"); localStorage.setItem("magJeton|michel.beauchesne", JSON.stringify("JETON-ESSAI-0123456789")); });
  await p2.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
  vrai(await p2.locator("#ccBar").count() === 1 && await p2.locator('#ccSeg [data-cs="mag"]').count() === 0 && await p2.locator('#ccSeg [data-cs="rech"]').count() === 1 && await p2.isVisible('#ccBar [data-cc="dos"]') && !(await p2.isVisible('#ccBar [data-cc="sig"]')), "Portail : onglet Comptoir visible pour un enseignant non administrateur");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Portail : absence signalée = Motivée / Non motivée / En attente de billet (plus de « Vu »)", async b => {
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }); const J = [];
  const auj = new Date().toISOString().slice(0, 10); let st = null;
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], h = { "access-control-allow-origin": "*" };
    if (f === "absence_prof_lire") return r.fulfill({ contentType: "application/json", headers: h, body: JSON.stringify([{ id: "a1", t: new Date().toISOString(), code: "12345", groupe: "2608PLC1", genre: "absence", du: auj, au: auj, vu: st === "m" || st === "n", statut: st }]) });
    if (f === "absence_juger") { const d = JSON.parse(r.request().postData()); J.push(d.p_statut); st = d.p_statut; return r.fulfill({ contentType: "application/json", headers: h, body: "true" }); }
    r.fulfill({ contentType: "application/json", headers: h, body: "[]" }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("JETON-ESSAI-0123456789")); localStorage.setItem("passeportOutils", JSON.stringify({ el: { x1: { c: "12345", p: "Kaleb Test", g: "2608PLC1" } } })); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
  /* 3 déc. (Jeremy : « les absences dans leur propre onglet ») */
  const on = await p.evaluate(() => ({ dansApp: !!document.querySelector("#app #absZ"), dansOng: !!document.querySelector("#ccAbs #absZ"), n: (document.querySelector('#ccBar [data-cc="dos"] .cc-n') || {}).textContent, n2: (document.querySelector('#ccSeg2 [data-cs="abs"] .cc-n') || {}).textContent }));
   vrai(!on.dansApp && on.dansOng && on.n === "1" && on.n2 === "1", "Portail : onglet Absences " + JSON.stringify(on));
  await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.click('#ccSeg2 [data-cs="abs"]')); await attendre(500);
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-absences.png" });
  vrai(await p.evaluate(() => /\S/.test((document.querySelector("#ccAbs .abK-j") || {}).textContent || "") && document.querySelectorAll("#ccAbs .abK-b button").length === 3), "Portail : absences en cartes par jour");
  { await p.setViewportSize({ width: 390, height: 844 }); await attendre(400); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-absences-390.png" }); await p.setViewportSize({ width: 1180, height: 820 }); await attendre(300); }
  const a = await p.evaluate(() => ({ b: [...document.querySelectorAll("#absZ [data-aj]")].map(x => x.textContent), vu: !!document.querySelector("#absZ [data-av]"), ax: !!document.querySelector("#absZ [data-ax]"), dos: !!document.querySelector('#ccBar [data-cc="dos"]') }));
  vrai(a.ax, "Portail : pas de bouton « Annuler l'absence »");   /* 30 nov. */
  vrai(a.dos, "Portail : onglet « Dossiers » absent pour l'administrateur");   /* 30 nov. */
  /* 30 nov. (Jeremy : « je n'aime pas les pages dans des pages ») : onglet Dossiers natif (liste + dossier par-dessus le Portail, même adresse) */
  await p.click('#ccBar [data-cc="dos"]'); await attendre(300); await p.click('#ccSeg2 [data-cs="dos"]'); await attendre(800);
  /* 5 déc. (Jeremy : « je ne la vois pas dans l'onglet Dossiers du Portail ») : couronne de l'élève du mois dans la liste */
  { const orC = await p.evaluate(async () => { const b = document.querySelector("#ccDos .cc-nom"), c = b.dataset.c, g = b.dataset.g || "2608PLC1", d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      CLES_DOSSIER[c] = { k: "ZZZZ99", g }; const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|or|" + mois + "|carte|" + c + "|ZZZZ99")))].map(x => x.toString(16).padStart(2, "0")).join("");
      const o = { mois, e: { [g]: h } }; if (typeof REGLAGES !== "undefined" && REGLAGES) REGLAGES.or = o; else window.REGLAGES = { or: o }; return c; });
    await p.click('#ccBar [data-cc="cmd"], #ccBar button:first-child'); await attendre(300); await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.click('#ccSeg2 [data-cs="dos"]')); await p.waitForSelector('#ccDos .cc-nom[data-c="' + orC + '"] .mp-cour', { timeout: 6000 }).catch(() => {});
    vrai(!!(await p.$('#ccDos .cc-nom[data-c="' + orC + '"] .mp-cour')), "Portail, Dossiers : pas de couronne pour l'élève du mois"); }
  if (process.env.CAPTURES) { await p.setViewportSize({ width: 390, height: 844 }); await attendre(300); await p.screenshot({ path: process.env.CAPTURES + "/portail-dossiers-390.png" }); await p.setViewportSize({ width: 1180, height: 820 }); await attendre(300); }
  const dl = await p.evaluate(() => ({ url: location.pathname + location.search, n: [...document.querySelectorAll("#ccDos .cc-nom")].map(b => b.querySelector("b").textContent.trim()) }));
  vrai(/magasin\.html\?mode=prof/.test(dl.url) && dl.n.join() === "Kaleb", "Portail, Dossiers : liste native " + JSON.stringify(dl));
  const H0 = { "access-control-allow-origin": "*" };
  await ctx.route(/rpc\/panier_dossier_avis/, r => r.fulfill({ contentType: "application/json", headers: H0, body: JSON.stringify([{ id: "v1", t: new Date().toISOString(), regle: 4, vu: true, vus: 1 }, { id: "v2", t: new Date().toISOString(), regle: 2, vu: true, vus: 1 }]) }));
  await ctx.route(/rpc\/sst_dossier/, r => r.fulfill({ contentType: "application/json", headers: H0, body: JSON.stringify([{ id: "s1", t: new Date().toISOString(), regle: 1, note: null, ens: "jeremy.raymond" }]) }));
  await ctx.route(/rpc\/dossier_effacer/, r => { p.efface = JSON.parse(r.request().postData()); r.fulfill({ contentType: "application/json", headers: H0, body: "true" }); });
  await p.click("#ccDos .cc-nom"); await attendre(1200);
  vrai(await p.evaluate(() => { const d = document.querySelector("dialog.cc-dos"); return !!(d && d.open && /Kaleb/.test(d.textContent) && d.querySelector("[data-rap]")); }), "Portail, Dossiers : le dossier ne s'ouvre pas par-dessus le Portail");
  /* 3 déc. (Jeremy : « déléguer aux enseignants du groupe : message et rendez-vous ») : le dossier du Portail a Message et Rendez-vous, et le message part */
  await ctx.route(/rpc\/message_envoyer_eleve/, r => { p.msg = JSON.parse(r.request().postData()); r.fulfill({ contentType: "application/json", headers: H0, body: JSON.stringify({ ok: true, appareils: 1 }) }); });
  await p.evaluate(() => document.querySelector("dialog.cc-dos [data-msg]").click()); await attendre(300);
  await p.evaluate(() => { const d = document.querySelector("dialog.cc-dos"); d.querySelector("[data-mt]").value = "Récup jeudi 13 h"; d.querySelector("[data-me]").click(); }); await attendre(800);
  vrai(p.msg && p.msg.p_code === "12345" && p.msg.p_ens === "jeremy.raymond" && /Récup/.test(p.msg.p_texte) && !!(await p.$("dialog.cc-dos [data-rdv]")), "Portail, dossier : Message / Rendez-vous absents ou message pas envoyé " + JSON.stringify(p.msg));
  /* 3 déc. (« rends ça beau ») : une seule zone ouverte; formulaire en colonne au cellulaire */
  await p.evaluate(() => document.querySelector("dialog.cc-dos [data-rdv]").click()); await attendre(400);
  const z = await p.evaluate(() => { const d = document.querySelector("dialog.cc-dos"); return { m: d.querySelector("[data-msgz]").hidden, r: d.querySelector("[data-rdvz]").hidden, w: Math.round(d.querySelector("[data-rdvz] [data-ra]").getBoundingClientRect().width), W: Math.round(d.querySelector("[data-rdvz]").getBoundingClientRect().width) }; });
    vrai(z.m && !z.r && z.w > z.W * .8, "Portail, dossier : zones " + JSON.stringify(z));
  vrai(!(await p.$("dialog.cc-dos [data-men]")), "Portail, dossier : la tuile Mention devait être retirée (21 déc.)");
  if (process.env.CAPTURES) { await p.setViewportSize({ width: 390, height: 844 }); await attendre(300); await p.evaluate(() => document.querySelector("dialog.cc-dos [data-rdv]").click()); await attendre(400); await p.evaluate(() => document.querySelector("dialog.cc-dos [data-rdvz]").scrollIntoView({ block: "start" })); await attendre(200); await p.screenshot({ path: process.env.CAPTURES + "/dossier-rdv-390.png" });
    vrai(await p.evaluate(() => { const b = [...document.querySelectorAll("dialog.cc-dos [data-cj]")]; return b.length === 21 && b.filter(x => x.classList.contains("we")).every(x => x.disabled) && b.filter(x => x.classList.contains("we")).length === 6; }), "Rendez-vous : fins de semaine pas barrées"); }
  /* 30 nov. (capture de Jeremy : la frise « Récemment » se chevauchait au Portail : la classe « av » du magasin s'appliquait aux avis) */
  const fr = await p.evaluate(() => [...document.querySelectorAll("dialog.cc-dos .de-frise li")].map(l => ({ h: Math.round(l.getBoundingClientRect().height), w: Math.round(l.getBoundingClientRect().width), del: !!l.querySelector("[data-del]") })));
  vrai(fr.length === 3 && fr.every(x => x.h < 90 && x.w > 200 && x.del), "Dossier : frise « Récemment » mal affichée ou sans ✕ " + JSON.stringify(fr));
  p.once("dialog", d => d.accept()); await p.click('dialog.cc-dos [data-del="v|v2"]'); await attendre(1200);
  vrai(p.efface && p.efface.p_sorte === "v" && p.efface.p_id === "v2" && p.efface.p_admin === "jeremy.raymond", "Dossier : ✕ n'efface pas une seule donnée " + JSON.stringify(p.efface));

  /* 30 nov. (Jeremy : « supprimer les infos du dossier; plusieurs ont servi de test ») : administrateur, choix, confirmation, rpc dossier_vider */
  await ctx.route(/rpc\/dossier_vider/, r => { const d = JSON.parse(r.request().postData()); p.vide = d; r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, a: 1, c: 2, v: 0, s: 0 }) }); });
  p.on("dialog", d => d.accept());
  await p.click("dialog.cc-dos [data-vid]"); await attendre(200); await p.click('dialog.cc-dos .de-vid input[value="s"]'); await p.click("dialog.cc-dos [data-vok]"); await attendre(1500);
  vrai(p.vide && p.vide.p_code === "12345" && p.vide.p_quoi.join() === "a,c,v" && p.vide.p_admin === "jeremy.raymond", "Dossier : « Effacer des données » n'envoie pas la bonne demande " + JSON.stringify(p.vide));
  vrai(await p.evaluate(() => { const d = document.querySelector("dialog.cc-dos"); return !!(d && d.open); }), "Dossier : ne se rouvre pas après l'effacement");
  await p.keyboard.press("Escape"); await attendre(300); await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.click('#ccSeg2 [data-cs="abs"]')); await attendre(500);
  await p.click('#absZ [data-aj="b"]'); await attendre(1500);
  const c = await p.evaluate(() => ({ tag: /Billet attendu/.test(document.getElementById("absZ").textContent), b: [...document.querySelectorAll("#absZ [data-aj]")].map(x => x.dataset.aj) }));
  await p.click('#absZ [data-aj="m"]'); await attendre(1500);
  const d = await p.evaluate(() => !document.querySelector("#absZ [data-aj]")); await ctx.close();   /* jugée : classée au dossier, plus à traiter */
  if (a.b.join("|") !== "Motivée|Non motivée|Billet" || a.vu || !c.tag || c.b.includes("b") || J.join() !== "b,m" || !d) throw new Error(JSON.stringify({ a, c, J, d }));
  return "trois choix, billet gardé à traiter";
});

test("Magasin (élève) : commande acceptée = « en préparation », jamais « viens chercher »", async b => {
  const p = await b.newPage(); await p.goto(BASE + "magasin.html"); await attendre(300);
  const t = await p.evaluate(async () => ((await (await fetch("magasin.html", { cache: "no-store" })).text()).match(/approuve:"([^"]*)"/) || [])[1] || ""); await p.close();
  if (/chercher/i.test(t) || !/préparation/.test(t)) throw new Error(t);
  return t;
});

/* 8 déc. (Jeremy : « le son sur la page comptoir ne fonctionne pas ») : sur iPad, après une veille, le son est « interrupted » et doit être relancé */
test("Comptoir : le son interrompu (iPad après une veille) est relancé; mode lecture demandé", async b => {
  const p = await page(b, { serviceWorkers: "block" });
  await p.addInitScript(() => { window.__re = 0; window.AudioContext = class { constructor(){ this.state = "interrupted"; this.currentTime = 0; this.destination = {}; } resume(){ window.__re++; this.state = "running"; return Promise.resolve(); }
      createBuffer(){ return {}; } createBufferSource(){ return { connect(){}, start(){} }; } }; navigator.audioSession = { type: "auto" }; });
  await p.goto(BASE + "magasin.html"); await attendre(800);
  const r = await p.evaluate(() => { sonDebloquer(); return [window.__re, navigator.audioSession.type]; });
  vrai(r[0] >= 1, "Le son interrompu n'est pas relancé"); vrai(r[1] === "playback", "Mode lecture non demandé : " + r[1]); await p.close();
});

test("Magasin (comptoir) : pastille « activer le son », débloquée au toucher; bip sans erreur", async b => {
  const p = await b.newPage({ viewport: { width: 1080, height: 810 } }); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/rpc/**", r => r.fulfill({ contentType: "application/json", body: "[]" }));
  await p.addInitScript(() => { const A = window.AudioContext; window.AudioContext = function(){ const a = new A(); Object.defineProperty(a, "state", { get: () => window.__debloque ? "running" : "suspended" }); a.resume = async () => {}; return a; }; });
  await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(2200);
  const avant = !!(await p.$("#sonOff"));
  await p.evaluate(() => { window.__debloque = true; }); await p.click("#sonOff"); await attendre(400);
  const apres = !!(await p.$("#sonOff")); await p.evaluate(() => { bip(); bipFort(); }); await attendre(300); await p.close();
  if (!avant || apres || errs.length) throw new Error(JSON.stringify({ avant, apres, errs }));
  return "pastille puis son actif";
});

test("Sécurité (faille 2) : clés des enseignants au serveur, migration, pause après 5 erreurs, hors ligne, changement de mot de passe", async b => {
  const nc = require("crypto"), sub = nc.webcrypto.subtle, enc = new TextEncoder(), b64 = u => Buffer.from(u).toString("base64");
  const H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  async function compte(nom, mdp, admin) { const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), jwk = await sub.exportKey("jwk", kp.privateKey), sel = nc.randomBytes(16), iv = nc.randomBytes(12);
    const k = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode(mdp), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    return { nom, admin: !!admin, prog: [], pub: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, priv: { s: b64(sel), i: b64(iv), c: b64(new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, k, Buffer.from(jwk.d, "base64url")))) } }; }
  const C = { v: 1, comptes: { "essai.admin": await compte("Essai Admin", "motdepasse-admin1", true), "essai.prof": await compte("Essai Prof", "motdepasse1") }, livres: {} };
  const DB = {}, ESS = {}, APPELS = []; let PUBLIE = null, hors = false;
  const sha = h => nc.createHash("sha256").update(Buffer.from(h, "hex")).digest("hex");
  const rpc = (f, a) => { APPELS.push(f + " " + JSON.stringify(a));
    const ks = ["c:" + a.p_id, "a:" + (a.p_appareil || "")], att = () => Math.max(0, ...ks.map(k => ESS[k] && ESS[k].j > Date.now() ? Math.ceil((ESS[k].j - Date.now()) / 1000) : 0));
    const verif = () => { if (att()) return { ok: false, attente: att() }; const r = DB[a.p_id]; if (r && /^[0-9a-f]{64}$/.test(a.p_preuve || "") && sha(a.p_preuve) === r.h) { ks.forEach(k => delete ESS[k]); return { ok: true, r }; }
      ks.forEach(k => { const e = ESS[k] = ESS[k] || { n: 0 }; if (++e.n >= 5) { e.n = 0; e.j = Date.now() + 900e3; } }); return att() ? { ok: false, attente: att() } : { ok: false }; };
    if (f === "compte_sel") return DB[a.p_id] ? DB[a.p_id].sel : null;
    if (f === "compte_ouvrir") { const v = verif(); return v.ok ? { ok: true, env: v.r.env } : v; }
    if (f === "compte_mdp_changer") { const v = verif(); if (!v.ok) return v; Object.assign(DB[a.p_id], { sel: a.p_sel, env: a.p_env, h: a.p_preuve_h }); return { ok: true }; }
    if (f === "compte_cle_inscrire") { if (a.p_jeton !== "jeton-" + a.p_id) return "refus"; if (DB[a.p_id]) return "deja"; DB[a.p_id] = { sel: a.p_sel, env: a.p_env, h: a.p_preuve_h }; return "cree"; }
    if (f === "compte_cle_etat") return a.p_jeton === "jeton-essai.admin" ? Object.entries(DB).map(([id, r]) => ({ id, sel: r.sel, env: r.env })) : [];
    if (f === "compte_cle_migrer") return a.p_jeton === "jeton-essai.admin" ? a.p_ids.length : -1;
    if (f === "compte_cle_ecrire") return a.p_jeton === "jeton-essai.admin";
    if (f === "panier_prof_regler" || f === "enseignant_ajouter") return true;
    if (f === "coffre_lire") return [];
    return null; };
  const ouvrir = async (qui, jeton) => { const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    await ctx.addInitScript(([q, j]) => { localStorage.bienvenueVu = "1"; if (q && !localStorage.dernierId) localStorage.dernierId = q; if (j) localStorage.setItem("magJeton|" + q, JSON.stringify(j)); }, [qui, jeton]);
    await ctx.route(/comptes\.json/, r => hors ? r.abort() : r.fulfill({ body: JSON.stringify(PUBLIE || C), contentType: "application/json" }));
    await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: H }); if (hors) return r.abort();
      r.fulfill({ body: JSON.stringify(rpc(r.request().url().match(/rpc\/(\w+)/)[1], JSON.parse(r.request().postData() || "{}"))), contentType: "application/json", headers: H }); });
    await ctx.route(/api\.github\.com/, r => { const q = r.request(), u = q.url(); if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: H }); const rep = o => r.fulfill({ body: JSON.stringify(o), contentType: "application/json", headers: H });
      if (/contents\/comptes\.json/.test(u)) return rep(PUBLIE || C); if (/git\/ref\/heads\/main/.test(u)) return rep({ object: { sha: "c1" } }); if (/git\/commits\/c/.test(u)) return rep({ tree: { sha: "t1" } });
      if (/git\/trees/.test(u)) { const e = JSON.parse(q.postData()).tree.find(x => x.path === "comptes.json"); if (e) PUBLIE = JSON.parse(e.content); return rep({ sha: "arbre" }); }
      rep({ sha: "neuf", object: { sha: "neuf" } }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(BASE + "index.html"); await attendre(2500); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 }); return p; };
  const essayer = async (p, id, m, n = 0) => { let r; try { r = await p.evaluate(async ([id, m]) => { try { await ACCES.connexion(id, m); return "ok"; } catch (e) { return e.message; } }, [id, m]); }
    catch (e) { if (n || !/destroyed|navigation/.test(e.message)) throw e; await attendre(1500); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 }); return essayer(p, id, m, 1); }   /* coffre : la page se recharge après une connexion */
    if (r === "ok") { await attendre(3200); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 }); } return r; };
  /* 1. avant la migration */
  const q = await ouvrir("essai.prof", "jeton-essai.prof");
  vrai(await essayer(q, "essai.prof", "motdepasse1") === "ok", "Ancienne connexion refusée");
  await q.waitForFunction(() => localStorage.getItem("cxInscrit|essai.prof"), null, { timeout: 10000 });
  vrai(DB["essai.prof"].env === JSON.stringify({ i: C.comptes["essai.prof"].priv.i, c: C.comptes["essai.prof"].priv.c }), "Enveloppe au serveur différente de comptes.json");
  vrai(!APPELS.some(x => /motdepasse1/.test(x)), "Mot de passe envoyé au serveur");
  const a = await ouvrir("essai.admin", "jeton-essai.admin"); vrai(await essayer(a, "essai.admin", "motdepasse-admin1") === "ok", "Admin : ancienne connexion refusée");
  await a.waitForFunction(() => localStorage.getItem("cxInscrit|essai.admin"), null, { timeout: 10000 });
  /* 2. migration */
  await a.evaluate(() => { localStorage.ghJeton = "github_pat_essai"; ACCES.menu(); }); await attendre(300); await a.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(2500);
  await a.evaluate(() => ACCES_ADMIN.aller("profs")); await a.waitForSelector("#cxGo", { timeout: 8000 }); await a.click("#cxGo"); await a.waitForSelector("#cxOui", { timeout: 8000 });
  vrai((await a.innerHTML("#cxApercu")).split(": prêt").length === 3, "Aperçu : les deux comptes devraient être prêts");
  await a.click("#cxOui"); await attendre(300); await a.evaluate(() => document.getElementById("adPub").click()); await a.waitForSelector(".acces-succes", { timeout: 30000 });
  const txt = JSON.stringify(PUBLIE || {});
  for (const id of ["essai.admin", "essai.prof"]) vrai(PUBLIE && PUBLIE.comptes[id].cx === 1 && !PUBLIE.comptes[id].priv && !txt.includes(C.comptes[id].priv.s) && !txt.includes(C.comptes[id].priv.c), "comptes.json publié avec une clé devinable : " + id);
  vrai(APPELS.some(x => /^compte_cle_migrer .*essai\.prof/.test(x)), "Migration pas notée au serveur");
  /* 3. après la migration */
  const n = await ouvrir("essai.prof", "jeton-essai.prof");
  vrai(await essayer(n, "essai.prof", "motdepasse1") === "ok", "Connexion par le serveur refusée");
  const z = await ouvrir("essai.prof", ""), msgs = []; for (let i = 0; i < 5; i++) msgs.push(await essayer(z, "essai.prof", "mauvais-" + i));
  vrai(msgs.slice(0, 4).every(x => x === "Identifiant ou mot de passe incorrect.") && /Trop d'essais/.test(msgs[4]), "Erreurs : " + msgs.join(" / "));
  vrai(/Trop d'essais/.test(await essayer(z, "essai.prof", "motdepasse1")), "Pendant la pause, le bon mot de passe est accepté"); await z.context().close();
  for (const k in ESS) delete ESS[k];
  hors = true; await n.reload(); await n.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 30000 });
  vrai(await n.evaluate(() => ACCES.session && ACCES.session.id === "essai.prof"), "Hors ligne : session déjà ouverte perdue");
  await n.evaluate(() => ACCES.deconnexion()); vrai(/Pas d'Internet/.test(await essayer(n, "essai.prof", "motdepasse1")), "Hors ligne : 1re connexion sans message clair"); hors = false;
  /* 4. changement de son mot de passe */
  vrai(await essayer(n, "essai.prof", "motdepasse1") === "ok", "Reconnexion refusée");
  vrai(await n.evaluate(async () => { try { await ACCES.changerMdp("pas-le-bon-1", "nouveau-mdp-22"); return "ok"; } catch (e) { return e.message; } }) !== "ok", "Changement accepté sans l'ancien mot de passe");
  vrai(await n.evaluate(async () => { try { await ACCES.changerMdp("motdepasse1", "nouveau-mdp-22"); return "ok"; } catch (e) { return e.message; } }) === "ok", "Changement de mot de passe refusé");
  await n.evaluate(() => ACCES.deconnexion()); vrai(await essayer(n, "essai.prof", "motdepasse1") !== "ok" && await essayer(n, "essai.prof", "nouveau-mdp-22") === "ok", "Nouveau mot de passe : mauvais résultat");
  vrai(!a.errs.length && !q.errs.length && !n.errs.length, a.errs.concat(q.errs, n.errs).join(" | "));
  for (const p of [a, q, n]) await p.context().close();
});

/* 30 nov. (Jeremy : « dans l'admin, un onglet Horaire où je peux créer, modifier, ajouter les horaires »; « copier-coller, drag and drop ») :
   Administration → Horaire (js/admin-sec-horaire.js). Compte admin d'essai avec une vraie clé, horaire d'essai chiffré; ajouter, modifier, glisser-déposer,
   copier-coller, annuler, tirer la fin, supprimer, nouveau groupe; fichiers régénérés dans le navigateur, déchiffrés ici avec la clé d'un enseignant et d'un compte de groupe. */
test("Administration → Horaire : ajouter, modifier, glisser, copier-coller, annuler, supprimer, étiquettes; fichiers régénérés (enseignant, groupe sans notes ni étiquettes cachées)", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), zlib = require("zlib"), nc = require("crypto"), fs = require("fs"), B = x => Buffer.from(x).toString("base64");
  const EC = { name: "ECDH", namedCurve: "P-256" }, cle = async () => { const kp = await sub.generateKey(EC, true, ["deriveBits"]); return { kp, jwk: await sub.exportKey("jwk", kp.privateKey) }; };
  const A = await cle(), M = await cle(), Gk = await cle(), pub = j => ({ kty: "EC", crv: "P-256", x: j.x, y: j.y });
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(A.jwk.d, "base64url")));
  const C = comptesEssai();
  C.comptes["essai.admin"] = { nom: "Essai admin", pub: pub(A.jwk), priv: { s: B(sel), i: B(iv), c: B(ct) }, admin: true, prog: [] };
  C.comptes["michel.beauchesne"] = { nom: "Michel Beauchesne", pub: pub(M.jwk), admin: false, prog: [] };
  C.comptes["2608plc1"] = { nom: "2608plc1", pub: pub(Gk.jwk), admin: false, eleve: true, prog: [] };
  C.comptes["sylvie.essai"] = { nom: "Sylvie Essai", pub: pub(M.jwk), admin: false, prog: [] };   /* 1er déc. : compte lié à la main à un enseignant de l'horaire */
  delete C.comptes["jeremy.raymond"];   /* son compte réel ne doit pas recevoir de clé d'un fichier d'essai */
  const envelopper = async (brut, j) => { const eph = await sub.generateKey(EC, true, ["deriveBits"]), cible = await sub.importKey("jwk", pub(j), EC, false, []);
    const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
    const v = nc.randomBytes(12), c = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv: v }, k, brut)); return "E" + B(Buffer.concat([new Uint8Array(await sub.exportKey("raw", eph.publicKey)), v, c])); };
  const ouvrirF = async (P, id, j) => { const env = P.cles[id]; if (!env) return null; const u = Buffer.from(env.slice(1), "base64");
    const priv = await sub.importKey("jwk", Object.assign({}, j, { ext: true }), EC, false, ["deriveBits"]), pubE = await sub.importKey("raw", u.subarray(0, 65), EC, false, []);
    const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: pubE }, priv, 256)), "AES-GCM", false, ["decrypt"]);
    const brut = Buffer.from(await sub.decrypt({ name: "AES-GCM", iv: u.subarray(65, 77) }, k, u.subarray(77))), d = Buffer.from(P.d, "base64");
    const dc = nc.createDecipheriv("aes-256-gcm", brut, d.subarray(0, 12)); dc.setAuthTag(d.subarray(d.length - 16)); return JSON.parse(zlib.gunzipSync(Buffer.concat([dc.update(d.subarray(12, d.length - 16)), dc.final()])).toString()); };
  const H = { maj: "2026-11-29", source: "Essai", groupes: { "2608PLC1": { nom: "DEP 1" }, "2508PLC1": { nom: "DEP 3" } },
    profs: { jeremy: { nom: "Jérémy", complet: "Jérémy Raymond", couleur: "#2f7fe0" }, michel: { nom: "Michel", complet: "Michel Beauchesne", couleur: "#12a39a" } },
    horaire: { "2608PLC1": [{ d: "2026-11-30", de: "08:00", a: "11:50", type: "cours", module: "Santé sécurité", prof: "jeremy", code: "254 992", local: "R-1024" },
      { d: "2026-12-03", de: "13:00", a: "14:00", type: "cours", module: "Mécanique tuyauterie", prof: "michel" }, { d: "2026-12-03", de: "14:05", a: "16:20", type: "plage", module: "Plage verte" }],
      "2508PLC1": [{ d: "2026-12-01", de: "08:00", a: "11:50", examen: true, note: "remise de temps", type: "cours", module: "Radiant", prof: "michel" }] } };   /* ancien fichier : sans étiquettes, champ « examen » */
  const kH = nc.randomBytes(32), ivH = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", kH, ivH), zz = zlib.gzipSync(Buffer.from(JSON.stringify(H)));
  const P0 = { v: 1, maj: H.maj, cles: { "essai.admin": await envelopper(kH, A.jwk) }, d: B(Buffer.concat([ivH, ci.update(zz), ci.final(), ci.getAuthTag()])) };
  const ouvrir = async (w, h, clair) => {
    const p = await page(b, { viewport: { width: w, height: h }, serviceWorkers: "block", hasTouch: w < 500, isMobile: w < 500, timezoneId: "America/Toronto" });
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|supabase|api\.github\.com/i.test(m.text())) p.errs.push(m.text()); });
    await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
    await p.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(P0), contentType: "application/json" }));
    p.rpc = []; await p.route(/rpc\/horaire_(avis_etat|prof_remplacer)/, r => { p.rpc.push([r.request().url().match(/rpc\/(\w+)/)[1], JSON.parse(r.request().postData() || "{}")]);
      r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: /remplacer/.test(r.request().url()) ? "3" : JSON.stringify({ actif: true, maj: "2026-11-29", n: 3 }) }); });
    await p.context().addInitScript(() => localStorage.setItem("magJeton|essai.admin", JSON.stringify("JETON-ESSAI")));
    await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
    await p.evaluate(() => ACCES.connexion("essai.admin", "motdepasse1")); await p.waitForFunction(() => ACCES.session && ACCES.session.admin, null, { timeout: 15000 });
    await p.evaluate(c => { document.body.classList.toggle("clair", c); localStorage.setItem("dernierId", "essai.admin"); }, !!clair);
    await p.evaluate(() => ACCES.menu()); await attendre(300); await p.evaluate(() => document.querySelector("button[data-a=gerer]").click()); await attendre(1500);
    await p.evaluate(() => ACCES_ADMIN.aller("horaire")); await p.waitForSelector("#gPlus_horaire .hs-sem", { timeout: 15000 }); await attendre(400);
    await p.locator('#gPlus_horaire input[data-a="date"]').evaluate(i => { i.value = "2026-11-30"; i.dispatchEvent(new Event("change")); }); await attendre(400);
    return p; };
  const p = await ouvrir(1280, 800, false), Z = "#gPlus_horaire ";
  const etat = () => p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); return { n: e.n, L: e.D.horaire[e.G].map(x => ({ d: x.d, de: x.de, a: x.a, module: x.module, prof: x.prof, note: x.note, code: x.code, local: x.local, et: x.et, etx: x.etx })), UNDO: e.UNDO, G: e.G, ETQ: e.D.etiquettes }; });
  let e = await etat();
  vrai(e.G === "2508PLC1" || e.G === "2608PLC1", "Groupe pas choisi");
  if (e.G !== "2608PLC1") { await p.click(Z + '.hs-seg [data-g="2608PLC1"]'); await attendre(300); }
  vrai(await p.locator(Z + ".hs-c").count() === 3 && /Santé sécurité/.test(await p.locator(Z + ".hs-sem").innerText()), "Semaine du 30 nov. : cours absents"); if (process.env.CAPTURES) await p.locator(Z + ".hs-cal").screenshot({ path: process.env.CAPTURES + "/horaire-admin-sem.png" });
  vrai(await p.locator(Z + ".hs-seg button").count() === 2, "Les deux groupes ne sont pas offerts");
  /* 1er déc. : un groupe créé dans la Gestion de classe a tout de suite son horaire (vide), sans changement à publier de plus */
  const nAv = (await etat()).n;
  await p.evaluate(() => { try { CLASSE.creerGroupe("2609EGI2", {}); } catch(e){} }); await attendre(600);
  const gNeuf = await p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); return { g: e.D.groupes["2609EGI2"], L: (e.D.horaire["2609EGI2"] || []).length }; });
  vrai(gNeuf.g && gNeuf.L === 0, "Groupe créé dans la Gestion de classe : pas d'horaire vide");
  vrai(await p.locator(Z + '.hs-seg [data-g="2609EGI2"], ' + Z + 'select option[value="2609EGI2"]').count() >= 1, "Groupe créé : pas offert dans l'horaire");
  await p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); delete e.D.groupes["2609EGI2"]; delete e.D.horaire["2609EGI2"]; }); await p.evaluate(() => ADMIN_HORAIRE.vue(document.querySelector("#gPlus_horaire"))); await attendre(400);
  vrai((await etat()).n === nAv, "Nettoyage du groupe d'essai");
  /* 1. ajouter : toucher la case mercredi PM */
  await p.click(Z + '.hs-case[data-d="2026-12-02"][data-p="pm"]'); await p.waitForSelector(".hs-tir.on #hsMod");
  await p.fill("#hsMod", "Raccordement"); await p.fill("#hsCode", "307538"); await p.fill("#hsLoc", "r 1025"); await p.selectOption("#hsProf", "michel"); await p.fill("#hsNote", "Note secrète des profs"); await p.click('.hs-ets label:has-text("Examen")');
  await p.click(".hs-tir [data-ok]"); await attendre(700);
  e = await etat(); let c = e.L.find(x => x.module === "Raccordement");
  vrai(c && c.d === "2026-12-02" && c.de === "13:00" && c.a === "16:20" && c.code === "307 538" && c.local === "R-1025" && c.prof === "michel" && c.note, "Ajout : mauvais cours " + JSON.stringify(c));
  vrai(e.n >= 1 && /changement/.test(await p.locator("#adPubN").innerText()), "Ajout : la barre « à publier » ne compte pas l'horaire");
  /* 2. modifier : toucher le cours → menu → Modifier */
  await p.click(Z + '.hs-c:has-text("Raccordement")'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Modifier")'); await p.waitForSelector(".hs-tir.on #hsMod");
  /* 4 déc. (Jeremy : « suggérer les matières déjà dans cet horaire ») + « Changement discret » coché par défaut */
  { const ch = await p.$$eval(".hs-tir.on .hs-mchips [data-mch]", L => L.map(b => b.dataset.mch)); vrai(ch.length >= 1, "Modifier : aucune matière suggérée");
    await p.click('.hs-tir.on .hs-mchips [data-mch]:not(.on)').catch(() => {}); const v = await p.inputValue("#hsMod");
    vrai(ch.includes(v) && !(await p.isChecked("#hsAvis")), "Modifier : la matière touchée ne remplit pas le champ, ou « Aviser les élèves » coché par défaut (22 déc.) (" + v + ")");
    if (process.env.CAPTURES) await p.locator(".hs-tir.on").screenshot({ path: process.env.CAPTURES + "/horaire-modifier.png" }); }
  await p.fill("#hsMod", "Raccordement d'appareils"); await p.click(".hs-tir [data-ok]"); await attendre(700);
  e = await etat(); vrai(e.L.some(x => x.module === "Raccordement d'appareils") && !e.L.some(x => x.module === "Raccordement"), "Modifier : pas gardé");
  /* étiquettes (30 nov.) : 11 au départ; en créer une cachée aux élèves, l'appliquer avec « Apporter » + précision; « Cours annulé » = barré */
  vrai(Object.keys(e.ETQ).length === 11 && e.ETQ.examen.el === false && e.ETQ.apporter.el === true && e.L.find(x => /Raccordement/.test(x.module)).et.join() === "examen", "Étiquettes de départ ou Examen : " + JSON.stringify(e.ETQ).slice(0, 200));
  await p.click(Z + '[data-a="etqnv"]'); await p.waitForSelector(".hs-tir.on #heN"); await p.fill("#heN", "Labo ouvert"); await p.click('.hs-pal label >> nth=2'); await p.click('.hs-tir .hs-types label:has-text("Non")'); await p.click(".hs-tir [data-ok]"); await attendre(600);
  e = await etat(); vrai(e.ETQ["labo-ouvert"] && e.ETQ["labo-ouvert"].el === false && e.ETQ["labo-ouvert"].c === "#2e9e5b" && await p.locator(Z + '[data-etq="labo-ouvert"]').count() === 1, "Nouvelle étiquette : " + JSON.stringify(e.ETQ["labo-ouvert"]));
  await p.click(Z + '.hs-c:has-text("Raccordement")'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Modifier")'); await p.waitForSelector(".hs-tir.on .hs-ets");
  await p.click('.hs-ets label:has-text("Labo ouvert")'); await p.click('.hs-ets label:has-text("Apporter")'); /* 21 déc. : surligner et colorer la précision (barre de mise en forme + aperçu) */
  await p.fill("#hsEtx", "Apporter la calculatrice"); await p.evaluate(() => { const t = document.getElementById("hsEtx"); t.focus(); t.setSelectionRange(12, 24); }); await p.click('.hs-etb [data-f="frose"]');
  await p.evaluate(() => { const t = document.getElementById("hsEtx"); t.setSelectionRange(0, 8); }); await p.click('.hs-etb [data-f="rouge"]');
  { const v = await p.inputValue("#hsEtx"), ap = await p.innerHTML(".hs-etp"); vrai(v === "[rouge]Apporter[/rouge] la [frose]calculatrice[/frose]" && /<mark class="etx-frose">calculatrice<\/mark>/.test(ap) && /etx-rouge/.test(ap), "Précision : surligner / couleur " + v + " | " + ap); }
  await p.fill("#hsEtx", "Apporter : calculatrice, règle de 30 cm, crayon et le cahier de la compétence 9 pour le travail en équipe de cet après-midi");   /* 21 déc. : plus de limite de 60 caractères */ await p.click(".hs-tir [data-ok]"); await attendre(600);
  await p.click(Z + '.hs-c:has-text("Santé sécurité")'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Modifier")'); await p.waitForSelector(".hs-tir.on .hs-ets");
  await p.click('.hs-ets label:has-text("Cours annulé")'); await p.click(".hs-tir [data-ok]"); await attendre(600);
  e = await etat(); c = e.L.find(x => /Raccordement/.test(x.module));
  vrai(c.et.slice().sort().join() === "apporter,examen,labo-ouvert" && c.etx === "Apporter : calculatrice, règle de 30 cm, crayon et le cahier de la compétence 9 pour le travail en équipe de cet après-midi", "Étiquettes du cours (précision longue gardée en entier) : " + JSON.stringify(c));
  vrai(/Labo ouvert/.test(await p.locator(Z + '.hs-c:has-text("Raccordement") .hs-et').innerText()) && await p.locator(Z + ".hs-c.annule").count() === 1, "Pastilles ou cours annulé absents de la semaine");
  await p.click(Z + '[data-etq="reunion"]'); await p.waitForSelector(".hs-tir.on #heN"); await p.click(".hs-tir [data-sup]"); await p.click(".hs-tir [data-sup]"); await attendre(600);
  e = await etat(); vrai(!e.ETQ.reunion && Object.keys(e.ETQ).length === 11, "Effacer une étiquette : " + Object.keys(e.ETQ));
  /* 3. glisser-déposer à la souris : mercredi PM → jeudi AM */
  const glisser = async (de, vers, mod) => { await p.evaluate(() => { const s = document.querySelector("#accesBox .ad-scene"); if (s) s.scrollTop = 0; }); await attendre(300); const a = await p.locator(de).boundingBox(), z = await p.locator(vers).boundingBox();
    await p.mouse.move(a.x + 30, a.y + 12); await p.mouse.down(); await p.mouse.move(a.x + 40, a.y + 20, { steps: 3 }); if (mod) await p.keyboard.down(mod);
    await p.mouse.move(z.x + z.width / 2, z.y + z.height - 12, { steps: 8 }); await attendre(100); const cib = await p.locator(Z + ".hs-cible").count(); await p.mouse.up(); if (mod) await p.keyboard.up(mod); await attendre(600); return cib; };
  let cib = await glisser(Z + '.hs-c:has-text("Raccordement")', Z + '.hs-case[data-d="2026-12-03"][data-p="am"]');
  e = await etat(); c = e.L.find(x => /Raccordement/.test(x.module));
  vrai(cib === 1 && c.d === "2026-12-03" && c.de === "08:30" && c.a === "11:50" && e.L.length === 4, "Glisser : cours pas déplacé à jeudi AM " + JSON.stringify(c) + " cible " + cib);
  if (process.env.CAPTURES) { }
  /* glisser avec Alt = copier (vendredi AM) */
  await glisser(Z + '.hs-c:has-text("Raccordement")', Z + '.hs-case[data-d="2026-12-04"][data-p="am"]', "Alt");
  e = await etat(); vrai(e.L.filter(x => /Raccordement/.test(x.module)).map(x => x.d).sort().join() === "2026-12-03,2026-12-04", "Glisser avec Alt : pas copié " + JSON.stringify(e.L.map(x => x.d)));
  /* 4. annuler (Ctrl+Z) et rétablir */
  await p.keyboard.press("Escape"); await attendre(200); vrai(await p.locator("#gPlus_horaire .hs-sem").isVisible(), "Échap a fermé le panneau"); await p.keyboard.press("Control+z"); await attendre(400); e = await etat();
  vrai(e.L.filter(x => /Raccordement/.test(x.module)).length === 1, "Ctrl+Z : la copie reste");
  await p.click(Z + '[data-a="retablir"]'); await attendre(400); e = await etat(); vrai(e.L.filter(x => /Raccordement/.test(x.module)).length === 2, "Rétablir : la copie ne revient pas");
  await p.click(Z + '[data-a="annuler"]'); await attendre(400);
  /* 5. copier / coller au clavier : Ctrl+clic pour choisir, Ctrl+C, case du mardi PM, Ctrl+V */
  await p.click(Z + '.hs-c:has-text("Santé sécurité")', { modifiers: ["Control"] }); await p.keyboard.press("Control+c");
  await p.hover(Z + '.hs-case[data-d="2026-12-01"][data-p="pm"]'); await p.keyboard.press("Control+v"); await attendre(500);
  e = await etat(); c = e.L.find(x => x.module === "Santé sécurité" && x.d === "2026-12-01");
  vrai(c && c.de === "13:00" && c.a === "16:20" && c.prof === "jeremy" && c.code === "254 992", "Ctrl+V : copie absente ou mal placée " + JSON.stringify(c));
  /* coller par le menu de la case (toucher) */
  await p.click(Z + '.hs-case[data-d="2026-12-02"][data-p="am"]'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Coller ici")'); await attendre(500);
  e = await etat(); vrai(e.L.some(x => x.module === "Santé sécurité" && x.d === "2026-12-02" && x.de === "08:00"), "Menu « Coller ici » : rien de collé");
  /* 6. tirer le bas : fin 16 h 20 → 15 h 05 */
  { const k = Z + '.hs-c:has-text("Santé sécurité") >> nth=1'; const bb = await p.locator(k).boundingBox();
    await p.hover(k); const hb = await p.locator(k + " >> .hs-poig").boundingBox();
    await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down(); await p.mouse.move(hb.x + hb.width / 2, hb.y - 22, { steps: 4 }); await p.mouse.up(); await attendre(500);
    e = await etat(); vrai(e.L.some(x => x.module === "Santé sécurité" && x.d === "2026-12-01" && x.a === "15:05"), "Poignée : fin pas changée " + JSON.stringify(e.L.filter(x => x.module === "Santé sécurité"))); }
  /* 7. supprimer (menu, 2e toucher) */
  await p.click(Z + '.hs-c:has-text("Santé sécurité") >> nth=2'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Supprimer")'); await p.click('.hs-menu button.dang'); await attendre(500);
  e = await etat(); vrai(!e.L.some(x => x.module === "Santé sécurité" && x.d === "2026-12-02"), "Supprimer : le cours reste");
  /* 8. dupliquer sur d'autres jours + répéter chaque semaine */
  await p.click(Z + '.hs-c:has-text("Mécanique")'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Dupliquer")'); await p.waitForSelector(".hs-tir.on #hsAj");
  /* 22 déc. (Jeremy : « dupliquer = seulement choisir les dates ») : plus de jours de la semaine ni de répétition, des dates */
  vrai(!(await p.isVisible(".hs-tir.on .hs-jrs")) && !(await p.isVisible(".hs-tir.on #hsJusq")), "Dupliquer : jours/répétition encore affichés");
  for (const d of ["2026-12-04", "2026-12-10", "2026-12-11", "2026-12-17", "2026-12-18"]) { await p.fill("#hsAj", d); await p.dispatchEvent("#hsAj", "change"); }
  await p.click(".hs-tir [data-ok]"); await attendre(600);
  e = await etat(); const mec = e.L.filter(x => x.module === "Mécanique tuyauterie").map(x => x.d).sort().join();
  vrai(mec === "2026-12-03,2026-12-04,2026-12-10,2026-12-11,2026-12-17,2026-12-18", "Dupliquer aux dates : " + mec);
  /* 1er déc. : calendrier scolaire commun (Férié le 4 déc., exception DEP 3) */
  await p.click(Z + '[data-a="calnv"]'); await p.waitForSelector(".hs-tir.on #hcD");
  await p.click('.hs-tir .hs-types label:has-text("Férié")'); await p.fill("#hcD", "2026-12-04"); await p.fill("#hcN", "Journée test"); await p.click('.hs-tir .hs-jrs label:has-text("DEP 3")'); await p.click(".hs-tir [data-ok]"); await attendre(600);
  e = await p.evaluate(() => ADMIN_HORAIRE._etat().D.calendrier);
  vrai(e.length === 1 && e[0].type === "ferie" && e[0].sauf.join() === "2508PLC1", "Calendrier : " + JSON.stringify(e));
  vrai(await p.locator(Z + '.hs-j[data-d="2026-12-04"].off .hs-calc').count() === 1, "Calendrier : jour pas montré dans la semaine du groupe");
  await p.evaluate(() => { window.__mpMaintien = 600; });   /* 20 s en vrai */
  /* 1er déc. : fermeture pour tempête le 3 déc. (DEP 1 repris le 9 déc., DEP 3 à confirmer) : cours copiés, puis Annuler */
  await p.click(Z + '[data-a="calnv"]'); await p.waitForSelector(".hs-tir.on #hcD");
  vrai(!(await p.isVisible(".hs-tir .hs-rep")), "Tempête : reprise visible pour un congé");
  await p.click('.hs-tir .hs-types label:has-text("Fermeture")'); vrai(await p.isVisible(".hs-tir .hs-rep") && !(await p.isVisible("#hcA")), "Tempête : reprise par groupe absente");
  await p.fill("#hcD", "2026-12-03"); await p.click('.hs-tir [data-acf="2608PLC1"]'); await p.fill('.hs-tir [data-rep="2608PLC1"]', "2026-12-09");
  vrai(/Maintenir 20 s/.test(await p.textContent(".hs-tir [data-ok]")), "Tempête : bouton « Maintenir 20 s » absent");
  await p.click(".hs-tir [data-ok]"); await attendre(400);   /* un simple toucher ne ferme rien */
  vrai(!(await p.evaluate(() => ADMIN_HORAIRE._etat().D.calendrier.some(x => x.type === "tempete"))), "Tempête : déclenchée par un simple toucher");
  await p.dispatchEvent(".hs-tir [data-ok]", "pointerdown"); await attendre(250); await p.dispatchEvent(".hs-tir [data-ok]", "pointerup"); await attendre(600);
  vrai(!(await p.evaluate(() => ADMIN_HORAIRE._etat().D.calendrier.some(x => x.type === "tempete"))), "Tempête : déclenchée en lâchant trop tôt");
  await p.dispatchEvent(".hs-tir [data-ok]", "pointerdown"); await attendre(1000);
  { const E = await p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); return { c:e.D.calendrier.find(x => x.type === "tempete"), L:e.D.horaire["2608PLC1"].filter(x => x.d === "2026-12-09" && x.type === "cours").map(x => x.module) }; });
    vrai(E.c && E.c.rep["2608PLC1"] === "2026-12-09" && !E.c.rep["2508PLC1"] && E.L.sort().join() === "Mécanique tuyauterie,Raccordement d'appareils", "Tempête : " + JSON.stringify(E));
    /* 4 déc. : la carte ne montre que ce qui est à venir : après le 3 déc., la tempête n'y est plus (le test échouait chaque jour depuis) */
    if (await p.evaluate(() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }) <= "2026-12-03") vrai(/reprise : DEP 1 le mer\. 9 déc\./.test(await p.locator(Z + ".hs-calr").innerText()), "Tempête : pas dans la carte du calendrier");
    else vrai(!/reprise : DEP 1/.test(await p.locator(Z + ".hs-calr").innerText()), "Tempête passée encore dans la carte du calendrier"); }
  /* 2 déc. : badges de compétence : horaires/eleves.json publie, par groupe, les compétences et la date du dernier cours (rien d'autre : ni local, ni prof, ni note) */
  /* 2 déc. : eleves.json sans « m » (publié avant les badges) → « Publier » compte un changement pour le refaire */
  vrai(await p.evaluate(() => ADMIN_HORAIRE._sansComp()) === true || await p.evaluate(() => ADMIN_HORAIRE._sansComp()) === "deja", "Badges de compétence : « Publier » ne refait pas eleves.json sans compétences");
  { const E = await p.evaluate(async () => { const C = (await (await fetch("comptes.json")).json()).comptes; const f = await ADMIN_HORAIRE._preparer(C, ACCES_ADMIN.regl ? ACCES_ADMIN.regl() : {}); return f["horaires/eleves.json"]; });
    const O = JSON.parse(E || "{}"), M = Object.values(O.groupes || {}).flatMap(g => g.m || []);
    /* 2 déc. : « Marquer terminée » → t:1 dans eleves.json (badge tout de suite) */
    const T1 = await p.evaluate(async () => { const st = ADMIN_HORAIRE._etat(), g = Object.keys(st.D.horaire).find(x => (st.D.horaire[x] || []).some(e => e.type === "cours" && e.module)); if (!g) return "aucun";
      const e = st.D.horaire[g].find(e => e.type === "cours" && e.module && !e.cal && !(e.et || []).includes("annule")), k = e.code || e.module; st.D.fini = { [g]: { [k]: "2026-12-02" } };
      const C = (await (await fetch("comptes.json")).json()).comptes, f = await ADMIN_HORAIRE._preparer(C, ACCES_ADMIN.regl ? ACCES_ADMIN.regl() : {}); delete st.D.fini[g];
      const m = JSON.parse(f["horaires/eleves.json"]).groupes[g].m; return m.filter(x => x.t).map(x => x.n + "|" + x.f).join(); });
    /* 2 déc. (bogue) : un cours d'un autre module qui porte le même code ne repousse pas la fin de la compétence (regroupé par nom) */
    const T2 = await p.evaluate(async () => { const st = ADMIN_HORAIRE._etat(), g = Object.keys(st.D.horaire).find(x => (st.D.horaire[x] || []).some(e => e.type === "cours" && e.code && !e.cal)); if (!g) return "aucun";
      const e = st.D.horaire[g].find(e => e.type === "cours" && e.code && !e.cal && !(e.et || []).includes("annule")), faux = { d:"2030-01-19", de:"08:30", a:"11:50", type:"cours", module:"Notions d'énergie", code:e.code };
      st.D.horaire[g].push(faux); const C = (await (await fetch("comptes.json")).json()).comptes; let m; try { m = JSON.parse((await ADMIN_HORAIRE._preparer(C, ACCES_ADMIN.regl ? ACCES_ADMIN.regl() : {}))["horaires/eleves.json"]).groupes[g].m; } finally { st.D.horaire[g].splice(st.D.horaire[g].indexOf(faux), 1); }
      const a = m.find(x => x.n === e.module), b = m.find(x => x.n === "Notions d'énergie"); return a && b && a.f !== "2030-01-19" && b.f === "2030-01-19" ? "ok" : JSON.stringify(m); });
    vrai(T2 === "ok" || T2 === "aucun", "Même code, autre module : " + T2);
    vrai(T1 === "aucun" || (/\|20\d\d-\d\d-\d\d$/.test(T1) && T1.split(",").length === 1), "Compétence marquée terminée : " + T1);
    vrai(M.length && M.every(x => /^c,f,n(,t)?$/.test(Object.keys(x).sort().join()) && /^\d{4}-\d\d-\d\d$/.test(x.f)) && !/R-\d|local|prof|examen|note/i.test(JSON.stringify(M)), "eleves.json : compétences mal publiées " + String(E).slice(0, 300)); }
  /* 1er déc. : après « Publier », avis de tempête aux élèves et aux enseignants (outils/tempete-avis.sql), une journée à la fois */
  { const TA = []; await p.route(/rpc\/tempete_aviser/, r => { TA.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ body: JSON.stringify({ ok: true, deja: false }), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    const avant = await p.evaluate(() => [localStorage.getItem("dernierId"), localStorage.getItem("magJeton|jeremy.raymond")]);
    await p.evaluate(() => { localStorage.dernierId = "jeremy.raymond"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-essai")); });
    const ban = await p.evaluate(() => ADMIN_HORAIRE._tempeteAviser()), d = await p.evaluate(() => ADMIN_HORAIRE._etat().D.calendrier.find(x => x.type === "tempete").d);
    const aujd = new Date(await p.evaluate(() => Date.now())), ecart = (new Date(d + "T12:00") - new Date(aujd.getFullYear(), aujd.getMonth(), aujd.getDate(), 12)) / 864e5;
    if (ecart >= 0 && ecart <= 14) vrai(TA.length === 1 && TA[0].p_jour === d && /fermé/.test(TA[0].p_texte) && /reprise/.test(TA[0].p_texte) && TA[0].p_jeton === "jeton-essai" && /Avis envoyé/.test(ban && ban.t), "Tempête : avis " + JSON.stringify({ TA, ban }));
    else vrai(!TA.length, "Tempête : avis envoyé pour une journée passée ou lointaine");
    await p.evaluate(a => { a[0] == null ? localStorage.removeItem("dernierId") : localStorage.setItem("dernierId", a[0]); a[1] == null ? localStorage.removeItem("magJeton|jeremy.raymond") : localStorage.setItem("magJeton|jeremy.raymond", a[1]); }, avant);
    await p.unroute(/rpc\/tempete_aviser/); console.log("   tempête : avis", ecart >= 0 && ecart <= 14 ? "vérifié" : "hors période"); }
  /* 2 déc. : cours avec étiquette visible + précision + « Aviser les élèves » → message au groupe, une seule fois */
  { const MS = []; await p.route(/rpc\/message_envoyer/, r => { MS.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ body: JSON.stringify({ ok: true, id: MS.length }), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }); });
    const av = await p.evaluate(() => [localStorage.getItem("dernierId"), localStorage.getItem("magJeton|jeremy.raymond")]);
    await p.evaluate(() => { localStorage.dernierId = "jeremy.raymond"; localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("jeton-essai")); localStorage.removeItem("mpAvisEnv");
      const D = ADMIN_HORAIRE._etat().D, d = new Date(); d.setDate(d.getDate() + 2); const j = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      const k = Object.keys(D.etiquettes).find(x => D.etiquettes[x].el === true); D.horaire["2608PLC1"].push({ d:j, de:"08:00", a:"11:50", type:"cours", module:"Essai avis", et:[k], etx:"Apporter : calculatrice", av:1 }); });
    const b1 = await p.evaluate(() => ADMIN_HORAIRE._coursAviser()), b2 = await p.evaluate(() => ADMIN_HORAIRE._coursAviser());
    vrai(MS.length === 1 && MS[0].p_groupe === "2608PLC1" && /8 h \(Essai avis\) : Apporter : calculatrice$/.test(MS[0].p_texte) && MS[0].p_jours === 3 && /1 avis envoyé/.test(b1 && b1.t) && !b2, "Avis du cours : " + JSON.stringify({ MS, b1, b2 }));
    const ve = await p.evaluate(() => JSON.stringify(ADMIN_HORAIRE._etat().D.horaire["2608PLC1"].filter(e => e.module === "Essai avis")));
    await p.evaluate(() => { const D = ADMIN_HORAIRE._etat().D; D.horaire["2608PLC1"] = D.horaire["2608PLC1"].filter(e => e.module !== "Essai avis"); localStorage.removeItem("mpAvisEnv"); });
    await p.evaluate(a => { a[0] == null ? localStorage.removeItem("dernierId") : localStorage.setItem("dernierId", a[0]); a[1] == null ? localStorage.removeItem("magJeton|jeremy.raymond") : localStorage.setItem("magJeton|jeremy.raymond", a[1]); }, av);
    await p.unroute(/rpc\/message_envoyer/); }
  await p.click(Z + '[data-a="annuler"]'); await attendre(400);
  vrai(!(await p.evaluate(() => ADMIN_HORAIRE._etat().D.calendrier.some(x => x.type === "tempete"))), "Tempête : Annuler ne l'enlève pas");
  /* importer un fichier Outlook (.ics : répétition hebdomadaire, exception, heure UTC) puis un CSV d'Excel (dates aaaa-mm-jj et jj/mm/aaaa) */
  const ICS = ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "DTSTART;TZID=America/Toronto:20261207T080000", "DTEND;TZID=America/Toronto:20261207T115000", "RRULE:FREQ=WEEKLY;COUNT=3;BYDAY=MO", "EXDATE;TZID=America/Toronto:20261214T080000",
    "SUMMARY:Soudage 307 485 local R-1030 Michel Beauchesne (examen)", "END:VEVENT", "BEGIN:VEVENT", "DTSTART:20261208T180000Z", "DTEND:20261208T212000Z", "SUMMARY:Lecture de plans Jérémy Raymond", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const imp = async (nom, txt) => { await p.click(Z + '[data-a="semaine"]'); await p.waitForSelector(".hs-menu.on"); const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click('.hs-menu button:has-text("Importer")')]);
    await fc.setFiles({ name: nom, mimeType: "text/plain", buffer: Buffer.from(txt) }); await p.waitForSelector(".hs-tir.on #hiG"); await p.selectOption("#hiG", "2608PLC1"); await p.click(".hs-tir [data-ok]"); await attendre(600); };
  await imp("dep1.ics", ICS);
  e = await etat(); const sou = e.L.filter(x => x.module === "Soudage").map(x => x.d + " " + x.de + "-" + x.a).join(), lp = e.L.find(x => x.module === "Lecture de plans");
  vrai(sou === "2026-12-07 08:00-11:50,2026-12-21 08:00-11:50" && e.L.find(x => x.module === "Soudage").code === "307 485" && e.L.find(x => x.module === "Soudage").local === "R-1030" && e.L.find(x => x.module === "Soudage").prof === "michel" && (e.L.find(x => x.module === "Soudage").et || []).join() === "examen", "Import .ics : " + sou + " " + JSON.stringify(e.L.find(x => x.module === "Soudage")));
  vrai(lp && lp.d === "2026-12-08" && lp.de === "13:00" && lp.a === "16:20" && lp.prof === "jeremy", "Import .ics (heure UTC) : " + JSON.stringify(lp));
  await imp("excel.csv", "Objet;Date de début;Heure de début;Heure de fin\r\nPlage verte;2026-12-10;14:05;16:20\r\n\"Radiant 307 565 local R-1025 Michel Beauchesne\";10/12/2026;08:00;11:50\r\n");
  e = await etat(); vrai(e.L.some(x => x.d === "2026-12-10" && x.module === "Radiant" && x.code === "307 565" && x.prof === "michel") && e.L.some(x => x.d === "2026-12-10" && x.module === "Plage verte" && x.de === "14:05"), "Import .csv : " + JSON.stringify(e.L.filter(x => x.d === "2026-12-10")));
  await p.locator('#gPlus_horaire input[data-a="date"]').evaluate(i => { i.value = "2026-11-30"; i.dispatchEvent(new Event("change")); }); await attendre(300);
  /* 1er déc. : heures par module (prévues saisies; planifiées = durée moins les pauses, cours annulés exclus) */
  await p.evaluate(() => { window.mpHoraireJour = "2026-11-30"; });
  await p.locator(Z + '[data-hp="Mécanique tuyauterie"]').fill("10"); await p.locator(Z + '[data-hp="Mécanique tuyauterie"]').press("Tab"); await attendre(500);
  { const t = await p.locator(Z + '.hs-hl[data-hk="Mécanique tuyauterie"]').innerText(); vrai(/Il manque 4 h/.test(t) && /6 h/.test(t), "Heures par module : " + t.replace(/\n/g, " / ")); }
  vrai((await p.evaluate(() => ADMIN_HORAIRE._etat().D.heures))["2608PLC1"]["Mécanique tuyauterie"] === 10, "Heures prévues pas gardées");
  /* 1er déc. : remplacement en un geste (Michel → Jérémy, semaine du 7 déc., tous les groupes) */
  await p.click(Z + '[data-a="semaine"]'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Remplacer")'); await p.waitForSelector(".hs-tir.on #hrX");
  await p.selectOption("#hrX", "michel"); await p.selectOption("#hrY", "jeremy"); await p.fill("#hrD", "2026-12-07"); await p.fill("#hrA", "2026-12-11"); await attendre(200);
  vrai(/Remplacer \(4 cours\)/.test(await p.locator(".hs-tir [data-ok]").innerText()), "Remplacer : compte inattendu " + await p.locator(".hs-tir [data-ok]").innerText());
  await p.click(".hs-tir [data-ok]"); await attendre(600);
  e = await etat(); vrai(e.L.filter(x => x.d >= "2026-12-07" && x.d <= "2026-12-11" && x.type === "cours").every(x => x.prof === "jeremy" && (x.et || []).includes("suppleant")) && e.L.filter(x => x.d >= "2026-12-14" && x.module === "Mécanique tuyauterie").every(x => x.prof === "michel"), "Remplacer : cours pas remplacés (ou hors période)");
  /* imprimer : enseignant (Michel), mois de décembre, tous ses groupes */
  await p.evaluate(() => { window.print = () => { window.__imp = document.getElementById("hsPrint").innerText; }; });
  await p.click(Z + '[data-a="semaine"]'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Imprimer")'); await p.waitForSelector(".hs-tir.on");
  await p.click('.hs-tir label:has-text("Un enseignant")'); await p.selectOption("#hpP", "michel"); await p.click('.hs-tir label:has-text("Ce mois")'); await p.click(".hs-tir [data-ok]"); await attendre(900);
  { const t = await p.evaluate(() => window.__imp || ""); vrai(/Michel Beauchesne/.test(t) && /décembre 2026/.test(t) && /Radiant/.test(t) && /DEP 3/.test(t) && /Mécanique/.test(t) && !/Santé sécurité/.test(t), "Imprimer (enseignant, mois) : " + t.slice(0, 200).replace(/\n/g, " / ")); }
  /* 1er déc. (Gardien) : l'horaire s'imprime à l'horizontale par une page nommée (« hs ») : l'ancien @page sans nom mettait aussi le rapport de l'élève à l'horizontale */
  { await p.evaluate(() => document.documentElement.classList.add("hs-imprime")); const pdf = (await p.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1"); await p.evaluate(() => document.documentElement.classList.remove("hs-imprime"));
    const mb = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf); vrai(mb && +mb[1] > +mb[2], "Horaire imprimé : pas à l'horizontale " + (mb ? mb[1] + "×" + mb[2] : "?")); }
  if (process.env.CAPTURES) { await p.emulateMedia({ media: "print" }); await p.evaluate(() => document.documentElement.classList.add("hs-imprime")); await p.screenshot({ path: process.env.CAPTURES + "/impression-mois.png" }); await p.evaluate(() => document.documentElement.classList.remove("hs-imprime")); await p.emulateMedia({ media: "screen" }); }
  /* 1er déc. : « Envoyer en PDF » (vrai PDF, version à partager), repli téléchargement à l'ordinateur */
  await p.locator('#gPlus_horaire input[data-a="date"]').evaluate(i => { i.value = "2026-11-30"; i.dispatchEvent(new Event("change")); }); await attendre(300);
  await p.click(Z + '[data-a="semaine"]'); await p.waitForSelector(".hs-menu.on"); await p.click('.hs-menu button:has-text("Imprimer")'); await p.waitForSelector(".hs-tir.on [data-pdf]");
  { const [dl] = await Promise.all([p.waitForEvent("download"), p.click(".hs-tir [data-pdf]")]); const f = "/tmp/hsdbg-admin.pdf"; await dl.saveAs(f); const t = require("fs").readFileSync(f).toString("latin1");
    vrai(/^horaire-dep-1-2026-11-30\.pdf$/.test(dl.suggestedFilename()) && t.startsWith("%PDF-1.4") && /%%EOF\s*$/.test(t), "PDF (Administration) : fichier ou nom inattendu " + dl.suggestedFilename());
    vrai(t.includes("Raccordement") && t.includes("appareils") && t.includes("M\xe9canique") && t.includes("Apporter") && t.includes("calculatrice") && t.includes("travail") && !/Note secr|Labo ouvert|Examen/.test(t), "PDF (Administration) : contenu, accents ou données réservées");
    if (process.env.CAPTURES) require("fs").copyFileSync(f, process.env.CAPTURES + "/exemple.pdf"); }
  /* 9. nouveau groupe */
  await p.click(Z + '[data-a="nvg"]'); await p.waitForSelector(".hs-tir.on #hsNg"); await p.fill("#hsNg", "2708plc1"); await p.fill("#hsNn", "DEP 0"); await p.click(".hs-tir [data-ok]"); await attendre(500);
  vrai((await etat()).G === "2708PLC1" && await p.locator(Z + ".hs-seg button").count() === 3, "Nouveau groupe : pas créé");
  await p.click(Z + '.hs-seg [data-g="2608PLC1"]'); await attendre(300);
  if (process.env.CAPTURES) { await p.evaluate(() => { const s = document.querySelector("#accesBox .ad-scene"); if (s) s.scrollTop = 0; }); await attendre(300); await p.screenshot({ path: process.env.CAPTURES + "/ordinateur-1280-fonce.png" }); }
  if (process.env.CAPTURES) for (const [n, sel] of [["1", ".hs-hrs"], ["2", ".hs-ens"], ["3", ".hs-outils"]]) { await p.evaluate(sel => { const e = document.querySelector("#gPlus_horaire " + sel); if (e) e.scrollIntoView({ block: "start" }); }, sel); await attendre(300); await p.screenshot({ path: process.env.CAPTURES + "/horaire-bas-" + n + ".png" }); }   /* 4 déc. : cartes sous la grille */
  /* 9 b. (1er déc.) Enseignants et comptes : fichier en ligne sans michel → 1 changement; lier « Jérémy » à sylvie.essai → elle reçoit l'horaire */
  vrai(await p.evaluate(() => ADMIN_HORAIRE._etat().n) >= 1, "Comptes du fichier en ligne différents : pas de changement à publier");
  const opt = await p.locator(Z + '[data-hcpt="michel"] option[value=""]').innerText();
  vrai(/Michel Beauchesne/.test(opt), "Enseignants et comptes : lien automatique de Michel absent (" + opt + ")");
  await p.locator(Z + '[data-hcpt="jeremy"]').selectOption("sylvie.essai"); await attendre(400);
  vrai(await p.evaluate(() => ADMIN_HORAIRE._etat().D.profs.jeremy.compte) === "sylvie.essai", "Lien du compte pas gardé");
  vrai(JSON.parse((await p.evaluate(async () => ADMIN_HORAIRE._preparer(ACCES_ADMIN.brouillon().comptes, ACCES_ADMIN.regl())))["horaires/groupes.chiffre.json"]).cles["sylvie.essai"], "Compte lié : ne reçoit pas l'horaire");
  await p.locator(Z + '[data-hcpt="jeremy"]').selectOption(""); await attendre(300);
  /* 10. fichiers régénérés à « Publier » (même préparation que acces.js), déchiffrés ici */
  /* 22 déc. : sans case « Aviser les élèves » cochée, aucun avis; ici on fait comme si tout avait été coché pour vérifier le contenu des avis */
  await p.evaluate(() => { const A = ADMIN_HORAIRE._avis; A._has = A.has; A.has = () => true; });
  const F = await p.evaluate(async () => ADMIN_HORAIRE._preparer(ACCES_ADMIN.brouillon().comptes, ACCES_ADMIN.regl()));
  vrai(Object.keys(F).sort().join() === "horaires/eleves.json,horaires/fermetures.json,horaires/groupe-2508PLC1.chiffre.json,horaires/groupe-2608PLC1.chiffre.json,horaires/groupe-2708PLC1.chiffre.json,horaires/groupes.chiffre.json", "Fichiers : " + Object.keys(F).join());
  const PE = JSON.parse(F["horaires/groupes.chiffre.json"]), PG = JSON.parse(F["horaires/groupe-2608PLC1.chiffre.json"]), EL = JSON.parse(F["horaires/eleves.json"]);
  /* 2 déc. (Jeremy, badges de compétence, approuvé) : seule exception, le nom des compétences et leur date de fin dans horaires/eleves.json (m) */
  const sansM = (k, t) => k === "horaires/eleves.json" ? JSON.stringify(Object.assign(JSON.parse(t), { groupes: Object.fromEntries(Object.entries(JSON.parse(t).groupes || {}).map(([g, o]) => [g, Object.assign({}, o, { m: undefined })])) })) : t;
  vrai(Object.entries(F).every(([k, t]) => !/Raccordement|Note secrète|Mécanique/.test(sansM(k, t))), "Horaire en clair dans un fichier publié");
  vrai(!/Note secrète|R-\d{3,}/.test(F["horaires/eleves.json"] || ""), "eleves.json : note ou local publié");
  vrai(PE.cles["essai.admin"] && PE.cles["michel.beauchesne"] && !PE.cles["2608plc1"], "Fichier des enseignants : destinataires " + Object.keys(PE.cles));
  vrai(PG.cles["2608plc1"] && PG.cles["michel.beauchesne"] && !JSON.parse(F["horaires/groupe-2508PLC1.chiffre.json"]).cles["2608plc1"], "Fichier du groupe : destinataires " + Object.keys(PG.cles));
  const HE = await ouvrirF(PE, "michel.beauchesne", M.jwk), HG = await ouvrirF(PG, "2608plc1", Gk.jwk);
  const auj = new Date(), isoA = auj.getFullYear() + "-" + String(auj.getMonth() + 1).padStart(2, "0") + "-" + String(auj.getDate()).padStart(2, "0");
  vrai(HE.maj === isoA && HE.source === "Administration" && HE.horaire["2608PLC1"].some(x => x.note === "Note secrète des profs" && x.examen && x.code === "307 538") && HE.horaire["2508PLC1"][0].note === "remise de temps" && HE.profs.michel.complet === "Michel Beauchesne", "Fichier des enseignants (déchiffré par Michel) : contenu inattendu");
  vrai(HE.calendrier.length === 1 && HE.horaire["2608PLC1"].some(x => x.d === "2026-12-04" && x.cal && x.type === "conge" && x.module === "Journée test" && x.de === "08:30" && x.a === "16:20") && !HE.horaire["2508PLC1"].some(x => x.cal) && HE.horaire["2708PLC1"].some(x => x.cal), "Calendrier : pas déployé dans les groupes (ou dans l'exception)");
  vrai(HG.horaire["2608PLC1"].some(x => x.d === "2026-12-04" && x.module === "Journée test") && !HG.calendrier, "Calendrier : absent de l'horaire des élèves");
  vrai(HE.heures["2608PLC1"]["Mécanique tuyauterie"] === 10 && !HG.heures && !/tuyauterie":10/.test(JSON.stringify(HG)), "Heures prévues : absentes du fichier des enseignants ou présentes chez les élèves");
  vrai(Array.isArray(HG.avis) && HG.avis.some(a => /Santé sécurité \(lundi 30 nov\.\) : cours annulé/.test(a.t)) && HG.avis.some(a => /Raccordement/.test(a.t)) && HG.avis.some(a => /Journée test \(pas de cours\)/.test(a.t)) && !/Michel|Jérémy|Beauchesne|Note secrète|Labo ouvert/.test(JSON.stringify(HG.avis)) && HE.avisEl["2608PLC1"].length === HG.avis.length,
    "Avis aux élèves : " + JSON.stringify(HG.avis));
  /* 4 déc. (Jeremy : « changer la matière sans aviser les autres, mais que ça change pour eux aussi ») : case marquée « Changement discret » → aucun avis */
  { const r = HE.horaire["2608PLC1"].find(x => /Raccordement/.test(x.module));
    await p.evaluate(r => { const k0 = "2608PLC1|" + r.d + "|" + r.de; ADMIN_HORAIRE._avis.has = k => k !== k0; ADMIN_HORAIRE._etat().D.avisEl = {}; }, r);
    const F2 = await p.evaluate(async () => ADMIN_HORAIRE._preparer(ACCES_ADMIN.brouillon().comptes, ACCES_ADMIN.regl()));
    const HG2 = await ouvrirF(JSON.parse(F2["horaires/groupe-2608PLC1.chiffre.json"]), "2608plc1", Gk.jwk);
    vrai(!HG2.avis.some(a => /Raccordement/.test(a.t)) && HG2.horaire["2608PLC1"].some(x => /Raccordement/.test(x.module)), "Case Aviser non cochée : avis encore envoyé, ou cours absent de l'horaire " + JSON.stringify(HG2.avis));
    await p.evaluate(() => { const A = ADMIN_HORAIRE._avis; A.has = A._has; delete A._has; }); }
  vrai(HE.etiquettes["labo-ouvert"] && HE.etiquettes.examen && HE.horaire["2508PLC1"][0].et.join() === "examen" && HE.horaire["2508PLC1"][0].examen === true && HE.horaire["2608PLC1"].some(x => (x.et || []).includes("labo-ouvert") && x.etx), "Fichier des enseignants : étiquettes absentes ou ancien « examen » pas migré");
  { const Lg = HG.horaire["2608PLC1"], r = Lg.find(x => /Raccordement/.test(x.module)), sj = JSON.stringify(HG);
    vrai(r.et.join() === "apporter" && r.etx === "Apporter : calculatrice, règle de 30 cm, crayon et le cahier de la compétence 9 pour le travail en équipe de cet après-midi" && Lg.some(x => (x.et || []).includes("annule")) && !/Labo ouvert|labo-ouvert|"examen"|Examen|reprise|preparer/.test(sj) && Object.values(HG.etiquettes).every(t => t.el === true) && HG.etiquettes.apporter && !HG.etiquettes.examen,
      "Fichier du groupe : étiquettes cachées ou leur définition présentes " + JSON.stringify(HG.etiquettes) + " " + JSON.stringify(r)); }
  vrai(HG.eleve === true && Object.keys(HG.groupes).join() === "2608PLC1" && !HG.horaire["2508PLC1"] && HG.horaire["2608PLC1"].some(x => x.module === "Raccordement d'appareils") && !JSON.stringify(HG).match(/note|examen|Beauchesne|complet/), "Fichier du groupe (déchiffré par le compte de groupe) : notes ou autre groupe présents " + JSON.stringify(HG).slice(0, 300));
  vrai(EL.maj === isoA && EL.groupes["2608PLC1"].f === "horaires/groupe-2608PLC1.chiffre.json" && EL.groupes["2608PLC1"].nom === "DEP 1" && !/cles|2608plc1"/.test(JSON.stringify(EL)), "eleves.json : " + JSON.stringify(EL));
  const LG = await p.evaluate(() => ADMIN_HORAIRE._lignes());
  vrai(LG.L.length && LG.L.every(r => r.e === "michel.beauchesne") && LG.L.some(r => r.g === "2608PLC1" && r.d === "2026-12-03" && r.p === "am"), "Lignes des avis : " + JSON.stringify(LG.L.slice(0, 3)));
  /* affichage (js/horaire-groupe.js) : enseignant = toutes les pastilles; cours annulé barré */
  await p.evaluate(async () => { await new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?t=" + Date.now(); document.head.appendChild(l); const s = document.createElement("script"); s.src = "js/horaire-groupe.js?t=" + Date.now(); s.onload = ok; document.head.appendChild(s); }); });
  await p.evaluate(async H => { window.mpHoraireJour = "2026-12-03"; await mpHoraire.ouvrir({ enseignant: true, acces: { session: { id: "essai.admin" }, lireProtege: async () => JSON.parse(JSON.stringify(H)) } }); }, HE); await attendre(1200);
  { const t = await p.locator("#hgOv").innerText(); vrai(/Labo ouvert/.test(t) && /Examen/.test(t) && /calculatrice/.test(t) && await p.locator("#hgOv .hg-c.annule, #hgOv .hg-k.annule").count() >= 1, "Horaire enseignant : pastilles ou cours annulé absents"); }
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/etiquettes-enseignant.png" });
  { const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#hgOv .hg-pdf:not(.hg-ech)")]); const t = require("fs").readFileSync(await dl.path()).toString("latin1");
    vrai(/^horaire-dep-\d-2026-11-30\.pdf$/.test(dl.suggestedFilename()) && t.startsWith("%PDF") && /\(Horaire \xb7 DEP/.test(t) && !/Note secr|Labo ouvert|remise de temps|Examen/.test(t), "PDF (horaire de l'enseignant) : " + dl.suggestedFilename()); }
  await p.evaluate(() => mpHoraire.fermer()); await attendre(500);
  if (process.env.CAPTURES) { await p.evaluate(() => { const s = document.querySelector("#accesBox .ad-scene"); const r = document.querySelector("#gPlus_horaire .hs-etqs"); if (s && r) s.scrollTop = r.offsetTop - 120; }); await attendre(400); await p.screenshot({ path: process.env.CAPTURES + "/etiquettes-ordinateur.png" }); }
  /* 1er déc. : versions publiées (commits GitHub simulés) → brouillon, Ctrl+Z pour revenir */
  await p.route(/api\.github\.com\/repos\/cfppaplc\/bibliotheque\/commits\?path=horaires/, r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ sha: "neuf1", commit: { message: "Administration : horaire", committer: { date: "2026-11-30T23:00:00Z" } } }, { sha: "vieux2", commit: { message: "Horaire du 29 nov.", committer: { date: "2026-11-29T20:00:00Z" } } }]) }));
  await p.route(/api\.github\.com\/repos\/cfppaplc\/bibliotheque\/contents\/horaires\/groupes\.chiffre\.json\?ref=vieux2/, r => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(P0) }));
  await p.click(Z + '[data-a="versions"]'); await p.waitForSelector('.hs-tir.on [data-sha="vieux2"]'); await p.click('.hs-tir [data-sha="vieux2"]'); await p.click('.hs-tir [data-sha="vieux2"]'); await attendre(1200);
  e = await etat(); vrai(!e.L.some(x => /Raccordement/.test(x.module)) && e.L.some(x => x.module === "Santé sécurité" && x.d === "2026-11-30" && !(x.et || []).length), "Versions : ancienne version pas chargée " + e.L.length);
  await p.keyboard.press("Control+z"); await attendre(500); e = await etat(); vrai(e.L.some(x => /Raccordement/.test(x.module)), "Versions : Ctrl+Z ne revient pas au brouillon");
  /* Site : plus de réglages de l'horaire en double */
  await p.evaluate(() => ACCES_ADMIN.aller("site")); await attendre(800);
  vrai(!(await p.locator('#gSite [data-hc], #gSite [data-ici="horaire.html"], #gSite #asHor').count()), "Site : réglages de l'horaire encore là");
  /* 21 déc. (Jeremy : « modifier l'horaire sans publier », administrateurs seulement) : bandeau « Enregistrer » → fichiers chiffrés dans Supabase (horaire_fichiers_ecrire) */
  { let ecr = null; await p.route(/rpc\/horaire_fichiers_ecrire/, r => { ecr = JSON.parse(r.request().postData() || "{}"); r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: String(Object.keys(ecr.p_fichiers || {}).length) }); });
    await p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); e.D.horaire["2608PLC1"].push({ d: "2026-12-04", de: "08:00", a: "09:00", type: "cours", module: "Essai enregistrer", prof: "jeremy" }); ADMIN_HORAIRE.vue(document.querySelector("#gPlus_horaire")); }); await attendre(600);
    vrai(await p.locator(Z + ".hs-enrb.on:not([disabled])").count() === 1, "Enregistrer : bouton absent après un changement"); if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/horaire-enregistrer.png" });
    await p.evaluate(() => document.querySelector("#gPlus_horaire .hs-enrb").click()); await p.waitForFunction(() => ADMIN_HORAIRE._etat().n === 0, null, { timeout: 10000 }).catch(() => {}); await attendre(500);
    const F = Object.keys((ecr && ecr.p_fichiers) || {});
    vrai(ecr && ecr.p_ens === "essai.admin" && ecr.p_jeton === "JETON-ESSAI" && F.includes("horaires/eleves.json") && F.includes("horaires/groupes.chiffre.json") && F.some(k => /groupe-2608PLC1/.test(k)) && !F.some(k => !/^horaires\//.test(k)), "Enregistrer : fichiers envoyés " + F.join());
    vrai(!/Essai enregistrer/.test(ecr.p_fichiers["horaires/groupes.chiffre.json"] + ecr.p_fichiers[F.find(k => /groupe-2608PLC1/.test(k))]), "Enregistrer : horaire envoyé en clair");
    vrai(await p.evaluate(() => ADMIN_HORAIRE._etat().n) === 0 && await p.locator(Z + ".hs-enrb[disabled]:not(.on)").count() === 1 && /enregistré/i.test(await p.locator(Z + ".cl-ban").innerText()), "Enregistrer : changement encore en attente ou pas de confirmation " + JSON.stringify(await p.evaluate(() => ({ n: ADMIN_HORAIRE._etat().n, b: (document.querySelector("#gPlus_horaire .cl-ban") || {}).textContent, k: (document.querySelector("#gPlus_horaire .hs-enrb") || {}).outerHTML }))));
    await p.evaluate(() => { const e = ADMIN_HORAIRE._etat(); e.D.horaire["2608PLC1"] = e.D.horaire["2608PLC1"].filter(x => x.module !== "Essai enregistrer"); }); }
  /* 22 déc. (Jeremy : « modifier l'horaire dans mon portail; appui long → Modifier, Copier… ») : index.html?seul=horaire (fenêtre du Portail) = éditeur seul, menu du cours ciblé ouvert */
  { const e0 = await p.evaluate(() => { const x = ADMIN_HORAIRE._etat().D.horaire["2608PLC1"].find(y => y.type === "cours"); return { d: x.d, de: x.de }; });
    const q = await p.context().newPage(); q.errs = []; q.on("pageerror", e => q.errs.push(e.message));
    await q.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" })); await q.route(/horaires\/groupes\.chiffre\.json/, r => r.fulfill({ body: JSON.stringify(P0), contentType: "application/json" }));
    await q.goto(BASE + "index.html?seul=horaire&g=2608PLC1&d=" + e0.d + "&de=" + e0.de); await q.waitForSelector("#gPlus_horaire .hs-sem", { timeout: 15000 }); await attendre(900);
    const r = await q.evaluate(() => ({ seul: document.documentElement.classList.contains("seulH"), vis: getComputedStyle(document.querySelector("#gPlus_horaire")).visibility, menu: [...document.querySelectorAll("#accesBox>.hs-menu button")].map(b => b.textContent), x: Math.round(document.querySelector("#gPlus_horaire").getBoundingClientRect().left) }));
    if (process.env.CAPTURES) await q.screenshot({ path: process.env.CAPTURES + "/horaire-seul.png" });
    vrai(r.seul && r.vis === "visible" && r.x === 0 && r.menu.includes("Modifier") && r.menu.includes("Copier") && r.menu.includes("Supprimer"), "Éditeur seul (Portail) : " + JSON.stringify(r));
    /* 22 déc. (Jeremy : « pas encore direct ») : dans le Portail, un changement s'enregistre tout seul */
    let ecr2 = null; await q.route(/rpc\/horaire_fichiers_ecrire/, r => { ecr2 = JSON.parse(r.request().postData() || "{}"); r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "3" }); });
    await q.keyboard.press("Escape"); await q.evaluate(() => { const e = ADMIN_HORAIRE._etat(); e.D.horaire["2608PLC1"].push({ d: "2026-12-03", de: "13:00", a: "14:00", type: "cours", module: "Essai auto", prof: "jeremy" }); ADMIN_HORAIRE.vue(document.querySelector("#gPlus_horaire")); });
    await q.waitForFunction(() => ADMIN_HORAIRE._etat().n === 0, null, { timeout: 8000 }).catch(() => {});
    vrai(ecr2 && Object.keys(ecr2.p_fichiers || {}).includes("horaires/eleves.json"), "Éditeur seul : changement pas enregistré tout seul");
    /* 22 déc. (Jeremy : « le copier-coller fonctionne toujours pas ») : copier puis coller demandés par le Portail (messages) */
    { const av = await q.evaluate(() => ADMIN_HORAIRE._etat().D.horaire["2608PLC1"].length);
      const rep = await q.evaluate(e0 => new Promise(ok => { const R = []; addEventListener("message", ev => { if (ev.data && ev.data.mp === "horaire-fait") { R.push(ev.data); if (R.length === 2) ok(R); } });
        postMessage({ mp:"horaire-action", a:"copier", g:"2608PLC1", d:e0.d, de:e0.de }, location.origin);
        setTimeout(() => postMessage({ mp:"horaire-action", a:"coller", g:"2608PLC1", d:"2026-12-04", p:"soir" }, location.origin), 300); setTimeout(() => ok(R), 3000); }), e0);
      const ap = await q.evaluate(() => ADMIN_HORAIRE._etat().D.horaire["2608PLC1"].filter(x => x.d === "2026-12-04").map(x => x.de + "-" + x.module));
      vrai(rep.length === 2 && rep[0].ok && rep[0].clip && rep[1].ok, "Portail → copier/coller : réponses " + JSON.stringify(rep) + " · 4 déc. : " + JSON.stringify(ap)); }
    vrai(!q.errs.length, "Éditeur seul : " + q.errs.join(" | ")); await q.close(); }
  vrai(!p.errs.length, p.errs.join(" | "));
  await p.context().close();
  /* cellulaire 390 (clair) et 1280 clair : captures; appui long au doigt = menu */
  const m = await ouvrir(390, 844, true);
  vrai(await m.evaluate(() => { const s = document.querySelector("#gPlus_horaire .hs-sem"); return s.scrollWidth <= s.clientWidth + 1 && getComputedStyle(s).gridTemplateColumns.split(" ").length === 1; }), "Cellulaire : la semaine déborde ou n'est pas en une colonne");
  { await m.locator(Z + ".hs-c >> nth=0").scrollIntoViewIfNeeded(); await attendre(300); const k = await m.locator(Z + ".hs-c >> nth=0").boundingBox(), cdp = await m.context().newCDPSession(m), pt = [{ x: k.x + 20, y: k.y + 15 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt }); await attendre(600); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await attendre(400);
    vrai(await m.locator(".hs-menu.on").count() === 1, "Appui long au doigt : pas de menu"); await m.keyboard.press("Escape"); await m.mouse.click(5, 5); await attendre(300); }
  if (process.env.CAPTURES) { await m.screenshot({ path: process.env.CAPTURES + "/cellulaire-390-clair.png" }); await m.evaluate(() => { const s = document.querySelector("#accesBox .ad-scene"); if (s) s.scrollTop = 900; }); await attendre(300); await m.screenshot({ path: process.env.CAPTURES + "/cellulaire-390-clair-2.png" }); }
  /* cellulaire : « Envoyer en PDF » passe par la feuille de partage (navigator.share) */
  await m.evaluate(async () => { await new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?t=" + Date.now(); document.head.appendChild(l); const s = document.createElement("script"); s.src = "js/horaire-groupe.js?t=" + Date.now(); s.onload = ok; document.head.appendChild(s); }); });
  await m.evaluate(async H => { window.mpHoraireJour = "2026-12-03"; navigator.canShare = o => !!(o && o.files); navigator.share = async o => { window.__part = { n: o.files[0].name, t: o.files[0].type, z: o.files[0].size, titre: o.title }; };
    await mpHoraire.ouvrir({ enseignant: true, acces: { session: { id: "essai.admin" }, lireProtege: async () => JSON.parse(JSON.stringify(H)) } }); }, HE); await attendre(1500);
  await m.click("#hgOv .hg-pdf:not(.hg-ech)"); await attendre(1200);   /* 4 déc. : « Échanges » porte aussi .hg-pdf */
  { const r = await m.evaluate(() => window.__part); vrai(r && /^horaire-.+\.pdf$/.test(r.n) && r.t === "application/pdf" && r.z > 1000 && !/Beauchesne|Raymond/.test(r.n), "PDF au cellulaire : partage pas appelé " + JSON.stringify(r)); }
  await m.evaluate(() => mpHoraire.fermer()); await attendre(500);
  /* horaire de l'élève (fichier du groupe déchiffré plus haut) : seulement les étiquettes visibles */
  await m.evaluate(async () => { await new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/horaire-groupe.css?t=" + Date.now(); document.head.appendChild(l); const s = document.createElement("script"); s.src = "js/horaire-groupe.js?t=" + Date.now(); s.onload = ok; document.head.appendChild(s); }); });
  await m.evaluate(async H => { window.mpHoraireJour = "2026-12-03"; await mpHoraire.ouvrir({ eleve: true, groupe: "2608PLC1", fichier: "horaires/groupe-2608PLC1.chiffre.json", acces: { session: { id: "2608plc1" }, lireProtege: async () => JSON.parse(JSON.stringify(H)) } }); }, HG); await attendre(2500);
  vrai(/cours annulé/.test(await m.locator("#hgOv .hg-avis").innerText()), "Avis aux élèves : pas affichés dans l'horaire de l'élève");
  if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/avis-eleve.png" });
  const cache = await m.evaluate(() => { const b = document.querySelector("#hgOv .hg-avx").getBoundingClientRect(), x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return x ? x.className + "|" + (x.closest("[class]") || {}).className : "rien"; });
  vrai(/hg-avx/.test(cache), "Avis : bouton caché par " + cache);
  await m.click("#hgOv .hg-avx"); await attendre(200); vrai(!(await m.locator("#hgOv .hg-avis").count()) && /-/.test(await m.evaluate(() => localStorage.hgAvisVu)), "Avis aux élèves : ne se ferment pas");
  { const t = await m.locator("#hgOv").innerText(); vrai(/Apporter/.test(t) && !/Labo ouvert|Examen|Note secrète/.test(t), "Horaire élève : étiquettes cachées visibles ou « Apporter » absent : " + t.slice(0, 300).replace(/\n/g, " / ")); }
  if (process.env.CAPTURES) await m.screenshot({ path: process.env.CAPTURES + "/etiquettes-eleve.png" });
  await m.evaluate(() => mpHoraire.fermer()); await attendre(400);
  if (process.env.CAPTURES) { await m.evaluate(() => { const s = document.querySelector("#accesBox .ad-scene"); const r = document.querySelector("#gPlus_horaire .hs-etqs"); if (s && r) s.scrollTop = r.offsetTop - 80; }); await attendre(400); await m.screenshot({ path: process.env.CAPTURES + "/etiquettes-cellulaire.png" }); }
  vrai(!m.errs.length, m.errs.join(" | ")); await m.context().close();
  if (process.env.CAPTURES) { const q = await ouvrir(1280, 800, true); await q.click(Z + '.hs-case[data-d="2026-12-02"][data-p="pm"]'); await attendre(700); await q.screenshot({ path: process.env.CAPTURES + "/ordinateur-1280-clair-ajout.png" }); await q.context().close(); }
});

/* 8 déc. (Jeremy : « dans Préparer les cours, on devrait garder les 3 derniers jours préparés : là, ils se suppriment ») */
test("Accueil de classe : les cours donnés sont gardés 3 jours de classe et se recopient", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  await p.goto(BASE + "accueil.html"); await attendre(1500);
  const r = await p.evaluate(() => {
    const iso = d => d.toLocaleDateString("en-CA"), j = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
    const c = JSON.parse(localStorage.getItem("accueil-atelier-v4") || "{}");
    c.slot = j(1) + "|pm"; c.comp = "autre"; c.module = "Cours d'hier après-midi"; c.steps = "Étape A";
    c.plans = { [j(1) + "|am"]: { comp: "autre", module: "Cours d'hier matin", steps: "B", t: 1 } };
    c.plansPasses = { [j(9) + "|am"]: { module: "vieux 9" }, [j(8) + "|am"]: { module: "vieux 8" }, [j(7) + "|am"]: { module: "vieux 7" } };
    localStorage.setItem("accueil-atelier-v4", JSON.stringify(c)); return [j(1), j(7), j(8), j(9)];
  });
  await p.reload(); await attendre(1800);
  const c = await p.evaluate(() => JSON.parse(localStorage.getItem("accueil-atelier-v4")));
  const pp = c.plansPasses || {};
  vrai(pp[r[0] + "|pm"] && /hier après-midi/.test(pp[r[0] + "|pm"].module), "Le cours d'hier après-midi n'est pas gardé : " + JSON.stringify(Object.keys(pp)));
  vrai(pp[r[0] + "|am"] && /hier matin/.test(pp[r[0] + "|am"].module), "Le cours préparé d'hier matin n'est pas gardé : " + JSON.stringify(Object.keys(pp)));
  vrai(!pp[r[3] + "|am"] && pp[r[1] + "|am"] && pp[r[2] + "|am"], "Plus de 3 jours gardés : " + JSON.stringify(Object.keys(pp)));
  vrai(!p.errs.length, "Accueil : erreurs " + p.errs.join(" | "));
});


/* 8 déc. (Jeremy : « animation 2, le U ne se vide plus ») : la ligne qui fait suivre le niveau d'eau du siphon était dans un commentaire */
test("Labo 3D : le niveau d'eau du siphon suit la physique (ligne hors commentaire)", async b => {
  const fs = require("fs"), R = __dirname + "/../../labo3d/";
  ["plomberie/core/water.js", "atelier/core/water.js"].forEach(f => {
    const t = fs.readFileSync(R + f, "utf8"), lignes = t.split("\n");
    vrai(lignes.some(l => /^\s*hS\[0\] \+= \(lastH\[0\] - hS\[0\]\) \* kk;/.test(l)), f + " : la mise à jour du niveau du siphon est absente ou dans un commentaire");
    vrai(!lignes.some(l => /\/\/.*hS\[0\] \+=/.test(l)), f + " : « hS[0] += » se trouve après // (commentaire)");
  });
});

(async () => {
  const b = await chromium.launch(); let echecs = 0;
  /* 20 déc. : le Portail s'ouvre sur « Aujourd'hui »; les anciens tests attendent Commandes au départ (réglage mpPortailDefaut = "cmd").
     Les tests de l'onglet Aujourd'hui retirent ce réglage. */
  { const nc = b.newContext.bind(b); b.newContext = async (...a) => { const c = await nc(...a); await c.addInitScript(() => { if (!sessionStorage.__aujTest) try { localStorage.setItem("mpPortailDefaut", localStorage.getItem("mpPortailDefaut") || "cmd"); } catch(e){} }); return c; }; }
  /* 23 déc. (Jeremy, point 10) : ESSENTIEL=1 = le petit lot à lancer avant chaque publication (outils/tests/essentiel.sh, environ 10 min à deux en parallèle);
     LOT="1/2" = une moitié de la sélection (pour lancer deux moitiés en même temps) */
  const ESS = ["Centre de contrôle : commandes, horaire", "Horaire du groupe : enseignant seulement", "Administration → Horaire : ajouter", "Magasin : l'élève (carte scannée)", "Comptoir", "Coffres : module de données", "Administration au cellulaire", "Sécurité (28 nov.)"];
  if (process.env.ESSENTIEL && !process.env.SEUL) process.env.SEUL = ESS.join("|");
  const LOT = (process.env.LOT || "").match(/^(\d)\/(\d)$/);
  for (const [nom, f] of tests.filter(([n]) => !process.env.SEUL || process.env.SEUL.split("|").some(x => n.includes(x))).filter((t, i) => !LOT || i % +LOT[2] === +LOT[1] - 1)) {   /* 1er déc. : SEUL="mot|mot" = seulement ces tests (essais locaux) */
    try { await f(b); console.log("ok   " + nom); }
    catch (e) { echecs++; console.log("ÉCHEC " + nom + "\n     → " + e.message.split("\n")[0]); if (process.env.PILE) console.log(e.stack); }
    /* 29 nov. : fermer les pages laissées ouvertes par un test (réussi ou non) : sinon elles s'accumulent (animations, rafraîchis aux 5 s)
       et ralentissent les tests suivants jusqu'aux « page.goto: Timeout » en série de la suite complète */
    for (const c of b.contexts()) await c.close().catch(() => {});
  }
  await b.close();
  console.log(echecs ? "\n" + echecs + " test(s) en échec." : "\nTous les tests passent.");
  process.exit(echecs ? 1 : 0);
})();

/* 3 déc. (Jeremy : « la page Gestion d'atelier devrait disparaître… un panneau avec leurs fonctions réduites ») : « Mes groupes » (js/mes-groupes.js) */
/* 5 déc. (Jeremy : « la couronne de l'élève du mois dans les dossiers élève et dans Signaler ») */
test("Élève du mois : couronne reconnue (même empreinte qu'Administration → Élève du mois)", async b => {
  const p = await b.newPage(); await p.goto(BASE + "confidentialite.html"); await p.addScriptTag({ url: BASE + "js/dossier-eleve.js?v=20" });
  const r = await p.evaluate(async () => { const d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const h = async (c, k) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|or|" + mois + "|carte|" + c + "|" + k)))].map(x => x.toString(16).padStart(2, "0")).join("");
    window.REGLAGES = { or: { mois, e: { "2608PLC1": await h("20221", "K7Q9X2") } } };   /* page sans REGLAGES propre */
    return [await mpOrDuMois("2608PLCA1", "20221", "K7Q9X2"), await mpOrDuMois("2608PLC1", "59564", "AB12CD"), !!window.mpCouronne]; });
  vrai(r[0] === true && r[1] === false && r[2], "Couronne : " + JSON.stringify(r)); await p.close();
});

test("Mes groupes : panneau des enseignants (groupes, recherche, dossier de l'élève)", async b => {
  const D = { el: { a: { p: "Alex", c: "41000", k: "AAAAAA", g: "2608PLC1", t: 1, eq: 2 }, b: { p: "Léa", c: "41037", k: "BBBBBB", g: "2608PLC1", t: 1 }, z: { p: "Zoé", c: "41074", k: "CCCCCC", g: "2606PLC1", t: 1 } }, val: {}, grp: { "2608PLC1": { t: 1 }, "2606PLC1": { t: 1 } }, vus: {}, mv: {} };
  const p = await page(b, { viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }, "jeremy.raymond");
  const auj = new Date(), J = auj.getFullYear() + "-" + String(auj.getMonth() + 1).padStart(2, "0") + "-" + String(auj.getDate()).padStart(2, "0"), envois = [];
  const H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await p.route(/rpc\/absence_prof_eleve/, r => r.fulfill({ contentType: "application/json", headers: H, body: JSON.stringify(JSON.parse(r.request().postData()).p_code === "41000" ? [{ du: J, au: null }] : []) }));
  await p.route(/rpc\/panier_dossier_avis/, r => r.fulfill({ contentType: "application/json", headers: H, body: JSON.stringify(JSON.parse(r.request().postData()).p_code === "41037" ? [{ t: new Date().toISOString() }, { t: new Date().toISOString() }] : []) }));
  await p.route(/rpc\/message_envoyer(_eleve)?$/, r => { if (r.request().method() === "POST") envois.push(Object.assign({ f: r.request().url().split("/").pop() }, JSON.parse(r.request().postData()))); r.fulfill({ contentType: "application/json", headers: H, body: '{"ok":true,"id":1}' }); });
  await p.context().addInitScript(d => { localStorage["magJeton|jeremy.raymond"] = '"jt"'; localStorage.etaitConnecte = "1"; localStorage.mgGroupe = "2608PLC1"; localStorage.passeportGroupe = "2608PLC1"; if (!localStorage.passeportOutils) localStorage.passeportOutils = d; }, JSON.stringify(D));
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.reload(); await p.waitForFunction(() => window.ACCES && ACCES.session && ACCES.session.id, null, { timeout: 15000 }); await attendre(800);
  await p.evaluate(() => new Promise(ok => { const s = document.createElement("script"); s.src = "js/mes-groupes.js?v=2"; s.onload = ok; document.head.appendChild(s); }));
  await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); const j = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const lp = ACCES.lireProtege; ACCES.lireProtege = async f => /groupes\.chiffre/.test(f) ? { profs: { syl: { nom: "Sylvain Gagné" } }, groupes: { "2608PLC1": {} }, horaire: { "2608PLC1": [{ d: j, de: "08:00", a: "11:30", type: "cours", module: "Soudage", prof: "syl" }] } } : lp(f); });
  await p.evaluate(() => mpMesGroupes.ouvrir());
  await p.waitForSelector("#mgOv [data-pc]:not([hidden])", { timeout: 10000 });
  const pc = await p.textContent("#mgOv [data-pc]"); vrai(/Prochain cours\s*Soudage\s*demain à 8 h · avec Sylvain$/.test(pc), "Mes groupes : prochain cours " + pc);
  await p.waitForSelector("#mgOv .mg-el", { timeout: 20000 }).catch(async () => { throw new Error("panneau : " + JSON.stringify(await p.evaluate(async () => [Object.keys((CLASSE._ && CLASSE._.D && CLASSE._.D.el) || {}), await CLASSE.groupes(), window.ADMIN, window.__moi, await COFFRE.session(), ACCES.session && ACCES.session(), localStorage.dernierId])) + " / " + p.errs.join(" | ")); }); await attendre(500);
  const r = await p.evaluate(() => ({ grs: [...document.querySelectorAll("#mgOv .mg-grs [data-g]")].map(x => x.dataset.g), on: (document.querySelector("#mgOv .mg-grs .on") || {}).dataset?.g, els: [...document.querySelectorAll("#mgOv .mg-el b")].map(x => x.textContent) }));
  vrai(r.grs.includes("2608PLC1") && r.grs.includes("2606PLC1") && r.on === "2608PLC1", "Mes groupes : groupes " + JSON.stringify(r));
  vrai(r.els.join() === "Alex,Léa", "Mes groupes : élèves " + r.els.join());
  await p.waitForSelector("#mgOv [data-auj]:not([hidden])", { timeout: 10000 });
  const ps = await p.evaluate(() => ({ auj: document.querySelector("#mgOv [data-auj]").textContent, a: document.querySelector('#mgOv .mg-el[data-id="a"]').textContent, b: document.querySelector('#mgOv .mg-el[data-id="b"]').textContent }));
  vrai(/Absent aujourd'hui Alex/.test(ps.auj) && /Absent aujourd'hui/.test(ps.a) && /2 avis/.test(ps.b) && !/Absent/.test(ps.b), "Mes groupes : absences du jour et avis " + JSON.stringify(ps));
  await p.click("#mgOv [data-mgm]"); await p.fill("#mgOv [data-mgz] textarea", "Apportez vos bottes demain."); await p.click("#mgOv [data-mgz] [data-e]");
  await p.waitForFunction(() => /Envoyé à tout le groupe \(2 élèves\)/.test(document.querySelector("#mgOv [data-mgz] [data-r]").textContent), null, { timeout: 8000 }).catch(async () => { throw new Error("texte : " + await p.textContent("#mgOv [data-mgz] [data-r]") + " " + JSON.stringify(envois)); });
  /* 4 déc. (« Envoyé à 8 élèves sur 17 : trop de messages aujourd'hui ») : un seul message de groupe, pas un par élève */
  vrai(envois.length === 1 && envois[0].f === "message_envoyer" && envois[0].p_groupe === "2608PLC1" && envois[0].p_texte === "Apportez vos bottes demain." && !("p_code" in envois[0]), "Mes groupes : message au groupe " + JSON.stringify(envois));
  /* 4 déc. (Jeremy : « sélectionner plusieurs élèves à qui envoyer un message ou un rendez-vous ») */
  { const Zq = "#mgOv [data-mgz] "; await p.click(Zq + '[data-a="choix"]'); vrai(await p.$eval(Zq + "[data-e]", b => b.disabled), "Choisir : bouton actif sans élève");
    await p.click(Zq + '.mg-pu:has-text("Léa")'); await p.fill(Zq + "textarea", "Viens me voir."); await p.click(Zq + "[data-e]");
    await p.waitForFunction(() => /Envoyé à 1 élève\./.test(document.querySelector("#mgOv [data-mgz] [data-r]").textContent), null, { timeout: 8000 }).catch(async () => { throw new Error("choix : " + await p.textContent(Zq + "[data-r]") + " " + JSON.stringify(envois)); });
    const m = envois[envois.length - 1]; vrai(m.f === "message_envoyer_eleve" && m.p_texte === "Viens me voir." && m.p_code && !/Léa/.test(JSON.stringify(m)), "Élève choisi : " + JSON.stringify(m));
    const RV = []; await p.route(/rpc\/rdv_envoyer_eleve$/, r => { if (r.request().method() === "POST") RV.push(JSON.parse(r.request().postData())); r.fulfill({ contentType: "application/json", headers: H, body: '{"ok":true,"id":' + (90 + RV.length) + '}' }); });
    await p.click(Zq + '[data-q="rdv"]'); await p.click(Zq + "[data-tt]"); await p.click(Zq + "[data-e]");
    await p.waitForFunction(() => /Rendez-vous ajouté à 2 élèves/.test(document.querySelector("#mgOv [data-mgz] [data-r]").textContent), null, { timeout: 8000 }).catch(async () => { throw new Error("rdv : " + await p.textContent(Zq + "[data-r]") + " " + JSON.stringify(RV)); });
    vrai(RV.length === 2 && RV.every(x => x.p_rdv && x.p_rdv.c === x.p_code && x.p_rdv.de === "13:00") && RV[0].p_code !== RV[1].p_code, "Rendez-vous à plusieurs : " + JSON.stringify(RV));
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/mes-groupes-choix.png" }); }
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/mes-groupes-1280.png" });
  await p.fill("#mgOv .mg-ch", "lea"); await attendre(200);
  vrai(await p.evaluate(() => [...document.querySelectorAll("#mgOv .mg-el:not([hidden]) b")].map(x => x.textContent).join()) === "Léa", "Mes groupes : recherche sans accent");
  await p.fill("#mgOv .mg-ch", ""); await p.click('#mgOv .mg-el[data-id="a"]');
  await p.waitForSelector("dialog.mg-dos[open] .fi-t, dialog.mg-dos[open] h3", { timeout: 10000 }); await attendre(600);
  const t = await p.locator("dialog.mg-dos[open]").innerText();
  vrai(/Alex/.test(t) && /Message/.test(t) && /Rendez-vous/.test(t), "Mes groupes : dossier de l'élève : " + t.slice(0, 200));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/mes-groupes-dossier.png" });
  await p.keyboard.press("Escape"); await attendre(300); await p.keyboard.press("Escape"); await attendre(400);
  vrai(!(await p.locator("#mgOv").count()), "Mes groupes : Échap ferme le panneau");
  vrai(!p.errs.length, "Mes groupes : erreurs " + p.errs.join(" | "));
  /* même chose dans Administration → Gestion de classe */
  await p.goto(BASE + "index.html?e=1#classe=groupe");
  await p.waitForFunction(() => window.ADMIN_CLASSE && ADMIN_CLASSE.groupe === "2608PLC1" && document.querySelector(".cl .mg-adm [data-auj]:not([hidden])"), null, { timeout: 25000 });
  const ad = await p.evaluate(() => ({ auj: document.querySelector(".cl .mg-adm [data-auj]").textContent, a: document.querySelector('.cl-el[data-el="a"]').textContent, b: document.querySelector('.cl-el[data-el="b"]').textContent }));
  vrai(/Absent aujourd'hui Alex/.test(ad.auj) && /Absent aujourd'hui/.test(ad.a) && /2 avis/.test(ad.b), "Administration : absences et avis " + JSON.stringify(ad));
  await p.locator(".cl .mg-adm [data-mgm]").scrollIntoViewIfNeeded(); await attendre(400);
  await p.click(".cl .mg-adm [data-mgm]"); await p.fill(".cl .mg-adm [data-mgz] textarea", "Essai admin"); await p.click(".cl .mg-adm [data-mgz] [data-e]");
  await p.waitForFunction(() => /Envoyé à tout le groupe \(2 élèves\)/.test(document.querySelector(".cl .mg-adm [data-r]").textContent), null, { timeout: 8000 });
  if (process.env.CAPTURES) await p.locator(".cl .mg-adm").scrollIntoViewIfNeeded(), await p.screenshot({ path: process.env.CAPTURES + "/mes-groupes-admin.png" });
  vrai(!p.errs.length, "Administration : erreurs " + p.errs.join(" | "));
});

/* 3 déc. (Jeremy : « connexions bio : Face ID ») : clé d'accès virtuelle (PRF) : activer après le mot de passe, connexion sans mot de passe
   (enveloppe lue au serveur, comme sur un nouvel appareil), verrou de l'appareil */
test("Face ID : activer, se connecter sans mot de passe (nouvel appareil), verrou", async b => {
  const sub = crypto.subtle, enc = new TextEncoder(), nc = require("crypto"), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), j = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(j.d, "base64url")));
  const C = comptesEssai(); C.comptes["essai.bio"] = { nom: "Essai Bio", pub: { kty: "EC", crv: "P-256", x: j.x, y: j.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, admin: false, prog: [] };
  const SRV = {}, appels = [];
  const p = await page(b, { serviceWorkers: "block", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await p.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
  await p.route(/rpc\/passkey_(ajouter|lire|retirer)/, r => { const f = r.request().url().match(/passkey_(\w+)/)[1], d = JSON.parse(r.request().postData()), H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }; appels.push(f);
    let o = false; if (f === "ajouter") { SRV[d.p_cred] = { compte: d.p_compte, blob: d.p_blob, p: d.p_preuve }; o = true; }
    else if (f === "lire") { const x = SRV[d.p_cred]; o = x && x.p === d.p_preuve ? { compte: x.compte, blob: x.blob } : null; }
    else { o = !!(SRV[d.p_cred] && SRV[d.p_cred].p === d.p_preuve); delete SRV[d.p_cred]; }
    r.fulfill({ contentType: "application/json", headers: H, body: JSON.stringify(o) }); });
  const cdp = await p.context().newCDPSession(p); await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true, hasPrf: true } });
  await p.goto(BASE + "index.html"); await p.waitForFunction(() => window.ACCES && ACCES.estPret, null, { timeout: 15000 });
  await p.evaluate(() => ACCES.connexion("essai.bio", "motdepasse1"));
  await p.waitForSelector("#bioProp.vu [data-o]", { timeout: 8000 }).catch(async () => { throw new Error("proposition : " + JSON.stringify(await p.evaluate(async () => [!!window.BIO, window.BIO && await BIO.dispo(), localStorage.mpBio, ACCES.session && ACCES.session.id]))); }); await p.click("#bioProp [data-o]");
  await p.waitForFunction(() => /Face ID activé/.test((document.getElementById("bioProp") || {}).textContent || ""), null, { timeout: 10000 });
  const c1 = Object.keys(SRV); vrai(c1.length === 1 && SRV[c1[0]].compte === "essai.bio" && !SRV[c1[0]].blob.includes(j.d), "Face ID : enveloppe au serveur " + JSON.stringify(SRV).slice(0, 200));
  /* nouvel appareil : rien sur l'appareil, la clé d'accès (synchronisée) suffit */
  await p.evaluate(async () => { await ACCES.deconnexion(); Object.keys(localStorage).filter(k => /^mpBio/.test(k)).forEach(k => localStorage.removeItem(k)); });
  await p.evaluate(() => ACCES.dlgConnexion()); await p.click("#acBio");
  await p.waitForFunction(() => ACCES.session && ACCES.session.id === "essai.bio", null, { timeout: 10000 });
  vrai(appels.includes("lire"), "Face ID : l'enveloppe n'a pas été lue au serveur " + appels.join());
  vrai(await p.evaluate(async () => { try { return !!(await ACCES.lireProtege) ; } catch(e){ return false; } }), "Face ID : session");
  /* verrou : après 5 min, l'écran verrouillé paraît à l'ouverture, puis Face ID le retire */
  await p.evaluate(() => { localStorage.mpBioVerrou = JSON.stringify("essai.bio"); localStorage.mpBioDernier = "0"; });
  await p.context().addInitScript(() => { new MutationObserver(() => { if (document.getElementById("bioVerrou")) window.__vu = true; }).observe(document, { childList: true, subtree: true }); });
  await p.reload(); await p.waitForFunction(() => window.__vu && !document.getElementById("bioVerrou"), null, { timeout: 15000 }).catch(async () => { throw new Error("verrou : " + JSON.stringify(await p.evaluate(() => [window.__vu, !!window.BIO, !!document.getElementById("bioVerrou"), localStorage.mpBioVerrou, localStorage.mpBioDernier, (document.getElementById("bioVerrou") || {}).textContent]))); });
  vrai(await p.evaluate(() => Date.now() - +localStorage.mpBioDernier < 20000), "Verrou : pas déverrouillé");
  /* réglages : menu du compte */
  await p.evaluate(() => BIO.reglages()); await attendre(400);
  vrai(/Activé sur cet appareil/.test(await p.textContent("#accesBox")) && await p.isChecked("#bioV"), "Face ID : réglages");
  /* NIP gardé par Face ID (Mon accès, comptoir) : aller-retour sur cet appareil */
  const nip = await p.evaluate(async () => { await BIO.nipActiver("carte|41000", "Alex", "AB12C"); return [BIO.nipDispo("carte|41000"), await BIO.nipLire("carte|41000"), !localStorage.getItem("mpBioN|carte|41000").includes("AB12C")]; });
  vrai(nip[0] && nip[1] === "AB12C" && nip[2], "Face ID : NIP " + JSON.stringify(nip));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/bio-reglages.png" });
  vrai(!p.errs.length, "Face ID : erreurs " + p.errs.join(" | "));
});

/* 3 déc. (Jeremy, idée 5) : absences d'une journée qui se suivent (même élève) = une seule carte; un choix s'applique à tous les jours */
test("Portail : absences de plusieurs jours de suite regroupées en une carte", async b => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); const J = [];
  const A = [["a1", "2026-12-17"], ["a2", "2026-12-18"], ["a3", "2026-12-21"]].map(([id, d]) => ({ id, t: new Date().toISOString(), code: "12345", groupe: "2608PLC1", genre: "absence", du: d, au: d, vu: false, statut: null }));
  A.push({ id: "b1", t: new Date().toISOString(), code: "12346", groupe: "2608PLC1", genre: "absence", du: "2026-12-18", au: "2026-12-18", vu: false, statut: null });
  await ctx.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => { const f = r.request().url().match(/rpc\/(\w+)/)[1], h = { "access-control-allow-origin": "*" };
    if (f === "absence_prof_lire") return r.fulfill({ contentType: "application/json", headers: h, body: JSON.stringify(A.filter(a => !J.includes(a.id))) });
    if (f === "absence_juger") { J.push(JSON.parse(r.request().postData()).p_id); return r.fulfill({ contentType: "application/json", headers: h, body: "true" }); }
    r.fulfill({ contentType: "application/json", headers: h, body: "[]" }); });
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("dernierId", "jeremy.raymond"); localStorage.setItem("magJeton|jeremy.raymond", JSON.stringify("JETON-ESSAI-0123456789")); localStorage.setItem("passeportOutils", JSON.stringify({ el: { x1: { c: "12345", p: "Kaleb Test", g: "2608PLC1" }, x2: { c: "12346", p: "Léo Test", g: "2608PLC1" } } })); });
  const p = await ctx.newPage(); await p.goto(BASE + "magasin.html?mode=prof"); await attendre(2500);
  await (await p.click('#ccBar [data-cc="dos"]'), await attendre(300), await p.click('#ccSeg2 [data-cs="abs"]')); await attendre(500);
  const c = await p.evaluate(() => [...document.querySelectorAll("#ccAbs .abK")].map(k => k.querySelector(".abK-d").textContent));
  vrai(c.length === 2 && c.some(t => /17 déc\. au lun\. 21 déc\. · 3 jours/.test(t)), "Portail : regroupement " + JSON.stringify(c));
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/portail-abs-jours.png" });
  await p.click('#ccAbs .abK:has-text("21 déc") [data-aj="m"]'); await attendre(1500);
  vrai(J.sort().join() === "a1,a2,a3", "Portail : un choix pour tous les jours " + J.join());
  await ctx.close();
});

/* 3 déc. (Jeremy : « une page où les profs se forment sur Métier+, petites vidéos et présentations ») : formation.html */
test("Se former : modules en cartes, vidéo + étapes, « vu » retenu, lien dans l'Aide", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; });
  await p.goto(BASE + "index.html"); await attendre(400);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  vrai(await p.evaluate(() => !!document.querySelector('a.ah-former[href="formation.html"]')), "Aide : lien « Se former » absent");
  await p.goto(BASE + "formation.html"); await p.waitForSelector(".fo-c", { timeout: 10000 }); await attendre(500);
  vrai(await p.locator(".fo-c").count() >= 5, "Se former : moins de 5 modules");
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/formation.png" });
  await p.click(".fo-c >> nth=0"); await p.waitForSelector("#foV:not([hidden]) video", { timeout: 5000 });
  const v = await p.evaluate(() => { const x = document.querySelector("#foV video"); return { src: x.getAttribute("src"), et: document.querySelectorAll("#foV .fo-et li").length }; });
  vrai(/formation\/01-connexion\.mp4(\?v=\d+)?/.test(v.src) && v.et >= 3, "Se former : vidéo ou étapes absentes " + JSON.stringify(v));
  const r = await p.request.get(BASE + "formation/01-connexion.mp4"); vrai(r.ok(), "Se former : vidéo introuvable");
  if (process.env.CAPTURES) { await attendre(1500); await p.screenshot({ path: process.env.CAPTURES + "/formation-module.png" }); }
  await p.click("#foV [data-s]"); await attendre(400); await p.click("#foX"); await attendre(300);
  vrai(await p.evaluate(() => /^1 /.test(document.querySelector(".fo-prog").textContent.trim()) || document.getElementById("foN").textContent === "1"), "Se former : le module vu n'est pas compté");
  vrai(!p.errs.length, "Se former : erreurs " + p.errs.join(" | "));
});

/* 11 déc. (Jeremy : icône « 3D » sur l'accueil du site) : entrée Labo 3D dans le rail, elle mène à labo3d/ */
test("Rail : entrée Labo 3D avec l'icône 3D", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } }, "jeremy.raymond");
  await p.context().addInitScript(() => { localStorage.etaitConnecte = "1"; localStorage.gaVisible = JSON.stringify({ id: "jeremy.raymond", v: true, t: Date.now() }); });
  await p.goto(BASE + "index.html"); await attendre(300);
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open("acces", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const t = r.result.transaction("s", "readwrite"); t.objectStore("s").put({ id: "jeremy.raymond", priv: null }, "session"); t.oncomplete = ok; }; }));
  await p.goto(BASE + "index.html"); await attendre(2500);
  if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + "/rail-labo3d.png" });
  const a = await p.evaluate(() => { const x = document.querySelector('#mpRail [data-mc="labo3d"]'); return x ? { href: x.getAttribute("href"), vis: !!x.offsetParent, txt: /3D/.test(x.innerHTML) } : null; });
  vrai(a && a.href === "labo3d/" && a.vis && a.txt, "Rail : entrée Labo 3D absente ou cachée " + JSON.stringify(a));
  vrai(!p.errs.length, "Rail Labo 3D : erreurs " + p.errs.join(" | "));
});

/* 11 déc. (photo du TNI : tuiles du ménage aux textes grossis par Chrome Android, « détails » et le rond par-dessus le titre) */
/* 16 déc. (Jeremy : page noire au TNI après quelques pages) : au TNI, le livre est rechargé à la même page toutes les 15 pages tournées */
test("Lecteur : au TNI, rechargement du livre à la même page toutes les 15 pages (mémoire graphique)", async b => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" }), errs = [];
  await ctx.addInitScript(() => { localStorage.setItem("bienvenueVu", "1"); localStorage.setItem("mpTniEssai", "1"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(BASE + "index.html"); await attendre(1500);
  const LIV = '<!doctype html><html><head><style>.page{display:none;width:816px;height:1056px}.page.on{display:block}</style></head><body><div id="ui"><button id="bp">&lt;</button><input id="pg" value="1"><button id="bn">&gt;</button></div>'
    + Array.from({ length: 40 }, (_, i) => '<div class="page' + (i ? '' : ' on') + '">Page ' + (i + 1) + '</div>').join("")
    + '<script>let c=0;const P=[...document.querySelectorAll(".page")],pg=document.getElementById("pg");function va(n){c=Math.max(0,Math.min(P.length-1,n));P.forEach((x,i)=>x.classList.toggle("on",i===c));pg.value=c+1;}'
    + 'document.getElementById("bn").onclick=()=>va(c+1);document.getElementById("bp").onclick=()=>va(c-1);pg.addEventListener("keydown",e=>{if(e.key==="Enter")va(+pg.value-1);});</' + 'script></body></html>';
  await p.evaluate(h => { ouvrirLivre({ fichier: "essai-tni", titre: "Essai TNI" }, h); }, LIV); await attendre(1500);
  for (let i = 0; i < 15; i++){ await p.evaluate(() => turn(1)); await attendre(260); }
  await attendre(2500);
  const r = await p.evaluate(() => ({ n: window.mpTniRecharges || 0, lab: RD.label, op: $("#readerFrame").style.opacity }));
  vrai(r.n === 1, "TNI : pas de rechargement après 15 pages (" + r.n + ")");
  vrai(r.lab === "16" && r.op === "1", "TNI : pas revenu à la bonne page après le rechargement (" + r.lab + ", opacité " + r.op + ")");
  await p.evaluate(() => turn(1)); await attendre(500); vrai(await p.evaluate(() => RD.label) === "17", "TNI : la page ne tourne plus après le rechargement");
  vrai(!errs.length, "Erreurs : " + errs.join(" | ")); await ctx.close();
});

test("Accueil de classe : le navigateur ne grossit pas les textes (text-size-adjust)", async b => {
  const p = await page(b, { viewport: { width: 1280, height: 720 } });
  await p.goto(BASE + "accueil.html"); await attendre(800);
  const v = await p.evaluate(() => getComputedStyle(document.documentElement).webkitTextSizeAdjust || getComputedStyle(document.documentElement).textSizeAdjust);
  vrai(v === "100%", "Accueil : text-size-adjust = " + v);
});

test("Comptoir : un seul avis de nouvelle commande (bandeau seulement si le gyrophare est coupé)", async b => {
  const p = await page(b, { viewport: { width: 1180, height: 820 } });
  await p.goto(BASE + "magasin.html?mode=magasin"); await attendre(500);
  const src = await p.evaluate(() => [...document.scripts].map(s => s.textContent).join("\n"));
  vrai(/if \(LS\.get\("magGyroOff", false\)[^)]*\)\) bandeauMag\(neufs\)/.test(src) || /magGyroOff", false\) && !document\.documentElement\.classList\.contains\("cmptD"\)\) bandeauMag/.test(src), "bandeauMag doit dépendre de magGyroOff");
});
