/* © 2026 Jérémy Raymond. Tous droits réservés. Métier+ — mes-groupes.js (3 déc.)
   Jeremy : « je n'aime pas la page Gestion d'atelier, elle devrait disparaître; un panneau avec leurs fonctions réduites, qu'on renomme »
   → « Mes groupes » : panneau par-dessus la page (menu du compte des enseignants), ses groupes (les siens et ceux qui lui sont partagés,
   window.CLASSE de js/classe-donnees.js), la liste des élèves et le dossier complet de chacun (js/dossier-eleve.js : absences, avis,
   commandes, formations, équipe, Message, Rendez-vous). Aucune donnée nouvelle : mêmes sources que l'ancienne Gestion d'atelier.
   window.mpMesGroupes.ouvrir() / fermer() */
(function(){
  "use strict";
  if (window.mpMesGroupes) return;
  const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  const norm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const V = { css:"css/mes-groupes.css?v=3", dcss:"css/dossier-eleve.css?v=12", djs:"js/dossier-eleve.js?v=18", cl:"js/classe-donnees.js?v=5", cf:"coffre.js?v=295" };
  const CH = {};
  const script = src => CH[src] || (CH[src] = new Promise(ok => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.head.appendChild(s); }));
  const css = href => { if (!document.querySelector('link[href^="' + href.split("?")[0] + '"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); } };
  let OV = null, G = "", GR = [], EL = [], REG = null;
  const NOMS_DEP = g => { const m = /^(\d\d)(\d\d)/.exec(g); return m ? "depuis " + ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."][+m[2] - 1] + " 20" + m[1] : ""; };
  const prog = g => /EGI/i.test(g) ? "Entretien général d'immeubles" : /PLC/i.test(g) ? "Plomberie et chauffage" : "";

  async function ouvrir(){
    if (OV) return; css(V.css);
    OV = document.createElement("div"); OV.id = "mgOv"; OV.setAttribute("role", "dialog"); OV.setAttribute("aria-modal", "true"); OV.setAttribute("aria-label", "Mes groupes");
    OV.innerHTML = '<div class="mg-box"><div class="mg-tete"><div><h2>Mes groupes</h2><p>Tes groupes et le dossier de chaque élève</p></div><button type="button" class="mg-x" aria-label="Fermer">✕</button></div>'
      + '<div class="mg-grs" role="group" aria-label="Groupe"></div><div class="mg-corps"><p class="mg-vide">Chargement de tes groupes…</p></div></div>';
    document.body.appendChild(OV); document.documentElement.classList.add("mg-ouvert");
    requestAnimationFrame(() => OV && OV.classList.add("vu"));
    OV.querySelector(".mg-x").onclick = fermer; OV.addEventListener("click", ev => { if (ev.target === OV) fermer(); });
    OV._k = ev => { if (ev.key === "Escape" && !document.querySelector("dialog[open]")) fermer(); }; document.addEventListener("keydown", OV._k);
    try {
      if (!window.COFFRE) await script(V.cf);
      try { if (!window.__moi && window.ACCES && ACCES.session) { const s = typeof ACCES.session === "function" ? ACCES.session() : ACCES.session; if (s && s.id) window.__moi = s.id; } } catch(e){}   /* compte de la bibliothèque (comme admin-sec-classe.js) */
      if (!window.SYNC) await script("sync-partage.js");
      if (!window.CLASSE) await script(V.cl);
      if (!window.CLASSE) throw new Error("module");
      await CLASSE.pret(); GR = (await CLASSE.groupes()).filter(x => x.nb > 0);
    } catch(e){ if (OV) OV.querySelector(".mg-corps").innerHTML = '<p class="mg-vide">Tes groupes n\'ont pas pu être chargés. Vérifie que tu es connecté, puis réessaie.</p>'; return; }
    if (!OV) return;
    if (!GR.length) { OV.querySelector(".mg-corps").innerHTML = '<p class="mg-vide">Aucun groupe pour l\'instant. Quand un groupe est partagé avec toi (Administration), il apparaît ici.</p>'; return; }
    let g0 = ""; try { g0 = localStorage.getItem("mgGroupe") || ""; } catch(e){}
    G = GR.some(x => x.g === g0) ? g0 : GR[0].g;
    const Z = OV.querySelector(".mg-grs");
    Z.innerHTML = GR.map(x => '<button type="button" data-g="' + esc(x.g) + '"><b>' + esc(x.g) + '</b><small>' + x.nb + ' élève' + (x.nb > 1 ? "s" : "") + '</small></button>').join("");
    Z.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { G = b.dataset.g; try { localStorage.setItem("mgGroupe", G); } catch(e){} groupe(); });
    groupe();
  }
  async function groupe(){
    if (!OV) return; OV.querySelectorAll(".mg-grs [data-g]").forEach(b => { const on = b.dataset.g === G; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    const C = OV.querySelector(".mg-corps"), x = GR.find(y => y.g === G) || {};
    EL = (await CLASSE.eleves(G)).sort((a, b) => String(a.p).localeCompare(String(b.p), "fr")); REG = null;
    try { REG = await CLASSE.registre(G); } catch(e){}
    if (!OV) return;
    const ens = (x.enseignants || []).length;
    C.innerHTML = '<div class="mg-info"><div><b>' + esc(G) + '</b><span>' + esc([prog(G), NOMS_DEP(G)].filter(Boolean).join(" · ")) + '</span></div>'
      + '<span class="mg-chiffre"><b>' + EL.length + '</b> élève' + (EL.length > 1 ? "s" : "") + (ens ? ' · ' + ens + ' enseignant' + (ens > 1 ? "s" : "") + ' partagé' + (ens > 1 ? "s" : "") : "") + '</span>'
      + '<div class="mg-pc" data-pc hidden></div><button type="button" class="mg-msgb" data-mgm aria-expanded="false">Message au groupe</button></div>'
      + '<div class="mg-mz" data-mgz hidden></div><div class="mg-auj" data-auj hidden></div>'
      + '<input class="mg-ch" type="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Cherche un élève" aria-label="Cherche un élève (prénom)">'
      + '<div class="mg-els">' + EL.map(e => { const R = REG && REG.eleves.find(y => y.id === e.id), O = REG ? REG.outils : [], f = R ? R.f : {}, fait = O.filter(o => (f[o.id] || {}).etat === "forme").length;
        return '<button type="button" class="mg-el" data-id="' + esc(e.id) + '" data-n="' + esc(norm(e.p)) + '"><span class="mg-av">' + esc(String(e.p || "?").charAt(0).toUpperCase()) + '</span><span class="mg-q"><b>' + esc(e.p) + '</b><small>'
          + esc(["N° " + (e.c || "—"), e.eq ? "Équipe " + e.eq : ""].filter(Boolean).join(" · ")) + '</small></span>'
          + (O.length ? '<span class="mg-fo" title="Formations">' + fait + '<small>/' + O.length + '</small></span>' : '') + '</button>'; }).join("") + '</div>';
    const ch = C.querySelector(".mg-ch"); ch.oninput = () => { const q = norm(ch.value).trim(); C.querySelectorAll(".mg-el").forEach(b => b.hidden = !!q && !b.dataset.n.includes(q)); };
    C.querySelectorAll(".mg-el").forEach(b => b.onclick = () => dossier(b.dataset.id));
    const g = G; enrichir({ g, EL, REG, actif:() => !!OV && G === g, carte:id => OV && OV.querySelector('.mg-el[data-id="' + CSS.escape(id) + '"] .mg-q'),
      pc:C.querySelector("[data-pc]"), btn:C.querySelector("[data-mgm]"), mz:C.querySelector("[data-mgz]"), auj:C.querySelector("[data-auj]") });
  }
  /* 3 déc. (idées 1 à 4 approuvées par Jeremy; « même fonction sur le panneau admin ») : formations à signer (registre), message au groupe,
     prochain cours, absences du jour et avis. Partagé avec Administration → Gestion de classe (js/admin-sec-classe.js) : window.mpMesGroupes.enrichir(ctx)
     ctx = { g, EL (élèves), REG (registre), actif(), carte(id) → élément où poser les pastilles, pc, btn, mz, auj (zones) } */
  const CACHE = {};
  function enrichir(x){
    x.EL.forEach(e => { const R = x.REG && x.REG.eleves.find(y => y.id === e.id), f = R ? R.f : {}, n = (x.REG ? x.REG.outils : []).filter(o => (f[o.id] || {}).etat === "demo").length;
      if (n) pastille(x, e.id, "dm", n + " à signer", n + " démonstration" + (n > 1 ? "s" : "") + " à signer"); });
    if (x.btn && x.mz) x.btn.onclick = () => messageGroupe(x);
    if (x.pc) prochainCours(x); if (x.auj) jourEtAvis(x);
  }
  function pastille(x, id, k, t, titre){ const b = x.carte(id); if (!b || b.querySelector(".mg-p." + k)) return;
    let z = b.querySelector(".mg-ps"); if (!z) { z = document.createElement("span"); z.className = "mg-ps"; b.appendChild(z); }
    const s = document.createElement("i"); s.className = "mg-p " + k; s.textContent = t; s.title = titre || t; z.appendChild(s); }
  const SB = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const rpc = async (f, b) => { const r = await fetch(SB + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(b) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const jeton = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || '""') || ""; } catch(e){} return { p_ens:id, p_jeton:j }; };
  const isoJ = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  /* absences déclarées pour aujourd'hui (du ≤ aujourd'hui ≤ au) et avis du magasinier des 30 derniers jours, sans rien déchiffrer */
  async function jourEtAvis(x){
    const J = jeton(), Z = x.auj, auj = isoJ(new Date()); if (!J.p_ens || !J.p_jeton) return;
    let D = CACHE[x.g]; if (!D || D.j !== auj || Date.now() - D.t > 120000) {
      const d30 = Date.now() - 30 * 864e5, L = x.EL.filter(e => e.c); D = { t:Date.now(), j:auj, abs:[], avis:{} };
      let i = 0; const un = async () => { while (i < L.length) { const e = L[i++], b = Object.assign({ p_code:String(e.c) }, J);
        const [A, V] = await Promise.all([rpc("absence_prof_eleve", b).catch(() => null), rpc("panier_dossier_avis", b).catch(() => null)]);
        if (Array.isArray(A) && A.some(a => a.du && a.du <= auj && (a.au || a.du) >= auj)) D.abs.push(e.id);
        const n = Array.isArray(V) ? V.filter(v => new Date(v.t).getTime() >= d30).length : 0; if (n) D.avis[e.id] = n; } };
      await Promise.all([un(), un(), un(), un()]); CACHE[x.g] = D; }
    if (!x.actif()) return;
    D.abs.forEach(id => pastille(x, id, "ab", "Absent aujourd'hui"));
    for (const id in D.avis) pastille(x, id, "av", D.avis[id] + " avis", D.avis[id] + " avis du magasinier (30 jours)");
    const noms = x.EL.filter(e => D.abs.includes(e.id)).map(e => e.p);
    Z.hidden = false; Z.innerHTML = noms.length ? '<b>Absent' + (noms.length > 1 ? "s" : "") + ' aujourd\'hui</b> ' + noms.map(esc).join(", ") : "<b>Aujourd'hui</b> aucune absence déclarée";
  }
  /* prochain cours du groupe : horaire des enseignants (horaires/groupes.chiffre.json, lu avec la session de la bibliothèque) */
  let HOR = null;
  async function prochainCours(x){ const g = x.g, Z = x.pc;
    try { if (!HOR) HOR = await ACCES.lireProtege("horaires/groupes.chiffre.json"); } catch(e){ return; }
    if (!HOR || !HOR.horaire || !x.actif()) return;
    const hp = x => { const a = String(x || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(), m = a.match(/(\d{4}PLC)/); return m ? m[1] : a; };
    const k = HOR.horaire[g] ? g : Object.keys(HOR.horaire).find(x => hp(x) === hp(g)); if (!k) return;
    const n = new Date(), maint = isoJ(n) + " " + String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
    const e = (HOR.horaire[k] || []).filter(x => x.type === "cours" && x.module && x.d + " " + (x.a || x.de) > maint).sort((a, b) => (a.d + a.de).localeCompare(b.d + b.de))[0]; if (!e) return;
    const en = e.d + " " + e.de <= maint, dd = new Date(e.d + "T12:00:00"), dem = new Date(n); dem.setDate(dem.getDate() + 1);
    const h = t => t.replace(/^0/, "").replace(":", " h ").replace(/ h 00$/, " h");
    const q = en ? "en cours jusqu'à " + h(e.a) : e.d === isoJ(n) ? "aujourd'hui à " + h(e.de) : e.d === isoJ(dem) ? "demain à " + h(e.de) : dd.toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"short" }) + " à " + h(e.de);
    const pr = e.prof && HOR.profs && HOR.profs[e.prof] ? String(HOR.profs[e.prof].nom || e.prof).trim().split(/\s+/)[0] : "";
    Z.hidden = false; Z.innerHTML = '<small>' + (en ? "En cours" : "Prochain cours") + '</small><b>' + esc(e.module) + '</b><span>' + esc(q + (pr ? " · avec " + pr : "")) + '</span>';
  }
  /* Message au groupe (4 déc., Jeremy : « je devrais pouvoir sélectionner plusieurs élèves à qui envoyer un message ou un rendez-vous ») :
     Quoi = Message | Rendez-vous; À qui = Tout le groupe | élèves choisis (puces, prénoms affichés ici seulement : le serveur ne reçoit que le numéro).
     Message à tout le groupe = UN message de groupe (message_envoyer); élèves choisis = message_envoyer_eleve / rdv_envoyer_eleve pour chacun. */
  function messageGroupe(x){ const btn = x.btn, Z = x.mz, EL = x.EL.filter(e => e.c);
    Z.hidden = !Z.hidden; btn.setAttribute("aria-expanded", !Z.hidden); if (Z.hidden || Z.dataset.ok) return; Z.dataset.ok = 1;
    const isoD = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const dm = new Date(); dm.setDate(dm.getDate() + 1); while (dm.getDay() === 0 || dm.getDay() === 6) dm.setDate(dm.getDate() + 1);
    const moi = (localStorage.getItem("dernierId") || "").split(".")[0], avec = moi ? moi.charAt(0).toUpperCase() + moi.slice(1) : "";
    Z.innerHTML = '<div class="mg-seg" role="group" aria-label="Quoi"><button type="button" data-q="msg" aria-pressed="true">Message</button><button type="button" data-q="rdv" aria-pressed="false">Rendez-vous</button></div>'
      + '<div class="mg-seg" role="group" aria-label="À qui"><button type="button" data-a="tous" aria-pressed="true">Tout le groupe</button><button type="button" data-a="choix" aria-pressed="false">Choisir des élèves</button></div>'
      + '<div class="mg-qui" data-qui hidden><div class="mg-qh"><small data-n>Aucun élève choisi</small><button type="button" class="lien" data-tt>Tout cocher</button></div>'
      + EL.map(e => '<button type="button" class="mg-pu" data-c="' + esc(String(e.c)) + '" aria-pressed="false">' + esc(e.p || ("No " + e.c)) + '</button>').join("") + '</div>'
      + '<div data-zm><label>Message <small>(240 caractères, sans nom)</small><textarea rows="3" maxlength="240" data-t placeholder="Ex. : Apportez vos bottes demain."></textarea></label>'
      + '<div class="mg-mzp"><label>Affiché dans Mon accès <select data-j><option value="1">Aujourd\'hui</option><option value="3" selected>3 jours</option><option value="7">1 semaine</option></select></label></div></div>'
      + '<div data-zr hidden><div class="mg-mzp"><label>Type<select data-rt><option>Récupération</option><option>Rencontre</option><option>Reprise d\'examen</option><option>Rattrapage</option><option>Suivi</option></select></label>'
      + '<label>Avec<input data-ra maxlength="40" value="' + esc(avec) + '"></label></div>'
      + '<div class="mg-mzp"><label>Date<input type="date" data-rd value="' + isoD(dm) + '" min="' + isoD(new Date()) + '"></label><label>De<input type="time" data-r1 value="13:00" step="300"></label><label>À<input type="time" data-r2 value="14:00" step="300"></label></div>'
      + '<div class="mg-mzp"><label>Précision <small>(facultatif)</small><input data-rx maxlength="60" placeholder="ex. Local de plomberie"></label></div></div>'
      + '<div class="mg-mzp"><button type="button" class="mg-env" data-e></button></div><p data-r></p>';
    const $z = q => Z.querySelector(q), st = { q:"msg", a:"tous" }, choisis = () => [...Z.querySelectorAll('.mg-pu[aria-pressed="true"]')].map(b => b.dataset.c);
    const maj = () => { Z.querySelectorAll("[data-q]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.q === st.q))); Z.querySelectorAll("[data-a]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.a === st.a)));
      $z("[data-qui]").hidden = st.a !== "choix"; $z("[data-zm]").hidden = st.q !== "msg"; $z("[data-zr]").hidden = st.q !== "rdv";
      const n = st.a === "tous" ? EL.length : choisis().length; $z("[data-n]").textContent = n ? n + " élève" + (n > 1 ? "s" : "") + " choisi" + (n > 1 ? "s" : "") : "Aucun élève choisi";
      const b = $z("[data-e]"); b.disabled = !n; b.textContent = (st.q === "rdv" ? "Ajouter le rendez-vous à " : "Envoyer à ") + (st.a === "tous" ? "tout le groupe (" + n + ")" : n + " élève" + (n > 1 ? "s" : "")); };
    Z.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { st.q = b.dataset.q; maj(); });
    Z.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { st.a = b.dataset.a; maj(); });
    Z.querySelectorAll(".mg-pu").forEach(b => b.onclick = () => { b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); maj(); });
    $z("[data-tt]").onclick = () => { const tous = choisis().length === EL.length; Z.querySelectorAll(".mg-pu").forEach(b => b.setAttribute("aria-pressed", String(!tous))); maj(); };
    maj();
    $z("[data-e]").onclick = async ev => { const b = ev.currentTarget, R = $z("[data-r]"), g = x.g, J = jeton();
      if (!J.p_jeton) { R.textContent = "Pas envoyé : ouvre « Portail » une fois sur cet appareil (clé d'approbation)."; return; }
      const codes = st.a === "tous" ? EL.map(e => String(e.c)) : choisis(); if (!codes.length) return;
      const raison = r => r && r.err === "cle" ? "clé d'approbation manquante (ouvre « Portail »)" : r && r.err === "trop" ? "trop de messages aujourd'hui" : r && r.err === "date" ? "date passée ou trop loin" : "refusé par le serveur";
      let ok = 0, err = "";
      if (st.q === "msg") { const t = $z("[data-t]").value.trim(), jours = +$z("[data-j]").value; if (t.length < 3) { R.textContent = "Écris le message."; return; }
        b.disabled = true; b.textContent = "Envoi…";
        if (st.a === "tous") { try { const r = await rpc("message_envoyer", Object.assign({ p_groupe:g, p_texte:t, p_jours:jours }, J)); if (r && r.ok) ok = codes.length; else err = raison(r); } catch(e){ err = "serveur injoignable"; } }
        else for (const c of codes) { try { const r = await rpc("message_envoyer_eleve", Object.assign({ p_groupe:g, p_code:c, p_texte:t, p_jours:jours }, J)); if (r && r.ok) ok++; else { err = raison(r); if (r && (r.err === "cle" || r.err === "trop")) break; } } catch(e){ err = "serveur injoignable"; break; } }
        if (ok) $z("[data-t]").value = ""; }
      else { const q = s => $z(s).value.trim(), r = { d:q("[data-rd]"), de:q("[data-r1]"), a:q("[data-r2]"), type:q("[data-rt]"), avec:q("[data-ra]"), etx:q("[data-rx]") }; if (!r.etx) delete r.etx; if (!r.avec) delete r.avec;
        if (!r.d || !r.de || !r.a || r.a <= r.de) { R.textContent = "Choisis la date et une heure de fin après le début."; return; }
        const jl = new Date(r.d + "T12:00").toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" }), h = v => v.replace(":", " h ").replace(/ h 00$/, " h");
        const texte = r.type + (r.avec ? " avec " + r.avec : "") + ", " + jl + ", " + h(r.de) + " à " + h(r.a) + (r.etx ? " (" + r.etx + ")" : "");
        b.disabled = true; b.textContent = "Envoi…"; const k = "mpRdvProf|" + J.p_ens; let L0 = []; try { L0 = JSON.parse(localStorage.getItem(k) || "[]") || []; } catch(e){}
        for (const c of codes) { const rc = Object.assign({}, r, { c });
          try { const y = await rpc("rdv_envoyer_eleve", Object.assign({ p_groupe:g, p_code:c, p_rdv:rc, p_texte:texte }, J)); if (y && y.ok) { ok++; L0.push({ id:y.id, groupe:g, rdv:rc }); } else { err = raison(y); if (y && (y.err === "cle" || y.err === "trop" || y.err === "date")) break; } }
          catch(e){ err = "serveur injoignable"; break; } }
        try { localStorage.setItem(k, JSON.stringify(L0.slice(-60))); } catch(e){} }   /* copie sur cet appareil : horaire du prof */
      R.textContent = (ok ? (st.q === "rdv" ? "Rendez-vous ajouté à " : "Envoyé à ") + (st.a === "tous" && st.q === "msg" ? "tout le groupe (" + ok + " élèves)" : ok + " élève" + (ok > 1 ? "s" : "")) + "." : "") + (err ? (ok ? " " : "") + "Pas envoyé" + (ok ? " aux autres" : "") + " : " + err + "." : "");
      maj(); };
  }
  async function dossier(id){
    const e = EL.find(x => x.id === id); if (!e) return;
    css(V.dcss); if (!window.DOSSIER_EL) await script(V.djs); if (!window.DOSSIER_EL) return;
    const R = REG && REG.eleves.find(x => x.id === id), O = REG ? REG.outils : [], f = R ? R.f : {};
    const fait = O.filter(o => (f[o.id] || {}).etat === "forme").length, demo = O.filter(o => (f[o.id] || {}).etat === "demo").length;
    const jr = t => new Date(t).toLocaleDateString("fr-CA", { day:"numeric", month:"short" });
    const foHtml = O.map(o => { const v = f[o.id] || {}; return v.etat === "forme" ? '<div><span class="s ok">✓</span>' + esc(o.nom) + '<small>' + jr(v.m || v.d) + '</small></div>' : v.etat === "demo" ? '<div><span class="s dm">◐</span>' + esc(o.nom) + '<small>démonstration à faire</small></div>' : ""; }).join("");
    const H = []; O.forEach(o => { const v = f[o.id] || {}; if (v.d) H.push([v.d, "Signe la formation " + o.nom]); if (v.m && v.sig) H.push([v.m, "Démonstration réussie : " + o.nom]); }); H.sort((a, b) => b[0] - a[0]);
    const d = document.createElement("dialog"); d.className = "cc-dos mg-dos"; document.body.appendChild(d);
    d.addEventListener("close", () => d.remove()); d.addEventListener("click", ev => { if (ev.target === d) d.close(); });
    const m = /^(\d\d)(\d\d)/.exec(e.g || ""), dep = 0;
    DOSSIER_EL.ouvrir(d, { e, dep, formations:{ fait, total:O.length, demo, html:foHtml }, equipe:"<div>" + (e.eq ? "Équipe " + esc(e.eq) : "Aucune équipe") + "</div>", coffres:"", coffresN:0, histo:H, vider:false, rouvrir:() => dossier(id) });
    d.showModal();
  }
  function fermer(){
    if (!OV) return; const o = OV; OV = null; document.removeEventListener("keydown", o._k); document.documentElement.classList.remove("mg-ouvert");
    o.classList.remove("vu"); setTimeout(() => o.remove(), 260);
  }
  window.mpMesGroupes = { ouvrir, fermer, enrichir };
})();
