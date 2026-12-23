# Fichiers SQL de Métier+ (Supabase → SQL Editor)

Mis à jour le 23 déc. 2026. Chaque fichier s'exécute une seule fois; ils sont idempotents sauf ceux de l'archive.

## À exécuter (pas encore fait)
- `echange-banque.sql` — banque d'heures des enseignants (administrateur). Après `echanges.sql`.
- `magasin-articles.sql` — corrections d'articles du magasin par l'administrateur (Portail → Chercher, appui long).

## Ne JAMAIS relancer (`sql-archive/`)
- `sql-archive/securite-28nov.sql` — remplacé par `securite-29nov.sql`; le relancer remettrait « premier arrivé = enseignant ».
- `sql-archive/magasin.sql` — même raison (base d'origine du magasin).
- `sql-archive/vote-sondages.sql` — remplacé par `vote-plus.sql`.

## Déjà exécutés (gardés comme référence)
Tous les autres fichiers `outils/*.sql`. En cas de doute sur un fichier, chercher son nom dans `notes/historique-claude.md`.
