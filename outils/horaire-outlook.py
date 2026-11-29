#!/usr/bin/env python3
# © 2026 Jérémy Raymond. Métier+ — horaire-outlook.py (29 nov.)
# Convertit l'horaire lu dans les calendriers Outlook (lignes « GROUPE|AAAA-MM-JJ|HH:MM|HH:MM|titre »)
# en horaires/groupes.chiffre.json : RÉSERVÉ AUX ENSEIGNANTS (Jeremy, 29 nov. : « seuls les profs connectés, pour protéger l'horaire »).
# Même protection que les livres (outils/chiffrer.py) : données = iv(12) + AES-GCM(gzip(JSON)), clé enveloppée pour la clé publique
# de chaque compte enseignant de comptes.json (tous les comptes sans « eleve »). Lu dans le site par ACCES.lireProtege.
# Le fichier source (texte en clair) reste HORS du dépôt : /home/claude/originaux/horaires/.
# Nouveau compte enseignant ajouté dans Administration → relancer ce script, puis publier.
# Usage : python3 outils/horaire-outlook.py [source.txt] [horaires/groupes.chiffre.json]
import json, re, sys, os, base64, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiffrer import chiffre, envelopper

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/originaux/horaires/horaire-outlook-29nov.txt"
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(SITE, "horaires", "groupes.chiffre.json")

PROFS = {   # clé : nom affiché, nom complet (reconnu dans le titre), couleur par défaut (pas de mauve : réservé aux évaluations)
    "jeremy":   {"nom": "Jérémy",    "complet": "Jérémy Raymond",    "couleur": "#2f7fe0"},
    "michel":   {"nom": "Michel",    "complet": "Michel Beauchesne", "couleur": "#12a39a"},
    "sylvain":  {"nom": "Sylvain",   "complet": "Sylvain Gagné",     "couleur": "#e8664f"},
    "jeanrene": {"nom": "Jean-René", "complet": "Jean-René Ouellet", "couleur": "#d9961a"},
}
GROUPES = {"2608PLC1": {"nom": "DEP 1"}, "2508PLC1": {"nom": "DEP 3"}}

def sans_acc(t):
    return "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn").lower()

def analyser(titre):
    """Titre « module + code + local + prof » dans n'importe quel ordre → dict."""
    t = titre.strip()
    note = None
    m = re.search(r"\(([^)]*)\)", t)
    if m:
        note = m.group(1).strip()
        t = (t[:m.start()] + t[m.end():]).strip()
    e = {}
    if note:
        if re.search(r"examen", note, re.I): e["examen"] = True
        if not re.fullmatch(r"examen", note.strip(), re.I):
            e["note"] = note   # réservé aux enseignants (affiché seulement à un enseignant connecté)
    bas = sans_acc(t)
    if bas.startswith("plage verte"): e.update(type="plage", module="Plage verte"); return e
    if bas.startswith("conge") or bas.startswith("ferie"): e.update(type="conge", module="Férié" if bas.startswith("ferie") else "Congé"); return e
    if bas.startswith("pedagogique"): e.update(type="pedago", module="Pédagogique"); return e
    if bas == "libre": e.update(type="libre", module="Libre"); return e
    if bas.startswith("mathematique"): e.update(type="autre", module=t); return e
    prof = None
    for k, p in PROFS.items():
        n = sans_acc(p["complet"])
        i = sans_acc(t).find(n)
        if i >= 0:
            prof = k; t = (t[:i] + t[i + len(n):]).strip(); break
    loc = None
    m = re.search(r"\blocal\s+(R-\d+)", t, re.I)
    if m:
        loc = m.group(1).upper(); t = (t[:m.start()] + t[m.end():]).strip()
    code = None
    m = re.search(r"\b(\d{3})\s?(\d{3})\b", t)
    if m:
        code = m.group(1) + " " + m.group(2); t = (t[:m.start()] + t[m.end():]).strip()
    e.update(type="cours", module=re.sub(r"\s+", " ", t).strip(" -·"), prof=prof)
    if code: e["code"] = code
    if loc: e["local"] = loc
    return e

def main():
    sortie = {}
    with open(SRC, encoding="utf-8") as f:
        for ligne in f:
            ligne = ligne.strip()
            if not ligne or ligne.startswith("#"): continue
            g, d, de, a, titre = ligne.split("|", 4)
            e = {"d": d, "de": de, "a": a}
            e.update(analyser(titre))
            if de >= "17:00": e["soir"] = True
            sortie.setdefault(g.upper(), []).append(e)
    for g in sortie: sortie[g].sort(key=lambda x: (x["d"], x["de"]))
    out = {
        "maj": "2026-11-29",
        "source": "Calendriers Outlook (lecture du 29 nov.)",
        "groupes": {g: dict(GROUPES.get(g, {"nom": g})) for g in sortie},
        "profs": {k: {"nom": p["nom"], "complet": p["complet"], "couleur": p["couleur"]} for k, p in PROFS.items()},
        "horaire": sortie,
    }
    C = json.load(open(os.path.join(SITE, "comptes.json"), encoding="utf-8"))["comptes"]
    # 29 nov. (Jeremy) : seulement les enseignants qui enseignent à ces groupes (Jérémy, Michel, Sylvain, Jean-René).
    # Ajouter ici l'identifiant du compte quand Sylvain ou Jean-René auront le leur, puis relancer ce script et publier.
    PROFS_COMPTES = {"jeremy.raymond", "michel.beauchesne", "sylvain.gagne", "jean-rene.ouellet", "jeanrene.ouellet"}
    ids = [i for i, c in C.items() if not c.get("eleve") and c.get("pub") and i in PROFS_COMPTES]
    cle = os.urandom(32)
    prot = {"v": 1, "maj": out["maj"], "cles": {i: envelopper(cle, C[i]["pub"]) for i in ids},
            "d": base64.b64encode(chiffre(cle, json.dumps(out, ensure_ascii=False, separators=(",", ":")).encode())).decode()}
    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, "w", encoding="utf-8") as f:
        json.dump(prot, f, separators=(",", ":"))
    n = sum(len(v) for v in sortie.values())
    sp = sum(1 for v in sortie.values() for e in v if e["type"] == "cours" and not e.get("prof"))
    print(DST, ":", n, "plages,", sp, "cours sans enseignant (Non assigné); enseignants :", ", ".join(ids))

if __name__ == "__main__":
    main()
