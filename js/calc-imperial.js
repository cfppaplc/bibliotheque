/* © 2026 Jérémy Raymond. Métier+ — moteur de la calculatrice impériale (2 déc. 2026), partagé : calculatrice du tableau blanc (js/tableau-simple.js).
   Même règles que calculatrice.html : 5' 3 1/2" + 2' 9 3/4" = 8' 1 1/4"; un nombre sans unité = des pouces; après × ou ÷, un multiplicateur. */
(function(){
  function nombre(t){ t = t.trim(); if (!t) return 0; let m;
    if ((m = /^(\d+(?:\.\d+)?)\s+(\d+)\/(\d+)$/.exec(t))) { if (+m[3] === 0) throw "Fraction sur zéro"; return +m[1] + m[2] / m[3]; }
    if ((m = /^(\d+)\/(\d+)$/.exec(t))) { if (+m[2] === 0) throw "Fraction sur zéro"; return m[1] / m[2]; }
    if (/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return +t; throw "Mesure illisible"; }
  function terme(t){ t = t.trim(); if (!t) throw "Il manque un nombre";
    let m = /^(.*?)\s*mm$/.exec(t); if (m) return { v:nombre(m[1]) / 25.4, l:true };
    let pi = 0, po = t, l = false; const i = t.indexOf("'");
    if (i >= 0) { pi = nombre(t.slice(0, i)); po = t.slice(i + 1); l = true; }
    po = po.trim(); if (po.endsWith('"')) { po = po.slice(0, -1); l = true; }
    if (po.includes("'") || po.includes('"')) throw "Unités mal placées";
    return { v:pi * 12 + nombre(po), l, nu:!l }; }
  function calculer(s){
    const M = s.split(/\s*([+−×÷])\s*/).filter(x => x !== ""); if (!M.length) return null;
    if (/[+−×÷]/.test(M[0])) M.unshift("0"); if (/[+−×÷]/.test(M[M.length - 1])) M.pop();
    const T = [terme(M[0])], O = [];
    for (let i = 1; i < M.length; i += 2) { const op = M[i], b = terme(M[i + 1] || "");
      if (op === "×" || op === "÷") { const a = T.pop();
        if (op === "×") { if (a.l && b.l) throw "Longueur × longueur"; T.push({ v:a.v * b.v, l:a.l || b.l }); }
        else { if (b.v === 0) throw "Division par zéro"; T.push(a.l && b.l ? { v:a.v / b.v, l:false, combien:true } : { v:a.v / b.v, l:a.l }); } }
      else { O.push(op); T.push(b); } }
    let r = T[0]; for (let i = 0; i < O.length; i++) { const b = T[i + 1]; if (r.combien || b.combien) throw "Mélange de longueurs et de nombres";
      r = { v:O[i] === "+" ? r.v + b.v : r.v - b.v, l:r.l || b.l || r.nu || b.nu }; }
    if (T.length === 1 && T[0].nu) r.l = true; return r; }
  const pgcd = (a, b) => b ? pgcd(b, a % b) : a;
  function imperial(po, P){ P = P || 16; const neg = po < 0; let n = Math.round(Math.abs(po) * P); const pi = Math.floor(n / (12 * P)); n -= pi * 12 * P;
    const e = Math.floor(n / P), f = n % P, g = f ? pgcd(f, P) : 1, fr = f ? (f / g) + "/" + (P / g) : "", pouces = e || !f ? String(e) + (fr ? " " + fr : "") : fr;
    return (neg ? "−" : "") + (pi ? pi + "' " : "") + (pi && !e && !f ? "0\"" : pouces + '"'); }
  const nb = (x, d) => (Math.round(x * 10 ** d) / 10 ** d).toLocaleString("fr-CA", { maximumFractionDigits:d });
  /* 4 déc. (Jeremy : « la calculatrice impériale ne devrait pas laisser les utilisateurs se tromper avec une unité mal placée ») :
     une touche qui donnerait une mesure illisible est refusée, avec la raison (ex. 5" 3' : les pieds avant les pouces). */
  function refus(s, k, fini){
    if (fini && /^[\d.]$|^\d+\/\d+$/.test(k)) return "";   /* nouvelle mesure */
    const t = s.split(/\s*[+−×÷]\s*/).pop(), po = t.includes("'") ? t.slice(t.indexOf("'") + 1).trim() : t.trim();
    const unite = /^['"]$|^mm$/.test(k), chiffre = /^[\d.]$|^\d+\/\d+$|^\/$|^ $/.test(k);
    if (!unite && !chiffre) return "";
    if (/mm$/.test(t)) return "Mesure en mm terminée : choisis une opération";
    if (/"$/.test(t)) return "Les pouces (\") ferment la mesure : choisis une opération";
    if (k === "'") { if (t.includes("'")) return "Les pieds (') sont déjà là"; if (!/\d$/.test(t)) return "Tape un nombre avant les pieds";
      if (/[ \/]/.test(t)) return "Les pieds (') vont avant les pouces et la fraction"; return ""; }
    if (k === '"') { if (!/\d$/.test(t)) return "Tape un nombre avant les pouces"; return ""; }
    if (k === "mm") { if (!/\d$/.test(t)) return "Tape un nombre avant mm"; if (/['"]/.test(t)) return "Pas de mm dans une mesure en pieds et pouces"; return ""; }
    if (/^\d+\/\d+$/.test(k)) { if (po.includes("/")) return "Une seule fraction par mesure"; if (po.includes(".")) return "Fraction ou décimale, pas les deux"; return ""; }
    if (k === ".") { const n = po.split(" ").pop(); if (n.includes(".") || po.includes("/")) return "Une seule virgule par nombre"; return ""; }
    if (k === " " && /\s/.test(po)) return "";
    return ""; }
  /* 4 déc. (Jeremy : « ça devrait guider facilement vers la bonne saisie ») : la prochaine étape, en une phrase */
  function guide(s, fini){
    if (fini) return "Choisis une opération pour continuer, ou tape une nouvelle mesure";
    const m = /([+−×÷])\s*$/.exec(s); if (!s.trim()) return "Tape une mesure : les pieds puis ', les pouces puis \"";
    if (m) return m[1] === "×" || m[1] === "÷" ? "Tape un nombre (fois combien) ou une longueur" : "Tape la mesure suivante : pieds ', puis pouces \"";
    const t = s.split(/\s*[+−×÷]\s*/).pop();
    if (/mm$|"$/.test(t)) return "Mesure complète : choisis + − × ÷ ou =";
    if (/\/$/.test(t)) return "Tape le bas de la fraction (ex. 16)";
    if (/ $/.test(t)) return "Choisis une fraction (½, ¼, ⅛…)";
    if (/'$/.test(t)) return "Tape les pouces, ou choisis une opération";
    if (t.includes("'")) return /\//.test(t.slice(t.indexOf("'"))) ? "Ajoute \" pour finir les pouces" : "Ajoute une fraction ou \" pour finir les pouces";
    if (/\//.test(t)) return "Ajoute \" (pouces), ou choisis une opération";
    return "Ajoute ' (pieds), \" (pouces), une fraction ou mm"; }
  /* une touche : st = { s, fini, dern } (modifié; st.refus = raison si la touche est refusée) */
  function touche(st, k){
    st.refus = ""; { const r = refus(st.s, k, st.fini); if (r) { st.refus = r; return; } }
    if (st.fini && /^[\d.]$|^\d+\/\d+$/.test(k)) st.s = ""; st.fini = false;
    if (k === "C") st.s = "";
    else if (k === "⌫") st.s = st.s.replace(/\s*[+−×÷]\s*$|mm$|.$/u, "");
    else if (k === "=") { let r; try { r = calculer(st.s); } catch(e){ return; } if (!r) return; st.hist = st.s + " ="; st.s = r.l ? imperial(r.v) : nb(r.v, 4).replace(/\s/g, "").replace(",", "."); st.fini = true; st.dern = r; }
    else if (/^[+−×÷]$/.test(k)) { st.s = st.s.replace(/\s*[+−×÷]\s*$/, ""); if (!st.s && k !== "−") st.s = st.dern ? imperial(st.dern.v) : "0"; st.s += " " + k + " "; }
    else if (/^\d+\/\d+$/.test(k)) { if (/[\d']$/.test(st.s)) st.s += " "; st.s += k; }
    else if (k === "/") { if (/\d$/.test(st.s)) st.s += "/"; }
    else if (k === " ") { if (/\d$/.test(st.s)) st.s += " "; }
    else if (k === "'" || k === '"') { if (/\d$/.test(st.s)) st.s += k; }
    else { if (/^\d$/.test(k) && /'$/.test(st.s)) st.s += " "; st.s += k; } }
  window.mpCalcImp = { calculer, imperial, nb, touche, refus, guide };
})();
