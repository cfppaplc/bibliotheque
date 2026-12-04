// Modules « L'atelier » : 15 commandes du magasin (Portail), 16 registre de formation
const { filmer } = require("./rec.js"); const { preparer, connecter } = require("./scene.js");
const QUI = process.argv[2] || "tout";
const biblio = async a => { await connecter(a.p); await a.p.reload(); await a.p.waitForFunction(() => window.ACCES && ACCES.session, null, { timeout: 15000 }); await a.attendre(2500); };
(async () => {
if (QUI === "tout" || QUI === "15") await filmer("15-commandes", { prep: async ctx => { const W = await require("./scene.js").monde(), E = {};
    const base = [{ id: "c1", etat: "attente", t: "2026-12-07T09:05:00-05:00", ens: "alex.martin", groupe: "2608PLC1", code: "41014", note: "Montage du lavabo, cabine 4", items: [{ n: "C90-12", nom: "Coude 90° cuivre 1/2 po", q: 4 }, { n: "TE-12", nom: "Té cuivre 1/2 po", q: 2 }] },
      { id: "c2", etat: "attente", t: "2026-12-07T09:12:00-05:00", ens: "alex.martin", groupe: "2608PLC1", code: "41012", items: [{ n: "MAN-34", nom: "Manchon cuivre 3/4 po", q: 3 }] }];
    return preparer(ctx, { rpc: { panier_prof_lire: () => base.map(x => E[x.id] ? Object.assign({}, x, E[x.id]) : x),
      panier_decider: a => { E[a.p_id] = a.p_ok ? { etat: "approuve", t_app: new Date(2026, 11, 7, 9, 21).toISOString() } : { etat: "refuse", motif: a.p_motif || "", t_app: new Date(2026, 11, 7, 9, 22).toISOString() }; return true; } } }); } }, async a => { const { p, cap, tap, montrer, attendre, photo, debut } = a;
  await biblio(a); await p.goto("http://localhost:8791/magasin.html?mode=prof"); await p.waitForSelector("#ccBar", { timeout: 15000 }); await attendre(2500);
  await p.locator("text=Plus tard").first().click().catch(() => {}); await attendre(600); debut();
  await cap("Le magasin de raccords : l'élève prépare son panier sur son cellulaire, tu l'approuves.", 4600); await photo(1);
  await cap("Commandes à approuver : le prénom de l'élève, son équipe, les raccords et le travail prévu.", 4600);
  const c = p.locator("#app .carte, #app article, #app li").filter({ hasText: "Félix" }).first(); await montrer(c, 300);
  await cap("Vérifie les quantités avant d'approuver : c'est ce qui sort du magasin.", 4000);
  if (process.env.DBG) console.log(await p.evaluate(() => [...document.querySelectorAll("#app button")].filter(b => b.getClientRects().length).map(b => (b.className || "") + "=" + b.textContent.trim().slice(0, 25)).join(" | ")));
  await tap(p.locator("#app button:visible", { hasText: /Approuver/ }).first(), 2200); await photo(2);
  await cap("Approuvé : le magasinier le voit tout de suite au comptoir et prépare la commande.", 4400);
  await tap(p.locator("#app button:visible", { hasText: /Refuser/ }).first(), 1600); await photo(3);
  await cap("Refuser : choisis la raison (mauvais diamètre, trop de pièces…). L'élève la voit et corrige son panier.", 5000);
  await tap(p.locator("#app .refus button:visible", { hasText: "Mauvais diamètre" }).first(), 1400);
  await tap(p.locator("#app button:visible", { hasText: "Envoyer le refus" }).first(), 2000);
  await cap("L'élève est avisé sur son cellulaire quand sa commande est prête, avec le numéro de la boîte.", 4600);
  await montrer('#ccBar [data-cc="cmd"]', 300); await cap("Active les notifications (la cloche) pour être averti dès qu'un panier arrive.", 4400); });

if (QUI === "tout" || QUI === "16") await filmer("16-registre", { prep: ctx => preparer(ctx) }, async a => { const { p, cap, tap, montrer, attendre, photo, debut } = a;
  await biblio(a); await p.goto("http://localhost:8791/passeport.html"); await attendre(4000); debut();
  await cap("Le registre de formation : qui est formé sur quel outil de l'atelier.", 4200); await photo(1);
  await cap("Un code QR par outil. L'élève le scanne, suit la formation, coche chaque étape et signe sur son cellulaire.", 5200);
  await p.mouse.wheel(0, 260); await attendre(1200);
  await cap("Sa signature arrive ici, avec la date. Le prénom seulement, chiffré pour ton compte.", 4600);
  const d = p.locator("button.c", { hasText: "◐" }).first(); await montrer(d, 300);
  await cap("◐ : la théorie est signée, il reste la démonstration devant toi.", 4200);
  await tap(d, 2200); await photo(2);
  await cap("Coche les manipulations réussies devant toi.", 1000);
  const cb = p.locator("input[type=checkbox]:visible"); for (let i = 0; i < await cb.count(); i++) { await tap(cb.nth(i), 700); }
  await tap(p.locator("button:visible", { hasText: "Compétence démontrée" }).first(), 2000);
  await cap("« Compétence démontrée » : l'élève est formé (✓) et peut utiliser l'outil.", 4200);
  const v = p.locator("button.c", { hasText: "✓" }).first(); await tap(v, 2000); await photo(3);
  await cap("Touche une case pour voir la signature et la date. Un document à montrer en cas d'inspection.", 4800);
  await p.keyboard.press("Escape").catch(() => {}); await attendre(800);
  await cap("Même principe pour l'inventaire des coffres : l'élève scanne le coffre, « Tout est là » ou ce qui manque.", 5200); });
})();
