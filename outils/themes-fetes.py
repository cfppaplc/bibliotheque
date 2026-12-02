"""Génère les thèmes de fête (Halloween, Saint-Valentin, Saint-Patrick, Pâques) et l'édition Or de l'élève du mois dans css/theme-eleve.css (1er déc. 2026).
Halloween / Valentin / Patrick = copie des règles du thème Noël (foncé) avec une autre palette; Pâques = copie du thème Rose (clair).
Relancer après toute retouche du thème Noël ou Rose : python3 outils/themes-fetes.py  (remplace le bloc entre les marqueurs)."""
import re, sys
F = "css/theme-eleve.css"
DEB, FIN = "/* ==== FÊTES GÉNÉRÉES (outils/themes-fetes.py) : ne pas modifier à la main ==== */", "/* ==== FIN FÊTES GÉNÉRÉES ==== */"
s = open(F).read()
AVANT, APRES = s, ""
if DEB in s: AVANT, APRES = s[:s.index(DEB)], s[s.index(FIN) + len(FIN):].lstrip("\n")   # le bloc garde sa place (l'édition Or est écrite APRÈS lui)
s = AVANT + APRES

def regles(css):
    out, pos = [], 0
    while pos < len(css):
        if css.startswith("/*", pos): pos = css.index("*/", pos) + 2; continue
        if css[pos].isspace(): pos += 1; continue
        j = css.index("{", pos); d = 0; k = j
        while True:
            if css[k] == "{": d += 1
            elif css[k] == "}":
                d -= 1
                if d == 0: break
            k += 1
        out.append((css[pos:j].strip(), css[j:k + 1])); pos = k + 1
    return out
def parties(sel):
    out, d, cur = [], 0, ""
    for c in sel:
        if c in "([": d += 1
        elif c in ")]": d -= 1
        if c == "," and d == 0: out.append(cur.strip()); cur = ""
        else: cur += c
    out.append(cur.strip()); return out
def is_vers(sel, src, dst):
    # :is([data-th="a"],[data-th="src"],…) → [data-th="dst"]
    sel = re.sub(r':is\((\[data-th="[a-z]+"\],?)+\)', lambda m: '[data-th="%s"]' % dst if '"%s"' % src in m.group(0) else m.group(0), sel)
    return sel.replace('[data-th="%s"]' % src, '[data-th="%s"]' % dst)

NOEL_FONDS = ["#06150f", "#0a2117", "#0b1f16", "#0d2419", "#10291d", "#143325", "#17402e", "#1b4532"]
NOEL_AUTRES = {"#b9c7bd": "doux", "#8fa496": "faible", "rgba(13,40,28,": "verre"}
ROUGES = {"#D0262B": "A", "#ef3b3f": "A2", "#ff4a4e": "A3", "#ff5a5e": "A3", "#ff7a7d": "A4", "#ff8a8c": "A4", "#ffb1ad": "A4", "rgba(208,38,43,": "Argb", "rgba(255,90,94,": "A3rgb"}
OR = {"#E8B04A": "B", "rgba(232,176,74,": "Brgb"}
P = {
 "halloween": dict(fonds=["#0b0710", "#0f0a16", "#120c1a", "#150e1f", "#1a1226", "#211730", "#271b39", "#2e2143"], doux="#c9bdd9", faible="#9d8fb2", verre="rgba(24,16,36,",
                   A="#F07A1F", A2="#ff9440", A3="#ffab5c", A4="#ffc58f", Argb="rgba(240,122,31,", A3rgb="rgba(255,171,92,", B="#9B6BE0", Brgb="rgba(155,107,224,"),
 "valentin": dict(fonds=["#12060b", "#170810", "#1a0a12", "#1e0b15", "#240e1a", "#2c1120", "#331426", "#3c182d"], doux="#dcc0cc", faible="#b0909e", verre="rgba(40,14,26,",
                   A="#E0245E", A2="#f24d82", A3="#ff6f9b", A4="#ffa3c0", Argb="rgba(224,36,94,", A3rgb="rgba(255,111,155,", B="#F5B8C9", Brgb="rgba(245,184,201,"),
 "or": dict(fonds=["#070604", "#0b0906", "#0d0b07", "#100d08", "#15110a", "#1c170d", "#241d10", "#2c2414"], doux="#d8ccb0", faible="#a8987a", verre="rgba(28,22,12,",
                   A="#C9962B", A2="#e8bb4a", A3="#ffd76a", A4="#ffe9a8", Argb="rgba(212,165,55,", A3rgb="rgba(255,215,106,", B="#fff3cf", Brgb="rgba(255,243,207,"),
 "patrick": dict(fonds=["#04140f", "#061b14", "#071d16", "#08231a", "#0b2b20", "#0e3628", "#11402f", "#154b37"], doux="#b9d3c6", faible="#88a899", verre="rgba(10,42,30,",
                   A="#1E9E5A", A2="#2fbf72", A3="#4fd88c", A4="#8fe8b6", Argb="rgba(30,158,90,", A3rgb="rgba(79,216,140,", B="#E8B04A", Brgb="rgba(232,176,74,"),
}
ROSE = {"#E2468A": "#8A63D2", "#e2468a": "#8A63D2", "#f27bb0": "#a98be6", "#b8246a": "#6a45b5", "#f7a3c8": "#c9b4f2", "#d93a82": "#7d55c8", "#fff7fa": "#fbf8ff", "#fff5f9": "#fbf8ff",
        "#fff0f6": "#f4eeff", "#c22a70": "#6a45b5", "#1a0c14": "#16102a", "#2a1420": "#231a3d", "#7a6470": "#6d6585", "#ffe3ef": "#ece3ff", "#fbd3e4": "#ddd0fa", "rgba(226,70,138,": "rgba(138,99,210,", "metier-plus-rose.svg": "metier-plus-paques.svg"}

def peindre(body, p):
    for i, c in enumerate(NOEL_FONDS): body = re.sub(re.escape(c) + r"(?![0-9a-fA-F])", p["fonds"][i], body, flags=re.I)
    for c, k in list(NOEL_AUTRES.items()) + list(ROUGES.items()) + list(OR.items()):
        body = re.sub(re.escape(c) + (r"(?![0-9a-fA-F])" if c.startswith("#") else ""), p[k], body, flags=re.I)
    return body
sortie = []
R = regles(s)
for nom, p in P.items():
    sortie.append("/* -- %s (copie du thème Noël) -- */" % nom)
    for sel, body in R:
        if sel.startswith("@") or '"noel"' not in sel or ".th-seg" in sel: continue
        ps = [x for x in parties(is_vers(sel, "noel", nom)) if '"%s"' % nom in x]
        if ps: sortie.append(",\n".join(ps) + peindre(body, p).replace("metier-plus-noel.svg", "metier-plus-%s.svg" % nom))
sortie.append("/* -- paques (copie du thème Rose) -- */")
for sel, body in R:
    if sel.startswith("@") or '"rose"' not in sel or ".th-seg" in sel or "metier-plus-mot" in body or "milwaukee-" in body: continue
    ps = [x for x in parties(is_vers(sel, "rose", "paques")) if '"paques"' in x]
    if not ps: continue
    for a, b in ROSE.items(): body = re.sub(re.escape(a) + (r"(?![0-9a-fA-F])" if a.startswith("#") else ""), b, body, flags=re.I)
    sortie.append(",\n".join(ps) + body)
bloc = "\n".join(sortie)
assert bloc.count("{") == bloc.count("}") and all(l.count("(") == l.count(")") for l in bloc.split("\n") if not l.startswith("  ")), "bloc mal formé"
for nom, p in P.items():   # logo carré de chaque fête (fond du thème, + de la couleur d'accent)
    open("img/marques/metier-plus-%s.svg" % nom, "w").write(open("img/marques/metier-plus-noel.svg").read().replace("#143325", p["fonds"][5]).replace("#D0262B", p["A"]))
r = open("img/marques/metier-plus-rose.svg").read()
for a, b in ROSE.items(): r = r.replace(a, b)
open("img/marques/metier-plus-paques.svg", "w").write(r)
open(F, "w").write(AVANT.rstrip() + "\n" + DEB + "\n" + bloc + "\n" + FIN + "\n" + APRES)
print(len(sortie), "règles")
