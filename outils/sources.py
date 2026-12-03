# -*- coding: utf-8 -*-
"""Sources des livres (3 déc. 2026, Jeremy : « on doit pouvoir modifier les livres à tout moment »).
Chaque livre est aussi chiffré pour la clé « sources » : livres/sources.json = { fichier : clé du livre enveloppée (EC, même format que comptes.json) }.
La clé privée est rangée dans le projet Claude « Livre Ecole » (claude/cle-sources-livres.md), JAMAIS dans le dépôt.

  python3 outils/sources.py cle            -> écrit ~/.mp-sources.json depuis le JSON collé sur l'entrée standard (une fois par session)
  python3 outils/sources.py ouvrir <f>     -> /home/claude/originaux/livres/<f>.html (original clair, à corriger)
  python3 outils/sources.py tous           -> ouvre tous les livres de livres/sources.json
  python3 outils/sources.py manque         -> livres sans enveloppe « sources » (à ajouter depuis une session d'enseignant)
Puis, après correction : python3 outils/chiffrer.py /home/claude/originaux/livres/<f>.html <f> --comptes … (garde l'enveloppe « sources »)."""
import sys, os, json, gzip, base64, hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.asymmetric import ec

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CLE = os.path.expanduser("~/.mp-sources.json")
SORTIE = "/home/claude/originaux/livres"
u = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

def prive():
    if not os.path.exists(CLE): sys.exit("Clé « sources » absente : lire claude/cle-sources-livres.md dans le projet et la passer à « sources.py cle ».")
    j = json.load(open(CLE)); return ec.derive_private_key(int.from_bytes(u(j["d"]), "big"), ec.SECP256R1())

def ouvrir_env(env, k):
    b = base64.b64decode(env[1:]); eph = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), b[:65])
    cle = hashlib.sha256(k.exchange(ec.ECDH(), eph)).digest()
    return AESGCM(cle).decrypt(b[65:77], b[77:], None)

def ouvrir(f, k, S):
    if f not in S: sys.exit(f"{f} : pas d'enveloppe « sources » (outils/sources.py manque)")
    brut = ouvrir_env(S[f], k); d = open(f"{SITE}/livres/{f}.chiffre", "rb").read()
    html = gzip.decompress(AESGCM(brut).decrypt(d[:12], d[12:], None))
    os.makedirs(SORTIE, exist_ok=True); p = f"{SORTIE}/{f}.html"; open(p, "wb").write(html); print(p, len(html), "octets")

if __name__ == "__main__":
    a = sys.argv[1:] or ["aide"]
    S = json.load(open(f"{SITE}/livres/sources.json")) if os.path.exists(f"{SITE}/livres/sources.json") else {}
    if a[0] == "cle":
        j = json.loads(sys.stdin.read()); assert j.get("d") and j.get("x"); open(CLE, "w").write(json.dumps(j)); os.chmod(CLE, 0o600); print("clé « sources » prête")
    elif a[0] == "ouvrir": ouvrir(a[1], prive(), S)
    elif a[0] == "tous":
        k = prive()
        for f in sorted(S): ouvrir(f, k, S)
    elif a[0] == "manque":
        C = json.load(open(f"{SITE}/comptes.json", encoding="utf-8"))
        print("\n".join(f for f in sorted(C["livres"]) if f not in S) or "aucun")
    else: print(__doc__)
