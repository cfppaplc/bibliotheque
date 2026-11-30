/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — coffres-admin.js (29 nov.)
   Administration → Coffres (coffres.html?gestion=1&admin=1, ouvert dans le panneau d'administration).
   Jeremy : « que l'admin ait plus de contrôle et pas trop d'automatismes », « qu'il déclenche aussi lui-même les changements ».
   - État actuel en haut (chiffres de l'atelier choisi).
   - Actions déclenchées par l'administrateur : aperçu de ce qui va changer → Confirmer; chaque action est notée au journal et s'annule.
   - À valider : inventaires des élèves (En attente → Approuver / Refuser avec une note), listes proposées.
   - Attributions : l'administrateur choisit l'équipe ou les élèves de chaque coffre (plus d'attribution par le numéro du coffre).
   - Contenu : liste d'outils de chaque coffre et modèle commun de l'atelier, à copier.
   30 nov. : toutes les données passent par js/coffres-donnees.js (COFFRES._ = D_) : ici l'interface seulement
   (AT, dessiner, coffreOuvrir, nomDe, toast, esc, heure viennent de coffres.html). Aucune nouvelle donnée d'élève. */
window.CF_ADMIN = (function(){
  const D_ = COFFRES._, K = D_.K, COMPTES = D_.COMPTES, UID = D_.UID, etat = D_.etat;
  const Q2 = new URLSearchParams(location.search);
  const O = { actif:false, demarrer, monter, aller:o => { ONG = o || ONG; dessinerAdm(); }, get atelier(){ return atG(); }, maj:() => { if (O.actif) dessinerAdm(); } };
  /* 30 nov. (Jeremy : « Gestion de classe » = vraie section du panneau) : aussi monté dans Administration → Gestion de classe › Coffre
     (CF_ADMIN.monter(élément, hôte), sans coffres.html). H = hôte du panneau { toast, maj, racine, imprimerQr, at, ong }.
     AT, dessiner, toast, coffreOuvrir viennent de coffres.html quand il n'y a pas d'hôte; esc, heure, nomDe : mêmes fonctions qu'elle, ici. */
  let H = null, AT_H = "";
  const W_ = window;
  const atG = () => H ? AT_H : AT;
  const atS = v => { if (H) AT_H = v; else AT = v; };
  const toast = t => H ? H.toast(t) : W_.toast(t);
  const dessiner = () => H ? (H.maj && H.maj()) : W_.dessiner();
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const heure = t => { const x = new Date(t), h = x.toLocaleTimeString("fr-CA", { hour:"2-digit", minute:"2-digit" }).replace(":", " h ");
    return new Date().toDateString() === x.toDateString() ? "aujourd'hui " + h : x.toLocaleDateString("fr-CA", { day:"numeric", month:"short" }) + ", " + h; };
  function nomDe(w){ if (!w) return "?"; if (w.c2 || w.p2) return nom1({ c:w.c, p:w.p }) + " et " + nom1({ c:w.c2, p:w.p2 }); return nom1(w); }
  function nom1(w){ if (w.p) return esc(w.p);
    try { const D = JSON.parse(localStorage.getItem("passeportOutils") || "{}"), e = Object.values(D.el || {}).find(e => !e.x && e.c === w.c); if (e) return `${esc(e.p)} <span class="cd">${esc(w.c)}</span>`; } catch(e) {}
    return "Code " + esc(w.c); }
  let ONG = "valider", BR = {}, Z = null;
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
  const moi = () => window.__moi;
  const cfsAt = D_.cfsAt, tousCfs = D_.tousCfs;
  const nomAt = at => (K.at[at] || {}).nom || "";

  function demarrer(){
    if (!(Q2.get("admin") === "1" && window.GERE)){
      /* chef de groupe (pas de panneau d'administration) : même outil, ouvert d'ici */
      if (window.GERE && window.ADMIN && !(COMPTES[moi()] || {}).admin && !document.getElementById("bCfAdm")){ const b = document.createElement("button"); b.className = "btn m"; b.id = "bCfAdm"; b.textContent = "Gérer les coffres";
        b.onclick = () => { location.href = "index.html#classe=coffre"; };   /* 30 nov. : chef de groupe → Gestion de classe (limitée, section seule) › Coffre */ const ba = document.querySelector("#vueProf .barre"); if (ba) ba.prepend(b); }
      return; }
    O.actif = true; document.body.classList.add("cfa-on");
    Z = document.createElement("div"); Z.id = "cfAdm"; Z.className = "cfa"; document.querySelector("#vueProf main").prepend(Z);
    Z.addEventListener("click", clic); Z.addEventListener("change", change);
    ONG = Q2.get("ong") || (aValider().length ? "valider" : "attrib");
    dessinerAdm();
  }
  /* Administration → Gestion de classe › Coffre : le même composant, posé dans l'élément donné (atelier du groupe choisi si possible) */
  function monter(z, hote){
    H = hote || {}; O.actif = true;
    if (Z !== z){ Z = z; Z.classList.add("cfa"); Z.addEventListener("click", clic); Z.addEventListener("change", change); }
    const at = H.at && K.at[H.at] && !K.at[H.at].x ? H.at : AT_H || localStorage.getItem("coffresAtelierChoisi") || "";
    if (at !== AT_H){ AT_H = at; BR = {}; MOD = null; }
    if (H.ong) ONG = H.ong; else if (!monter.fait) ONG = aValider().length ? "valider" : "attrib";
    monter.fait = 1; dessinerAdm();
  }

  /* ---------- données ---------- */
  const aValider = D_.aValider, P = D_.registre, elevesAt = D_.elevesAt, nbEquipes = D_.nbEquipes, txtAf = D_.txtAf, memeAf = D_.memeAf;
  const afDe = id => BR[id] || (K.cf[id] || {}).af || null;

  /* ---------- dessin ---------- */
  function dessinerAdm(){
    if (!Z) return; if (ONG === "contenu" && Z.querySelector("[data-mn]")) lireMod(); const A = D_.ateliers(); if (!K.at[atG()] || K.at[atG()].x) atS((A[0] || [])[0] || "");
    const C = atG() ? cfsAt(atG()) : [], S = C.map(cf => [cf, etat(cf)]), V = aValider(), Vat = V.filter(x => x.cf.at === atG());
    const comp = S.filter(([, s]) => s.c === "v" && !s.att).length, inc = S.filter(([, s]) => s.c === "r").length, chg = S.filter(([, s]) => s.att).length, sans = C.filter(c => { const L = c.af ? D_.elevesCoffre(c.id) : D_.ancienneRegle(c.nom, c.at); return !L.length; }).length;
    const chif = (n, t, k, cls) => `<button type="button" class="cfa-ch${cls ? " " + cls : ""}" data-ong="${k}"><b>${n}</b><span>${t}</span></button>`;
    const ongs = [["valider", "À valider", V.length], ["attrib", "Attributions"], ["contenu", "Contenu"], ["journal", "Journal"]];
    Z.innerHTML = `<div class="cfa-t"><div><h1>Coffres</h1><p>Tu attribues les coffres, tu valides les inventaires et tu déclenches les changements. Rien ne change tout seul.</p></div>
      ${A.length ? `<label class="cfa-at"><span>Atelier</span><select id="cfaAt">${A.map(([id, a]) => `<option value="${id}"${id === atG() ? " selected" : ""}>${esc(a.nom)}</option>`).join("")}</select></label>` : ""}</div>
      ${!A.length ? vide() : `
      <div class="cfa-etat">${chif(C.length, pl(C.length, "coffre").replace(/^\d+ /, ""), "contenu")}${chif(comp, comp > 1 ? "complets" : "complet", "contenu", "v")}${chif(inc, inc > 1 ? "incomplets" : "incomplet", "contenu", inc ? "r" : "")}${chif(chg, "en changement d'équipe", "journal", chg ? "o" : "")}${chif(Vat.length, "à valider", "valider", Vat.length ? "o" : "")}${chif(sans, sans > 1 ? "sans attribution" : "sans attribution", "attrib", sans ? "g" : "")}</div>
      <div class="cfa-act">
        <button type="button" class="cfa-a prim" data-act="chg"><b>Changement d'équipe…</b><small>Remise puis prise, ou prise directe</small></button>
        <button type="button" class="cfa-a" data-act="ordre"${inc ? "" : " disabled"}><b>Remettre en ordre…</b><small>${inc ? pl(inc, "coffre") + " avec un manque" : "Aucun manque signalé"}</small></button>
        <button type="button" class="cfa-a" data-act="modele"><b>Copier le modèle…</b><small>Même contenu dans plusieurs coffres</small></button>
        <button type="button" class="cfa-a" data-act="etat"><b>Changer l'état d'un coffre…</b><small>En cas de bogue</small></button>
        <button type="button" class="cfa-a" data-act="qr"><b>Codes QR</b><small>Imprimer les étiquettes</small></button>
        <button type="button" class="cfa-a" data-act="plus"><b>Coffres et ateliers…</b><small>Ajouter, renommer, partager</small></button>
      </div>
      <div class="cfa-ong" role="tablist">${ongs.map(([k, t, n]) => `<button type="button" role="tab" data-ong="${k}" class="${k === ONG ? "on" : ""}">${t}${n ? ` <i>${n}</i>` : ""}</button>`).join("")}</div>
      <div class="cfa-p">${ONG === "valider" ? pValider(V) : ONG === "attrib" ? pAttrib(C) : ONG === "contenu" ? pContenu(C, S) : pJournal()}</div>`}
      ${Object.keys(BR).length && ONG === "attrib" ? `<div class="cfa-br"><span><b>${pl(Object.keys(BR).length, "changement")}</b> d'attribution pas encore appliqué${Object.keys(BR).length > 1 ? "s" : ""}</span><button type="button" class="btn" data-act="brX">Abandonner</button><button type="button" class="btn p" data-act="brOk">Voir l'aperçu</button></div>` : ""}`;
  }
  function vide(){ return `<div class="cfa-vide"><p>Aucun atelier de coffres pour l'instant.</p><div class="cfa-btns"><button type="button" class="btn p" data-act="locaux">Créer les ateliers des locaux…</button><button type="button" class="btn" data-act="atN">+ Atelier</button></div></div>`; }

  function pValider(V){
    const rv = D_.regVal("");
    const ligne = x => { const cf = x.cf, at = nomAt(cf.at);
      if (x.t === "scan"){ const e = x.e;
        return `<div class="cfa-v" data-u="${esc(x.u)}"><div class="cfa-vh"><span class="cfa-pil o">En attente</span><b>${esc(cf.nom)}</b><small>${esc(at)} · ${e.r ? "Remise" : "Prise"} · ${heure(e.d)}</small></div>
          <p class="cfa-vq">${nomDe(e)}</p><p class="cfa-vd">${e.k === "ok" ? "Tout est là" : "Manque : " + e.items.map(i => esc(i.n) + (i.e === "b" ? " (brisé)" : "")).join(", ")}${e.note ? ` · « ${esc(e.note)} »` : ""}</p>
          <div class="cfa-vb"><button type="button" class="btn vert" data-vok="${esc(x.u)}" data-cf="${cf.id}">Approuver</button><button type="button" class="btn" data-vno="${esc(x.u)}" data-cf="${cf.id}">Refuser…</button></div></div>`; }
      const liste = x.t === "lp" ? x.e.liste : cf.prop.liste, qui = x.t === "lp" ? "Proposée par " + esc(((COMPTES[x.e.par] || {}).nom || x.e.par || "").split(" ")[0]) : "Écrite par " + nomDe(cf.prop.w);
      return `<div class="cfa-v"><div class="cfa-vh"><span class="cfa-pil o">Liste</span><b>${esc(cf.nom)}</b><small>${esc(at)} · ${qui}</small></div>
        <p class="cfa-vd">${liste.map(i => (i.q > 1 ? i.q + " × " : "") + esc(i.n)).join(", ")}</p>
        <div class="cfa-vb"><button type="button" class="btn vert" data-lok="${x.t === "lp" ? esc(x.u) : "prop"}" data-cf="${cf.id}">Approuver la liste</button><button type="button" class="btn" data-lno="${x.t === "lp" ? esc(x.u) : "prop"}" data-cf="${cf.id}">Refuser…</button></div></div>`; };
    const okTous = V.filter(x => x.t === "scan" && x.e.k === "ok");
    const ref = []; tousCfs().forEach(cf => { const s = etat(cf); s.refus.forEach(e => ref.push({ cf, e, d:s.D[UID.get(e)] })); }); ref.sort((a, b) => (b.d.d || 0) - (a.d.d || 0));
    return `<div class="cfa-reg"><span>Qui valide les inventaires</span><div class="cfa-seg"><button type="button" data-rv="admin" class="${rv === "admin" ? "on" : ""}">Administrateur seulement</button><button type="button" data-rv="ens" class="${rv === "ens" ? "on" : ""}">Administrateur et enseignants de l'atelier</button></div></div>
      <p class="cfa-aide">Un inventaire fait par un élève reste « En attente » : l'état officiel du coffre ne change qu'une fois approuvé. Tous les ateliers sont listés ici.</p>
      ${okTous.length > 1 ? `<div class="cfa-btns"><button type="button" class="btn" data-act="okTous">Approuver les ${okTous.length} « Tout est là »</button></div>` : ""}
      ${V.length ? `<div class="cfa-vl">${V.map(ligne).join("")}</div>` : `<div class="cfa-rien">Rien à valider pour l'instant.</div>`}
      ${ref.length ? `<details class="cfa-ref"><summary>Refusés récemment (${ref.length})</summary>${ref.slice(0, 10).map(r => `<div class="cfa-rl"><b>${esc(r.cf.nom)}</b> · ${nomDe(r.e)} · ${heure(r.e.d)}${r.d.note ? ` <span>« ${esc(r.d.note)} »</span>` : ""}</div>`).join("")}</details>` : ""}`;
  }

  function pAttrib(C){
    const n = nbEquipes(atG()), E = elevesAt(atG()), R = P();
    if (!C.length) return `<div class="cfa-rien">Aucun coffre dans cet atelier.</div>`;
    const prises = new Set(); C.forEach(c => ((afDe(c.id) || {}).eq || []).forEach(x => prises.add(x)));
    const eqSans = [...new Set(E.map(e => +e.eq || 0).filter(Boolean))].filter(x => !prises.has(x)).sort((a, b) => a - b);
    return `<p class="cfa-aide">Choisis l'équipe (ou les élèves) de chaque coffre. Les changements restent en brouillon jusqu'à « Voir l'aperçu » → « Confirmer ». Changer une attribution ne lance pas d'inventaire : utilise « Changement d'équipe… » quand tu es prêt.</p>
      ${eqSans.length ? `<p class="cfa-note">Équipes sans coffre dans cet atelier : ${eqSans.map(x => "équipe " + x).join(", ")}.</p>` : ""}
      ${!E.length ? `<p class="cfa-note">Aucun élève du registre sur cet appareil pour ce local : ouvre « Gestion de classe » une fois pour les charger.</p>` : ""}
      <div class="cfa-al">${C.map(c => { const af = afDe(c.id) || {}, eq = (af.eq || [])[0] || "", el = (af.el || []).map(i => Object.assign({ id:i }, (R.el || {})[i] || {})).filter(e => !e.x), ch = !!BR[c.id];
        const membres = (c.af || BR[c.id] ? D_.elevesCoffre(c.id) : D_.ancienneRegle(c.nom, c.at)); const mb = BR[c.id] ? E.filter(e => (eq && +e.eq === +eq) || (af.el || []).includes(e.id)) : membres.map(i => (R.el || {})[i]).filter(Boolean);
        return `<div class="cfa-ar${ch ? " ch" : ""}" data-cf="${c.id}"><div class="cfa-an"><b>${esc(c.nom)}</b><small>${ch ? "Brouillon · avant : " + esc(txtAf(c.af, c.at)) : mb.length ? esc(mb.map(e => e.p || e.c).join(", ")) : "Fermé aux élèves"}</small></div>
          <label class="cfa-sel"><span>Équipe</span><select data-eq="${c.id}"><option value="">Aucune</option>${Array.from({ length:n }, (_, i) => i + 1).map(k => `<option value="${k}"${+eq === k ? " selected" : ""}>Équipe ${k}</option>`).join("")}</select></label>
          <div class="cfa-els">${el.map(e => `<span class="cfa-elc">${esc(e.p || "code " + e.c)}<button type="button" aria-label="Retirer" data-elx="${c.id}|${esc(e.id)}">×</button></span>`).join("")}
            <select data-el="${c.id}" aria-label="Ajouter un élève"><option value="">+ Élève</option>${E.filter(e => !(af.el || []).includes(e.id)).map(e => `<option value="${esc(e.id)}">${esc(e.p || "?")}${e.c ? " · " + esc(e.c) : ""}${e.eq ? " (équipe " + e.eq + ")" : ""}</option>`).join("")}</select></div></div>`; }).join("")}</div>`;
  }

  function editeurModele(){ const L = modele(atG()); return `<div class="cfa-mod" id="cfaMod">${L.map((x, i) => `<div class="cfa-mr"><span class="cfa-st"><button type="button" data-mm="${i}" aria-label="Moins">−</button><b>${x.q}</b><button type="button" data-mp="${i}" aria-label="Plus">+</button></span><input type="text" data-mn="${i}" value="${esc(x.n)}" maxlength="60" placeholder="Nom de l'outil"><button type="button" class="cfa-x" data-mx="${i}" aria-label="Retirer">×</button></div>`).join("")}
    <div class="cfa-btns"><button type="button" class="btn" data-act="mAj">+ Ajouter un outil</button>${cfsAt(atG()).some(c => (c.liste || []).length) ? `<select data-mde=""><option value="">Partir de la liste d'un coffre…</option>${cfsAt(atG()).filter(c => (c.liste || []).length).map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join("")}</select>` : ""}<span class="esp"></span><button type="button" class="btn p" data-act="mOk">Enregistrer le modèle</button></div></div>`; }
  let MOD = null;
  const modele = at => { if (MOD && MOD.at === at) return MOD.L; const m = D_.modeleDe(at); MOD = { at, L:m.map(x => ({ q:x.q, n:x.n })) }; return MOD.L; };
  function pContenu(C, S){
    return `<div class="cfa-g2"><div class="cfa-c"><h3>Modèle commun · ${esc(nomAt(atG()))}</h3><p class="cfa-aide">La liste type d'un coffre de cet atelier. « Copier le modèle… » la met dans les coffres que tu choisis (aperçu avant).</p>${editeurModele()}</div>
      <div class="cfa-c"><h3>Contenu de chaque coffre</h3><div class="cfa-cl">${S.map(([c, s]) => `<div class="cfa-clr"><span class="cfa-pt ${s.att ? "o" : s.c}"></span><span class="cfa-cn"><b>${esc(c.nom)}</b><small>${(c.liste || []).length ? pl(c.liste.length, "outil") + (Object.keys(s.mq).length ? " · " + pl(Object.keys(s.mq).length, "manque") : "") : c.prop ? "Liste écrite par un élève : à valider" : "Liste à faire"}</small></span><button type="button" class="btn" data-mod="${c.id}">Modifier</button></div>`).join("") || `<div class="cfa-rien">Aucun coffre.</div>`}</div></div></div>`;
  }
  function pJournal(){
    const J = Object.entries(K.ev).filter(([, e]) => e.k === "adm").sort((a, b) => b[1].d - a[1].d).slice(0, 40);
    return `<p class="cfa-aide">Chaque action déclenchée ici est notée. « Annuler » remet ce qu'elle avait changé (l'historique des coffres est gardé).</p>
      ${J.length ? `<div class="cfa-jl">${J.map(([u, e]) => `<div class="cfa-jr${e.x ? " x" : ""}"><span class="cfa-jh">${window.mpDateHeure ? mpDateHeure(e.d) : heure(e.d)}</span><span class="cfa-jt">${esc(e.txt)}${e.at && K.at[e.at] ? ` <small>${esc(nomAt(e.at))}</small>` : ""}${e.x ? ` <em>annulé</em>` : ""}</span>${e.und && !e.x ? `<button type="button" class="btn" data-jx="${u}">Annuler</button>` : ""}</div>`).join("")}</div>` : `<div class="cfa-rien">Aucune action pour l'instant.</div>`}`;
  }

  /* ---------- feuille (fenêtre au centre; feuille du bas au cellulaire) ---------- */
  function feuille(titre, corps, ok, txtOk, danger){
    fermerF(); const f = document.createElement("div"); f.className = "cfa-fo"; f.innerHTML = `<div class="cfa-f" role="dialog" aria-label="${esc(titre)}"><h2>${esc(titre)}</h2><div class="cfa-fc">${corps}</div>
      <div class="cfa-fb"><button type="button" class="btn" data-f="x">Annuler</button>${ok ? `<button type="button" class="btn p${danger ? " rg" : ""}" data-f="ok">${esc(txtOk || "Confirmer")}</button>` : ""}</div></div>`;
    (H && H.racine ? H.racine() : document.body).appendChild(f); if (H) f.classList.add("cl-pal"); requestAnimationFrame(() => f.classList.add("on"));
    f.addEventListener("click", e => { if (e.target === f || e.target.closest('[data-f="x"]')) fermerF(); else if (e.target.closest('[data-f="ok"]') && ok){ if (ok(f) !== false) fermerF(); } });
    return f; }
  const fermerF = () => document.querySelectorAll(".cfa-fo").forEach(x => x.remove());
  const coches = (f) => [...f.querySelectorAll("input[data-c]:checked")].map(i => i.value);
  const listeCoches = (C, sel, sous) => `<div class="cfa-ck">${C.map(c => `<label><input type="checkbox" data-c value="${c.id}"${sel(c) ? " checked" : ""}><span><b>${esc(c.nom)}</b><small>${sous(c)}</small></span></label>`).join("")}</div>`;
  /* aperçu en deux temps : choix, puis « ce qui va changer » → Confirmer */
  function deuxTemps(titre, choix, apercu, faire, txtOk){
    feuille(titre, choix(), f => { const ids = coches(f), opt = Object.fromEntries([...f.querySelectorAll("input[type=radio]:checked")].map(r => [r.name, r.value]));
      if (!ids.length){ toast("Coche au moins un coffre"); return false; }
      setTimeout(() => feuille(titre + " · aperçu", `<p class="cfa-aide">Voici ce qui va changer. Rien n'est fait avant « Confirmer ».</p>${apercu(ids, opt)}`, () => { faire(ids, opt); dessiner(); dessinerAdm(); }, txtOk || "Confirmer"), 0); }, "Voir l'aperçu"); }

  /* ---------- actions ---------- */
  function actChg(){ const C = cfsAt(atG());
    deuxTemps("Changement d'équipe", () => `<p class="cfa-aide">Choisis les coffres et comment l'inventaire se fait. Les équipes qui prennent les coffres sont celles de l'onglet Attributions.</p>
      <div class="cfa-rad"><label><input type="radio" name="m" value="rem" checked><span><b>Remise puis prise</b><small>L'équipe qui quitte fait la remise, puis la nouvelle équipe prend le coffre.</small></span></label>
      <label><input type="radio" name="m" value="prise"><span><b>Prise directe</b><small>Début d'année : la nouvelle équipe fait la vérification complète.</small></span></label></div>
      ${listeCoches(C, c => !etat(c).att, c => { const s = etat(c); return s.att ? "Déjà en changement" : s.der ? "À " + nomDe(s.der).replace(/<[^>]+>/g, "") : "Pas encore pris"; })}`,
      (ids, o) => `<ul class="cfa-ap">${ids.map(id => { const c = Object.assign({ id }, K.cf[id]), s = etat(c), q = (D_.codesEquipe(id) || []).length; return `<li><b>${esc(c.nom)}</b> : ${o.m === "rem" && s.der ? "remise par " + nomDe(s.der) + ", puis prise" : "prise par la nouvelle équipe"} · ${q ? "attribué à " + esc(txtAf(c.af, c.at)) : "<span class=\"cfa-warn\">attribué à personne : fermé aux élèves</span>"}</li>`; }).join("")}</ul>`,
      (ids, o) => { D_.changementFait(ids, o.m, atG()); toast("Changement d'équipe lancé"); }, "Lancer le changement"); }
  function actOrdre(){ const C = cfsAt(atG()).filter(c => Object.keys(etat(c).mq).length);
    deuxTemps("Remettre en ordre", () => `<p class="cfa-aide">Les manques signalés sont effacés de l'état (ils restent dans l'historique).</p>${listeCoches(C, () => true, c => Object.keys(etat(c).mq).join(", "))}`,
      ids => `<ul class="cfa-ap">${ids.map(id => `<li><b>${esc(K.cf[id].nom)}</b> : ${esc(Object.keys(etat(Object.assign({ id }, K.cf[id])).mq).join(", "))} → complet</li>`).join("")}</ul>`,
      ids => { D_.ordreFait(ids, atG()); toast("Coffres remis en ordre"); }); }
  function actModele(){ const M = modele(atG()).filter(x => String(x.n).trim()), C = cfsAt(atG());
    if (!M.length){ ONG = "contenu"; dessinerAdm(); toast("Écris d'abord le modèle de l'atelier"); return; }
    deuxTemps("Copier le modèle", () => `<p class="cfa-aide">Le modèle (${pl(M.length, "outil")}) remplace la liste des coffres cochés.</p>${listeCoches(C, c => !(c.liste || []).length, c => (c.liste || []).length ? pl(c.liste.length, "outil") : "Liste à faire")}`,
      ids => `<ul class="cfa-ap">${ids.map(id => { const a = (K.cf[id].liste || []).map(x => x.n.toLowerCase()), b = M.map(x => x.n.toLowerCase()), plus = b.filter(x => !a.includes(x)).length, moins = a.filter(x => !b.includes(x)).length;
        return `<li><b>${esc(K.cf[id].nom)}</b> : ${a.length ? `${plus ? "+" + plus + " " : ""}${moins ? "−" + moins + " " : ""}${!plus && !moins ? "quantités seulement" : ""}` : "liste créée"} (${pl(M.length, "outil")})</li>`; }).join("")}</ul>`,
      ids => { D_.modeleFait(ids, M, atG()); toast("Modèle copié"); }); }
  function actPlus(){
    feuille("Coffres et ateliers", `<div class="cfa-liste">
      <button type="button" class="cfa-a" data-p="bCfN"><b>+ Coffre</b><small>Nouveau coffre dans « ${esc(nomAt(atG()))} » (attribué à personne)</small></button>
      <button type="button" class="cfa-a" data-p="bAtN"><b>+ Atelier</b><small>Nouvel atelier et ses coffres</small></button>
      <button type="button" class="cfa-a" data-p="bAtX"><b>Renommer l'atelier</b><small>Mêmes codes QR</small></button>
      <button type="button" class="cfa-a" data-p="bPart"><b>Partager l'atelier</b><small>Collègues qui voient ces coffres</small></button>
      <button type="button" class="cfa-a" data-p="bMaj"><b>Relever les scans</b><small>Aller chercher les inventaires envoyés</small></button></div>`);
    document.querySelector(".cfa-fo").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; fermerF(); if (H) return setTimeout(() => plusPanneau(b.dataset.p), 0); const x = document.getElementById(b.dataset.p); if (x){ x.hidden = false; x.click(); } }); }
  function actEtat(){ const C = cfsAt(atG());
    feuille("Changer l'état d'un coffre", `<p class="cfa-aide">Ouvre la fiche du coffre, puis « Changer l'état… ».</p><div class="cfa-liste">${C.map(c => `<button type="button" class="cfa-a" data-o="${c.id}"><b>${esc(c.nom)}</b></button>`).join("")}</div>`);
    document.querySelector(".cfa-fo").addEventListener("click", e => { const b = e.target.closest("[data-o]"); if (!b) return; fermerF(); if (H) return setTimeout(() => feuilleEtat(b.dataset.o), 0); coffreOuvrir(b.dataset.o); setTimeout(() => { const x = document.getElementById("aEtat"); if (x) x.click(); }, 50); }); }
  async function actLocaux(){ let L = []; try { L = (await (await fetch("locaux.json", { cache:"no-store" })).json()).locaux || []; } catch(e) {}
    L = L.filter(l => !K.at[l.id]); if (!L.length) return toast("Aucun local à ajouter (locaux.json)");
    feuille("Créer les ateliers des locaux", `<p class="cfa-aide">Un atelier de coffres par local coché (sans coffre : ajoute-les ensuite avec « + Coffre » ou « + Atelier »).</p><div class="cfa-ck">${L.map(l => `<label><input type="checkbox" data-c value="${esc(l.id)}" checked><span><b>${esc(l.nom)}</b></span></label>`).join("")}</div>`,
      f => { const ids = coches(f), a = D_.locauxFait(L, ids); if (ids.length){ atS(a); dessiner(); dessinerAdm(); } }); }
  function annuler(u){ const j = K.ev[u]; if (!j || !j.und || j.x) return; const d = j.und;
    const apres = D_.scansApres(u);
    feuille("Annuler cette action", `<p>« ${esc(j.txt)} »</p><p class="cfa-aide">Ce qu'elle avait changé revient comme avant.${apres ? ` ${pl(apres, "scan")} reçu${apres > 1 ? "s" : ""} depuis reste${apres > 1 ? "nt" : ""} dans l'historique.` : ""}</p>`, () => {
      D_.annulerFait(u); dessiner(); dessinerAdm(); toast("Action annulée"); }, "Oui, annuler"); }
  function appliquerBR(){ const ids = Object.keys(BR).filter(id => K.cf[id]);
    feuille("Attributions · aperçu", `<p class="cfa-aide">Voici ce qui va changer. Aucun inventaire n'est lancé : utilise ensuite « Changement d'équipe… » si les équipes doivent refaire l'inventaire.</p>
      <ul class="cfa-ap">${ids.map(id => `<li><b>${esc(K.cf[id].nom)}</b> : ${esc(txtAf(K.cf[id].af, K.cf[id].at))} → <b>${esc(txtAf(BR[id], K.cf[id].at))}</b></li>`).join("")}</ul>`, () => {
      D_.attribuerFait(BR, atG()); BR = {}; dessiner(); dessinerAdm(); toast("Attributions appliquées"); }); }
  const brModif = (id, f) => { const a = JSON.parse(JSON.stringify(afDe(id) || {})); delete a.fige; delete a.t; f(a); if (memeAf(a, K.cf[id].af)) delete BR[id]; else BR[id] = a; dessinerAdm(); };

  /* ---------- panneau (hôte H) : ce que coffres.html faisait avec ses propres fenêtres, par l'API COFFRES ---------- */
  const fin = (t, p) => Promise.resolve(p).then(() => { dessiner(); dessinerAdm(); if (t) toast(t); });
  const champ = (id, lab, val, attr) => `<label class="cfa-chp"><span>${esc(lab)}</span><input id="${id}" value="${esc(val || "")}" ${attr || 'type="text" maxlength="40"'}></label>`;
  function ficheListe(id){ const c = K.cf[id]; if (!c) return; const cf = D_.cfDe(id) || c, mien = !!(cf.moi !== false);
    const L = (c.liste && c.liste.length) ? c.liste : c.prop ? c.prop.liste : [];
    feuille((mien ? "Liste · " : "Proposer une liste · ") + c.nom, (mien ? champ("cfaNm", "Nom du coffre", c.nom) : "")
      + `<label class="cfa-chp"><span>Contenu : un outil par ligne (« 2 x » devant pour la quantité)</span><textarea id="cfaLs" rows="9">${esc(D_.ecrireListe(L))}</textarea></label>`,
      f => { const nm = f.querySelector("#cfaNm"), l = D_.lireListe(f.querySelector("#cfaLs").value);
        fin(null, (async () => { if (nm && nm.value.trim() && nm.value.trim() !== c.nom) await COFFRES.renommerCoffre(id, nm.value); const r = await COFFRES.modifierContenu(id, l); toast(r === "propose" ? "Proposition envoyée à l'administrateur" : "Liste enregistrée"); })()); }, "Enregistrer"); }
  function feuilleEtat(id){ const c = K.cf[id]; if (!c) return; const s = etat(Object.assign({ id }, c));
    const o = (k, t, st, dis) => `<label><input type="radio" name="et" value="${k}"${dis ? " disabled" : ""}><span><b>${t}</b><small>${st}</small></span></label>`;
    feuille("État du coffre · " + c.nom, `<p class="cfa-aide">Pour régler un bogue. Rien n'est effacé : le changement est noté dans l'historique.</p><div class="cfa-rad">`
      + o("ok", "En fonctionnement normal", "Tout est vérifié; les manques signalés sont effacés; l'équipe actuelle en est responsable.")
      + o("rem", "Remise à faire", "L'équipe qui l'avait doit faire la remise, puis la nouvelle équipe le prend.", !s.der)
      + o("prise", "En attente de la nouvelle équipe", "Plus de remise : la prochaine équipe qui scanne fait la vérification complète.") + `</div>`,
      f => { const r = f.querySelector("input[name=et]:checked"); if (!r){ toast("Choisis un état"); return false; }
        fin(r.value === "ok" ? "Le coffre est en fonctionnement normal" : r.value === "rem" ? "Remise à faire par l'équipe qui l'avait" : "En attente de la nouvelle équipe", COFFRES.changerEtat(id, r.value)); }, "Changer l'état"); }
  function nouvelAtelier(){ feuille("Nouvel atelier", champ("cfaAn", "Nom du local ou de l'atelier", "") + champ("cfaAc", "Nombre de coffres", "10", 'type="number" min="0" max="40" inputmode="numeric"'),
    f => { const n = f.querySelector("#cfaAn").value.trim(); if (!n){ toast("Écris le nom de l'atelier"); return false; }
      fin("Atelier créé", COFFRES.creerAtelier(n, +f.querySelector("#cfaAc").value || 0).then(id => { if (id){ atS(id); try { localStorage.setItem("coffresAtelierChoisi", id); } catch(e){} } })); }, "Créer"); }
  function plusPanneau(k){ const at = atG(), a = K.at[at] || {};
    if (k === "bAtN") return nouvelAtelier();
    if (k === "bMaj") return COFFRES.releve().then(n => fin(n ? (n === 1 ? "1 inventaire à valider" : n + " inventaires à valider") : "Rien de nouveau"));
    if (!K.at[at]) return toast("Choisis d'abord un atelier");
    if (k === "bCfN") return feuille("Nouveau coffre · " + a.nom, champ("cfaCn", "Nom du coffre", "Coffre " + (cfsAt(at).length + 1)),
      f => { const n = f.querySelector("#cfaCn").value.trim(); if (!n) return false; fin("Coffre ajouté (attribué à personne)", COFFRES.ajouterCoffre(at, n)); }, "Ajouter");
    if (k === "bAtX") return feuille("Renommer l'atelier", champ("cfaRn", "Nouveau nom (mêmes codes QR)", a.nom),
      f => { const n = f.querySelector("#cfaRn").value.trim(); if (!n) return false; fin("Atelier renommé", COFFRES.renommerAtelier(at, n)); }, "Renommer");
    if (k === "bPart"){ const on = (K.part[at] && K.part[at].l) || [], P = Object.entries(COMPTES).filter(([id, c]) => id !== moi() && !c.eleve && id !== "claude.assistant").sort((x, y) => String(x[1].nom || x[0]).localeCompare(String(y[1].nom || y[0]), "fr"));
      return feuille("Partager « " + a.nom + " »", `<p class="cfa-aide">Les collègues cochés voient les coffres de cet atelier avec le même historique que toi, et les scans faits dans leurs cours arrivent chez toi aussi.</p>`
        + (P.length ? `<div class="cfa-ck">${P.map(([id, c]) => `<label><input type="checkbox" data-c value="${esc(id)}"${on.includes(id) ? " checked" : ""}><span><b>${esc(c.nom || id)}</b></span></label>`).join("")}</div>` : `<p>Aucun autre enseignant n'a de compte.</p>`),
        f => { fin("Partage enregistré", COFFRES.partager(at, coches(f))); }, "Enregistrer"); } }
  function qrPanneau(){ const at = atG(), C = cfsAt(at).filter(c => { const x = D_.cfDe(c.id); return !x || x.moi !== false; }); if (!C.length) return toast("Aucun coffre dans cet atelier.");
    feuille("Codes QR à imprimer · " + ((K.at[at] || {}).nom || ""), `<p class="cfa-aide">Coche les coffres à imprimer. À l'impression, garde l'échelle à 100 %.</p>${listeCoches(C, () => true, () => "")}`,
      f => { const ids = coches(f); if (!ids.length){ toast("Coche au moins un coffre"); return false; } H.imprimerQr(at, ids); }, "Imprimer"); }

  /* ---------- événements ---------- */
  function clic(e){ const t = e.target.closest("button"); if (!t || t.disabled) return; const d = t.dataset;
    if (d.ong){ ONG = d.ong; dessinerAdm(); if (t.classList.contains("cfa-ch")){ const o = Z.querySelector(".cfa-ong"); if (o) o.scrollIntoView({ behavior:"smooth", block:"start" }); } return; }
    if (d.rv){ D_.reglerVal(d.rv, atG()); dessinerAdm(); return; }
    if (d.vok){ D_.valider(d.cf, d.vok, true); dessiner(); dessinerAdm(); toast("Inventaire approuvé : l'état du coffre est mis à jour"); setTimeout(D_.publier, 300); return; }
    if (d.vno){ const box = t.closest(".cfa-v"); if (box.querySelector(".cfa-rn")) return;
      box.insertAdjacentHTML("beforeend", `<div class="cfa-rn"><input type="text" maxlength="140" placeholder="Note courte (ex. « recompter les clés »), sans nom d'élève"><button type="button" class="btn p rg" data-vnok="${esc(d.vno)}" data-cf="${d.cf}">Refuser</button></div>`); box.querySelector(".cfa-rn input").focus(); return; }
    if (d.vnok){ const n = t.parentNode.querySelector("input").value; D_.valider(d.cf, d.vnok, false, n); dessiner(); dessinerAdm(); toast("Inventaire refusé : l'état officiel ne change pas"); return; }
    if (d.lok || d.lno){ const ok = !!d.lok, u = d.lok || d.lno; if (!K.cf[d.cf]) return;
      D_.decisionListe(d.cf, u, ok, atG());
      dessiner(); dessinerAdm(); toast(ok ? "Liste approuvée" : "Liste refusée"); return; }
    if (d.elx){ const [id, el] = d.elx.split("|"); brModif(id, a => a.el = (a.el || []).filter(x => x !== el)); return; }
    if (d.mod && H) return ficheListe(d.mod);
    if (d.mod){ coffreOuvrir(d.mod); setTimeout(() => { const x = document.getElementById("aMod"); if (x && !x.hidden) x.click(); }, 30); return; }
    if (d.mm || d.mp || d.mx){ const L = modele(atG()); lireMod();
      if (d.mx) L.splice(+d.mx, 1); else { const x = L[+(d.mm || d.mp)]; x.q = Math.max(1, Math.min(99, x.q + (d.mp ? 1 : -1))); } dessinerAdm(); return; }
    if (d.jx){ annuler(d.jx); return; }
    switch (d.act){
      case "chg": return actChg(); case "ordre": return actOrdre(); case "modele": return actModele(); case "plus": return actPlus(); case "etat": return actEtat();
      case "qr": return H ? qrPanneau() : imprimerQr(); case "locaux": return actLocaux(); case "atN": return H ? nouvelAtelier() : document.getElementById("bAtN").click();
      case "brX": BR = {}; return dessinerAdm(); case "brOk": return appliquerBR();
      case "okTous": { D_.okTousFait(atG()); dessiner(); dessinerAdm(); toast("Inventaires approuvés"); return; }
      case "mAj": { lireMod(); modele(atG()).push({ q:1, n:"" }); dessinerAdm(); const t2 = Z.querySelectorAll("[data-mn]"); if (t2.length) t2[t2.length - 1].focus(); return; }
      case "mOk": { lireMod(); D_.modeleEnregistrer(atG(), modele(atG()), atG()); MOD = null; dessinerAdm(); toast("Modèle enregistré"); return; }
    } }
  const lireMod = () => { const L = modele(atG()); Z.querySelectorAll("[data-mn]").forEach(i => { if (L[+i.dataset.mn]) L[+i.dataset.mn].n = i.value; }); };
  function change(e){ const t = e.target, d = t.dataset;
    if (t.id === "cfaAt"){ atS(t.value); localStorage.setItem("coffresAtelierChoisi", atG()); BR = {}; MOD = null; dessiner(); dessinerAdm(); return; }
    if (d.eq){ brModif(d.eq, a => a.eq = t.value ? [+t.value] : []); return; }
    if (d.el){ if (t.value) brModif(d.el, a => a.el = [...new Set((a.el || []).concat(t.value))]); return; }
    if ("mde" in d && t.value){ const c = K.cf[t.value]; if (c){ MOD = { at:atG(), L:(c.liste || []).map(x => ({ q:x.q, n:x.n })) }; dessinerAdm(); toast("Modèle repris de " + c.nom + " : enregistre-le"); } return; }
  }
  return O;
})();
