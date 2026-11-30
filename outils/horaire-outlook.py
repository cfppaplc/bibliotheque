#!/usr/bin/env python3
# © 2026 Jérémy Raymond. Métier+ — horaire-outlook.py (29 nov.)
# Convertit l'horaire lu dans les calendriers Outlook (lignes « GROUPE|AAAA-MM-JJ|HH:MM|HH:MM|titre »)
# en horaires/groupes.chiffre.json : RÉSERVÉ AUX ENSEIGNANTS (Jeremy, 29 nov. : « seuls les profs connectés, pour protéger l'horaire »).
# Même protection que les livres (outils/chiffrer.py) : données = iv(12) + AES-GCM(gzip(JSON)), clé enveloppée pour la clé publique
# de chaque compte enseignant de comptes.json (tous les comptes sans « eleve »). Lu dans le site par ACCES.lireProtege.
# Le fichier source (texte en clair) reste HORS du dépôt : /home/claude/originaux/horaires/.
# Nouveau compte enseignant ajouté dans Administration → relancer ce script, puis publier.
# Usage : python3 outils/horaire-outlook.py [--sql-seulement] [source.txt] [horaires/groupes.chiffre.json]
# 29 nov. (avis au prof selon l'horaire) : écrit AUSSI /home/claude/originaux/horaires/horaire-prof-<maj>.sql (HORS du dépôt), à exécuter
#   dans Supabase → SQL Editor après outils/horaire-avis.sql : groupe, date, plage, début, fin, compte de l'enseignant (rien d'autre).
#   --sql-seulement : écrit seulement ce fichier SQL (horaires/groupes.chiffre.json n'est pas réécrit).
# 29 nov. (Jeremy : « sur Accès, les élèves pourraient voir leur horaire ») : écrit AUSSI, pour chaque groupe, horaires/groupe-<GROUPE>.chiffre.json
#   (même format), clé enveloppée pour les comptes de groupe d'élèves (eleve:true) de CE groupe + les enseignants. Contenu élève : jours, plages,
#   module, code, local, prénom du prof (nom + couleur), congés/fériés/plage verte; SANS les notes des enseignants (ni « examen »), sans nom complet.
#   Lien compte de groupe → groupe de l'horaire : reglages.json → horaireComptes { "2608PLC1": ["id", …] } s'il est là pour ce groupe,
#   sinon automatique : l'identifiant ou le nom du compte de groupe donne le même groupe (2608PLCA1 = 2608plc1 = « 2608 PLC » → 2608PLC; comme hp_cle).
#   + horaires/eleves.json (public) : { maj, groupes:{ GROUPE:{ nom, f } } } = liste des fichiers (aucun compte, aucun cours).
#   Nouveau compte de groupe d'élèves → relancer ce script, puis publier.
import json, re, sys, os, base64, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiffrer import chiffre, envelopper

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SQL_SEUL = "--sql-seulement" in sys.argv
ARGS = [a for a in sys.argv[1:] if a != "--sql-seulement"]
SRC = ARGS[0] if len(ARGS) > 0 else "/home/claude/originaux/horaires/horaire-outlook-29nov.txt"
DST = ARGS[1] if len(ARGS) > 1 else os.path.join(SITE, "horaires", "groupes.chiffre.json")

PROFS = {   # clé : nom affiché, nom complet (reconnu dans le titre), couleur par défaut (pas de mauve : réservé aux évaluations)
    "jeremy":   {"nom": "Jérémy",    "complet": "Jérémy Raymond",    "couleur": "#2f7fe0"},
    "michel":   {"nom": "Michel",    "complet": "Michel Beauchesne", "couleur": "#12a39a"},
    "sylvain":  {"nom": "Sylvain",   "complet": "Sylvain Gagné",     "couleur": "#e8664f"},
    "jeanrene": {"nom": "Jean-René", "complet": "Jean-René Ouellet", "couleur": "#d9961a"},
}
# 29 nov. (Jeremy) : seulement les enseignants qui enseignent à ces groupes (Jérémy, Michel, Sylvain, Jean-René).
# Ajouter ici l'identifiant du compte quand Sylvain ou Jean-René auront le leur, puis relancer ce script et publier.
PROFS_COMPTES = {"jeremy.raymond", "michel.beauchesne", "sylvain.gagne", "jean-rene.ouellet", "jeanrene.ouellet"}
# compte de chaque enseignant de l'horaire (premier identifiant qui existe dans comptes.json) : pour les avis selon l'horaire
COMPTE_DE = {"jeremy": ["jeremy.raymond"], "michel": ["michel.beauchesne"], "sylvain": ["sylvain.gagne"], "jeanrene": ["jean-rene.ouellet", "jeanrene.ouellet"]}
GROUPES = {"2608PLC1": {"nom": "DEP 1"}, "2508PLC1": {"nom": "DEP 3"}}

def cle_groupe(t):
    """Même règle que hp_cle (outils/horaire-avis.sql) : 2608PLCA1, 2608plc1, « 2608 PLC 1 » → 2608PLC."""
    a = re.sub(r"[^A-Za-z0-9]", "", str(t or "")).upper()
    m = re.search(r"(\d{4}PLC)", a)
    return m.group(1) if m else a

def comptes_eleves(g, C, R):
    """Comptes de groupe d'élèves reliés au groupe g de l'horaire."""
    ex = (R.get("horaireComptes") or {}).get(g)
    if isinstance(ex, list):
        return [i for i in ex if i in C and C[i].get("eleve") and C[i].get("pub")]
    k = cle_groupe(g)
    return [i for i, c in C.items() if c.get("eleve") and c.get("pub") and k in (cle_groupe(i), cle_groupe(c.get("nom")))]

def version_eleve(out, g):
    """Horaire d'UN groupe pour ses élèves : sans notes, sans « examen », prénom et couleur des profs seulement."""
    L = [{k: v for k, v in e.items() if k not in ("note", "examen")} for e in out["horaire"][g]]
    vus = {e.get("prof") for e in L if e.get("prof")}
    return {"maj": out["maj"], "source": out["source"], "eleve": True, "groupes": {g: out["groupes"][g]},
            "profs": {k: {"nom": p["nom"], "couleur": p["couleur"]} for k, p in out["profs"].items() if k in vus},
            "horaire": {g: L}}

def protege(donnees, ids, C):
    cle = os.urandom(32)
    return {"v": 1, "maj": donnees["maj"], "cles": {i: envelopper(cle, C[i]["pub"]) for i in ids},
            "d": base64.b64encode(chiffre(cle, json.dumps(donnees, ensure_ascii=False, separators=(",", ":")).encode())).decode()}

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

def plage(de, a):
    if de >= "17:00": return "soir"
    if de < "12:00": return "jour" if a > "13:00" else "am"
    return "pm"

def lignes_prof(sortie, comptes):
    """Cases « cours » avec un enseignant qui a un compte; jour de congé ou pédago du groupe = aucune case (repli)."""
    cpt = {k: next((i for i in L if i in comptes and i in PROFS_COMPTES and not comptes[i].get("eleve")), None) for k, L in COMPTE_DE.items()}
    R = []
    for g, L in sortie.items():
        off = {e["d"] for e in L if e["type"] in ("conge", "pedago")}
        for e in L:
            if e["type"] != "cours" or e["d"] in off or not cpt.get(e.get("prof")): continue
            R.append((g, e["d"], plage(e["de"], e["a"]), e["de"], e["a"], cpt[e["prof"]]))
    vus = {}
    for r in sorted(set(R)): vus.setdefault(r[:2] + r[3:4], r)   # une case par (groupe, jour, début)
    return sorted(vus.values())

def sql_prof(sortie, maj, comptes, dst=None):
    R = lignes_prof(sortie, comptes)
    dst = dst or os.path.join(os.path.dirname(os.path.abspath(SRC)), "horaire-prof-" + maj + ".sql")
    q = lambda v: "'" + str(v).replace("'", "''") + "'"
    with open(dst, "w", encoding="utf-8") as f:
        f.write("-- Métier+ · horaire des enseignants pour les avis (généré par outils/horaire-outlook.py, " + maj + ")\n"
                "-- À exécuter dans Supabase → SQL Editor APRÈS outils/horaire-avis.sql. Remplace tout l'horaire chargé.\n"
                "begin;\ndelete from public.horaire_prof;\n")
        for i in range(0, len(R), 200):
            f.write("insert into public.horaire_prof (groupe, d, plage, debut, fin, ens) values\n"
                    + ",\n".join("(" + ", ".join(q(v) for v in r) + ")" for r in R[i:i + 200]) + "\non conflict (groupe, d, debut) do update set plage = excluded.plage, fin = excluded.fin, ens = excluded.ens;\n")
        f.write("insert into public.horaire_avis_reglage (id) values (1) on conflict (id) do nothing;\n"
                "update public.horaire_avis_reglage set maj = " + q(maj) + ", charge = now(), n = (select count(*) from public.horaire_prof) where id = 1;\ncommit;\n")
    print(dst, ":", len(R), "cases pour les avis (enseignants avec compte :", ", ".join(sorted({r[5] for r in R})) + ")")
    return R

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
    # HORAIRE_COMPTES / HORAIRE_REGLAGES : autres fichiers (tests automatiques seulement)
    C = json.load(open(os.environ.get("HORAIRE_COMPTES") or os.path.join(SITE, "comptes.json"), encoding="utf-8"))["comptes"]
    sql_prof(sortie, out["maj"], C)
    if SQL_SEUL: return
    ids = [i for i, c in C.items() if not c.get("eleve") and c.get("pub") and i in PROFS_COMPTES]
    prot = protege(out, ids, C)
    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, "w", encoding="utf-8") as f:
        json.dump(prot, f, separators=(",", ":"))
    # 29 nov. : un fichier par groupe pour ses élèves (+ les enseignants), et la liste publique des fichiers
    try: R = json.load(open(os.environ.get("HORAIRE_REGLAGES") or os.path.join(SITE, "reglages.json"), encoding="utf-8"))
    except Exception: R = {}
    dossier, liste = os.path.dirname(DST), {}
    for g in sorted(sortie):
        el = comptes_eleves(g, C, R)
        nf = "groupe-" + re.sub(r"[^A-Za-z0-9]", "", g) + ".chiffre.json"
        with open(os.path.join(dossier, nf), "w", encoding="utf-8") as f:
            json.dump(protege(version_eleve(out, g), ids + [i for i in el if i not in ids], C), f, separators=(",", ":"))
        liste[g] = {"nom": out["groupes"][g]["nom"], "f": "horaires/" + nf}
        print(os.path.join(dossier, nf), ": élèves :", ", ".join(el) or "(aucun compte de groupe relié)")
    with open(os.path.join(dossier, "eleves.json"), "w", encoding="utf-8") as f:
        json.dump({"v": 1, "maj": out["maj"], "groupes": liste}, f, ensure_ascii=False, separators=(",", ":"))
    n = sum(len(v) for v in sortie.values())
    sp = sum(1 for v in sortie.values() for e in v if e["type"] == "cours" and not e.get("prof"))
    print(DST, ":", n, "plages,", sp, "cours sans enseignant (Non assigné); enseignants :", ", ".join(ids))

if __name__ == "__main__":
    main()
