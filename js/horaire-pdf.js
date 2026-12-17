/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — horaire-pdf.js (1er déc.)
   Jeremy : « on devrait pouvoir envoyer mon horaire à quelqu'un en PDF ». VRAI fichier PDF fait dans le navigateur, sans bibliothèque ni réseau :
   PDF 1.4 vectoriel, Lettre à l'horizontale (792 × 612 pt), polices standard Helvetica / Helvetica-Bold (WinAnsiEncoding : é è à ç ô î « » – ’).
   Contenu « à partager » seulement (l'appelant ne donne ni notes des enseignants, ni étiquettes réservées, ni absences).
   window.mpHorairePdf = { faire({ titre, sous, mois, debut, E }), envoyer(octets, nom, titre), nomFichier(base, date) }
   E = [{ d, de, a, module, local, qui, c (couleur #rrggbb), etqs:[noms], annule, off }] */
window.mpHorairePdf = (function(){
  "use strict";
  const W = 792, HT = 612, MG = 36;
  /* largeurs Helvetica / Helvetica-Bold (AFM standard), caractères 32 à 126; lettres accentuées = lettre de base */
  const LH = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const LB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const CP = { 0x20AC:0x80, 0x201A:0x82, 0x2026:0x85, 0x2018:0x91, 0x2019:0x92, 0x201C:0x93, 0x201D:0x94, 0x2022:0x95, 0x2013:0x96, 0x2014:0x97, 0x0153:0x9C, 0x0152:0x8C, 0x0178:0x9F };
  const SPEC = { 0x96:556, 0x97:1000, 0x91:222, 0x92:222, 0x93:333, 0x94:333, 0x95:350, 0x85:1000, 0x80:556, 0x9C:944, 0x8C:1000, 0xAB:556, 0xBB:556, 0xB0:400, 0xA0:278 };
  /* texte → codes WinAnsi (un caractère = un octet) */
  function ansi(t){ let o = ""; for (const ch of String(t == null ? "" : t).replace(/[   ]/g, " ").replace(/−/g, "-")){ const c = ch.codePointAt(0);
      o += String.fromCharCode(c < 128 ? c : CP[c] || (c >= 0xA0 && c <= 0xFF ? c : 63)); } return o; }
  function larg(t, gras, taille){ const T = gras ? LB : LH; let w = 0;
    for (const ch of ansi(t)){ const c = ch.charCodeAt(0);
      if (c >= 32 && c <= 126) w += T[c - 32];
      else if (SPEC[c]) w += SPEC[c];
      else { const b = String.fromCharCode(c).normalize("NFD").charCodeAt(0); w += b >= 32 && b <= 126 ? T[b - 32] : 556; } }
    return w * taille / 1000; }
  const lit = s => "(" + ansi(s).replace(/[\\()]/g, m => "\\" + m) + ")";
  function couper(t, gras, taille, max){ const mots = String(t || "").split(/\s+/).filter(Boolean), L = []; let l = "";
    for (const m of mots){ const x = l ? l + " " + m : m; if (larg(x, gras, taille) <= max || !l){ if (!l && larg(m, gras, taille) > max){ let y = ""; for (const ch of m){ if (larg(y + ch, gras, taille) > max){ L.push(y); y = ""; } y += ch; } l = y; } else l = x; } else { L.push(l); l = m; } }
    if (l) L.push(l); return L.length ? L : [""]; }
  const rgb = h => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h || ""); return m ? m.slice(1).map(x => (parseInt(x, 16) / 255).toFixed(3)).join(" ") : "0.55 0.56 0.6"; };
  const n2 = v => (Math.round(v * 100) / 100).toString();

  /* ---------- page : petit « traceur » qui écrit les commandes PDF ---------- */
  function Page(){ const c = []; return {
    c, txt(x, y, t, o){ o = o || {}; c.push((o.col || "0.12 0.12 0.14") + " rg BT /" + (o.gras ? "F2" : "F1") + " " + n2(o.t || 9) + " Tf " + n2(x) + " " + n2(y) + " Td " + lit(t) + " Tj ET"); },
    rect(x, y, w, h, fond, trait, ep){ if (fond) c.push(fond + " rg " + n2(x) + " " + n2(y) + " " + n2(w) + " " + n2(h) + " re f"); if (trait) c.push(n2(ep || 0.5) + " w " + trait + " RG " + n2(x) + " " + n2(y) + " " + n2(w) + " " + n2(h) + " re S"); },
    ligne(x1, y1, x2, y2, col, ep){ c.push(n2(ep || 0.5) + " w " + (col || "0.7 0.7 0.7") + " RG " + n2(x1) + " " + n2(y1) + " m " + n2(x2) + " " + n2(y2) + " l S"); } }; }

  const JL = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"], MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const dt = s => new Date(s + "T12:00"), plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const lundi = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return plus(x, -((x.getDay() + 6) % 7)); };
  const heure = h => { const [a, b] = String(h).split(":"); return (+a) + " h" + (b !== "00" ? " " + b : ""); };
  const plage = e => e.de >= "17:00" ? "soir" : e.de < "12:00" ? "am" : "pm";
  const GRIS = "0.45 0.46 0.5", LIGNE = "0.74 0.74 0.76", FOND_T = "0.945 0.925 0.9";

  /* bloc d'un cours : lignes à écrire (hauteur calculée avant de dessiner) */
  /* 17 déc. (Jeremy : « impression propre ») : semaine en plus gros (big), fond teinté de la couleur du cours, local en gras, Examen en mauve,
     et la grille de la semaine remplit toute la hauteur de la page. */
  const teinte = (hex, a) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ""); if (!m) return "0.96 0.96 0.97"; return [1, 2, 3].map(i => n2(1 - a + a * parseInt(m[i], 16) / 255)).join(" "); };
  function bloc(e, w, compact, big){ const L = [], tm = compact ? 7.5 : big ? 11 : 9, ts = compact ? 6.8 : big ? 8.8 : 7.8;
    couper(e.module, true, tm, w - 8).forEach(t => L.push({ t, gras:true, s:tm, barre:!!e.annule }));
    if (!compact) L.push({ t:heure(e.de) + " – " + heure(e.a) + (e.annule ? " · annulé" : ""), s:ts });
    if (big && e.local) L.push({ t:"Local " + e.local, s:ts, gras:true, col:"0.2 0.22 0.27" });
    const info = [compact ? heure(e.de) : "", big ? "" : e.local, e.qui].filter(Boolean).join(" · "); if (info) couper(info, false, ts, w - 8).forEach(t => L.push({ t, s:ts, col:GRIS }));
    if (e.etqs && e.etqs.length) couper(e.etqs.join(" · "), e.etqs.includes("Examen"), ts, w - 8).forEach(t => L.push({ t, s:ts, gras:e.etqs.includes("Examen"), col:e.etqs.includes("Examen") ? "0.49 0.29 0.76" : "0.36 0.3 0.24" }));
    const h = L.reduce((a, l) => a + l.s * 1.22, 0) + (big ? 12 : 6); return { L, h, big }; }
  function dessinerBloc(P, e, x, yHaut, w, b){
    if (e.off) P.rect(x, yHaut - b.h, w, b.h, "0.93 0.93 0.94"); else if (b.big) P.rect(x, yHaut - b.h, w, b.h, teinte(e.c, 0.13));
    P.rect(x, yHaut - b.h, b.big ? 3.4 : 2.6, b.h, rgb(e.off ? "#9aa0a8" : e.c));
    let y = yHaut - (b.big ? 6 : 3); b.L.forEach(l => { y -= l.s * 1.1; P.txt(x + (b.big ? 9 : 6), y, l.t, { gras:l.gras, t:l.s, col:l.col }); if (l.barre) P.ligne(x + (b.big ? 9 : 6), y + l.s * 0.32, x + (b.big ? 9 : 6) + larg(l.t, true, l.s), y + l.s * 0.32, "0.2 0.2 0.2", 0.8); y -= l.s * 0.12; }); }

  function entete(P, titre, sous){ P.txt(MG, HT - MG - 14, titre, { gras:true, t:17 }); if (sous) P.txt(MG, HT - MG - 30, sous, { t:10, col:GRIS }); }
  function pied(P, n, N){ const a = new Date(), t = "Métier+ · généré le " + a.getDate() + (a.getDate() === 1 ? "er" : "") + " " + MOIS[a.getMonth()] + " " + a.getFullYear();
    P.txt(MG, 18, t, { t:7.5, col:GRIS }); if (N > 1){ const p = n + " / " + N; P.txt(W - MG - larg(p, false, 7.5), 18, p, { t:7.5, col:GRIS }); } }

  function pageSemaine(o){
    const P = Page(), L0 = lundi(dt(o.debut)), J = [0, 1, 2, 3, 4].map(i => iso(plus(L0, i))), cl = 34, cw = (W - 2 * MG - cl) / 5, top = HT - MG - 44, hh = 20;
    const E = o.E.filter(e => J.includes(e.d)), soir = E.some(e => plage(e) === "soir" && !e.off), R = ["am", "pm"].concat(soir ? ["soir"] : []), NOM = { am:"AM", pm:"PM", soir:"Soir" };
    const off = d => E.find(e => e.d === d && e.off && e.de < "12:00" && e.a > "13:00");
    const cel = (d, r) => E.filter(e => e.d === d && (e.off && off(d) === e ? r === "am" : plage(e) === r)).sort((a, b) => a.de.localeCompare(b.de));
    const B = {}; let hT = 0; const hR = R.map(r => { let m = r === "soir" ? 36 : 70; J.forEach(d => { const L = cel(d, r).map(e => bloc(e, cw - 8, false, true)); B[d + r] = L; m = Math.max(m, L.reduce((a, b) => a + b.h + 4, 4)); }); hT += m; return m; });
    const dispo = top - hh - 34, s = hT > dispo ? dispo / hT : 1;   /* trop de contenu : la grille est réduite d'un bloc (vectoriel) */
    if (hT < dispo) { const pd = R.map(r => r === "soir" ? 0.6 : 1), tot = pd.reduce((a, b) => a + b, 0), ex = dispo - hT; R.forEach((r, k) => hR[k] += ex * pd[k] / tot); }   /* 17 déc. : la grille remplit la page */
    entete(P, o.titre, o.sous);
    P.rect(MG, top - hh, W - 2 * MG, hh, FOND_T);
    J.forEach((d, i) => { const x = dt(d), t = JL[i] + " " + x.getDate() + " " + MC[x.getMonth()]; P.txt(MG + cl + i * cw + (cw - larg(t, true, 9.5)) / 2, top - 14, t, { gras:true, t:9.5 }); });
    P.c.push("q " + n2(s) + " 0 0 " + n2(s) + " " + n2(MG * (1 - s)) + " " + n2((top - hh) * (1 - s)) + " cm");
    let y = top - hh;
    R.forEach((r, k) => { const h = hR[k]; P.txt(MG + 6, y - h / 2 - 3, NOM[r], { gras:true, t:9, col:GRIS });
      J.forEach((d, i) => { const x0 = MG + cl + i * cw; if (off(d) && r !== "soir") P.rect(x0, y - h, cw, h, "0.965 0.965 0.97");
        const C = cel(d, r), Bs = B[d + r], reste = C.length ? Math.max(0, h - 4 - Bs.reduce((a, b) => a + b.h + 4, 0)) / C.length : 0;   /* 17 déc. : les cours remplissent leur case */
        let yy = y - 4; C.forEach((e, j) => { const b = Object.assign({}, Bs[j], { h:Bs[j].h + reste }); dessinerBloc(P, e, x0 + 4, yy, cw - 8, b); yy -= b.h + 4; }); });
      P.ligne(MG, y - h, W - MG, y - h, LIGNE); y -= h; });
    for (let i = 0; i <= 5; i++) P.ligne(MG + cl + i * cw, top, MG + cl + i * cw, y, LIGNE);
    P.ligne(MG, top, W - MG, top, LIGNE); P.ligne(MG, top, MG, y, LIGNE); P.ligne(MG, top - hh, W - MG, top - hh, LIGNE);
    P.c.push("Q"); return P; }

  function pageMois(o){
    const P = Page(), m0 = dt(o.debut), M = m0.getMonth(), fin = new Date(m0.getFullYear(), M + 1, 0, 12), top = HT - MG - 44, hh = 18, cw = (W - 2 * MG) / 5;
    const S = []; for (let w = lundi(new Date(m0.getFullYear(), M, 1, 12)); w <= fin; w = plus(w, 7)) S.push(w);
    const ch = (top - hh - 34) / S.length;
    entete(P, o.titre, o.sous);
    P.rect(MG, top - hh, W - 2 * MG, hh, FOND_T); JL.forEach((j, i) => P.txt(MG + i * cw + (cw - larg(j, true, 9.5)) / 2, top - 13, j, { gras:true, t:9.5 }));
    S.forEach((w, k) => { const y = top - hh - k * ch;
      for (let i = 0; i < 5; i++){ const d = iso(plus(w, i)), x0 = MG + i * cw, hors = plus(w, i).getMonth() !== M;
        if (hors){ P.rect(x0, y - ch, cw, ch, "0.965 0.965 0.97"); P.txt(x0 + 4, y - 10, String(plus(w, i).getDate()), { t:8, col:"0.65 0.65 0.68" }); continue; }
        P.txt(x0 + 4, y - 10, String(plus(w, i).getDate()), { gras:true, t:8.5 });
        const L = o.E.filter(e => e.d === d).sort((a, b) => a.de.localeCompare(b.de)); let yy = y - 14, n = 0;
        for (const e of L){ const b = bloc(e, cw - 8, true); if (yy - b.h < y - ch + 9){ P.txt(x0 + 6, y - ch + 4, "+ " + (L.length - n) + " autre" + (L.length - n > 1 ? "s" : ""), { t:6.8, col:GRIS }); break; }
          dessinerBloc(P, e, x0 + 4, yy, cw - 8, b); yy -= b.h + 2; n++; } }
      P.ligne(MG, y - ch, W - MG, y - ch, LIGNE); });
    for (let i = 0; i <= 5; i++) P.ligne(MG + i * cw, top, MG + i * cw, top - hh - S.length * ch, LIGNE);
    P.ligne(MG, top, W - MG, top, LIGNE); P.ligne(MG, top - hh, W - MG, top - hh, LIGNE);
    return P; }

  /* ---------- assemblage du fichier ---------- */
  function faire(o){
    const pages = [o.mois ? pageMois(o) : pageSemaine(o)];
    pages.forEach((P, i) => pied(P, i + 1, pages.length));
    const obj = [], add = s => { obj.push(s); return obj.length; };
    add("<< /Type /Catalog /Pages 2 0 R >>"); add(null);
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"), f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = pages.map(P => { const flux = P.c.join("\n"), c = add("<< /Length " + flux.length + " >>\nstream\n" + flux + "\nendstream");
      return add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + HT + "] /Resources << /Font << /F1 " + f1 + " 0 R /F2 " + f2 + " 0 R >> >> /Contents " + c + " 0 R >>"); });
    obj[1] = "<< /Type /Pages /Kids [" + kids.map(k => k + " 0 R").join(" ") + "] /Count " + kids.length + " >>";
    const info = add("<< /Title " + lit(o.titre || "Horaire") + " /Producer (Metier+) /CreationDate (D:" + new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14) + ") >>");
    let s = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"; const off = [];
    obj.forEach((x, i) => { off.push(s.length); s += (i + 1) + " 0 obj\n" + x + "\nendobj\n"; });
    const xr = s.length; s += "xref\n0 " + (obj.length + 1) + "\n0000000000 65535 f \n" + off.map(v => String(v).padStart(10, "0") + " 00000 n \n").join("");
    s += "trailer\n<< /Size " + (obj.length + 1) + " /Root 1 0 R /Info " + info + " 0 R >>\nstartxref\n" + xr + "\n%%EOF\n";
    const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }

  const slug = t => String(t || "horaire").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "horaire";
  const nomFichier = (base, d) => "horaire-" + slug(base) + "-" + (d || iso(new Date())) + ".pdf";
  /* cellulaire / iPad : feuille de partage (Messages, Courriel, AirDrop…); ordinateur (ou partage impossible) : téléchargement */
  async function envoyer(u8, nom, titre){
    const f = typeof File === "function" ? new File([u8], nom, { type:"application/pdf" }) : null, tactile = matchMedia("(pointer:coarse)").matches || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|Mobile/.test(navigator.userAgent)) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));   /* iPadOS se présente comme un Mac */
    if (f && tactile && navigator.canShare && navigator.share){ try { if (navigator.canShare({ files:[f] })){ await navigator.share({ files:[f], title:titre || "Horaire" }); return "partage"; } }
      catch(e){ if (e && e.name === "AbortError") return "annule"; } }
    const url = URL.createObjectURL(new Blob([u8], { type:"application/pdf" })), a = document.createElement("a");
    a.href = url; a.download = nom; a.style.display = "none"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000); return "telecharge"; }
  return { faire, envoyer, nomFichier, _ansi:ansi };
})();
