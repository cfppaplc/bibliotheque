// Modules « La classe » : 06 accueil de classe, 07 préparer un cours, 08 ménage
const { filmer } = require("./rec.js"); const { preparer, connecter } = require("./scene.js");
const QUI = process.argv[2] || "tout";
const biblio = async a => { await connecter(a.p); await a.p.reload(); await a.p.waitForFunction(() => window.ACCES && ACCES.session, null, { timeout: 15000 }); await a.attendre(2500); };
(async () => {
if (QUI === "tout" || QUI === "6") await filmer("06-accueil", { prep: ctx => preparer(ctx) }, async a => { const { p, cap, tap, montrer, attendre, photo, debut } = a;
  await biblio(a); debut();
  await cap("L'accueil de classe : l'écran à laisser au TNI pendant tout le cours.", 1200);
  await tap(p.getByRole("button", { name: "Accueil de classe" }).first(), 3500);
  const F = p.frameLocator("#accueilFrame");
  await cap("Les élèves voient l'heure, le moment de la période et ce qu'on fait maintenant.", 4200); await photo(1);
  await montrer(F.locator("#v-annb, .ann, [id^=v-ann]").first(), 300); await cap("L'anneau compte les minutes qu'il reste à l'activité en cours.", 4000);
  await montrer(F.getByText("Ensuite").first(), 300); await cap("Ensuite : la prochaine activité (ici la pause), et la fin de la période.", 4000);
  await montrer(F.locator(".frise, #v-tl").first(), 300); await cap("La frise du bas montre toute la période : activités, pauses et le ménage à la fin.", 4600); await photo(2);
  await cap("Tout avance seul avec l'heure : tu n'as rien à toucher pendant le cours.", 4000);
  await montrer(F.locator("#b-full"), 300); await cap("Plein écran : l'accueil prend tout le TNI.", 3200);
  await tap(F.locator("#b-more"), 1200); await photo(3);
  await cap("« Plus » : les réglages (thème, citations, sons), les raccourcis clavier et le ménage de l'atelier.", 4600);
  await p.keyboard.press("Escape"); await attendre(600);
  await montrer(F.locator("#b-comp"), 300); await cap("Le contenu de chaque période se prépare avec « Préparer le cours » : c'est le module suivant.", 4600); });

if (QUI === "tout" || QUI === "7") await filmer("07-preparer", { prep: ctx => preparer(ctx) }, async a => { const { p, cap, tap, montrer, attendre, photo, debut } = a;
  await biblio(a);
  await p.getByRole("button", { name: "Accueil de classe" }).first().click(); await attendre(3500); debut();
  const F = p.frameLocator("#accueilFrame");
  await cap("Préparer le cours : ce que les élèves verront à l'accueil, période par période.", 1000);
  await tap(F.locator("#b-comp"), 2000); await photo(1);
  await cap("1. Pour quand : choisis la période dans la semaine (cette semaine ou la prochaine).", 1000);
  await tap(F.locator(".sem-c").nth(3), 1800);
  await cap("Une période neuve reprend le cours préparé juste avant : tu n'as qu'à ajuster.", 3800);
  await cap("2. La compétence : seulement celles de ton programme.", 1200);
  await montrer(F.locator("#f-compt"), 2600);
  await cap("3. Le déroulement : chaque activité avec sa durée.", 800);
  const nom = F.locator("input.dr-nom").first(); await nom.scrollIntoViewIfNeeded(); await montrer(nom, 300);
  await nom.click({ clickCount: 3 }); await p.keyboard.type("Théorie : la soupape de sûreté", { delay: 70 }); await attendre(900);
  await tap(F.locator("button.pl").first(), 700); await tap(F.locator("button.pl").first(), 900);
  await cap("Les boutons − et + changent la durée de 5 minutes. Le reste de la période s'ajuste.", 4000); await photo(2);
  await tap(F.locator(".lk-add").first(), 1500); await photo(3);
  await cap("« + Livre, quiz, fichier… » : attache ce qu'il faut ouvrir à cette activité (un livre à la bonne page, un Défi+, une vidéo).", 5200);
  await F.locator(".lk-add").first().click(); await attendre(700);
  await cap("Tout s'enregistre seul. Tu retrouves ton cours sur le TNI, l'ordinateur et le cellulaire.", 4400);
  await montrer(F.getByText("Copier ce cours vers").first(), 300); await cap("« Copier ce cours vers… » : le même cours pour un autre groupe ou une autre journée.", 4400);
  await montrer(F.locator("#b-apercuCours"), 300); await cap("« Aperçu du cours » : vois le tableau tel que les élèves le verront.", 3800);
  if (process.env.DBG) { console.log(await p.frame({ url: /accueil\.html/ }).evaluate(() => [...document.querySelectorAll("button")].filter(b => b.getClientRects().length).map(b => (b.id || b.className) + "=" + b.textContent.trim().slice(0, 30)).join(" | "))); await p.screenshot({ path: "/tmp/ex/dbg.jpg", type: "jpeg", quality: 60 }); }
  await tap(F.locator("button:visible", { hasText: /^Enregistrer pour/ }).last(), 2200); await photo(4);
  await cap("Le jour venu, le cours s'affiche tout seul à l'accueil. Pour un cours d'aujourd'hui, le bouton devient « Afficher au tableau ».", 5200); });

if (QUI === "tout" || QUI === "8") await filmer("08-menage", { prep: ctx => preparer(ctx, { jour: [2026, 11, 7, 11, 41] }) }, async a => { const { p, cap, tap, montrer, attendre, photo, debut } = a;
  await p.goto("http://localhost:8791/accueil.html"); await attendre(4500); debut();
  await cap("À la fin de la période, l'accueil passe seul au ménage de l'atelier.", 4200); await photo(1);
  await montrer(p.locator("#mnListe li").first(), 300); await cap("Chaque équipe voit sa tâche. Aucun prénom à l'écran.", 4000);
  await tap(p.locator("#mnListe li .mn-c").first(), 1000); await tap(p.locator("#mnListe li .mn-c").nth(1), 1200);
  await cap("Touche une tâche quand elle est faite : elle se coche.", 3600);
  await montrer(p.locator("#mnBilan"), 300); await cap("Le bilan rappelle ce qu'on a fait aujourd'hui et ce qui vient au prochain cours.", 4400); await photo(2);
  await cap("Les tâches, les équipes et la durée du ménage (5 à 30 min) se règlent dans « Plus » → Ménage de l'atelier.", 5000); });
})();
