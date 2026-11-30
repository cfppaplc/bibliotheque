/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — coffres-admin.js (29 nov.)
   Administration → Coffres (coffres.html?gestion=1&admin=1, ouvert dans le panneau d'administration).
   Jeremy : « que l'admin ait plus de contrôle et pas trop d'automatismes », « qu'il déclenche aussi lui-même les changements ».
   - État actuel en haut (chiffres de l'atelier choisi).
   - Actions déclenchées par l'administrateur : aperçu de ce qui va changer → Confirmer; chaque action est notée au journal et s'annule.
   - À valider : inventaires des élèves (En attente → Approuver / Refuser avec une note), listes proposées.
   - Attributions : l'administrateur choisit l'équipe ou les élèves de chaque coffre (plus d'attribution par le numéro du coffre).
   - Contenu : liste d'outils de chaque coffre et modèle commun de l'atelier, à copier.
   S'appuie sur les fonctions de coffres.html (K, etat, valider, journal, nouvelInventaire, elevesCoffre, registre…). Aucune nouvelle donnée d'élève. */
window.CF_ADMIN = (function(){
  const Q2 = new URLSearchParams(location.search);
  const O = { actif:false, demarrer, maj:() => { if (O.actif) dessinerAdm(); } };
  let ONG = "valider", BR = {}, Z = null;
  const pl = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
  const moi = () => window.__moi;
  const cfsAt = at => Object.entries(K.cf).filter(([, c]) => !c.x && c.at === at).map(([id, c]) => Object.assign({ id, moi:true }, c)).sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric:true }));
  const tousCfs = () => Object.entries(K.cf).filter(([, c]) => !c.x && K.at[c.at] && !K.at[c.at].x).map(([id, c]) => Object.assign({ id, moi:true }, c));
  const nomAt = at => (K.at[at] || {}).nom || "";

  function demarrer(){
    if (!(Q2.get("admin") === "1" && window.GERE)){
      /* chef de groupe (pas de panneau d'administration) : même outil, ouvert d'ici */
      if (window.GERE && window.ADMIN && !(COMPTES[moi()] || {}).admin && !document.getElementById("bCfAdm")){ const b = document.createElement("button"); b.className = "btn m"; b.id = "bCfAdm"; b.textContent = "Gérer les coffres";
        b.onclick = () => { location.search = "?gestion=1&admin=1"; }; const ba = document.querySelector("#vueProf .barre"); if (ba) ba.prepend(b); }
      return; }
    O.actif = true; document.body.classList.add("cfa-on");
    Z = document.createElement("div"); Z.id = "cfAdm"; Z.className = "cfa"; document.querySelector("#vueProf main").prepend(Z);
    Z.addEventListener("click", clic); Z.addEventListener("change", change);
    ONG = Q2.get("ong") || (aValider().length ? "valider" : "attrib");
    dessinerAdm();
  }

  /* ---------- données ---------- */
  function aValider(){ const L = [];
    tousCfs().forEach(cf => { const s = etat(cf);
      s.attente.forEach(e => L.push({ t:"scan", cf, e, u:UID.get(e), d:e.d }));
      s.props.forEach(e => L.push({ t:"lp", cf, e, u:UID.get(e), d:e.d }));
      if (cf.prop && !(cf.liste || []).length) L.push({ t:"prop", cf, d:cf.prop.t || cf.t }); });
    return L.sort((a, b) => a.d - b.d); }
  const P = () => registre();
  const elevesAt = at => { const R = P(); return Object.entries(R.el || {}).filter(([, e]) => !e.x && (!atsGroupe(R, e.g).length || atsGroupe(R, e.g).includes(at))).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (a.p || "").localeCompare(b.p || "", "fr")); };
  const nbEquipes = at => Math.max(cfsAt(at).length, ...elevesAt(at).map(e => +e.eq || 0), 1);
  const afDe = id => BR[id] || (K.cf[id] || {}).af || null;
  const txtAf = (af, at) => { if (!af) return "Ancienne règle (numéro du coffre)"; const R = P(), eq = af.eq || [], el = (af.el || []).map(i => (R.el || {})[i]).filter(e => e && !e.x);
    const t = eq.map(n => "Équipe " + n).concat(el.map(e => e.p || ("code " + e.c))); return t.length ? t.join(", ") : "Personne"; };
  const memeAf = (a, b) => JSON.stringify([(a && a.eq) || [], ((a && a.el) || []).slice().sort()]) === JSON.stringify([(b && b.eq) || [], ((b && b.el) || []).slice().sort()]);

  /* ---------- dessin ---------- */
  function dessinerAdm(){
    if (!Z) return; if (ONG === "contenu" && Z.querySelector("[data-mn]")) lireMod(); const A = ateliers(); if (!K.at[AT] || K.at[AT].x) AT = (A[0] || [])[0] || "";
    const C = AT ? cfsAt(AT) : [], S = C.map(cf => [cf, etat(cf)]), V = aValider(), Vat = V.filter(x => x.cf.at === AT);
    const comp = S.filter(([, s]) => s.c === "v" && !s.att).length, inc = S.filter(([, s]) => s.c === "r").length, chg = S.filter(([, s]) => s.att).length, sans = C.filter(c => { const L = c.af ? elevesCoffre(c.id) : ancienneRegle(c.nom, c.at); return !L.length; }).length;
    const chif = (n, t, k, cls) => `<button type="button" class="cfa-ch${cls ? " " + cls : ""}" data-ong="${k}"><b>${n}</b><span>${t}</span></button>`;
    const ongs = [["valider", "À valider", V.length], ["attrib", "Attributions"], ["contenu", "Contenu"], ["journal", "Journal"]];
    Z.innerHTML = `<div class="cfa-t"><div><h1>Coffres</h1><p>Tu attribues les coffres, tu valides les inventaires et tu déclenches les changements. Rien ne change tout seul.</p></div>
      ${A.length ? `<label class="cfa-at"><span>Atelier</span><select id="cfaAt">${A.map(([id, a]) => `<option value="${id}"${id === AT ? " selected" : ""}>${esc(a.nom)}</option>`).join("")}</select></label>` : ""}</div>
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
    const rv = regVal("");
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
    const n = nbEquipes(AT), E = elevesAt(AT), R = P();
    if (!C.length) return `<div class="cfa-rien">Aucun coffre dans cet atelier.</div>`;
    const prises = new Set(); C.forEach(c => ((afDe(c.id) || {}).eq || []).forEach(x => prises.add(x)));
    const eqSans = [...new Set(E.map(e => +e.eq || 0).filter(Boolean))].filter(x => !prises.has(x)).sort((a, b) => a - b);
    return `<p class="cfa-aide">Choisis l'équipe (ou les élèves) de chaque coffre. Les changements restent en brouillon jusqu'à « Voir l'aperçu » → « Confirmer ». Changer une attribution ne lance pas d'inventaire : utilise « Changement d'équipe… » quand tu es prêt.</p>
      ${eqSans.length ? `<p class="cfa-note">Équipes sans coffre dans cet atelier : ${eqSans.map(x => "équipe " + x).join(", ")}.</p>` : ""}
      ${!E.length ? `<p class="cfa-note">Aucun élève du registre sur cet appareil pour ce local : ouvre « Groupes et élèves » une fois pour les charger.</p>` : ""}
      <div class="cfa-al">${C.map(c => { const af = afDe(c.id) || {}, eq = (af.eq || [])[0] || "", el = (af.el || []).map(i => Object.assign({ id:i }, (R.el || {})[i] || {})).filter(e => !e.x), ch = !!BR[c.id];
        const membres = (c.af || BR[c.id] ? elevesCoffre(c.id) : ancienneRegle(c.nom, c.at)); const mb = BR[c.id] ? E.filter(e => (eq && +e.eq === +eq) || (af.el || []).includes(e.id)) : membres.map(i => (R.el || {})[i]).filter(Boolean);
        return `<div class="cfa-ar${ch ? " ch" : ""}" data-cf="${c.id}"><div class="cfa-an"><b>${esc(c.nom)}</b><small>${ch ? "Brouillon · avant : " + esc(txtAf(c.af, c.at)) : mb.length ? esc(mb.map(e => e.p || e.c).join(", ")) : "Fermé aux élèves"}</small></div>
          <label class="cfa-sel"><span>Équipe</span><select data-eq="${c.id}"><option value="">Aucune</option>${Array.from({ length:n }, (_, i) => i + 1).map(k => `<option value="${k}"${+eq === k ? " selected" : ""}>Équipe ${k}</option>`).join("")}</select></label>
          <div class="cfa-els">${el.map(e => `<span class="cfa-elc">${esc(e.p || "code " + e.c)}<button type="button" aria-label="Retirer" data-elx="${c.id}|${esc(e.id)}">×</button></span>`).join("")}
            <select data-el="${c.id}" aria-label="Ajouter un élève"><option value="">+ Élève</option>${E.filter(e => !(af.el || []).includes(e.id)).map(e => `<option value="${esc(e.id)}">${esc(e.p || "?")}${e.c ? " · " + esc(e.c) : ""}${e.eq ? " (équipe " + e.eq + ")" : ""}</option>`).join("")}</select></div></div>`; }).join("")}</div>`;
  }

  function editeurModele(){ const L = modele(AT); return `<div class="cfa-mod" id="cfaMod">${L.map((x, i) => `<div class="cfa-mr"><span class="cfa-st"><button type="button" data-mm="${i}" aria-label="Moins">−</button><b>${x.q}</b><button type="button" data-mp="${i}" aria-label="Plus">+</button></span><input type="text" data-mn="${i}" value="${esc(x.n)}" maxlength="60" placeholder="Nom de l'outil"><button type="button" class="cfa-x" data-mx="${i}" aria-label="Retirer">×</button></div>`).join("")}
    <div class="cfa-btns"><button type="button" class="btn" data-act="mAj">+ Ajouter un outil</button>${cfsAt(AT).some(c => (c.liste || []).length) ? `<select data-mde=""><option value="">Partir de la liste d'un coffre…</option>${cfsAt(AT).filter(c => (c.liste || []).length).map(c => `<option value="${c.id}">${esc(c.nom)}</option>`).join("")}</select>` : ""}<span class="esp"></span><button type="button" class="btn p" data-act="mOk">Enregistrer le modèle</button></div></div>`; }
  let MOD = null;
  const modele = at => { if (MOD && MOD.at === at) return MOD.L; const m = ((K.reg || {})["mod|" + at] || {}).liste || []; MOD = { at, L:m.map(x => ({ q:x.q, n:x.n })) }; return MOD.L; };
  function pContenu(C, S){
    return `<div class="cfa-g2"><div class="cfa-c"><h3>Modèle commun · ${esc(nomAt(AT))}</h3><p class="cfa-aide">La liste type d'un coffre de cet atelier. « Copier le modèle… » la met dans les coffres que tu choisis (aperçu avant).</p>${editeurModele()}</div>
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
    document.body.appendChild(f); requestAnimationFrame(() => f.classList.add("on"));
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
  function actChg(){ const C = cfsAt(AT);
    deuxTemps("Changement d'équipe", () => `<p class="cfa-aide">Choisis les coffres et comment l'inventaire se fait. Les équipes qui prennent les coffres sont celles de l'onglet Attributions.</p>
      <div class="cfa-rad"><label><input type="radio" name="m" value="rem" checked><span><b>Remise puis prise</b><small>L'équipe qui quitte fait la remise, puis la nouvelle équipe prend le coffre.</small></span></label>
      <label><input type="radio" name="m" value="prise"><span><b>Prise directe</b><small>Début d'année : la nouvelle équipe fait la vérification complète.</small></span></label></div>
      ${listeCoches(C, c => !etat(c).att, c => { const s = etat(c); return s.att ? "Déjà en changement" : s.der ? "À " + nomDe(s.der).replace(/<[^>]+>/g, "") : "Pas encore pris"; })}`,
      (ids, o) => `<ul class="cfa-ap">${ids.map(id => { const c = Object.assign({ id }, K.cf[id]), s = etat(c), q = (codesEquipe(id) || []).length; return `<li><b>${esc(c.nom)}</b> : ${o.m === "rem" && s.der ? "remise par " + nomDe(s.der) + ", puis prise" : "prise par la nouvelle équipe"} · ${q ? "attribué à " + esc(txtAf(c.af, c.at)) : "<span class=\"cfa-warn\">attribué à personne : fermé aux élèves</span>"}</li>`; }).join("")}</ul>`,
      (ids, o) => { const av = {}; ids.forEach(id => av[id] = { tour:K.cf[id].tour || 0, chg:!!K.cf[id].chg }); const N = nouvelInventaire(ids);
        if (o.m === "prise") ids.forEach(id => { K.cf[id].chg = false; });
        journal("Changement d'équipe (" + (o.m === "rem" ? "remise puis prise" : "prise directe") + ") : " + ids.map(id => K.cf[id].nom).join(", "), { cf:av, ev:N }); sauver(); setTimeout(publier, 300); toast("Changement d'équipe lancé"); }, "Lancer le changement"); }
  function actOrdre(){ const C = cfsAt(AT).filter(c => Object.keys(etat(c).mq).length);
    deuxTemps("Remettre en ordre", () => `<p class="cfa-aide">Les manques signalés sont effacés de l'état (ils restent dans l'historique).</p>${listeCoches(C, () => true, c => Object.keys(etat(c).mq).join(", "))}`,
      ids => `<ul class="cfa-ap">${ids.map(id => `<li><b>${esc(K.cf[id].nom)}</b> : ${esc(Object.keys(etat(Object.assign({ id }, K.cf[id])).mq).join(", "))} → complet</li>`).join("")}</ul>`,
      ids => { const N = []; ids.forEach(id => { const u = "r" + nid(), t = Date.now(); K.ev[u] = { cf:id, k:"regle", d:t, t, par:moi() }; N.push(u); });
        journal("Remis en ordre : " + ids.map(id => K.cf[id].nom).join(", "), { ev:N }); sauver(); toast("Coffres remis en ordre"); }); }
  function actModele(){ const M = modele(AT).filter(x => String(x.n).trim()), C = cfsAt(AT);
    if (!M.length){ ONG = "contenu"; dessinerAdm(); toast("Écris d'abord le modèle de l'atelier"); return; }
    deuxTemps("Copier le modèle", () => `<p class="cfa-aide">Le modèle (${pl(M.length, "outil")}) remplace la liste des coffres cochés.</p>${listeCoches(C, c => !(c.liste || []).length, c => (c.liste || []).length ? pl(c.liste.length, "outil") : "Liste à faire")}`,
      ids => `<ul class="cfa-ap">${ids.map(id => { const a = (K.cf[id].liste || []).map(x => x.n.toLowerCase()), b = M.map(x => x.n.toLowerCase()), plus = b.filter(x => !a.includes(x)).length, moins = a.filter(x => !b.includes(x)).length;
        return `<li><b>${esc(K.cf[id].nom)}</b> : ${a.length ? `${plus ? "+" + plus + " " : ""}${moins ? "−" + moins + " " : ""}${!plus && !moins ? "quantités seulement" : ""}` : "liste créée"} (${pl(M.length, "outil")})</li>`; }).join("")}</ul>`,
      ids => { const av = {}; ids.forEach(id => { const c = K.cf[id]; av[id] = { liste:c.liste || [], tl:c.tl || 0 }; c.liste = M.map(x => ({ q:x.q, n:String(x.n).trim().slice(0, 60) })); delete c.prop; c.tl = c.t = Date.now(); });
        journal("Modèle copié dans " + ids.map(id => K.cf[id].nom).join(", "), { cf:av }); sauver(); toast("Modèle copié"); }); }
  function actPlus(){
    feuille("Coffres et ateliers", `<div class="cfa-liste">
      <button type="button" class="cfa-a" data-p="bCfN"><b>+ Coffre</b><small>Nouveau coffre dans « ${esc(nomAt(AT))} » (attribué à personne)</small></button>
      <button type="button" class="cfa-a" data-p="bAtN"><b>+ Atelier</b><small>Nouvel atelier et ses coffres</small></button>
      <button type="button" class="cfa-a" data-p="bAtX"><b>Renommer l'atelier</b><small>Mêmes codes QR</small></button>
      <button type="button" class="cfa-a" data-p="bPart"><b>Partager l'atelier</b><small>Collègues qui voient ces coffres</small></button>
      <button type="button" class="cfa-a" data-p="bMaj"><b>Relever les scans</b><small>Aller chercher les inventaires envoyés</small></button></div>`);
    document.querySelector(".cfa-fo").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; fermerF(); const x = document.getElementById(b.dataset.p); if (x){ x.hidden = false; x.click(); } }); }
  function actEtat(){ const C = cfsAt(AT);
    feuille("Changer l'état d'un coffre", `<p class="cfa-aide">Ouvre la fiche du coffre, puis « Changer l'état… ».</p><div class="cfa-liste">${C.map(c => `<button type="button" class="cfa-a" data-o="${c.id}"><b>${esc(c.nom)}</b></button>`).join("")}</div>`);
    document.querySelector(".cfa-fo").addEventListener("click", e => { const b = e.target.closest("[data-o]"); if (!b) return; fermerF(); coffreOuvrir(b.dataset.o); setTimeout(() => { const x = document.getElementById("aEtat"); if (x) x.click(); }, 50); }); }
  async function actLocaux(){ let L = []; try { L = (await (await fetch("locaux.json", { cache:"no-store" })).json()).locaux || []; } catch(e) {}
    L = L.filter(l => !K.at[l.id]); if (!L.length) return toast("Aucun local à ajouter (locaux.json)");
    feuille("Créer les ateliers des locaux", `<p class="cfa-aide">Un atelier de coffres par local coché (sans coffre : ajoute-les ensuite avec « + Coffre » ou « + Atelier »).</p><div class="cfa-ck">${L.map(l => `<label><input type="checkbox" data-c value="${esc(l.id)}" checked><span><b>${esc(l.nom)}</b></span></label>`).join("")}</div>`,
      f => { const ids = coches(f); ids.forEach(id => { const l = L.find(x => x.id === id); K.at[id] = { nom:l.nom, t:Date.now() }; }); if (ids.length){ AT = ids[0]; journal("Ateliers créés à partir des locaux : " + ids.map(id => K.at[id].nom).join(", ")); sauver(); dessiner(); dessinerAdm(); } }); }
  function annuler(u){ const j = K.ev[u]; if (!j || !j.und || j.x) return; const d = j.und;
    const apres = Object.values(K.ev).filter(e => (e.k === "ok" || e.k === "manque") && e.d > j.d && d.cf && d.cf[e.cf]).length;
    feuille("Annuler cette action", `<p>« ${esc(j.txt)} »</p><p class="cfa-aide">Ce qu'elle avait changé revient comme avant.${apres ? ` ${pl(apres, "scan")} reçu${apres > 1 ? "s" : ""} depuis reste${apres > 1 ? "nt" : ""} dans l'historique.` : ""}</p>`, () => {
      const t = Date.now(); for (const id in d.cf || {}) if (K.cf[id]) Object.assign(K.cf[id], d.cf[id], { t });
      (d.ev || []).forEach(x => { if (K.ev[x]) Object.assign(K.ev[x], { x:1, t }); });
      j.x = 1; j.t = t; journal("Annulé : " + j.txt); sauver(); setTimeout(publier, 300); dessiner(); dessinerAdm(); toast("Action annulée"); }, "Oui, annuler"); }
  function appliquerBR(){ const ids = Object.keys(BR).filter(id => K.cf[id]);
    feuille("Attributions · aperçu", `<p class="cfa-aide">Voici ce qui va changer. Aucun inventaire n'est lancé : utilise ensuite « Changement d'équipe… » si les équipes doivent refaire l'inventaire.</p>
      <ul class="cfa-ap">${ids.map(id => `<li><b>${esc(K.cf[id].nom)}</b> : ${esc(txtAf(K.cf[id].af, K.cf[id].at))} → <b>${esc(txtAf(BR[id], K.cf[id].at))}</b></li>`).join("")}</ul>`, () => {
      const av = {}; ids.forEach(id => { av[id] = { af:K.cf[id].af || null }; K.cf[id].af = Object.assign({}, BR[id], { t:Date.now() }); K.cf[id].t = Date.now(); });
      journal("Attribution : " + ids.map(id => K.cf[id].nom + " → " + txtAf(K.cf[id].af, K.cf[id].at)).join("; "), { cf:av }); BR = {}; sauver(); setTimeout(publier, 300); dessiner(); dessinerAdm(); toast("Attributions appliquées"); }); }
  const brModif = (id, f) => { const a = JSON.parse(JSON.stringify(afDe(id) || {})); delete a.fige; delete a.t; f(a); if (memeAf(a, K.cf[id].af)) delete BR[id]; else BR[id] = a; dessinerAdm(); };

  /* ---------- événements ---------- */
  function clic(e){ const t = e.target.closest("button"); if (!t || t.disabled) return; const d = t.dataset;
    if (d.ong){ ONG = d.ong; dessinerAdm(); if (t.classList.contains("cfa-ch")){ const o = Z.querySelector(".cfa-ong"); if (o) o.scrollIntoView({ behavior:"smooth", block:"start" }); } return; }
    if (d.rv){ K.reg = K.reg || {}; K.reg.val = { v:d.rv, t:Date.now() }; journal("Validation des inventaires : " + (d.rv === "admin" ? "administrateur seulement" : "administrateur et enseignants de l'atelier")); sauver(); dessinerAdm(); return; }
    if (d.vok){ valider(d.cf, d.vok, true); dessiner(); dessinerAdm(); toast("Inventaire approuvé : l'état du coffre est mis à jour"); setTimeout(publier, 300); return; }
    if (d.vno){ const box = t.closest(".cfa-v"); if (box.querySelector(".cfa-rn")) return;
      box.insertAdjacentHTML("beforeend", `<div class="cfa-rn"><input type="text" maxlength="140" placeholder="Note courte (ex. « recompter les clés »), sans nom d'élève"><button type="button" class="btn p rg" data-vnok="${esc(d.vno)}" data-cf="${d.cf}">Refuser</button></div>`); box.querySelector(".cfa-rn input").focus(); return; }
    if (d.vnok){ const n = t.parentNode.querySelector("input").value; valider(d.cf, d.vnok, false, n); dessiner(); dessinerAdm(); toast("Inventaire refusé : l'état officiel ne change pas"); return; }
    if (d.lok || d.lno){ const ok = !!d.lok, u = d.lok || d.lno, c = K.cf[d.cf]; if (!c) return;
      if (u === "prop"){ if (ok){ c.liste = c.prop.liste; c.tl = Date.now(); } delete c.prop; c.t = Date.now(); journal((ok ? "Liste approuvée : " : "Liste refusée : ") + c.nom); sauver(); }
      else { valider(d.cf, u, ok); journal((ok ? "Liste proposée approuvée : " : "Liste proposée refusée : ") + c.nom); sauver(); }
      dessiner(); dessinerAdm(); toast(ok ? "Liste approuvée" : "Liste refusée"); return; }
    if (d.elx){ const [id, el] = d.elx.split("|"); brModif(id, a => a.el = (a.el || []).filter(x => x !== el)); return; }
    if (d.mod){ coffreOuvrir(d.mod); setTimeout(() => { const x = document.getElementById("aMod"); if (x && !x.hidden) x.click(); }, 30); return; }
    if (d.mm || d.mp || d.mx){ const L = modele(AT); lireMod();
      if (d.mx) L.splice(+d.mx, 1); else { const x = L[+(d.mm || d.mp)]; x.q = Math.max(1, Math.min(99, x.q + (d.mp ? 1 : -1))); } dessinerAdm(); return; }
    if (d.jx){ annuler(d.jx); return; }
    switch (d.act){
      case "chg": return actChg(); case "ordre": return actOrdre(); case "modele": return actModele(); case "plus": return actPlus(); case "etat": return actEtat();
      case "qr": return imprimerQr(); case "locaux": return actLocaux(); case "atN": return document.getElementById("bAtN").click();
      case "brX": BR = {}; return dessinerAdm(); case "brOk": return appliquerBR();
      case "okTous": { const V = aValider().filter(x => x.t === "scan" && x.e.k === "ok"); V.forEach(x => valider(x.cf.id, x.u, true)); journal(pl(V.length, "inventaire") + " « Tout est là » approuvé" + (V.length > 1 ? "s" : "")); sauver(); dessiner(); dessinerAdm(); toast("Inventaires approuvés"); return; }
      case "mAj": { lireMod(); modele(AT).push({ q:1, n:"" }); dessinerAdm(); const t2 = Z.querySelectorAll("[data-mn]"); if (t2.length) t2[t2.length - 1].focus(); return; }
      case "mOk": { lireMod(); const L = modele(AT).map(x => ({ q:x.q, n:String(x.n).trim().slice(0, 60) })).filter(x => x.n), av = ((K.reg || {})["mod|" + AT] || {}).liste;
        K.reg = K.reg || {}; K.reg["mod|" + AT] = { liste:L, t:Date.now() }; MOD = null; journal("Modèle de l'atelier enregistré (" + pl(L.length, "outil") + ")"); sauver(); dessinerAdm(); toast("Modèle enregistré"); return; }
    } }
  const lireMod = () => { const L = modele(AT); Z.querySelectorAll("[data-mn]").forEach(i => { if (L[+i.dataset.mn]) L[+i.dataset.mn].n = i.value; }); };
  function change(e){ const t = e.target, d = t.dataset;
    if (t.id === "cfaAt"){ AT = t.value; localStorage.setItem("coffresAtelierChoisi", AT); BR = {}; MOD = null; dessiner(); dessinerAdm(); return; }
    if (d.eq){ brModif(d.eq, a => a.eq = t.value ? [+t.value] : []); return; }
    if (d.el){ if (t.value) brModif(d.el, a => a.el = [...new Set((a.el || []).concat(t.value))]); return; }
    if ("mde" in d && t.value){ const c = K.cf[t.value]; if (c){ MOD = { at:AT, L:(c.liste || []).map(x => ({ q:x.q, n:x.n })) }; dessinerAdm(); toast("Modèle repris de " + c.nom + " : enregistre-le"); } return; }
  }
  return O;
})();
