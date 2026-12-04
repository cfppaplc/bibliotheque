const { filmer, compte } = require(__dirname + "/rec.js");
(async () => { const C = await compte();
await filmer("01-connexion", { C }, async ({ p, cap, tap, ecrire, attendre, photo }) => {
  await p.goto("http://localhost:8791/index.html"); await attendre(2200);
  await cap("Va sur metierplus.app. Sans connexion, tu vois la bibliothèque des visiteurs.", 2800);
  await photo(1);
  await tap("[data-hp=co]", 1300); await photo(2);
  await cap("Touche « Se connecter », puis écris ton identifiant : prenom.nom", 600);
  await ecrire("#acId", "alex.martin"); await attendre(500);
  await cap("Ton mot de passe : il reste sur ton appareil, il n'est jamais envoyé.", 600);
  await ecrire("#acMdp", "motdepasse1"); await attendre(600); await photo(3);
  await tap("#acOui", 3500); await photo(4);
  await cap("C'est tout : tes livres sont déverrouillés sur cet appareil. La prochaine fois, il s'ouvre tout seul.", 3800);
  await cap("Au cellulaire : active Face ID (menu de ton compte) pour ne plus taper ton mot de passe.", 3800);
  await photo(5);
}); })();
