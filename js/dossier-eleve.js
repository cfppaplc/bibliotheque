/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — dossier-eleve.js (29 nov.)
   Jeremy : « Le dossier des élèves plus sous forme de tableau de bord. On doit pouvoir imprimer un rapport de ses absences
   et de ses actes de contrevenance signalés par le magasinier. »
   Fiche de l'élève de la Gestion d'atelier (outils-atelier.html, fiche()) en tableau de bord : tuiles de chiffres, petits graphiques,
   frise récente, filtres de période (Cette session / 30 jours / Tout) et « Imprimer le rapport » (feuille @media print de
   css/dossier-eleve.css, papier Lettre). Mêmes données et mêmes droits que l'ancienne fiche :
   - absences vues de l'élève (absence_prof_eleve, 2 ans depuis le 4 déc.), déchiffrées sur cet appareil avec la clé du compte de l'enseignant;
   - commandes au magasin (panier_eleve) et avis du magasinier (panier_dossier_avis, sinon panier_eleve_avis).
   Loi 25 : rien de nouveau n'est recueilli ni envoyé; le prénom est celui du dossier de l'enseignant; le rapport est imprimé
   sur l'appareil (aucune génération sur un serveur). */
(function(){
  "use strict";
  const SB = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const G = { absence:"Absence", retard:"Retard", depart:"Départ hâtif" };
  const M = [null, "Non motivée", "Motivée selon le règlement", "Non motivée", "Motivée selon le règlement", "Motivée selon le règlement", "Non motivée", "Motivée selon le règlement", "Non motivée", "Non motivée", "Non motivée"];
  const RG = [null, "Ne connaissait pas le nom exact du raccord", "Sans carte étudiante", "Consignes d'accès non respectées", "Matériel rendu sale", "Sans feuille de l'enseignant", "Bris ou usage personnel"];
  /* 29 nov. : manquements santé-sécurité signalés par un enseignant (Portail, outils/sst.sql; même liste que SST_L de magasin.html) */
  const SST = [null, "Lunettes de sécurité", "Bottes de sécurité", "Protection auditive", "Gants", "Cheveux attachés / bijoux", "Ménage du poste", "Usage dangereux d'un outil", "Soudage / brasage : protection inadéquate", "Autre", "Utilisation du cellulaire"];
  const PER = [["session", "Cette session"], ["30", "30 jours"], ["tout", "Tout"]];
  const sorte = m => m === 7 ? "mo" : /non motivée/.test(M[m] || "") ? "nm" : "au";   /* motivée, non motivée, autre (anciens motifs) */
  const jour = d => new Date(String(d).slice(0, 10) + "T12:00:00");
  const fJ = (d, an) => jour(d).toLocaleDateString("fr-CA", Object.assign({ weekday:"short", day:"numeric", month:"short" }, an ? { year:"numeric" } : {}));
  const fT = (t, an) => new Date(t).toLocaleDateString("fr-CA", Object.assign({ day:"numeric", month:"short" }, an ? { year:"numeric" } : {}));
  const fH = t => new Date(t).toLocaleTimeString("fr-CA", { hour:"2-digit", minute:"2-digit" }).replace(/(\d+)\D+(\d+).*/, "$1 h $2");
  const pl = (n, s, p) => n + " " + (n > 1 ? p || s + "s" : s);

  /* début de la session du DEP en cours (même règle que js/session-dep.js : le code du groupe donne l'année et le mois du début) */
  function debutSession(g, now){
    now = now || new Date(); const m = String(g || "").match(/^(\d{2})(\d{2})/);
    if (m && +m[2] >= 1 && +m[2] <= 12){ const d0 = new Date(2000 + +m[1], +m[2] - 1, 1), x = (now.getFullYear() - d0.getFullYear()) * 12 + now.getMonth() - d0.getMonth();
      return x < 0 ? d0 : new Date(d0.getFullYear(), d0.getMonth() + Math.floor(x / 6) * 6, 1); }
    const mo = now.getMonth(); return mo >= 7 ? new Date(now.getFullYear(), 7, 1) : mo === 0 ? new Date(now.getFullYear() - 1, 7, 1) : new Date(now.getFullYear(), 1, 1);
  }
  function depuis(per, g){ if (per === "tout") return 0; if (per === "30") return Date.now() - 30 * 864e5; return debutSession(g).getTime(); }
  function libPer(per, g){ if (per === "tout") return "Tout le dossier (DEP)"; if (per === "30") return "30 derniers jours";
    return "Cette session (depuis le " + debutSession(g).toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }).replace(/^1 /, "1er ") + ")"; }

  /* ---------- données (lues comme avant; rien de nouveau) ---------- */
  function jeton(){ let ens = "", j = ""; try { ens = localStorage.getItem("dernierId") || ""; j = JSON.parse(localStorage.getItem("magJeton|" + ens) || '""'); } catch(x){} return { ens, j }; }
  const rpc = (f, b) => fetch(SB + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(b) });
  async function absences(c, ens, j){
    let A = []; try { const r = await rpc("absence_prof_eleve", { p_ens:ens, p_jeton:j, p_code:String(c) }); if (!r.ok) return null; A = await r.json(); } catch(x){ return null; }
    if (!Array.isArray(A)) return [];
    if (A.some(a => a.data)){
      let priv = null; try { await new Promise((ok, ko) => { if (window.COFFRE) return ok(); const sc = document.createElement("script"); sc.src = "coffre.js?v=287"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); }); const s = await COFFRE.session(); priv = s && s.priv; } catch(x){}
      const S = crypto.subtle, u8 = t => Uint8Array.from(atob(t), ch => ch.charCodeAt(0));
      const ouvrir = async env => { const u = u8(String(env).slice(1));
        if (env[0] === "E") { const bits = await S.deriveBits({ name:"ECDH", public:await S.importKey("raw", u.subarray(0, 65), { name:"ECDH", namedCurve:"P-256" }, false, []) }, priv, 256);
          const k = await S.importKey("raw", await S.digest("SHA-256", bits), "AES-GCM", false, ["decrypt"]); return new TextDecoder().decode(await S.decrypt({ name:"AES-GCM", iv:u.subarray(65, 77) }, k, u.subarray(77))); }
        return new TextDecoder().decode(await S.decrypt({ name:"RSA-OAEP" }, priv, u)); };
      for (const a of A) { if (!a.data) continue; try { const o = JSON.parse(await ouvrir(a.data)); Object.assign(a, { genre:o.g, motif:o.m, part:o.p, heure:o.h }); } catch(x){ a.illisible = true; } }
    }
    return A.map(a => Object.assign(a, { motif:+a.motif || 0, quand:jour(a.du).getTime() }));
  }
  async function commandes(c, ens, j){ try { const r = await rpc("panier_eleve", { p_ens:ens, p_jeton:j, p_code:String(c) }); if (!r.ok) return null; const P = await r.json(); return Array.isArray(P) ? P : []; } catch(x){ return null; } }
  /* 29 nov. : signalements santé-sécurité (sst_dossier); fonction absente (SQL pas encore exécuté) ou erreur → liste vide, sans message */
  async function sst(c, ens, j){ let A = []; try { const r = await rpc("sst_dossier", { p_ens:ens, p_jeton:j, p_code:String(c) }); if (!r.ok) return []; A = await r.json(); } catch(x){ return []; }
    if (!Array.isArray(A)) return [];
    /* 3 déc. : manquement et note chiffrés pour chaque enseignant (outils/sst-chiffre.sql) : ouverts ici avec la clé du compte */
    if (A.some(a => a.data)) { const ouv = await ouvreur(); for (const a of A) { if (!a.data) continue; try { const o = JSON.parse(await ouv(a.data)); a.regle = +o.r || 9; a.note = o.n || ""; if (/^\d{4}-\d\d-\d\d$/.test(o.d || "") && o.d + "T12:00:00" < a.t) a.t = new Date(o.d + "T12:00:00").toISOString();   /* 24 déc. : signalement fait pour une date passée */ } catch(x){ a.regle = 9; a.note = "(illisible sur cet appareil)"; } } }
    return A; }
  async function ouvreur(){ let priv = null; try { await new Promise((ok, ko) => { if (window.COFFRE) return ok(); const sc = document.createElement("script"); sc.src = "coffre.js?v=287"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); }); const s = await COFFRE.session(); priv = s && s.priv; } catch(x){}
    const S = crypto.subtle, u8 = t => Uint8Array.from(atob(t), ch => ch.charCodeAt(0));
    return async env => { const u = u8(String(env).slice(1));
      if (env[0] === "E") { const bits = await S.deriveBits({ name:"ECDH", public:await S.importKey("raw", u.subarray(0, 65), { name:"ECDH", namedCurve:"P-256" }, false, []) }, priv, 256);
        const k = await S.importKey("raw", await S.digest("SHA-256", bits), "AES-GCM", false, ["decrypt"]); return new TextDecoder().decode(await S.decrypt({ name:"AES-GCM", iv:u.subarray(65, 77) }, k, u.subarray(77))); }
      return new TextDecoder().decode(await S.decrypt({ name:"RSA-OAEP" }, priv, u)); }; }
  /* prénom de l'enseignant qui signale (jamais son nom complet dans le rapport) : copie de comptes.json de cet appareil, sinon l'identifiant */
  let NOMS = null;
  function prenomEns(id){ if (!NOMS){ NOMS = {}; try { NOMS = (JSON.parse(localStorage.getItem("accesCopie") || "null") || {}).comptes || {}; } catch(x){} }
    const n = (NOMS[id] && NOMS[id].nom) || String(id || "").split(".")[0]; const p = String(n).trim().split(/\s+/)[0] || "—"; return p.charAt(0).toUpperCase() + p.slice(1); }
  async function avis(c, ens, j){
    const b = { p_ens:ens, p_jeton:j, p_code:String(c) };
    try { let r = await rpc("panier_dossier_avis", b); if (!r.ok) r = await rpc("panier_eleve_avis", b); if (!r.ok) return null; const A = await r.json(); return Array.isArray(A) ? A : []; } catch(x){ return null; }
  }

  /* ---------- tableau de bord ---------- */
  const ICO = {
    mod:'<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="M13.5 6.5l4 4"/>',
    qr:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2M20 14v6h-4M14 18v2"/>',
    msg:'<path d="M4 5h16v11H8l-4 4V5Z"/><path d="M8 9h8M8 12h5"/>',
    rdv:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v4M10 15h4"/>',
    livre:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
    cle:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    sst:'<path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z"/><path d="M12 8v5M12 16h.01"/>',
    abs:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9.5 14.5l5 4M14.5 14.5l-5 4"/>',
    avis:'<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    cmd:'<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    fo:'<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M7 10.8V16c0 1.3 2.2 3 5 3s5-1.7 5-3v-5.2"/>',
    imp:'<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>' };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
  const barre = S => { const t = S.reduce((s, x) => s + x[0], 0);
    return `<div class="de-bar" aria-hidden="true">${t ? S.filter(x => x[0]).map(x => `<i class="${x[1]}" style="flex:${x[0]}"></i>`).join("") : `<i class="vide" style="flex:1"></i>`}</div>`; };

  let PERIODE = "session";
  try { const p = localStorage.getItem("dossierPeriode"); if (PER.some(x => x[0] === p)) PERIODE = p; } catch(x){}

  /* o = { e, dep, adm, formations:{fait, total, demo, html}, equipe, coffres, histo:[[t, texte]], modifier(), imprimerTout() } */
  /* 5 déc. (Jeremy : « dans les dossiers élève, à l'ordi comme au cellulaire, on devrait voir la couronne de l'élève du mois »; « dans Signaler aussi ») :
     même empreinte que Administration → Élève du mois (or.e[groupe] de reglages.json, mois courant) : SHA-256 « metier+|or|mois|carte|code|clé ». */
  let OR_R = null;
  window.mpOrDuMois = async (g, c, k) => { if (!g || !c || !k) return false;
    try { if (!OR_R) OR_R = fetch("reglages.json", { cache:"no-cache" }).then(r => r.json()).catch(() => ({}));
      const R = (typeof REGLAGES !== "undefined" && REGLAGES && REGLAGES.or) ? REGLAGES : await OR_R, d = new Date(), mois = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      if (!R || !R.or || R.or.mois !== mois || !R.or.e) return false;
      const n = x => String(x).replace(/[^A-Za-z0-9]/g, "").toUpperCase(), hp = x => { const m = n(x).match(/(\d{4}PLC)/); return m ? m[1] : n(x); };   /* 2608PLCA1 (registre) = 2608PLC1 (horaire) */
      const cles = Object.keys(R.or.e).filter(x => n(x) === n(g)).concat(Object.keys(R.or.e).filter(x => n(x) !== n(g) && hp(x) === hp(g))); if (!cles.length) return false;
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|or|" + mois + "|carte|" + c + "|" + k));
      const hx = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); return cles.some(k => R.or.e[k] === hx); } catch(e){ return false; } };
  window.mpCouronne = '<svg class="mp-cour" viewBox="0 0 24 24" aria-label="Élève du mois" role="img"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#E0B04A" stroke="#9a7416" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="5" r="1.6" fill="#fff3c4"/></svg>';
  function ouvrir(dlg, o){
    const e = o.e, ini = (e.p || "?").split(/\s+/).map(m => m[0]).join("").slice(0, 2).toUpperCase();
    const st = { abs:undefined, cmd:undefined, avis:undefined, sst:undefined, inclA:true, inclV:true, inclS:true };
    dlg.classList.add("de");
    mpOrDuMois(e.g, e.c, e.k).then(v => { if (!v) return; const av = dlg.querySelector(".de-t .fi-av"), h = dlg.querySelector(".de-qui h3"); if (av) av.classList.add("or"); if (h && !h.querySelector(".mp-cour")) h.insertAdjacentHTML("beforeend", " " + mpCouronne + '<span class="de-or">Élève du mois</span>'); });
    dlg.innerHTML = `<div class="fi-t de-t"><div class="fi-av">${esc(ini)}</div><div class="de-qui"><h3>${esc(e.p)}</h3><small>${[e.g ? "Groupe " + esc(e.g) : "", o.dep ? "DEP " + o.dep : "", e.c ? "code " + esc(e.c) : ""].filter(Boolean).join(" · ")}</small></div>
      <div class="de-act">${o.adm ? `<button data-mod class="de-bt">${svg("mod")}<span>Modifier</span></button>` : ""}${e.c && e.k ? `<button data-qr class="de-bt" aria-expanded="false">${svg("qr")}<span>Code QR</span></button>` : ""}<button data-rap class="de-bt" aria-expanded="false">${svg("imp")}<span>Imprimer</span></button><button data-x class="de-x" aria-label="Fermer">✕</button></div></div>
      <div class="fi-b de-b">
        <div class="de-qr" hidden></div>

        <div class="de-imp" hidden><div class="de-imp-i"><b>Rapport de l'élève</b><span class="de-imp-p"></span>
          <label><input type="checkbox" data-incl="a" checked> Absences</label><label><input type="checkbox" data-incl="v" checked> Avis du magasinier</label><label><input type="checkbox" data-incl="s" checked> Santé-sécurité</label>
          <button data-go class="de-bt plein">${svg("imp")}<span>Imprimer</span></button></div><small>Le rapport est préparé sur cet appareil : rien n'est envoyé.</small></div>
        <div class="de-bar-per"><div class="de-per" role="group" aria-label="Période">${PER.map(([k, t]) => `<button data-per="${k}" aria-pressed="${k === PERIODE}" class="${k === PERIODE ? "on" : ""}">${t}</button>`).join("")}</div><span class="de-perl"></span></div>
        <div class="de-tuiles">
          <div class="de-tu" data-tu="abs" style="--i:0"><div class="de-tu-h">${svg("abs")}<small>Absences</small></div><b data-n>–</b><span data-s>Chargement…</span><div data-g></div></div>
          <div class="de-tu" data-tu="avis" style="--i:1"><div class="de-tu-h">${svg("avis")}<small>Avis du magasinier</small></div><b data-n>–</b><span data-s>Chargement…</span><div data-g></div></div>
          <div class="de-tu" data-tu="sst" style="--i:2"><div class="de-tu-h">${svg("sst")}<small>Santé-sécurité</small></div><b data-n>–</b><span data-s>Chargement…</span><div data-g></div></div>
          <div class="de-tu" data-tu="cmd" style="--i:2"><div class="de-tu-h">${svg("cmd")}<small>Commandes au magasin</small></div><b data-n>–</b><span data-s>Chargement…</span><div data-g></div></div>
          <div class="de-tu" data-tu="fo" style="--i:3"><div class="de-tu-h">${svg("fo")}<small>Formations</small></div><b><span data-n>${o.formations.fait}</span><em> / ${o.formations.total}</em></b><span>${o.formations.demo ? pl(o.formations.demo, "démonstration") + " à faire" : o.formations.total - o.formations.fait ? pl(o.formations.total - o.formations.fait, "formation") + " à signer" : "Toutes signées"}</span>${barre([[o.formations.fait, "ok"], [o.formations.total - o.formations.fait, "vide"]])}</div>
        </div>
        <div class="de-grille">
          <section class="de-c de-c-acces" data-slot="acces" hidden style="--i:4"></section>
          <section class="de-c de-c-frise" style="--i:4"><h4>Récemment <small>absences, avis et santé-sécurité</small></h4><ol class="de-frise"><li class="de-vide">Chargement…</li></ol></section>
          <section class="de-c" style="--i:5"><h4>Motifs d'absence</h4><div class="de-motifs"><p class="de-vide">Chargement…</p></div></section>
          <section class="de-c" style="--i:6"><h4>Équipe et coffre${o.coffresN > 1 ? "s" : ""}</h4><div class="fi-l">${o.equipe}</div>${o.coffres ? `<div class="fi-l">${o.coffres}</div>` : ""}${o.adm ? `<p class="fi-note">Pour changer l'équipe ou le coffre : « Placer les équipes » (réglages du groupe).</p>` : ""}</section>
          <section class="de-c" style="--i:8"><h4>Absences signalées</h4><div class="fi-l" data-l="abs"><div><span class="s">…</span>Chargement…</div></div></section>
          <section class="de-c" style="--i:9"><h4>Avis du magasinier <small>règlement, 1 an</small></h4><div class="fi-l" data-l="avis"><div><span class="s">…</span>Chargement…</div></div></section>
          <section class="de-c" style="--i:10"><h4>Commandes au magasin</h4><div class="fi-l" data-l="cmd"><div><span class="s">…</span>Chargement…</div></div></section>
          <section class="de-c" style="--i:11"><h4>Formations · ${o.formations.fait} sur ${o.formations.total}</h4><div class="fi-l">${o.formations.html || `<div><span class="s">–</span>Aucune formation encore</div>`}</div></section>
          <section class="de-c" style="--i:12"><h4>Historique <button class="de-lien" data-imp>Imprimer tout</button></h4><div class="fi-l">${o.histo.slice(0, 10).map(([t, x]) => `<div>${esc(x)}<small>${esc(fT(t))}</small></div>`).join("") || `<div>Rien encore</div>`}</div></section>
          ${o.vider && e.c ? `<section class="de-c de-c-gest" style="--i:13"><h4>Gestion du dossier</h4><div class="de-gest"><button data-vid class="de-lien rouge" aria-expanded="false">Effacer des données (essais, erreurs)</button></div>
<div class="de-vid" hidden><b>Effacer des données de ${esc(e.p)}</b><small>Par exemple les essais. C'est effacé pour de bon, sur le serveur.</small>
          <div class="de-vid-l">${[["a", "Absences signalées"], ["c", "Commandes au magasin"], ["v", "Avis du magasinier"], ["s", "Santé-sécurité"]].map(([k, t]) => `<label><input type="checkbox" value="${k}" checked> ${t}</label>`).join("")}</div>
          <div class="de-vid-b"><button class="de-bt" data-vok><span>Effacer</span></button><button class="de-lien" data-vx>Annuler</button></div><p class="de-vid-e"></p></div></section>` : ""}
        </div>
      </div>`;
    const $ = s => dlg.querySelector(s), $$ = s => [...dlg.querySelectorAll(s)];
    $("[data-x]").onclick = () => dlg.close();
    if ($("[data-mod]")) $("[data-mod]").onclick = () => o.modifier();
    /* 30 nov. (Jeremy : « sur le dossier de l'élève, supprimer toutes les infos présentes; plusieurs ont servi de test ») :
       administrateur seulement (o.vider), choix des sortes, confirmation; outils/dossier-vider.sql (dossier_vider, admin_ok) */
    /* 30 nov. (Jeremy : « des fois on veut juste en supprimer une ») : ✕ sur chaque donnée (frise, commandes) → dossier_effacer */
    if (o.vider) dlg.addEventListener("click", async ev => { const b = ev.target.closest("[data-del]"); if (!b) return; ev.stopPropagation();
      const [so, id] = b.dataset.del.split("|"), nom = { a:"cette absence", v:"cet avis du magasinier", s:"ce signalement santé-sécurité", c:"cette commande" }[so];
      if (!confirm("Effacer " + nom + " de " + e.p + " pour de bon ?")) return; const { ens, j } = jeton(); b.disabled = true;
      try { const r = await rpc("dossier_effacer", { p_admin:ens, p_jeton:j, p_sorte:so, p_id:id }); if (!r.ok || (await r.json()) !== true) throw 0; dlg.close(); if (o.rouvrir) o.rouvrir(); }
      catch(x){ b.disabled = false; alert("Pas effacé : réservé à l'administrateur, serveur pas encore prêt (outils/dossier-vider.sql) ou pas de connexion."); } });
    if ($("[data-vid]")) { const bV = $("[data-vid]"), zv = $(".de-vid");
      bV.onclick = () => { const ouv = zv.hidden; zv.hidden = !ouv; bV.setAttribute("aria-expanded", ouv); };
      $("[data-vx]").onclick = () => { zv.hidden = true; bV.setAttribute("aria-expanded", "false"); };
      $("[data-vok]").onclick = async () => { const Q = $$(".de-vid input:checked").map(x => x.value), er = $(".de-vid-e"); er.textContent = "";
        if (!Q.length) { er.textContent = "Coche au moins une sorte de données."; return; }
        if (!confirm("Effacer pour de bon ces données de " + e.p + " ? On ne pourra pas les récupérer.")) return;
        const { ens, j } = jeton(), b = $("[data-vok]"); b.disabled = true;
        try { const r = await rpc("dossier_vider", { p_admin:ens, p_jeton:j, p_code:String(e.c), p_quoi:Q }); const x = r.ok ? await r.json() : null; if (!x || !x.ok) throw 0;
          dlg.close(); if (o.rouvrir) o.rouvrir(); }
        catch(x){ b.disabled = false; er.textContent = "Pas effacé : réservé à l'administrateur, serveur pas encore prêt (outils/dossier-vider.sql) ou pas de connexion."; } }; }
    $("[data-imp]").onclick = () => o.imprimerTout();
    /* 30 nov. (Jeremy : « sur le dossier de l'élève, je devrais voir son code QR ») : même code que sa carte « Accès étudiant » et que la distribution des cartes */
    { const bQr = $("[data-qr]"), zq = $(".de-qr"); if (bQr) bQr.onclick = async () => {
      const ouvert = zq.hidden; zq.hidden = !ouvert; bQr.setAttribute("aria-expanded", ouvert); if (!ouvert) return;
      if (!window.QRLib) await new Promise(ok => { const sc = document.createElement("script"); sc.src = "js/qrcode.js?v=2"; sc.onload = sc.onerror = ok; document.head.appendChild(sc); });
      try { if (window.QRLib && QRLib.logoPret) await QRLib.logoPret(); } catch(x){}
      const lien = location.origin + location.pathname.replace(/[^/]*$/, "") + "carte.html#c=" + encodeURIComponent("MP-" + e.c + "-" + e.k) + "&g=" + encodeURIComponent(e.g || "") + "&p=" + encodeURIComponent((e.p || "").split(/\s+/)[0]);
      zq.innerHTML = window.QRLib ? '<img src="' + QRLib.url(lien, { logo:true }) + '" alt="Code QR de la carte de ' + esc((e.p || "").split(/\s+/)[0]) + '"><div><b>Accès étudiant</b><span>Numéro d\'élève ' + esc(e.c) + '</span><small>L\'élève le scanne avec « Scanner ma carte » (Mon accès), puis choisit son NIP. Ne le montre qu\'à cet élève.</small></div>' : "<small>Le code QR n'a pas pu se préparer.</small>"; }; }
    const imp = $(".de-imp"), bRap = $("[data-rap]");
    bRap.onclick = () => { const ouvert = imp.hidden; imp.hidden = !ouvert; bRap.setAttribute("aria-expanded", String(ouvert)); if (ouvert){ majImp(); imp.classList.remove("de-in2"); void imp.offsetWidth; imp.classList.add("de-in2"); } };
    $$("[data-incl]").forEach(c => c.onchange = () => { st.inclA = $('[data-incl="a"]').checked; st.inclV = $('[data-incl="v"]').checked; st.inclS = $('[data-incl="s"]').checked; majImp(); });
    const majImp = () => { $(".de-imp-p").textContent = "Période : " + libPer(PERIODE, e.g); $("[data-go]").disabled = !st.inclA && !st.inclV && !st.inclS; };
    $("[data-go]").onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { await pret; imprimer(dlg, o, st); } finally { b.disabled = !st.inclA && !st.inclV && !st.inclS; } };

    /* pastille de la période */
    const per = $(".de-per"), sp = document.createElement("i"); sp.className = "de-sp"; sp.setAttribute("aria-hidden", "true"); per.prepend(sp);
    let premier = true;
    const placer = () => { const b = per.querySelector("button.on"); if (!b || !b.offsetWidth) return;
      if (window.mpPremium && mpPremium.pilule) mpPremium.pilule(sp, b.offsetLeft, b.offsetWidth, premier);
      else { sp.style.width = b.offsetWidth + "px"; sp.style.transform = `translateX(${b.offsetLeft}px)`; }
      premier = false; };
    $$("[data-per]").forEach(b => b.onclick = () => { if (PERIODE === b.dataset.per) return; PERIODE = b.dataset.per; try { localStorage.setItem("dossierPeriode", PERIODE); } catch(x){}
      $$("[data-per]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); placer(); dessiner(true); majImp(); });
    requestAnimationFrame(placer); setTimeout(placer, 350);

    /* chiffres, graphiques, frise et listes selon la période */
    const rouler = (el, v) => { if (!el) return; if (window.mpPremium && mpPremium.rouler && /^\d+$/.test(String(v))) mpPremium.rouler(el, v); else el.textContent = v; };
    const fondu = el => { if (!el) return; el.classList.remove("de-fondu"); void el.offsetWidth; el.classList.add("de-fondu"); };
    function dessiner(change){
      const d0 = depuis(PERIODE, e.g), A = st.abs ? st.abs.filter(a => a.quand >= d0 - 432e5 || jour(a.au).getTime() >= d0) : st.abs, V = st.avis ? st.avis.filter(a => new Date(a.t).getTime() >= d0) : st.avis,
        C = st.cmd ? st.cmd.filter(p => new Date(p.t).getTime() >= d0) : st.cmd, S = st.sst ? st.sst.filter(a => new Date(a.t).getTime() >= d0) : st.sst;
      $(".de-perl").textContent = libPer(PERIODE, e.g).replace(/^Cette session /, "");
      const tu = k => dlg.querySelector(`[data-tu="${k}"]`);
      /* absences */
      if (A !== undefined){ const t = tu("abs");
        if (A === null){ t.querySelector("[data-n]").textContent = "–"; t.querySelector("[data-s]").textContent = st.sansCle ? "Clé du magasin absente sur cet appareil" : "Non disponibles"; t.querySelector("[data-g]").innerHTML = ""; }
        else { const mo = A.filter(a => !a.illisible && sorte(a.motif) === "mo").length, nm = A.filter(a => !a.illisible && sorte(a.motif) === "nm").length, au = A.length - mo - nm;
          rouler(t.querySelector("[data-n]"), A.length); t.querySelector("[data-s]").textContent = A.length ? [pl(mo, "motivée"), pl(nm, "non motivée"), au ? pl(au, "autre") : ""].filter(Boolean).join(" · ") : "Aucune pour cette période";
          t.querySelector("[data-g]").innerHTML = barre([[mo, "ok"], [nm, "acc"], [au, "gris"]]);
          /* motifs regroupés (tels qu'enregistrés; aucun détail de santé n'est demandé à l'élève) */
          const R = {}; A.forEach(a => { const k = a.illisible ? "Détails chiffrés (autre appareil)" : M[a.motif] || "Autre"; R[k] = (R[k] || 0) + 1; });
          const L = Object.entries(R).sort((x, y) => y[1] - x[1]), mx = Math.max(1, ...L.map(x => x[1]));
          const GE = {}; A.forEach(a => { const g = G[a.genre] || "Absence"; GE[g] = (GE[g] || 0) + 1; });
          $(".de-motifs").innerHTML = L.length ? L.map(([k, n]) => `<div class="de-mo"><span>${esc(k)}</span><i><b class="${/^Motivée/.test(k) ? "ok" : /non motivée/.test(k) ? "acc" : "gris"}" style="transform:scaleX(${n / mx})"></b></i><em>${n}</em></div>`).join("")
            + `<p class="de-ge">${Object.entries(GE).map(([g, n]) => pl(n, g.toLowerCase(), g === "Absence" ? "absences" : g === "Retard" ? "retards" : "départs hâtifs")).join(" · ")}</p>` : `<p class="de-vide">Aucune absence pour cette période.</p>`;
          const per = a => a.part === "am" ? " · avant-midi" : a.part === "pm" ? " · après-midi" : "";
          $('[data-l="abs"]').innerHTML = A.length ? A.map(a => `<div><span class="s ${a.statut === "m" ? "ok" : a.statut === "n" ? "r" : a.illisible ? "" : sorte(a.motif) === "mo" ? "ok" : "dm"}">${a.vu ? "✓" : "!"}</span>${a.illisible ? "Absence" : esc(G[a.genre] || "Absence")} · ${esc(a.du === a.au ? fJ(a.du) : fJ(a.du) + " au " + fJ(a.au))}${per(a)}${a.heure ? " · " + esc(a.heure) : ""}<small>${a.illisible ? "détails chiffrés : connecte-toi à Métier+ sur cet appareil" : esc(M[a.motif] || "")}${a.statut ? " · <b>" + ({ m:"Motivée", n:"Non motivée", b:"Billet attendu" })[a.statut] + "</b>" : a.vu ? "" : " · pas encore vue"}</small></div>`).join("")
            : `<div><span class="s">–</span>Aucune absence ${PERIODE === "tout" ? "classée" : "pour cette période"}</div>`; } }
      /* avis du magasinier */
      if (V !== undefined){ const t = tu("avis");
        if (V === null){ t.querySelector("[data-n]").textContent = "–"; t.querySelector("[data-s]").textContent = st.sansCle ? "Clé du magasin absente sur cet appareil" : "Non disponibles"; t.querySelector("[data-g]").innerHTML = ""; $('[data-l="avis"]').innerHTML = `<div><span class="s">–</span>Avis non disponibles</div>`; }
        else { const suivi = V.some(a => typeof a.vu === "boolean"), vus = V.filter(a => a.vu).length;
          rouler(t.querySelector("[data-n]"), V.length); t.querySelector("[data-s]").textContent = !V.length ? "Aucun pour cette période" : suivi ? pl(vus, "vu") + " · " + pl(V.length - vus, "non vu") : pl(V.length, "règle non respectée", "règles non respectées");
          t.querySelector("[data-g]").innerHTML = suivi ? barre([[vus, "ok"], [V.length - vus, "rouge"]]) : barre([[V.length, "rouge"]]);
          $('[data-l="avis"]').innerHTML = V.length ? V.map(a => `<div><span class="s r">!</span>${esc(RG[a.regle] || "Règle du magasin")}<small>${esc(fT(a.t))} · ${esc(fH(a.t))}${a.vu === false ? " · pas encore vu" : ""}</small></div>`).join("") : `<div><span class="s">–</span>Aucun avis pour cette période</div>`; } }
      /* santé-sécurité (29 nov.) */
      if (S !== undefined){ const t = tu("sst");
        if (S === null){ t.querySelector("[data-n]").textContent = "0"; t.querySelector("[data-s]").textContent = st.sansCle ? "Clé du magasin absente sur cet appareil" : "Aucun pour cette période"; t.querySelector("[data-g]").innerHTML = barre([]); }
        else { const R = {}; S.forEach(a => { R[a.regle] = (R[a.regle] || 0) + 1; }); const top = Object.entries(R).sort((x, y) => y[1] - x[1])[0];
          rouler(t.querySelector("[data-n]"), S.length); t.querySelector("[data-s]").textContent = S.length ? "Le plus fréquent : " + (SST[top[0]] || "Autre") : "Aucun pour cette période";
          t.querySelector("[data-g]").innerHTML = barre([[S.length, "rouge"]]); } }
      /* commandes */
      if (C !== undefined){ const t = tu("cmd"), L = $('[data-l="cmd"]');
        if (C === null){ t.querySelector("[data-n]").textContent = "–"; t.querySelector("[data-s]").textContent = st.sansCle ? "Clé du magasin absente sur cet appareil" : "Non disponibles"; t.querySelector("[data-g]").innerHTML = "";
          L.innerHTML = st.sansCle ? `<div><span class="s">–</span>Pour voir ses commandes, active l'approbation du magasin sur cet appareil : <a href="magasin.html?mode=prof" target="_top" style="color:var(--mc-acc,#EB6A22);white-space:nowrap">ouvrir le Portail</a>.</div>` : `<div><span class="s">!</span>Commandes non disponibles</div>`; }
        else { const ok = C.filter(p => p.etat === "approuve" || p.etat === "remis").length, rf = C.filter(p => p.etat === "refuse").length;
          rouler(t.querySelector("[data-n]"), C.length); t.querySelector("[data-s]").textContent = C.length ? "Dernière : " + fT(C[0].t) + (rf ? " · " + pl(rf, "refusée") : "") : "Aucune pour cette période";
          t.querySelector("[data-g]").innerHTML = barre([[ok, "ok"], [C.length - ok - rf, "acc"], [rf, "rouge"]]);
          const ET = { attente:["dm", "◐", "en attente"], approuve:["ok", "✓", "approuvé"], refuse:["r", "✕", "refusé"], remis:["ok", "✓", "remis"] };
          L.innerHTML = C.length ? C.map(p => { const et = ET[p.etat] || ["", "◐", p.etat], n = (p.items || []).reduce((s, i) => s + (+i.q || 1), 0);
            return `<div><span class="s ${et[0]}">${et[1]}</span>${n} article${n > 1 ? "s" : ""} · ${esc(et[2])}${p.motif ? " (" + esc(p.motif) + ")" : ""}${p.note && p.note !== "§or" ? " · " + esc(p.note) : p.note === "§or" ? " · élève du mois" : ""}<small>${esc(fT(p.t))}</small>${o.vider && p.id ? `<button class="de-del" data-del="c|${esc(p.id)}" aria-label="Effacer cette commande">✕</button>` : ""}</div>`
              + `<div class="de-art">${(p.items || []).map(i => (+i.q || 1) + " × " + esc(i.nom)).join(", ")}</div>`; }).join("") : `<div><span class="s">–</span>Aucune commande pour cette période</div>`; } }
      /* frise : absences et avis, du plus récent */
      if (A !== undefined && V !== undefined && S !== undefined){
        const F = [...(A || []).map(a => ({ id:a.id, so:"a", t:a.quand, k:a.illisible ? "au" : sorte(a.motif), titre:(a.illisible ? "Absence" : G[a.genre] || "Absence") + (a.du !== a.au ? " (" + fJ(a.du) + " au " + fJ(a.au) + ")" : a.part === "am" ? " (avant-midi)" : a.part === "pm" ? " (après-midi)" : a.heure ? " (" + a.heure + ")" : ""), sous:a.illisible ? "Détails chiffrés" : M[a.motif] || "" })),
          ...(V || []).map(a => ({ id:a.id, so:"v", t:new Date(a.t).getTime(), k:"avm", titre:"Avis du magasinier", sous:RG[a.regle] || "Règle du magasin" })),
          ...(S || []).map(a => ({ id:a.id, so:"s", t:new Date(a.t).getTime(), k:"ss", titre:"Santé-sécurité", sous:(SST[a.regle] || "Autre") + (a.note ? " · " + a.note : "") + " · " + prenomEns(a.ens) }))].sort((x, y) => y.t - x.t);
        $(".de-frise").innerHTML = F.length ? F.slice(0, 8).map((x, i) => `<li class="${x.k}" style="--j:${i}"><time>${esc(fT(x.t))}</time><b>${esc(x.titre)}</b><small>${esc(x.sous)}</small>${o.vider && x.id ? `<button class="de-del" data-del="${x.so}|${esc(x.id)}" aria-label="Effacer cette donnée">✕</button>` : ""}</li>`).join("")
          + (F.length > 8 ? `<li class="de-plus">et ${F.length - 8} autre${F.length - 8 > 1 ? "s" : ""} plus ancien${F.length - 8 > 1 ? "s" : ""} (listes plus bas)</li>` : "")
          : `<li class="de-vide">${A === null && V === null ? "Absences et avis non disponibles sur cet appareil." : "Rien à signaler pour cette période."}</li>`;
        if (change) fondu($(".de-frise")); }
      if (change) ["[data-l=abs]", "[data-l=avis]", "[data-l=cmd]", ".de-motifs"].forEach(s => fondu($(s.replace(/=(\w+)\]/, '="$1"]'))));
    }
    dessiner(false);

    /* chargement (comme l'ancienne fiche : seulement avec la clé d'approbation du magasin de cet appareil) */
    const { ens, j } = jeton(); st.sansCle = !j;
    const fin = () => { if (dlg.open) dessiner(false); };
    let pret;
    if (!e.c || !j){ st.abs = st.cmd = st.avis = st.sst = null; pret = Promise.resolve(); fin(); }
    else rpc("dossier_consulte", { p_ens:ens, p_jeton:j, p_code:String(e.c) }).catch(() => {});   /* 4 déc. (Loi 25) : journal des consultations (outils/loi25.sql) */
    if (e.c && j) pret = Promise.all([absences(e.c, ens, j).then(x => { st.abs = x; fin(); }), commandes(e.c, ens, j).then(x => { st.cmd = x; fin(); }), avis(e.c, ens, j).then(x => { st.avis = x; fin(); }), sst(e.c, ens, j).then(x => { st.sst = x; fin(); })]);
    pret.then(() => { prechargerLogos(); });
    dlg._dossier = { st, pret, imprimer:() => imprimer(dlg, o, st) };
    /* 3 déc. : Message et Rendez-vous pour tout enseignant (l'administrateur, lui, reçoit aussi la clé, les réponses et la carte perdue : admin-sec-classe.js acces) */
    if (e.c && o.com !== false) { const S = $('[data-slot="acces"]'); if (S) { S.innerHTML = "<h4>Communiquer avec l'élève</h4>" + comHTML(); S.hidden = false; brancherCom(S, e, e.g || ""); } }
    return { acces:$('[data-slot="acces"]') };
  }

  /* ---------- rapport imprimé (papier Lettre, noir sur blanc) ---------- */
  const LOGOS = ["img/metier-plus.svg", "img/pavillon-avenir.png"];
  function prechargerLogos(){ LOGOS.forEach(s => { const i = new Image(); i.src = s; }); }
  function rapportHTML(o, st){
    const e = o.e, d0 = depuis(PERIODE, e.g), now = new Date();
    const A = (st.abs || []).filter(a => a.quand >= d0 - 432e5 || jour(a.au).getTime() >= d0).slice().sort((x, y) => x.quand - y.quand);
    const V = (st.avis || []).filter(a => new Date(a.t).getTime() >= d0).slice().sort((x, y) => new Date(x.t) - new Date(y.t));
    const S = (st.sst || []).filter(a => new Date(a.t).getTime() >= d0).slice().sort((x, y) => new Date(x.t) - new Date(y.t));
    const CM = {}; (st.cmd || []).forEach(p => { if (p.id) CM[p.id] = p; });
    const lPart = a => (a.part === "am" ? "Avant-midi" : a.part === "pm" ? "Après-midi" : a.genre === "absence" || !a.genre ? "Journée" : "") + (a.heure ? (a.part === "am" || a.part === "pm" ? " · " : "") + a.heure : "");
    const mo = A.filter(a => !a.illisible && sorte(a.motif) === "mo").length, nm = A.filter(a => !a.illisible && sorte(a.motif) === "nm").length;
    const GE = {}; A.forEach(a => { const g = G[a.genre] || "Absence"; GE[g] = (GE[g] || 0) + 1; });
    const cmdLiee = a => { const p = a.panier && CM[a.panier]; if (!p) return a.panier ? "Commande du magasin" : "—"; const n = (p.items || []).reduce((s, i) => s + (+i.q || 1), 0); return "Commande du " + fT(p.t, true) + " · " + pl(n, "article"); };
    const vu = a => a.vu === true ? "Oui" : a.vu === false ? (a.vus > 0 ? "Oui (autre enseignant)" : "Non") : "—";
    const ligneId = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
    const tabAbs = st.abs === null ? `<p class="rp-vide">Absences non disponibles sur cet appareil.</p>` : A.length ? `<table class="rp-tab"><thead><tr><th>Date</th><th>Type</th><th>Période / heure</th><th>Motif (tel qu'enregistré)</th></tr></thead><tbody>${A.map(a => `<tr><td>${esc(a.du === a.au ? fJ(a.du, true) : fJ(a.du, true) + " au " + fJ(a.au, true))}</td><td>${esc(a.illisible ? "Absence" : G[a.genre] || "Absence")}</td><td>${esc(lPart(a) || "—")}</td><td>${esc(a.illisible ? "Détails chiffrés (non lisibles sur cet appareil)" : M[a.motif] || "—")}</td></tr>`).join("")}</tbody></table>
      <p class="rp-tot"><b>Total : ${pl(A.length, "signalement")}</b> · ${pl(mo, "motivée")} · ${pl(nm, "non motivée")}${A.length - mo - nm ? " · " + pl(A.length - mo - nm, "autre") : ""}${Object.keys(GE).length ? " — " + Object.entries(GE).map(([g, n]) => g + " : " + n).join(" · ") : ""}</p>` : `<p class="rp-vide">Aucune absence signalée pour cette période.</p>`;
    const tabAv = st.avis === null ? `<p class="rp-vide">Avis du magasinier non disponibles sur cet appareil.</p>` : V.length ? `<table class="rp-tab"><thead><tr><th>Date</th><th>Heure</th><th>Règle du magasin non respectée</th><th>Commande liée</th><th>Vu</th></tr></thead><tbody>${V.map(a => `<tr><td>${esc(fT(a.t, true))}</td><td>${esc(fH(a.t))}</td><td>${esc(RG[a.regle] || "Règle du magasin")}</td><td>${esc(cmdLiee(a))}</td><td>${esc(vu(a))}</td></tr>`).join("")}</tbody></table>
      <p class="rp-tot"><b>Total : ${pl(V.length, "acte signalé", "actes signalés")}</b></p>` : `<p class="rp-vide">Aucun acte de contrevenance signalé pour cette période.</p>`;
    const tabSs = st.sst === null ? `<p class="rp-vide">Signalements santé-sécurité non disponibles sur cet appareil.</p>` : S.length ? `<table class="rp-tab"><thead><tr><th>Date</th><th>Heure</th><th>Manquement</th><th>Note</th><th>Signalé par</th></tr></thead><tbody>${S.map(a => `<tr><td>${esc(fT(a.t, true))}</td><td>${esc(fH(a.t))}</td><td>${esc(SST[a.regle] || "Autre")}</td><td>${esc(a.note || "—")}</td><td>${esc(prenomEns(a.ens))}</td></tr>`).join("")}</tbody></table>
      <p class="rp-tot"><b>Total : ${pl(S.length, "manquement signalé", "manquements signalés")}</b></p>` : `<p class="rp-vide">Aucun manquement santé-sécurité signalé pour cette période.</p>`;
    /* 30 nov. (Jeremy : « le rapport sort tout croche ») : <div> et non <header>/<footer> : css/biblio.css met tout <header> de la bibliothèque en position fixe (barre du haut) */
    return `<div class="rp-t"><img src="img/metier-plus.svg" alt="Métier+"><div><h1>Rapport de l'élève</h1><p>Pavillon de l'Avenir · Gestion de classe</p></div><img src="img/pavillon-avenir.png" alt="Pavillon de l'Avenir"></div>
      <table class="rp-id">${ligneId("Élève", esc(e.p || "—"))}${ligneId("Numéro d'élève", esc(e.c || "—"))}${ligneId("Groupe", esc(e.g || "—") + (o.dep ? " · DEP " + o.dep : ""))}${ligneId("Période", esc(libPer(PERIODE, e.g)))}${ligneId("Imprimé le", esc(now.toLocaleDateString("fr-CA", { day:"numeric", month:"long", year:"numeric" }) + ", " + fH(now)))}</table>
      ${st.inclA ? `<h2>Absences signalées</h2>${tabAbs}` : ""}
      ${st.inclV ? `<h2>Actes de contrevenance signalés par le magasinier</h2>${tabAv}` : ""}
      ${st.inclS !== false ? `<h2>Manquements santé-sécurité signalés</h2>${tabSs}` : ""}
      <div class="rp-sig"><div><span></span>Signature de l'enseignant</div><div><span></span>Date</div><div><span></span>Signature de l'élève</div><div><span></span>Date</div></div>
      <div class="rp-pied">Document confidentiel — usage pédagogique · Métier+ · Pavillon de l'Avenir</div>`;
  }
  function imprimer(dlg, o, st){
    let R = document.getElementById("mpRapport");
    if (!R){ R = document.createElement("div"); R.id = "mpRapport"; R.className = "de-rap"; document.body.appendChild(R); }
    R.innerHTML = rapportHTML(o, st);
    const H = document.documentElement;
    if (window === window.top){
      H.classList.add("de-imprime");
      const fin = () => { H.classList.remove("de-imprime"); removeEventListener("afterprint", fin); };
      addEventListener("afterprint", fin);
      try { window.print(); } catch(x){}
      return;
    }
    /* page dans un cadre (Administration) : imprimer le cadre fait planter l'aperçu (15 nov.); petit cadre à part, mêmes styles */
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0"; document.body.appendChild(f);
    const base = location.href.replace(/[^/]*$/, ""), css = [...document.querySelectorAll('link[href*="dossier-eleve.css"]')].map(l => l.href)[0] || base + "css/dossier-eleve.css";
    f.contentDocument.open(); f.contentDocument.write(`<!doctype html><html lang="fr-CA" class="de-imprime"><head><meta charset="utf-8"><base href="${esc(base)}"><title>Rapport de l'élève</title><link rel="stylesheet" href="${esc(css)}"></head><body><div id="mpRapport" class="de-rap">${R.innerHTML}</div></body></html>`); f.contentDocument.close();
    let fait = false; const go = () => { if (fait) return; fait = true; try { f.contentWindow.focus(); f.contentWindow.print(); } catch(x){} setTimeout(() => f.remove(), 60000); };
    f.onload = go; setTimeout(go, 1200);
  }

  /* 29 nov. (Jeremy : « un onglet Dossier élève ») : aperçu court pour la liste de la Gestion de classe → Dossiers : nombres des 30 derniers jours
     (absences, avis du magasinier, santé-sécurité), sans rien déchiffrer; null = pas disponible sur cet appareil */
  async function apercu(c){ const { ens, j } = jeton(); if (!ens || !j || !c) return null; const d30 = Date.now() - 30 * 864e5;
    const n = async (f, b, date) => { try { const r = await rpc(f, b); if (!r.ok) return null; const A = await r.json(); return Array.isArray(A) ? A.map(x => new Date(date(x)).getTime()).filter(t => t >= d30) : []; } catch(x){ return null; } };
    const b = { p_ens:ens, p_jeton:j, p_code:String(c) };
    const [abs, av, ss] = await Promise.all([n("absence_prof_eleve", b, x => x.du ? x.du + "T12:00:00" : x.t), n("panier_dossier_avis", b, x => x.t), n("sst_dossier", b, x => x.t)]);
    /* 30 nov. : t = dates (ms) de chaque événement, pour la frise des 30 jours de la Gestion de classe (aucun contenu) */
    return abs === null && av === null && ss === null ? null : { abs:(abs || []).length, avis:(av || []).length, sst:(ss || []).length, t:{ abs:abs || [], avis:av || [], sst:ss || [] } }; }
  /* 3 déc. (Jeremy : « déléguer aux enseignants du groupe : message et rendez-vous ») : Message et Rendez-vous d'un élève, pour tout enseignant
     qui ouvre son dossier (Administration, Gestion d'atelier, Portail). Le serveur exige la clé d'approbation du magasin (outils/messages-eleve.sql, rdv-eleve.sql). */
  const SUPA_C = "https://nhxhfiaznuifcbobjuuv.supabase.co", CLEP_C = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  function comHTML(){ return '<div class="de-ax de-ax2"><button type="button" class="de-axb" data-msg><span class="de-axi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4V5Z"/><path d="M8 9h8M8 12h5"/></svg></span><b>Message</b><small>Sur son cellulaire et dans Mon accès</small></button>'
    + '<button type="button" class="de-axb" data-rdv><span class="de-axi"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v4M10 15h4"/></svg></span><b>Rendez-vous</b><small>Récup, rencontre, reprise : dans son horaire</small></button>'
    + '</div>'   /* 21 déc. (Jeremy : « on supprime les badges de compétence et les médailles, ça fait enfantin ») : tuile Mention retirée */
    + '<div data-msgz class="de-axz" hidden></div><div data-rdvz class="de-axz" hidden></div><div data-menz class="de-axz" hidden></div>'; }
  /* 3 déc. (Jeremy : « un badge d'assiduité exemplaire ou d'implication, très recherché par les employeurs ») : mentions (outils/mentions.sql) */
  const MENTIONS = { pairs:"Aide aux pairs", atelier:"Entretien de l'atelier", securite:"Sécurité exemplaire", initiative:"Initiative" };
  function brancherCom(slot, e, G){
    const $ = s => slot.querySelector(s), CL = () => ({ moi:() => "" });
    async function rpcV(f, a){ const r = await fetch(SUPA_C + "/rest/v1/rpc/" + f, { method:"POST", headers:{ apikey:CLEP_C, "Content-Type":"application/json" }, body:JSON.stringify(a) });
      if (!r.ok) throw new Error(r.status === 404 ? "pas encore installé sur le serveur" : "Serveur : " + r.status); return r.json(); }
    const jetonV = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(x){} return { p_ens:id, p_jeton:j }; };
    if (!$("[data-msg]") || !$("[data-rdv]")) return;
    slot.querySelectorAll(".de-axb").forEach(b => b.addEventListener("click", () => setTimeout(() => { const z = { msg:"[data-msgz]", rdv:"[data-rdvz]", men:"[data-menz]", rep:"[data-repl]" };
      slot.querySelectorAll(".de-axb").forEach(x => { const k2 = Object.keys(z).find(q => x.hasAttribute("data-" + q)), Z = slot.querySelector(z[k2]); x.classList.toggle("on", !!Z && !Z.hidden); x.setAttribute("aria-expanded", !!Z && !Z.hidden); }); }, 0)));
    $("[data-msg]").onclick = () => { const Z = $("[data-msgz]"); Z.hidden = !Z.hidden; if (!Z.hidden) { $("[data-rdvz]").hidden = true; if ($("[data-menz]")) $("[data-menz]").hidden = true; }   /* 3 déc. : une seule zone ouverte à la fois */ if (Z.hidden || Z.dataset.ok) return; Z.dataset.ok = 1;
      Z.innerHTML = '<label class="cl-chp">Message <small class="sous">(240 caractères, sans nom)</small><textarea rows="3" maxlength="240" data-mt placeholder="Ex. : Récupération jeudi 13 h au local de plomberie."></textarea></label>'
        + '<label class="cl-chp">Affiché dans son Mon accès<select data-mj><option value="1">Aujourd\'hui</option><option value="3" selected>3 jours</option><option value="7">1 semaine</option><option value="14">2 semaines</option></select></label>'
        + '<div class="cl-pied"><button type="button" class="ad-prim" data-me>Envoyer à cet élève</button></div><p class="sous" data-mr></p>';
      Z.querySelector("[data-me]").onclick = async ev => { const b = ev.currentTarget, t = Z.querySelector("[data-mt]").value.trim(), R = Z.querySelector("[data-mr]");
        if (t.length < 3) { R.textContent = "Écris le message."; return; } b.disabled = true; b.textContent = "Envoi…";
        try { const r = await rpcV("message_envoyer_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c), p_texte:t, p_jours:+Z.querySelector("[data-mj]").value }));
          if (!r || !r.ok) throw new Error(r && r.err === "cle" ? "ouvre « Portail » sur cet appareil (clé d'approbation)" : r && r.err === "trop" ? "trop de messages aujourd'hui" : "refusé par le serveur");
          R.textContent = "Envoyé. " + (r.appareils ? "Avis sur " + r.appareils + " cellulaire(s)." : "Son cellulaire n'est pas encore inscrit aux avis : il le verra en ouvrant Mon accès.");
          Z.querySelector("[data-mt]").value = ""; b.textContent = "Envoyer à cet élève"; b.disabled = false; }
        catch(er){ R.textContent = "Pas envoyé : " + (/installé|404/.test(er.message) ? "installe outils/messages-eleve.sql dans Supabase" : er.message) + "."; b.textContent = "Envoyer à cet élève"; b.disabled = false; } }; };
    if ($("[data-men]")) $("[data-men]").onclick = async () => { const Z = $("[data-menz]"); Z.hidden = !Z.hidden; if (Z.hidden) return; $("[data-msgz]").hidden = true; $("[data-rdvz]").hidden = true;
      Z.innerHTML = '<p class="de-men-t">Donne une mention à cet élève : elle paraît au verso de sa carte (Mon accès).</p><div class="de-men-b">'
        + Object.entries(MENTIONS).map(([k, t]) => '<button type="button" data-mk="' + k + '">' + esc(t) + '</button>').join("") + '</div><p class="sous" data-mr></p><div data-ml></div>';
      const R = Z.querySelector("[data-mr]"), liste = async () => { const B = Z.querySelector("[data-ml]"); let L = [];
        try { L = await rpcV("mention_liste_eleve", Object.assign(jetonV(), { p_code:String(e.c) })); } catch(er){ B.innerHTML = ""; if (/installé|404/.test(er.message)) R.textContent = "Pas encore installé : exécute outils/mentions.sql dans Supabase."; return; }
        const sa = (L || []).some(m => m.type === "sans_assid");
        B.innerHTML = ((L || []).filter(m => MENTIONS[m.type]).length ? '<small>Ses mentions :</small>' + L.filter(m => MENTIONS[m.type]).map(m => '<div class="cl-rdv"><span>' + esc(MENTIONS[m.type]) + ' <small class="sous">' + new Date(m.t).toLocaleDateString("fr-CA", { day:"numeric", month:"short" }) + '</small></span><button type="button" class="de-lien rouge" data-mx="' + m.id + '">Retirer</button></div>').join("") : "")
          + '<div class="de-men-a"><span><b>Badge d\'assiduité</b><small>' + (sa ? "Retiré pour cette session." : "Automatique : aucune absence non motivée et au plus 2 absences dans la session.") + '</small></span>'
          + (sa ? '<button type="button" class="de-lien" data-mx="' + L.find(m => m.type === "sans_assid").id + '">Le remettre</button>' : '<button type="button" class="de-lien rouge" data-msa>Le retirer</button>') + '</div>';
        B.querySelectorAll("[data-mx]").forEach(b => b.onclick = async () => { try { await rpcV("mention_retirer", Object.assign(jetonV(), { p_id:+b.dataset.mx })); } catch(er){} liste(); });
        const sb = B.querySelector("[data-msa]"); if (sb) sb.onclick = () => donner("sans_assid"); };
      const donner = async k => { R.textContent = "";
        try { const x = await rpcV("mention_donner", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c), p_type:k }));
          if (!x || !x.ok) throw new Error(x && x.err === "cle" ? "ouvre « Portail » sur cet appareil (clé d'approbation)" : x && x.err === "deja" ? "déjà donnée dans les 30 derniers jours" : "refusé par le serveur");
          R.textContent = k === "sans_assid" ? "Badge d'assiduité retiré pour cette session." : "Mention donnée : elle paraît sur sa carte."; }
        catch(er){ R.textContent = "Pas donnée : " + (/installé|404/.test(er.message) ? "exécute outils/mentions.sql dans Supabase" : er.message) + "."; }
        liste(); };
      Z.querySelectorAll("[data-mk]").forEach(b => b.onclick = () => donner(b.dataset.mk)); liste(); };
    /* 2 déc. (Jeremy : « récup avec Jeremy dans l'horaire d'un élève ») : rendez-vous dans l'horaire de CET élève (outils/rdv-eleve.sql) + avis sur son cellulaire */
    $("[data-rdv]").onclick = async () => { const Z = $("[data-rdvz]"); Z.hidden = !Z.hidden; if (Z.hidden) return; $("[data-msgz]").hidden = true; if ($("[data-menz]")) $("[data-menz]").hidden = true;
      const moi = (localStorage.getItem("dernierId") || CL().moi() || "").split(".")[0], avec = moi ? moi.charAt(0).toUpperCase() + moi.slice(1) : "";
      /* 3 déc. (Jeremy : « les cases de fin de semaine devraient être barrées ») : calendrier de 3 semaines, samedi et dimanche barrés, jours passés éteints */
      const isoD = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      const dm = new Date(); dm.setDate(dm.getDate() + 1); while (dm.getDay() === 0 || dm.getDay() === 6) dm.setDate(dm.getDate() + 1); const j0 = isoD(dm);
      const auj = isoD(new Date()), lun = new Date(); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7));
      const cal = '<div class="de-cal" role="group" aria-label="Date du rendez-vous">' + ["L", "M", "M", "J", "V", "S", "D"].map(x => '<span class="de-cal-j">' + x + '</span>').join("")
        + Array.from({ length:21 }, (_, i) => { const d = new Date(lun); d.setDate(lun.getDate() + i); const k = isoD(d), we = d.getDay() === 0 || d.getDay() === 6, passe = k < auj;
          return '<button type="button" data-cj="' + k + '" class="' + (we ? "we" : "") + (passe ? " passe" : "") + (k === j0 ? " on" : "") + (k === auj ? " auj" : "") + '"' + (we || passe ? " disabled" : "") + ' aria-label="' + d.toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }) + (we ? ", fin de semaine" : "") + '">' + d.getDate() + (d.getDate() === 1 || i === 0 ? '<small>' + d.toLocaleDateString("fr-CA", { month:"short" }).replace(".", "") + '</small>' : '') + '</button>'; }).join("") + '</div>';
      Z.innerHTML = '<label class="cl-chp">Type<select data-rt><option>Récupération</option><option>Rencontre</option><option>Reprise d\'examen</option><option>Rattrapage</option><option>Suivi</option></select></label>'
        + '<label class="cl-chp">Avec<input data-ra maxlength="40" value="' + esc(avec) + '"></label>'
        + '<div class="cl-vo-dd"><div class="cl-chp">Date <small class="sous" data-cjt></small><input type="hidden" data-rd value="' + j0 + '">' + cal + '</div><label class="cl-chp">Précision <small class="sous">(facultatif)</small><input data-rx maxlength="60" placeholder="ex. Local de plomberie"></label></div>'
        + '<div class="cl-vo-dd"><label class="cl-chp">De<input type="time" data-r1 value="13:00" step="300"></label><label class="cl-chp">À<input type="time" data-r2 value="14:00" step="300"></label></div>'
        + '<div class="cl-pied"><button type="button" class="ad-prim" data-re>Ajouter à son horaire</button></div><p class="sous" data-rr></p><div data-rl></div>';
      { const T = Z.querySelector("[data-cjt]"), H = Z.querySelector("[data-rd]"), mt = () => { T.textContent = new Date(H.value + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }); };
        Z.querySelectorAll("[data-cj]").forEach(b => b.onclick = () => { Z.querySelectorAll("[data-cj].on").forEach(x => x.classList.remove("on")); b.classList.add("on"); H.value = b.dataset.cj; mt(); }); mt(); }
      const liste = async () => { const B = Z.querySelector("[data-rl]"); let L = []; try { L = await rpcV("message_liste_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c) })); } catch(er){ return; }
        L = (L || []).filter(m => m.rdv); B.innerHTML = L.length ? '<small>À venir pour cet élève :</small>' + L.map(m => '<div class="cl-rdv"><span>' + esc(m.texte) + (m.rep ? ' <b class="' + (m.rep === "oui" ? "de-ok" : "de-non") + '">' + (m.rep === "oui" ? "accepté" : "refusé") + '</b>' : ' <small class="sous">en attente de sa réponse</small>') + '</span><button type="button" class="de-lien rouge" data-rx2="' + m.id + '">Retirer</button></div>').join("") : "";
        B.querySelectorAll("[data-rx2]").forEach(b => b.onclick = async () => { try { await rpcV("message_retirer", Object.assign(jetonV(), { p_id:+b.dataset.rx2 })); } catch(er){}
          try { const k = "mpRdvProf|" + jetonV().p_ens; localStorage.setItem(k, JSON.stringify((JSON.parse(localStorage.getItem(k) || "[]") || []).filter(y => y && +y.id !== +b.dataset.rx2))); } catch(er){} liste(); }); };
      liste();
      Z.querySelector("[data-re]").onclick = async ev => { const b = ev.currentTarget, R = Z.querySelector("[data-rr]"), q = s => Z.querySelector(s).value.trim();
        const r = { d:q("[data-rd]"), de:q("[data-r1]"), a:q("[data-r2]"), type:q("[data-rt]"), avec:q("[data-ra]"), etx:q("[data-rx]") }; if (!r.etx) delete r.etx; if (!r.avec) delete r.avec;
        if (!r.d || !r.de || !r.a || r.a <= r.de) { R.textContent = "Choisis la date et une heure de fin après le début."; return; }
        const jl = new Date(r.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }), h = x => x.replace(":", " h ").replace(/ h 00$/, " h");
        const texte = r.type + (r.avec ? " avec " + r.avec : "") + ", " + jl + ", " + h(r.de) + " à " + h(r.a) + (r.etx ? " (" + r.etx + ")" : "");
        b.disabled = true; b.textContent = "Envoi…";
        r.c = String(e.c);   /* 3 déc. (Jeremy : « le rendez-vous doit aussi se mettre dans l'horaire du prof ») : numéro d'élève (pas de nom) pour l'horaire du prof */
        try { const x = await rpcV("rdv_envoyer_eleve", Object.assign(jetonV(), { p_groupe:G, p_code:String(e.c), p_rdv:r, p_texte:texte }));
          if (!x || !x.ok) throw new Error(x && x.err === "cle" ? "ouvre « Portail » sur cet appareil (clé d'approbation)" : x && x.err === "date" ? "date passée ou trop loin" : "refusé par le serveur");
          try { const k = "mpRdvProf|" + jetonV().p_ens, L0 = (JSON.parse(localStorage.getItem(k) || "[]") || []).filter(y => y && y.rdv && y.rdv.d >= new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10));
            L0.push({ id:x.id, groupe:G, rdv:r }); localStorage.setItem(k, JSON.stringify(L0.slice(-60))); } catch(y){}   /* copie sur cet appareil (horaire du prof, même sans outils/rdv-prof.sql) */
          R.textContent = "Ajouté à son horaire et au tien. " + (x.appareils ? "Avis sur " + x.appareils + " cellulaire(s)." : "Son cellulaire n'est pas inscrit aux avis : il le verra dans Mon accès."); liste(); }
        catch(er){ R.textContent = "Pas ajouté : " + (/installé|404/.test(er.message) ? "installe outils/rdv-eleve.sql dans Supabase" : er.message) + "."; }
        b.disabled = false; b.textContent = "Ajouter à son horaire"; }; };
  }
  window.DOSSIER_EL = { ouvrir, debutSession, rapportHTML, apercu, brancherCom, comHTML };
})();
