# Métier+

**Une plateforme Web gratuite pour l'enseignement professionnel (DEP) au Québec**, conçue et utilisée en classe par un enseignant : Jérémy Raymond, Pavillon de l'Avenir (Centre de services scolaire de Kamouraska–Rivière-du-Loup), programmes **Plomberie et chauffage (DEP 5333)** et **Entretien général d'immeubles (DEP 5211)**.

Site : https://metierplus.app · Tout en français · Fonctionne au tableau numérique interactif (TNI), à l'ordinateur, sur iPad et au cellulaire, même hors ligne.

| Accueil de classe au TNI | Portail de l'enseignant | Horaire du groupe |
|---|---|---|
| ![Accueil de classe](nouveautes/accueil-classe.jpg) | ![Portail](nouveautes/centre-controle.jpg) | ![Horaire](nouveautes/horaire-groupe.jpg) |

## Pourquoi

En formation professionnelle, les élèves apprennent surtout à l'atelier, et le matériel pédagogique est souvent dispersé : photocopies, PDF, tableaux papier, plusieurs logiciels lents. Métier+ réunit au même endroit ce dont une classe de métier a besoin chaque jour, avec de gros boutons pensés pour le TNI et le cellulaire.

## Ce que Métier+ fait

- **Bibliothèque de livres animés** : une vingtaine de manuels de cours écrits pour les compétences du DEP (évacuation, ventilation, eau chaude et eau froide, notions d'énergie, dispositifs électriques…), projetables au TNI, avec animations, schémas, recherches dans le Code et exercices. Les livres sont chiffrés et ouverts seulement par les comptes autorisés.
- **Accueil de classe** : l'horaire de la période, le compte à rebours, le ménage de l'atelier et les consignes de sécurité, projetés au TNI.
- **Labo interactif** : quiz et simulateurs (panneau électrique, pannes à trouver) joués en classe avec les iPad.
- **Magasin de raccords** : l'élève prépare son panier de pièces, l'enseignant l'approuve au cellulaire, le magasinier prépare la commande au comptoir (rangée par case, en série), et l'élève est avisé quand elle est prête.
- **Mon accès (élève)** : sa carte étudiante, sa journée, ses messages et rendez-vous, sa commande en direct, l'horaire du groupe.
- **Portail (enseignant)** : commandes à approuver, absences, signalements santé-sécurité, dossiers des élèves, messages et rendez-vous à un ou plusieurs élèves.
- **Gestion d'atelier** : registre des formations sur les outils, inventaire des coffres, horaire des groupes, remplacements entre enseignants.
- **Calculatrice impériale** : pieds, pouces et fractions, qui guide l'élève vers la bonne saisie.

## Vie privée (Loi 25)

Métier+ est conçu pour le cadre légal québécois : aucun nom complet, courriel ni note d'élève n'est envoyé au serveur ; les élèves sont identifiés par un code ; les renseignements sensibles (santé-sécurité, dossiers) sont chiffrés sur l'appareil de l'enseignant ; les données ont une durée de conservation et sont effacées automatiquement. Détails : [confidentialite.html](https://metierplus.app/confidentialite.html).

## Technique

Site statique (HTML, CSS et JavaScript sans cadriciel ni étape de compilation), publié par GitHub Pages ; données dynamiques dans Supabase (fonctions SQL protégées) ; chiffrement Web Crypto (AES-GCM, ECDH, PBKDF2) ; fonctionnement hors ligne par service worker ; tests automatiques Playwright (`outils/tests/`), relancés chaque nuit par GitHub Actions.

Développé avec l'aide de Claude (Anthropic) : les notes de travail et les règles du projet sont dans `CLAUDE.md`.

---

## Pour les développeurs

> Notes détaillées pour reprendre le code (architecture, règles de Jeremy, outils de test et de publication) : **`CLAUDE.md`**.
> Scripts : dossier **`outils/`** (`bash outils/publier.sh "message" [livres…]`).

- `index.html` : la bibliothèque (seule version à entretenir)
- `livres/` : un fichier HTML par livre, téléchargé quand on l'ouvre puis gardé sur l'ordinateur (hors ligne)
- `plans/` : les dossiers de plans d'exercice (PDF + image de secours)
- `accueil.html` : le tableau d'accueil de classe (ouvert seul ou depuis la bibliothèque)

Pour ajouter un livre : déposer le fichier dans `livres/` et ajouter son bloc dans la liste `LIVRES` de `index.html`
(le champ `fichier` = nom du fichier sans `.html`).

## Quoi de neuf (`nouveautes.json`)

Une entrée par **sujet** (pas une par mise à jour). Champs :
- `date` : date de la dernière mise à jour du sujet (AAAA-MM-JJ) — c'est elle qui allume le point rouge.
- `type` : `ajout` (nouveau livre), `maj` (livre mis à jour) ou `outil` (bibliothèque).
- `livre` : nom du fichier du livre, sans `.html` (facultatif).
- `titre`, `texte` : le sujet et un résumé à jour.
- `formation` : liste des étapes de la mini-formation (bouton « + »).
- `versions` : historique `{ date, texte }`, du plus récent au plus ancien.

Pour une nouvelle version d'un sujet existant : mettre à jour `date`, `texte` et `formation`, et ajouter une ligne en tête de `versions`.

À chaque mise à jour : une mini-formation à jour, avec de petites captures d'écran (zone à toucher entourée en rouge) dans `nouveautes/` (JPEG, 640 px max). Une étape avec image s'écrit `{ "t": "texte", "img": "nouveautes/nom.jpg" }`. Le script `outils/captures_nouveautes.js` refait les captures.
