#!/usr/bin/env python3
"""3 déc. (Jeremy : « sur l'ordi, l'horaire du groupe devrait devenir Mon horaire, comme sur le cellulaire »).
Copie les règles cellulaire (@media (max-width:760px)) de css/horaire-groupe.css sous #hgOv.hg-om
(ordinateur, enseignant, mode « Mon horaire ») et les écrit entre les marqueurs. Relancer après tout changement des règles cellulaire."""
import re, sys
P = "css/horaire-groupe.css"; D, F = "/* ===== ordi-moi (généré par outils/horaire-ordi-moi.py) ===== */", "/* ===== fin ordi-moi ===== */"
s = open(P, encoding="utf-8").read()
if D in s: s = s[:s.index(D)].rstrip() + "\n" + s[s.index(F) + len(F):].lstrip("\n")
blocs, i = [], 0
while True:
    k = s.find("@media (max-width:760px){", i)
    if k < 0: break
    j, d = k, 0
    while True:
        c = s[j]
        if c == "{": d += 1
        elif c == "}":
            d -= 1
            if d == 0: break
        j += 1
    blocs.append(s[s.index("{", k) + 1:j]); i = j
out = []
for b in blocs:
    b = re.sub(r"/\*.*?\*/", "", b, flags=re.S)
    for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", b):
        sel, decl = m.group(1).strip(), m.group(2).strip()
        if not sel or not decl: continue
        sel = ",".join(x.strip().replace("#hgOv", "#hgOv.hg-om", 1) for x in sel.split(","))
        out.append(sel + "{" + decl + "}")
fin = """#hgOv.hg-om{align-items:center;padding:24px}
#hgOv.hg-om .hg-box.hg-m{width:min(1180px,100%);max-width:none;height:min(900px,calc(100vh - 48px));border-radius:24px;border:1px solid var(--h-bord);transform:translateY(24px) scale(.98);opacity:0;transition:transform .32s var(--h-ressort),opacity .2s ease}
#hgOv.hg-om.vu .hg-box.hg-m{transform:none;opacity:1}#hgOv.hg-om.sort .hg-box.hg-m{transform:translateY(16px) scale(.98);opacity:0;transition:transform .2s ease-in,opacity .2s ease-in}
#hgOv.hg-om .hg-dc{flex:0 0 calc(20% - 4.8px)}   /* les 5 jours de la semaine côte à côte (la bande garde les autres semaines à côté) */
#hgOv.hg-om .hg-poi{display:none}
#hgOv.hg-om .hg-semnav{display:inline-flex;gap:8px;margin-left:auto}#hgOv.hg-om .hg-semh .hg-auj{margin-left:auto}#hgOv.hg-om .hg-semh .hg-auj:not([hidden])+.hg-semnav{margin-left:8px}
#hgOv.hg-om .hg-mnav{width:40px;height:40px;border-radius:50%;border:0;background:var(--h-carte);box-shadow:inset 0 0 0 1px var(--h-bord);font:700 20px/1 var(--h-police);color:var(--h-txt);cursor:pointer}
#hgOv.hg-om .hg-mnav:hover{box-shadow:inset 0 0 0 1px var(--h-acc)}#hgOv.hg-om .hg-tire{padding-top:14px}"""
s = s.rstrip() + "\n\n" + D + "\n" + "\n".join(out) + "\n" + fin + "\n" + F + "\n"
open(P, "w", encoding="utf-8").write(s); print(len(out), "règles")
