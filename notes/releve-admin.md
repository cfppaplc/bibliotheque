# Relève de l'administration de Métier+ — audit (29 nov. 2026)

Audit en lecture seule de `/home/claude/bibliotheque`. Je n'ai rien modifié dans le site et rien exécuté sur Supabase ou GitHub.
Les numéros de ligne correspondent à l'état du 29 nov. (d'autres agents travaillent : ils peuvent bouger).

---

## A. Ce qui est lié à Jeremy personnellement

### A1. Identifiant `jeremy.raymond` écrit dans le code (à remplacer par « un administrateur »)
| Fichier : ligne | Ce que ça fait | Effet si Jeremy part |
|---|---|---|
| `magasin.html:1207-1208` | Si `magasinPublic` est faux, seul `jeremy.raymond` passe | Aujourd'hui `reglages.json` a `magasinPublic:true`, donc aucun effet. Si on le remet à faux, le magasin est fermé à tout le monde. |
| `plein-ecran.js:104` | Numéro de version en bas à gauche, seulement pour Jeremy | Le nouvel admin ne voit pas la version. |
| `js/journal-perf.js:17` (`JER`) | Jeremy envoie plus de journaux, plus souvent | Moins de données de fluidité. Sans gravité. |
| `mesdocs.js:295` (`adminPub`) | Les **propositions** de livres des enseignants sont chiffrées pour la clé de `jeremy.raymond` en priorité | **Grave** : tant que le compte de Jeremy existe et est admin, le 2e admin ne peut pas ouvrir les propositions. |
| `js/admin-plus.js:303, 309, 326` | Signature, courriel `raymjere@csskamloup.gouv.qc.ca` et photo `img/signature-jeremy…` des soumissions PDF | La soumission d'un autre admin sort sans signature. Il faut une signature modifiable. |
| `js/admin-plus.js:870` | `auteur:"Jérémy Raymond"` imposé pour tout livre ajouté | Mauvais auteur pour un livre ajouté par quelqu'un d'autre. |
| `js/admin-site.js:49` (`HG_PROFS`) et `outils/horaire-outlook.py:24-33` (`PROFS`, `PROFS_COMPTES`, `COMPTE_DE`) | Liste des 4 enseignants de l'horaire, écrite dans le code | Ajouter ou retirer un enseignant demande de modifier le code. |
| `outils/securite-28nov.sql:37` | `insert … ('jeremy.raymond', true)` : 1er admin du serveur | Ce fichier ne doit plus être relancé (CLAUDE.md). Ce n'est pas un problème tant qu'on ne le relance pas. |
| `outils/supabase/panier-avis/index.ts:82` | Si aucun admin n'est trouvé, l'avis va à `jeremy.raymond` | Aucun effet tant que la table `enseignants` a un admin. |
| `outils/tests/fonctions.js` (des dizaines de lignes) | Les tests se connectent comme `jeremy.raymond` (faux comptes pour les essais) | Ça ne casse rien. On peut renommer plus tard en `admin.essai`. |

### A2. Textes qui disent « Jeremy » à l'utilisateur
- `js/acces.js:128` « attends que Jeremy l'accepte », `:398-404` « Envoi à Jeremy… », « Demande envoyée à Jeremy ! », `:407` lien Teams vers **`raymjere@csskamloup.gouv.qc.ca`** (adresse écrite dans le code), `:1013` « Ce lien est pour Jeremy ».
- `confidentialite.html:61` : Jérémy Raymond est **le responsable de la protection des renseignements personnels (Loi 25)**. Ça doit changer le jour du départ : c'est une obligation légale, pas seulement un texte.
- Droit d'auteur « © 2026 Jérémy Raymond » dans environ 30 pages (pied de page `garde-nav.js:23`, `garde.js:20,28`, `index.html:256` « Conçu par Jeremy », `presentation.html:389`, `LICENCE.md`). C'est une **question de propriété intellectuelle**, à régler par écrit avec le centre. Rien à changer dans le code tant que ce n'est pas décidé.

### A3. Clés et secrets (personne d'autre ne les a, ou un seul appareil les a)
| Élément | Où | À qui c'est lié |
|---|---|---|
| **Clé GitHub `ghJeton`** (jeton personnel `github_pat_…`) | `localStorage` de l'appareil et coffre « biblio » de Jeremy. `js/acces.js:701` : « une seule fois : la clé ne pourra plus être changée ni affichée » | Le compte GitHub qui a créé le jeton. **Sans elle, impossible de publier depuis le panneau.** `js/accueil-menage.js:19` et `passeport.html:858` traitent aussi « appareil avec ghJeton » comme « admin ». |
| **Clé d'approbation `magJeton|<id>`** | `localStorage`, une par compte (table `panier_prof`, `on conflict (ens) do nothing`) | Elle donne `admin_ok` côté serveur (`securite-28nov.sql:69-71`) : publier les enseignants, définir le NIP, lire la boîte et le journal. |
| `mp_secret` (vault Supabase) = `MP_SECRET` (variable de la fonction `panier-avis`) | Supabase → Vault et Edge Functions → Secrets | Compte Supabase propriétaire du projet `nhxhfiaznuifcbobjuuv`. |
| `mp_lecture` (vault) | Lu par la tâche planifiée Claude (fluidité, 16 h 20) | Le compte Anthropic de Jeremy (tâche planifiée). |
| `SAUVEGARDE_MDP` | Secret GitHub Actions + empreinte dans Supabase (`outils/sauvegarde.sql`) | **Le seul mot de passe qui ouvre les sauvegardes.** S'il est perdu, les sauvegardes deviennent illisibles. |
| Clés VAPID des avis push | Table `panier_vapid` (créées une fois, `index.ts:31-35`) | Le projet Supabase. Rien à faire si on garde le même projet. |
| Clé publique Supabase `sb_publishable_…` et URL du projet | Écrites dans 29 fichiers (`coffre.js`, `sync-partage.js`, workflows…) | Changer de projet Supabase = modifier ces 29 fichiers. **Il faut transférer le projet, pas le recréer.** |
| NIP du comptoir du magasin | Empreinte et clé privée chiffrée dans Supabase (`magasin_cle_definir`, admin seulement) | N'importe quel admin peut le redéfinir dans Administration → Magasin → Comptoir. |
| Mot de passe du compte `claude.assistant` | Ne pas l'écrire (règle 7) | À remettre au nouvel admin de vive voix ou par écrit, sous enveloppe. |

### A4. Comptes de services (propriétaire = Jeremy, ou inconnu)
- **Dépôt GitHub `cfppaplc/bibliotheque`** (`js/acces.js:920`, `admin-plus.js:6`, `admin-site.js:10`, `admin-sec-atelier.js:9`, `accueil-menage.js:177`, `passeport.html:732`). Il faut vérifier si `cfppaplc` est un compte personnel ou une organisation. Si c'est un compte personnel dont Jeremy a le mot de passe, il faut le faire passer à une organisation GitHub du centre, avec 2 propriétaires.
- **Projet Supabase** `nhxhfiaznuifcbobjuuv` (forfait gratuit) : « projet gratuit de Jeremy » (`simulateur.html:414`). Il faut inviter un 2e propriétaire dans l'organisation Supabase.
- **Domaine `metierplus.app`** acheté chez **Porkbun** le 8 nov. (`notes/historique-claude.md:7`, fichier `CNAME`). Il est au nom de Jeremy et payé par sa carte : **s'il n'est pas renouvelé, le site tombe** (l'adresse `cfppaplc.github.io/bibliotheque` reste une solution de secours). L'adresse `confidentialite@metierplus.app` en dépend aussi.
- **Anthropic / Claude** : les tâches planifiées « Correction de la fluidité » (jours de semaine, 16 h 20) et « Ménage des notes » (le 1er du mois) roulent sur le compte de Jeremy (`admin-plus.js:201-204`). Elles s'arrêtent s'il part. Le site fonctionne quand même sans elles.
- **Sources hors du dépôt** : les originaux clairs des livres (`/home/claude/originaux/livres/`) **n'existent pas dans cette session** (j'y ai trouvé seulement `horaires`, `magasin`, `medias`, `videos`). La source claire de chaque livre n'est donc conservée nulle part de façon durable. Le texte source de l'horaire (`originaux/horaires/horaire-outlook-29nov.txt`) et le catalogue brut du magasin sont dans le même cas.

### A5. Chiffrement des livres et des données
- `comptes.json` : chaque livre a une clé enveloppée pour **chaque compte**. Seul `jeremy.raymond` a `admin:true`. Un admin ne peut donner un livre que s'il a lui-même la clé de ce livre (`acces.js:262`).
- `outils/chiffrer.py:52` donne automatiquement la clé aux comptes `admin`. Le script tire une nouvelle clé à chaque fois et n'a pas besoin du mot de passe de Jeremy : n'importe qui ayant le dépôt et l'original peut rechiffrer.
- `pdf/cles.json` : les PDF ne sont enveloppés **que pour les admins présents au moment de la fabrication** (`outils/pdf_livres.py:4,16`).
- Les coffres personnels de Jeremy (quiz, préférences, ses groupes dans la Gestion d'atelier) sont chiffrés avec **sa** clé (`coffre.js:3-5`). Les registres partagés passent par un secret par paire d'enseignants (`sync-partage.js:2-5`). Ce qui est partagé avec un collègue survit; ce qui est seulement à Jeremy est perdu sans son mot de passe.

---

## B. Ce qui se gère hors du panneau aujourd'hui

Effort estimé : P = petit (moins d'une demi-journée), M = moyen (environ 1 jour), G = grand (plusieurs jours).

| Tâche | Aujourd'hui | Dans le panneau ? | Comment / effort |
|---|---|---|---|
| Rendre un compte administrateur | Modifier `comptes.json` à la main (aucun bouton : seul « chef » existe, `acces.js:628,760`) | **Oui** | Bouton « Administrateur » sur la fiche, avec confirmation. À la publication : envelopper toutes les clés de livres et de PDF pour lui, puis `enseignant_ajouter(p_admin_flag:true)` (déjà appelé, `acces.js:911`). **M** |
| Retirer un admin | Impossible côté serveur pour soi-même (`securite-28nov.sql:105`), ce qui est voulu | Oui | Un autre admin le retire. Prévoir un avertissement « dernier admin ». **P** |
| Clé GitHub de l'appareil | Une seule saisie; ne peut plus être changée (`acces.js:701`) | **Oui** | Carte « Clé GitHub » dans Relève : état, date d'expiration (lue par l'API), « Remplacer la clé », « Retirer de cet appareil ». **P** |
| Clé d'approbation (`magJeton`) d'un nouvel appareil ou d'un nouvel admin | Ouvrir « Portail » | Oui | Bouton « Obtenir ma clé d'approbation ici » dans Relève, au lieu d'envoyer vers le Portail. **P** |
| Signature des soumissions | Codée pour Jeremy | **Oui** | Champ « Ma signature » dans les préférences de l'admin (coffre). **P** |
| Responsable Loi 25 (`confidentialite.html`) | Fichier HTML | Oui | Réglage `reglages.responsable` {nom, titre}, lu par la page. **P** |
| Liste des enseignants de l'horaire (`HG_PROFS`, `PROFS` du script) | Code | Oui pour la liste | Déplacer dans `reglages.json` (`horaireProfs`). Le script Python la lit de là. **M** |
| Mise à jour de l'horaire depuis Outlook | Claude lit Outlook → `horaire-outlook.py` → `groupes.chiffre.json` + SQL à coller dans Supabase | En partie | Le chiffrement peut se faire dans le navigateur (comme « Ajouter un livre »), à partir d'un fichier collé ou importé (.ics ou texte). Le SQL `horaire-prof-*.sql` peut passer par une fonction RPC réservée à l'admin. **G** |
| SQL à exécuter à la main (`outils/*.sql` : magasin, absences, sst, carte-code, horaire-avis, sauvegarde, journal, boite…) | SQL Editor de Supabase | **Non** | Doit rester technique : procédure P1. |
| Fonction `panier-avis` (Edge Function) à redéployer, `MP_SECRET` | Tableau de bord Supabase ou CLI | **Non** | Procédure P2. |
| Secrets du vault (`mp_secret`, `mp_lecture`) | SQL Editor | Non | Procédure P1. Le panneau peut seulement montrer s'ils fonctionnent (essai d'avis, essai de lecture). |
| Secret GitHub `SAUVEGARDE_MDP` | GitHub → Settings → Secrets | Non (pas d'API d'écriture sans clé plus puissante) | Procédure P3. Le panneau montre déjà l'état des sauvegardes. |
| Ouvrir une sauvegarde | `openssl` en ligne de commande | Possible | Bouton « Ouvrir une sauvegarde » : on dépose le `.enc` et on entre le mot de passe; le déchiffrement se fait dans le navigateur (WebCrypto, PBKDF2 600 000). **M** |
| Ajouter ou remplacer un livre (chiffrement) | Panneau (« Ajouter », `admin-plus.js:819`) **ou** `chiffrer.py` | Déjà fait | Ajouter : télécharger l'original clair d'un livre (l'admin peut le déchiffrer) pour ne plus dépendre de `/home/claude/originaux`. **P-M** |
| PDF des livres (`pdf_fabriquer.js` → `pdf_compresser.py` → `pdf_livres.py`) | Ligne de commande (Chromium, Python) | Non (il faut un navigateur sans écran et Ghostscript) | Faisable par une action GitHub « Refaire les PDF » lancée depuis Automatisations (le panneau sait déjà lancer des workflows). Les livres sources sont chiffrés, donc l'action aurait besoin d'une clé de service. **G**. D'ici là : procédure P4. |
| Couvertures (`outils/couvertures/livres.py`) | Script | Déjà en partie (image téléversée dans « Ajouter ») | Suffisant. Le modèle graphique reste technique. |
| Catalogue et plan du magasin | Panneau (« Catalogue et plan ») | Déjà fait | Seul l'import massif (`originaux/magasin/nettoyer.py`) reste technique. |
| Quoi de neuf, Défi+, réglages, message à tous, forcer la mise à jour | Panneau | Déjà fait | — |
| Locaux du ménage, formations du registre (`locaux.json`, `protocoles.json`) | Pages Accueil et Registre, protégées par « a ghJeton » | Déjà accessibles par des liens dans Site | Remplacer le test `ghJeton` par `SESSION.admin` (`accueil-menage.js:19`, `passeport.html:858`). **P** |
| Plans de cabines (`outils/plans/generer.py`) | Script | Non | Contenu pédagogique, pas de l'administration. Rester technique. |
| Recherche (`recherche.json`, `index_recherche.py`) | Lancé par `publier.sh` | Non nécessaire | Publier depuis le panneau suffit pour les livres chiffrés (`recherche/<f>.chiffre`). |
| Tâches planifiées Claude | Compte Anthropic de Jeremy | Non | Procédure P5 (facultative). |
| Domaine, GitHub, Supabase (propriété) | Sites des fournisseurs | Non | Section C3. |

### B-bis. Objectif de Jeremy : « avoir accès à tout modifier, même le catalogue, les horaires » (éditeurs simples dans l'Administration, publiés par le bouton « Publier » existant, `ADMIN_PLUS → A().publier(fichiers, message)`, `acces.js:924`)

Ce que j'ai vérifié dans le code :
- `A().publier` sait déjà publier n'importe quel fichier du dépôt en un seul commit (`commitGitHub`, `acces.js:970`).
- Le chiffrement dans le navigateur existe déjà : « Ajouter un livre » (`admin-plus.js:819`) et les enveloppes dans `acces.js`. On peut donc le réutiliser pour tout fichier `*.chiffre`.

| Donnée | Ce qu'on peut modifier aujourd'hui dans le panneau | Ce qui manque | Dans le navigateur ? | Effort |
|---|---|---|---|---|
| **Catalogue du magasin** (`magasin-catalogue.json` : `raccords`, `prix`, `photos`, `plan`) | Magasin → Catalogue et plan (`admin-plus.js:575-632`) : ajouter, modifier, retirer un raccord (champs n°, nom, matériau, type, diamètre, case `r`), recherche, remplacer tout par un CSV, « Situer » sur le plan, Publier | 1) **Prix** : `MG.prix` existe dans le fichier, mais aucun champ ne permet de le modifier. 2) **Photos** : `a.img` et `MG.photos` (photo par type et matériau, `admin-plus.js:459`) ne se modifient pas. Il faut téléverser une image, la réduire (`reduire()`, `admin-plus.js:652`, déjà utilisé pour Quoi de neuf), puis la publier dans `img/magasin/…`. 3) **Plan et cases** : `MG.plan.parties` et `tailles` se consultent seulement; les cases viennent de `originaux/magasin/plan-parties.txt`, hors du dépôt. Il faut pouvoir toucher une case pour lui donner ou retirer des raccords, et renommer une case. 4) Le CSV ne lit ni le prix ni la photo. | Oui, tout | Prix et colonnes CSV : **P**. Photos : **P-M**. Éditeur de cases sur le plan existant (`PlanMagasin.vueFace`) : **M**. Dessiner un nouveau meuble ou une nouvelle rangée : **G** (on peut le garder pour plus tard). |
| **Horaires des groupes** (`horaires/groupes.chiffre.json` + table serveur `horaire_prof`) | Couleurs des enseignants et avis activés ou non (`admin-site.js` « Horaire des groupes »). Les données se font seulement par Claude + `outils/horaire-outlook.py` + un SQL à coller (`originaux/horaires/horaire-prof-*.sql`). | 1) **Import** d'un fichier `.ics` exporté d'Outlook (Outlook → Calendrier → Enregistrer le calendrier), ou du texte « GROUPE\|date\|début\|fin\|titre ». Le format ICS est du texte simple, facile à lire en JS. Il n'y a aucun lecteur ICS aujourd'hui. 2) **Grille modifiable** : tableau semaine par groupe, toucher une case pour changer l'enseignant, le cours ou l'heure. 3) **Chiffrement dans le navigateur** pour tous les comptes enseignants (même logique que `horaire-outlook.py` : AES-GCM + gzip, enveloppe par clé publique). Il faut gzip dans le navigateur : `CompressionStream("gzip")`, présent dans Chrome 157. 4) **Table `horaire_prof`** : aujourd'hui remplie par `insert` SQL à la main. Il faut une **nouvelle fonction RPC** `horaire_prof_remplacer(p_ens, p_jeton, p_lignes jsonb)` protégée par `admin_ok`, à installer **une seule fois** par SQL (procédure P1). Ensuite, tout se fait par le panneau. | Oui (après l'installation unique de la fonction RPC) | Import ICS + chiffrement + RPC : **M-G** (environ 2 jours). Grille de correction à la main : **M**. Il faut aussi `outils/horaire-outlook.py` → `PROFS` et `admin-site.js:49` → `HG_PROFS` dans `reglages.json` (voir « Enseignants » plus bas). |
| **Formations du registre** (`protocoles.json`) | Oui : éditeur de `passeport.html:713-740`, ouvert dans le panneau par « Formations du registre » (`admin-site.js`, `data-ici`) | Il publie par l'API « contents » avec `localStorage.ghJeton` et le dépôt écrit dans le code (`passeport.html:732`), pas par `A().publier`. Son accès est contrôlé par la présence de `ghJeton`. | Oui | Brancher sur `A().publier` et `SESSION.admin` : **P** |
| **Locaux du ménage** (`locaux.json`) | Oui : éditeur de l'accueil (`accueil.html?menage=1`, `accueil-menage.js:179-181`), ouvert dans le panneau | Même problème : `ghJeton` et API « contents » | Oui | **P** |
| **Réglages** (`reglages.json`) | Oui : Signalements et état → Réglages du site (étiquette, version allégée, facture, horaire, heures du magasin, livres cachés, vedette, construction) | Ajouter : responsable Loi 25, contact de l'admin (Teams), liste des enseignants de l'horaire, signature, date d'expiration du domaine | Oui | **P** |
| **Comptes** (`comptes.json`) | Oui : demandes, invitation, livres par personne, programmes, chef, groupes d'élèves, historique | **Bouton Administrateur** (voir C2) | Oui | **M** |
| **Livres** | Oui : ajouter ou remplacer (chiffré dans le navigateur), visible, nouveau, vedette, construction, Défi+ | 1) Télécharger l'**original clair** (sauvegarde des sources). 2) **PDF** : impossible dans le navigateur (voir plus bas). 3) Les livres « pas convertis » au format commun restent techniques. | Oui, sauf le PDF | Télécharger l'original : **P** |
| **Couvertures** (`img/couvertures/*.jpg` + `js/couvertures.js`) | Oui, en remplaçant un livre (étape 3 de « Ajouter ») | Changer **seulement** la couverture d'un livre existant, sans renvoyer le livre. Le modèle graphique (`outils/couvertures/livres.py`) reste un script. | Oui (recadrer à 1020 × 1320 avec un canvas) | **P** |
| **Quoi de neuf** (`nouveautes.json` + `nouveautes/*.jpg`) | Oui (Livres → Quoi de neuf, image réduite à 960 px) | — | Oui | Fait |
| **Défi+ / quiz des livres** (`quiz-livres.js`) | Oui (Livres → Défi+) | — | Oui | Fait |
| **Enseignants et leurs groupes** | Groupes et élèves (Comptes) + « qui enseigne au groupe » dans la Gestion d'atelier (`passeport.html:830`). Liste de l'horaire écrite dans le code (`HG_PROFS`, `PROFS_COMPTES`) | Une seule liste « Enseignants » dans les réglages : identifiant du compte, nom affiché, nom dans Outlook, couleur. L'horaire, les avis et les couleurs la lisent. Les groupes d'un enseignant se déduisent de l'horaire importé. | Oui | **M** (en même temps que l'horaire) |
| **Message à tous, forcer la mise à jour, NIP du comptoir, heures du magasin** | Oui | — | Oui | Fait |

**Ce qui reste impossible sans ligne de commande ou sans le tableau de bord d'un fournisseur** (à garder en procédure écrite) :
1. **Créer ou modifier la structure de la base Supabase** : tout nouveau fichier `outils/*.sql`, y compris l'installation unique de la RPC `horaire_prof_remplacer` (procédure P1). Le navigateur n'a que la clé publique; il ne peut donc pas créer de tables ni de fonctions. C'est voulu, pour la sécurité.
2. **Redéployer la fonction `panier-avis`** et changer `MP_SECRET` (procédure P2).
3. **Secrets du vault** (`mp_secret`, `mp_lecture`) et **secret GitHub `SAUVEGARDE_MDP`** (procédures P1 et P3). L'API GitHub peut écrire un secret seulement avec un chiffrement *libsodium* et une clé plus puissante. C'est faisable, mais déconseillé : ça donnerait trop de droits à la clé de l'appareil.
4. **Fabriquer les PDF** (Chromium sans écran + compression Ghostscript). La seule solution sans ligne de commande serait une action GitHub lancée par un bouton (effort **G**, avec une clé de service pour ouvrir les livres).
5. **Lire Outlook directement** : l'administration refuse de connecter Microsoft 365. Il faut donc un **export manuel `.ics`** déposé dans le panneau, pas une synchronisation automatique.
6. **Propriété des comptes** GitHub, Supabase, Porkbun et Anthropic (section C3).
7. **Plans de cabines** (`outils/plans/generer.py`) et livres non convertis : c'est du contenu pédagogique, pas de l'administration.
8. **Dessiner un nouveau meuble dans le plan du magasin** : possible plus tard dans le navigateur, mais gros travail. En attendant, demander à Claude.

### Procédures écrites pour un non-informaticien (à mettre dans `notes/releve.md` et à afficher dans Relève)
**P1. Exécuter un fichier SQL dans Supabase**
1. Va sur supabase.com et connecte-toi avec le compte du centre.
2. Ouvre le projet « Métier+ » (adresse qui commence par `nhxhfiaznuifcbobjuuv`).
3. Dans le menu de gauche, touche **SQL Editor**, puis **New query**.
4. Sur GitHub, ouvre le fichier demandé (ex. `outils/magasin.sql`), touche **Raw**, sélectionne tout et copie.
5. Colle le texte dans Supabase, puis touche **Run**. Le message « Success » veut dire que c'est fait.
6. Ne relance **jamais** les anciens fichiers marqués « ne plus relancer » (voir `CLAUDE.md`, section Sécurité).

**P2. Redéployer la fonction d'avis `panier-avis`**
1. Dans Supabase, va dans **Edge Functions**, puis `panier-avis`.
2. Touche **Edit**, remplace le code par celui de `outils/supabase/panier-avis/index.ts`, puis **Deploy**.
3. Dans **Edge Functions → Secrets**, vérifie que `MP_SECRET` existe. Sa valeur doit être identique au secret `mp_secret` du Vault.
4. Fais un essai : approuve un panier d'essai (groupe ESSAI). L'avis doit arriver sur le cellulaire.

**P3. Changer le mot de passe des sauvegardes**
1. Choisis un mot de passe de 20 caractères ou plus et écris-le dans le cartable de relève, sous enveloppe.
2. Sur GitHub : dépôt → **Settings → Secrets and variables → Actions → SAUVEGARDE_MDP → Update**.
3. Dans Supabase, exécute la ligne de `outils/sauvegarde.sql` qui enregistre l'empreinte du nouveau mot de passe (P1).
4. Dans Administration → Automatisations, touche « Lancer maintenant » sur la sauvegarde. Elle doit finir en vert.

**P4. Refaire les PDF** : demander à Claude (« refais le PDF du livre X ») tant que l'action GitHub n'existe pas.

**P5. Tâches planifiées Claude** : le nouvel admin les recrée dans son compte Claude avec le texte de la section « En cours » de `CLAUDE.md` et la clé `mp_lecture`. Le site fonctionne sans elles.

---

## C. Deux administrateurs égaux

### C1. Ce qui se passe aujourd'hui si on met `admin:true` sur un 2e compte dans `comptes.json`
| Fonction | Fonctionne ? | Pourquoi |
|---|---|---|
| Ouvrir le panneau | Oui | `SESSION.admin` vient de `comptes.json` (`acces.js:145, 441`). |
| Donner ou retirer des livres | **En partie** | Il ne peut donner que les livres dont il a déjà la clé. Les autres échouent jusqu'au prochain `chiffrer.py`. |
| PDF à imprimer | **Non** | `pdf/cles.json` n'a pas d'enveloppe pour lui (`acces.js:108`). |
| Publier (comptes, réglages, catalogue…) | **Non** sur son appareil | Il faut une clé GitHub sur son appareil. Si Jeremy lui donne la sienne, les commits se font au nom de Jeremy. Il faut un jeton par admin, ou un compte de service du centre. |
| Serveur : `admin_ok` (NIP, inscrire les enseignants, lire la boîte et le journal) | **Seulement après** que Jeremy a publié une fois (`enseignant_ajouter` avec `p_admin_flag:true`, `acces.js:911`) **et** que le 2e admin a obtenu sa clé d'approbation (Portail) | `securite-28nov.sql:69-79, 100-114`. |
| Demandes d'accès, signalements | Oui, une fois `admin_ok` réglé | `lecture_ok`. |
| Propositions des enseignants | **Non** | Chiffrées pour Jeremy (`mesdocs.js:295`). |
| Avis push du magasin | Oui | `panier-avis` lit la table `enseignants` (admin) (`index.ts:81`). |
| Gestion d'atelier, ménage, formations | Seulement avec une clé GitHub | Le test d'admin est `!!localStorage.ghJeton` (`accueil-menage.js:19`, `passeport.html:858`). |
| Audit (`audit_noter`) | Oui | Il note l'identifiant de l'admin. |
| Signature de soumission, version affichée, auteur des livres | Ceux de Jeremy | Voir A1. |

### C2. Ce qu'il faut pour 2 admins égaux
1. Bouton « Administrateur » sur la fiche. À la publication : envelopper **toutes** les clés de livres (`livres[f].cles`) et de PDF (`pdf/cles.json`) pour le nouvel admin, avec la clé privée de l'admin connecté (même logique que « donner un livre »).
2. `mesdocs.js:295` : chiffrer la proposition pour **chaque** admin (une enveloppe par admin), pas seulement pour Jeremy.
3. Une clé GitHub par admin (jeton personnel avec seulement `Contents: write` et `Actions: write` sur ce dépôt). Elle doit pouvoir être remplacée dans le panneau.
4. Remplacer les tests `ghJeton` = admin par `SESSION.admin`, et les tests `jeremy.raymond` par « admin ».
5. Rendre les textes neutres : « l'administrateur » au lieu de « Jeremy »; adresse Teams tirée de `reglages.json` (`contactAdmin`).

### C3. Transfert complet (Jeremy parti), liste de contrôle
1. **GitHub** : faire passer `cfppaplc/bibliotheque` dans une organisation du centre, avec 2 propriétaires (Jeremy et le nouvel admin). Activer la 2FA. Les GitHub Pages et le `CNAME` suivent le transfert.
2. **Supabase** : inviter le nouvel admin comme *Owner* de l'organisation, puis retirer Jeremy. Le projet, les tables, le vault et les fonctions restent intacts (ne **pas** recréer le projet).
3. **Domaine Porkbun** : transférer le domaine au compte Porkbun du centre (ou changer le propriétaire et la carte), avec renouvellement automatique. Noter la date d'expiration.
4. **Anthropic** : recréer les tâches planifiées sur le compte du nouvel admin (facultatif), avec la clé `mp_lecture`.
5. **Secrets** : changer `SAUVEGARDE_MDP` (P3), `mp_lecture`, et `mp_secret` = `MP_SECRET` (P1 + P2). Révoquer le jeton GitHub de Jeremy.
6. **Comptes** : le nouvel admin a `admin:true` et toutes les clés. Ensuite seulement, retirer `admin` à Jeremy (ou le supprimer). Faire un dernier rechiffrement des livres sensibles (« Couper vraiment l'accès », `acces.js:700`).
7. **Loi 25** : nommer le nouveau responsable dans `confidentialite.html`.
8. **Propriété intellectuelle** : entente écrite sur le © et la `LICENCE.md`.
9. **Sources** : exporter les originaux clairs des livres, l'horaire et le catalogue brut vers un dossier du centre (cloud de l'école).
10. **Magasin** : redéfinir le NIP du comptoir.

### C4. Section « Relève » proposée dans l'Administration
Ajouter dans `SECTIONS` (`acces.js:451`), après « Automatisations » : `{ k:"releve", nom:"Relève", ongs:[["rlEtat","État des accès"],["rlAdm","Administrateurs"],["rlListe","Liste de transfert"]] }`.
- **État des accès** (feux vert, jaune, rouge, comme « État du site » dans `admin-site.js:70`) : clé GitHub de cet appareil (valide, expire le …), clé d'approbation (valide), compte admin côté serveur (`admin_ok`), nombre d'admins (rouge s'il n'y en a qu'un), livres et PDF sans enveloppe pour un admin, dernière sauvegarde, domaine (date d'expiration entrée à la main dans `reglages.json`).
- **Administrateurs** : liste des admins, « Ajouter un administrateur » (choisir un compte enseignant), « Retirer » (impossible pour le dernier), « Envelopper les livres pour tous les admins » (réparation).
- **Liste de transfert** : les 10 points de C3 avec des cases à cocher (gardées dans `reglages.json` → `releve`), la date et la personne. Chaque point a un lien « Comment faire » qui ouvre la procédure P1 à P5 dans un tiroir (`tiroirOuvrir`, `admin-plus.js:408`).

---

## D. Bulles d'aide

### D1. Ce qui existe déjà et qu'on peut réutiliser
- `css/accueil.css:334-337` + `accueil.html` : `.tip-i` (petit rond « ? »), texte dans `data-tip`, qui s'affiche au survol ou au focus. C'est **le modèle à reprendre** : la forme est déjà connue des enseignants.
- `accueil.html:326` : `.bulle` (bulle sombre positionnée en JS, avec titre et sous-texte).
- Rail de l'Administration : `<span class="bulle">` sur chaque icône (`acces.js:668`). Il donne seulement le nom de la section.
- `SECTIONS[].desc` (`acces.js:451-463`) : une phrase par section, déjà écrite, affichée sous le titre.
- `js/aide.js` : aide du **lecteur de livres** (onglets, questions fréquentes, `AIDE[]`). On peut lui ajouter un onglet « Administration », mais elle n'est pas faite pour des bulles en contexte.

### D2. Mécanisme proposé (simple et cohérent)
- Un seul petit module `js/admin-aide.js` (chargé avec les autres fichiers admin par `<template id="adminFichiers">`), avec un dictionnaire `AIDE_ADMIN = { cle: [texte, quand] }`.
- Dans le HTML du panneau, ajouter `<button class="ad-q" data-aq="cle" aria-label="Aide">?</button>` à côté d'un `<h3>`. Un seul gestionnaire délégué sur `#acces-box` : un toucher ouvre la bulle, un 2e toucher ou un toucher ailleurs la ferme. Au survol à la souris, la bulle s'ouvre aussi.
- Contenu : 1 phrase (ce que ça fait), puis une ligne « Quand l'utiliser : … ». Pas de zone qui défile, bouton de 32 px au TNI, version claire et sombre avec les variables `--ad-*`. Pas d'émoji.
- Réglage « Bulles d'aide : Montrer / Cacher » (préférence de l'admin, dans le coffre).
- **Visite guidée** au premier lancement pour un admin (`localStorage.adVisite` absent) : 6 étapes qui surlignent un élément à la fois (rail, Comptes, Publier, Livres, Magasin, Relève), avec « Suivant » et « Passer ». On peut la relancer depuis Relève → « Revoir la visite ». On réutilise le voile et le panneau existants (`panel`, `btn`), sans nouvelle bibliothèque.

### D3. Texte proposé des bulles
| Où (section → carte) | Bulle | Quand l'utiliser |
|---|---|---|
| Bouton **Publier** (bas du panneau) | Rien ne change pour les autres tant que tu ne touches pas « Publier ». Tout part en ligne en une fois. | Après chaque série de changements. |
| Accueil → Tableau de bord | Ce qui demande ton attention aujourd'hui : demandes, signalements, paniers. | Chaque matin, d'un coup d'œil. |
| Accueil → Message à tous les enseignants | Une bannière en haut de la bibliothèque pour tous les enseignants. | Panne prévue, nouveauté importante. |
| Accueil → Forcer la mise à jour | Tous les appareils oublient leur vieille copie et rechargent le site. | Seulement si quelqu'un voit encore une ancienne version. |
| Comptes → Demandes reçues | Les enseignants qui ont demandé un accès ou un nouveau mot de passe. | Accepte seulement les personnes que tu connais. |
| Comptes → Inviter un enseignant | Crée un lien à envoyer; ses programmes sont déjà cochés. | Arrivée d'un nouveau collègue. |
| Comptes → fiche, bouton « Chef » | Le chef de groupe gère les groupes et les élèves dans la Gestion d'atelier, rien d'autre. | Pour l'enseignant responsable d'un groupe. |
| Comptes → fiche, bouton « Administrateur » (nouveau) | Donne le contrôle complet de Métier+, comme toi. | Pour ta relève. Garde toujours au moins deux administrateurs. |
| Comptes → Groupes et élèves | Les comptes de groupe et les cartes des élèves (code à 5 chiffres). | Début de session, nouvelle carte perdue. |
| Comptes → Voir comme un collègue | Montre la bibliothèque comme ce collègue la voit. | Quand quelqu'un dit « je ne vois pas tel livre ». |
| Comptes → Historique et copies | Les anciennes versions des accès. Tu peux en remettre une. | Après une erreur dans les accès. |
| Livres → Livres | Visible, nouveau, en vedette ou en construction, livre par livre. | Préparer ce que les enseignants voient. |
| Livres → Ajouter | Ajoute un livre ou remplace-le par une nouvelle version. Il est protégé sur ton appareil avant de partir. | Nouveau livre ou correction. |
| Livres → « Couper vraiment l'accès » | Change la clé du livre : une vieille copie ne s'ouvre plus. | Quand tu retires un livre à quelqu'un qui part. |
| Livres → Défi+ | Les questions des jeux Défi+ de chaque livre. | Ajouter ou corriger une question. |
| Livres → Quoi de neuf | Les nouveautés montrées aux enseignants, avec une image. | Après une nouvelle fonction. |
| Livres → Propositions | Les livres et documents proposés par les enseignants. | Pour accepter ou refuser une proposition. |
| Magasin → Comptoir (NIP) | Le mot de passe que le magasinier entre une fois par appareil. | Nouveau magasinier, ou si le NIP a circulé. |
| Magasin → Approbation | Les paniers qui attendent l'accord d'un enseignant. | Quand un enseignant est absent. |
| Magasin → Catalogue et plan | La liste des raccords et leur place dans le magasin. | Nouvel article, rupture, déménagement. |
| Magasin → Raccords sortis / Pièces à commander | Ce qui est sorti et ce qui manque. | Avant de passer une commande. |
| Classe et atelier | Cabines, ménage, coffres et formations du registre. | Début de session. |
| Statistiques | Combien de fois chaque livre ou outil est ouvert. Jamais par qui. | Rapport de fin d'année, demande de budget. |
| Fluidité | La vitesse du site sur chaque sorte d'appareil. | Quand un enseignant dit que c'est lent. |
| Signalements et état → État du site | Vérifie que le site, la base de données et la clé GitHub répondent. | Quand quelque chose ne marche pas. |
| Signalements et état → Réglages du site | Étiquette du logo, version allégée, facture, horaire, heures du magasin. | Rarement. |
| Réglages → Version allégée | Moins d'effets pour les appareils lents. « Automatique » laisse l'appareil choisir. | Si le TNI rame. |
| Réglages → Heures du magasin | Hors de ces heures, les élèves ne peuvent pas envoyer de panier. | Congés, journées pédagogiques. |
| Réglages → Avis selon l'horaire | L'avis d'un panier ou d'une absence va à l'enseignant qui a le groupe à ce moment. | Laisse-le activé si l'horaire est à jour. |
| Automatisations → Sur GitHub | Les tâches qui roulent seules : surveillance (aux 30 min), tests, sauvegarde du dimanche. | Si une ligne est rouge : « Lancer maintenant ». |
| Automatisations → Avec Claude | Les tâches faites par Claude sur le compte de l'administrateur. | À recréer si l'administrateur change. |
| Automatisations → Copies de sauvegarde | Une copie chiffrée de la base chaque dimanche, gardée 7 jours. | Vérifie qu'elle est verte; garde le mot de passe sous enveloppe. |
| Relève → État des accès (nouveau) | Ce qui dépend d'une seule personne ou d'un seul appareil. | Une fois par session, et avant un départ. |
| Clé GitHub (activer) | La clé qui permet de publier depuis cet appareil. Elle reste sur cet appareil. | Nouvel ordinateur ou nouvel administrateur. |
| Clé d'approbation (Portail) | Prouve au serveur que tu es enseignant ou administrateur sur cet appareil. | Nouvel appareil. |

**Visite guidée (6 étapes)**
1. « Voici le panneau d'administration. Tout ce qui se gère dans Métier+ est ici. »
2. Rail : « Chaque icône est une section. Le point orange veut dire que quelque chose t'attend. »
3. Comptes : « Ici, tu donnes l'accès aux livres. Touche une personne pour choisir ses livres. »
4. Publier : « Tes changements restent en brouillon jusqu'à ce bouton. »
5. Signalements et état : « Si quelque chose ne marche pas, commence ici. »
6. Relève : « Ce qui dépend d'une seule personne. Garde toujours au moins deux administrateurs. »

---

## E. Plan d'implémentation (après les refontes de la Gestion d'atelier et des coffres)

| Étape | Contenu | Fichiers | Risques |
|---|---|---|---|
| 0 (tout de suite, sans code) | Sauvegarder les originaux clairs des livres, l'horaire et le catalogue brut dans le cloud de l'école. Écrire `SAUVEGARDE_MDP` sous enveloppe. Vérifier qui possède `cfppaplc`, Supabase et Porkbun, et la date d'expiration du domaine. | — | Perte définitive des sources si la session est recréée. |
| 1 | Neutraliser « Jeremy » : tests d'admin (`ghJeton` → `SESSION.admin`, `jeremy.raymond` → admin), textes, Teams et responsable Loi 25 dans `reglages.json`, signature et auteur modifiables. | `acces.js`, `mesdocs.js`, `plein-ecran.js`, `journal-perf.js`, `magasin.html`, `admin-plus.js`, `accueil-menage.js`, `passeport.html`, `confidentialite.html`, `reglages.json` | Petit. Monter `?v=` partout (règle des scripts communs). Ajouter des tests. |
| 2 | Bouton « Administrateur » + enveloppes de livres et de PDF pour tous les admins à la publication + propositions chiffrées pour chaque admin. | `acces.js` (fiche, `publier`, `restaurer`), `mesdocs.js:295`, `pdf/cles.json` | **Moyen** : erreur d'enveloppe = livre illisible. Tester avec 2 comptes d'essai, garder l'historique (`Historique et copies`). |
| 3 | Clé GitHub remplaçable, état et expiration; « Obtenir ma clé d'approbation ici ». | `acces.js:701`, `admin-site.js:38` | Petit. Ne jamais afficher la clé. |
| 4 | Section **Relève** (état des accès, administrateurs, liste de transfert avec procédures P1 à P5 dans un tiroir). | `acces.js` (SECTIONS, ICO_SEC), nouveau `js/admin-sec-releve.js`, `index.html` (`adminFichiers`) | Petit. Rien de destructeur. |
| 5 | Bulles « ? » + visite guidée. | nouveau `js/admin-aide.js` + quelques `<h3>` dans `admin-plus.js`, `admin-site.js`, `admin-sec-*.js` | Petit. À vérifier au TNI : pas de zone qui défile, version claire. |
| 5b | Éditeurs manquants : prix, photos et colonnes CSV du catalogue; locaux et formations branchés sur `A().publier`; couverture seule; liste « Enseignants » dans les réglages. | `admin-plus.js` (magasin), `accueil-menage.js`, `passeport.html`, `admin-site.js`, `reglages.json` | Petit à moyen. |
| 6 | Horaire dans le panneau : import `.ics`, grille de correction, chiffrement dans le navigateur, RPC `horaire_prof_remplacer` (SQL à installer une fois). Éditeur des cases du plan du magasin. | nouveau `js/admin-sec-horaire.js`, `outils/horaire-avis.sql` (ajout), `admin-plus.js` | Moyen : erreur de chiffrement = horaire illisible pour les enseignants. Garder l'ancien fichier jusqu'à l'essai. |
| 7 (plus tard) | Ouverture d'une sauvegarde dans le panneau; action GitHub « Refaire les PDF ». | `.github/workflows/`, `admin-plus.js` | Moyen à grand. |

Chaque étape : un test dans `outils/tests/fonctions.js`, une entrée dans Quoi de neuf (une seule pour « Relève et bulles d'aide »), une ligne dans `notes/historique-claude.md`.
