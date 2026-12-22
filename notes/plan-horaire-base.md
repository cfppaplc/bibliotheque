# Plan : horaire des élèves modifiable sans « Publier » (21 déc. 2026)

> 21 déc. : FAIT (version simple) : fichiers chiffrés dans la base (outils/horaire-base.sql), pas de nouvelle vérification de lecture. Voir notes/historique-claude.md.

Demande de Jeremy : « je veux une façon de modifier l'horaire sans publier ». À faire dans une session à part, en commençant par valider ce plan avec lui.

## Aujourd'hui
- Éditeur : Administration → Horaire (`js/admin-sec-horaire.js`, ~126 Ko). Brouillon en mémoire; à « Publier » (acces.js, CX.horaire), le navigateur régénère :
  - `horaires/groupes.chiffre.json` (enseignants, avec notes),
  - `horaires/groupe-<G>.chiffre.json` (comptes de groupe de G + enseignants, sans notes ni « examen »),
  - `horaires/eleves.json` (public, liste des fichiers),
  - puis `horaire_prof_remplacer` (table `horaire_prof`, avis aux profs).
- Lecture : `js/horaire-groupe.js` (`ACCES.lireProtege`, clé du compte), Portail onglet Horaire, Mon accès (« Mon horaire », « Ma journée »).

## Cible
1. **SQL** `outils/horaire-base.sql` (idempotent, après securite-28nov.sql) :
   - table `horaire_groupe (groupe text primary key, cours jsonb, maj timestamptz, par text)`, RLS sans politique;
   - `horaire_lire_ens(p_ens, p_jeton)` : tout l'horaire avec notes, pour un enseignant authentifié;
   - `horaire_lire_groupe(p_groupe, p_cle)` : l'horaire d'un groupe, sans notes ni « examen »;
   - `horaire_regler(p_ens, p_jeton, p_groupe, p_cours jsonb)` : administrateur (`admin_ok`), audit, taille bornée; met aussi à jour `horaire_prof` (même logique que `horaire_prof_remplacer`).
2. **Administration → Horaire** : chaque changement est enregistré dans la base (anti-rebond ~1 s, indicateur « Enregistré »). « Publier » continue de régénérer les fichiers chiffrés, qui servent de secours.
3. **Lecture** (horaire-groupe.js, Portail, Mon accès) : la base d'abord, les fichiers chiffrés si la base répond 404 ou ne répond pas.
4. **Portail** : bouton « Modifier l'horaire », qui ouvre l'éditeur (Administration → Horaire) sur le groupe affiché.

## Questions à régler avant de coder
- **Lecture par les enseignants** : quel jeton le serveur peut-il vérifier pour un enseignant qui n'est pas administrateur ? (table `enseignants`, clé d'approbation `magJeton|<id>` ?)
- **Lecture par les comptes de groupe** : les élèves ouvrent aujourd'hui un fichier chiffré avec la clé du compte de groupe. Il faut un secret vérifiable côté serveur (empreinte de la clé du groupe, enregistrée à la publication de l'Administration ?) sans exposer l'horaire au public.
- **Loi 25** : aucune donnée d'élève dans l'horaire (seulement groupes, cours, locaux, prénoms des profs) : à confirmer, puis à noter dans confidentialite.html si quelque chose change.
- **Tests** : ajouter les pages et fonctions dans outils/tests (règle 11); tester l'éditeur au doigt sur iPad.

## Ordre proposé
SQL + fonctions → enregistrement depuis l'Administration (avec secours) → lecture enseignants → lecture groupes → bouton du Portail → tests → publication.
