# Vidéos de « Se former » (formation.html)

1. Serveur : `python3 -m http.server 8791` (dossier du site).
2. `NODE_PATH=$(npm root -g) node outils/formation/v1.js`, `v25.js [2-5]`, `v6.js [6-8]`, `v9.js [9|10]`, `v11.js [11-14]`, `v15.js [15|16]` → `/tmp/form/out` (.webm, sous-titres .json, photos). `CAPX=1.45` allonge les sous-titres.
   Modules 6 à 16 : monde fictif (`monde.js`, `scene.js`) : enseignant Alex Martin, collègues Samuel Côté et Julie Roy, élèves aux prénoms inventés, date figée au lundi 7 déc. 2026, réponses Supabase simulées. Aucune vraie donnée.
3. `python3 outils/formation/faire.py 01-connexion 02-bibliotheque …` → .mp4 (image réduite + bande de sous-titres sous l'image, H.264).
4. Copier les .mp4 dans `formation/` et une photo 960×540 en .jpg (affiche).

Le compte d'essai « alex.martin » est créé seulement pour le tournage (jamais publié).
