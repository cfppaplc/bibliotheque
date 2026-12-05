/* © 2026 Jérémy Raymond. Tous droits réservés.
   Administration → Signalements et état → « Confidentialité » (4 déc., Jeremy : « comment renforcer notre site pour la Loi 25 » → 1-2-3) :
   1. Registre des incidents de confidentialité (obligatoire, gardé 5 ans) : incident_lire / incident_noter
   2. Fin du DEP : données gardées par groupe (groupe_donnees) et « Fermer les dossiers » d'un groupe terminé (groupe_fermer)
   3. Journal des consultations : qui a ouvert le dossier de quel élève (audit_lire 'dossier_vu', noté par dossier_consulte dans js/dossier-eleve.js)
   Fonctions : outils/loi25.sql. Aucun prénom d'élève n'est envoyé au serveur : codes à 5 chiffres et groupes seulement. */
window.ADMIN_LOI25 = (function(){
  const SB = "https://nhxhfiaznuifcbobjuuv.supabase.co/rest/v1/rpc/", CLE = "sb_publishable_GwzHRE-rG-rVafG7QcTOxg_S68OQHXh";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const cle = () => { const id = localStorage.getItem("dernierId") || ""; let j = ""; try { j = JSON.parse(localStorage.getItem("magJeton|" + id) || "\"\"") || ""; } catch(e){} return { p_admin:id, p_jeton:j }; };
  async function rpc(f, a){ const r = await fetch(SB + f, { method:"POST", headers:{ apikey:CLE, "Content-Type":"application/json" }, body:JSON.stringify(a) }); if (!r.ok) throw new Error(r.status); return r.json(); }
  const jour = d => d ? new Date(String(d).length === 10 ? d + "T12:00" : d).toLocaleDateString("fr-CA", { day:"numeric", month:"short", year:"numeric" }) : "";
  const heure = d => new Date(d).toLocaleString("fr-CA", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" });
  const nomCpt = id => String(id || "").split(".").map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  let INC = null, GRP = null, CONS = null, ERR = "", EDIT = null, JOURS = 30;

  async function charger(z){ const c = cle(); if (!c.p_jeton) { ERR = "cle"; return dessiner(z); }
    try { [INC, GRP, CONS] = await Promise.all([rpc("incident_lire", c), rpc("groupe_donnees", c), rpc("audit_lire", Object.assign({ p_jours:JOURS, p_action:"dossier_vu" }, c))]);
      ERR = INC === null ? "admin" : ""; } catch(e){ ERR = "serveur"; }
    dessiner(z); }

  function formInc(x){ x = x || {}; const v = k => esc(x[k] || "");
    return '<div class="l25-f" data-f>'
      + '<div class="l25-2"><label>Connu le<input type="date" data-k="connu" value="' + (x.connu || iso(new Date())) + '"></label><label>Survenu le <small>(si connu)</small><input type="date" data-k="survenu" value="' + v("survenu") + '"></label></div>'
      + '<label>Ce qui s\'est passé <small>(sans nom d\'élève)</small><textarea rows="3" maxlength="600" data-k="quoi" placeholder="Ex. : un iPad de la classe est resté connecté au Portail pendant la pause.">' + v("quoi") + '</textarea></label>'
      + '<div class="l25-2"><label>Renseignements touchés<input maxlength="300" data-k="donnees" value="' + v("donnees") + '" placeholder="Ex. : absences de 3 élèves (codes)"></label><label>Personnes touchées<input maxlength="120" data-k="personnes" value="' + v("personnes") + '" placeholder="Ex. : 3 élèves du groupe 2608PLC1"></label></div>'
      + '<label>Mesures prises<textarea rows="2" maxlength="600" data-k="mesures" placeholder="Ex. : session fermée, mot de passe changé, élèves avisés.">' + v("mesures") + '</textarea></label>'
      + '<div class="l25-2"><label>Risque de préjudice sérieux ?<select data-k="risque"><option value="faible"' + (x.risque !== "serieux" ? " selected" : "") + '>Non (faible)</option><option value="serieux"' + (x.risque === "serieux" ? " selected" : "") + '>Oui : aviser la CAI et les personnes</option></select></label>'
      + '<div class="l25-cb"><label><input type="checkbox" data-k="avis_cai"' + (x.avis_cai ? " checked" : "") + '> Commission d\'accès à l\'information avisée</label><label><input type="checkbox" data-k="avis_personnes"' + (x.avis_personnes ? " checked" : "") + '> Personnes touchées avisées</label></div></div>'
      + '<div class="l25-act"><button class="abtn prim" data-inc-ok>' + (x.id ? "Enregistrer" : "Ajouter au registre") + '</button><button class="abtn" data-inc-non>Annuler</button><span class="sous" data-inc-r></span></div></div>'; }

  function dessiner(z){
    if (ERR === "cle") { z.innerHTML = '<div class="as-carte"><h3>Confidentialité (Loi 25)</h3><p class="sous">Ouvre « Portail » une fois sur cet appareil (clé d\'approbation de l\'administrateur) pour voir le registre et le journal.</p></div>'; return; }
    if (ERR) { z.innerHTML = '<div class="as-carte"><h3>Confidentialité (Loi 25)</h3><p class="sous">' + (ERR === "admin" ? "Réservé à l'administrateur." : "Le serveur ne répond pas, ou les fonctions de outils/loi25.sql ne sont pas encore installées dans Supabase.") + '</p></div>'; return; }
    if (!INC) { z.innerHTML = '<p class="sous">Chargement…</p>'; return; }
    const maint = Date.now(), vieux = (GRP || []).filter(g => maint - Date.parse(g.der) > 60 * 864e5);
    z.innerHTML = '<div class="l25">'
      /* 1. registre */
      + '<section class="as-carte"><div class="as-th"><h3>Registre des incidents de confidentialité</h3><span class="sous">Obligatoire (Loi 25), même vide. Tout incident : appareil perdu, accès par la mauvaise personne, envoi au mauvais groupe. Gardé 5 ans.</span></div>'
      + (EDIT === "nv" ? formInc() : '<div class="l25-act"><button class="abtn prim" data-inc-nv>Noter un incident</button></div>')
      + (INC.length ? '<ol class="l25-l">' + INC.map(x => EDIT === x.id ? '<li>' + formInc(x) + '</li>' : '<li class="l25-i' + (x.risque === "serieux" ? " grave" : "") + '"><div><b>' + esc(jour(x.connu)) + '</b>' + (x.risque === "serieux" ? '<span class="l25-p r">Risque sérieux</span>' : '<span class="l25-p">Risque faible</span>')
          + (x.avis_cai ? '<span class="l25-p ok">CAI avisée</span>' : x.risque === "serieux" ? '<span class="l25-p r">CAI à aviser</span>' : "") + '</div><p>' + esc(x.quoi) + '</p>'
          + (x.donnees || x.personnes ? '<small>' + esc([x.donnees, x.personnes].filter(Boolean).join(" · ")) + '</small>' : "") + (x.mesures ? '<small>Mesures : ' + esc(x.mesures) + '</small>' : "")
          + '<button class="lien" data-inc-mod="' + x.id + '">Modifier</button></li>').join("") + '</ol>' : '<p class="l25-vide">Aucun incident noté. C\'est la bonne nouvelle : le registre existe et il est vide.</p>')
      + '</section>'
      /* 2. fin du DEP */
      + '<section class="as-carte"><div class="as-th"><h3>Fin du DEP : fermer les dossiers</h3><span class="sous">Quand un groupe a terminé, efface tout ce que Métier+ garde sur ses élèves : absences, commandes, avis du magasinier, santé-sécurité, mentions et messages.</span></div>'
      + (vieux.length ? '<p class="l25-rap">' + (vieux.length > 1 ? vieux.length + " groupes n'ont" : "Un groupe n'a") + ' plus d\'activité depuis 60 jours : à fermer s\'ils ont terminé leur DEP.</p>' : "")
      + ((GRP || []).length ? '<ul class="l25-g">' + GRP.map(g => { const j = Math.floor((maint - Date.parse(g.der)) / 864e5), v = j > 60;
          return '<li class="' + (v ? "v" : "") + '"><span><b>' + esc(g.g) + '</b><small>' + g.n + ' donnée' + (g.n > 1 ? "s" : "") + ' · dernière activité ' + (j < 1 ? "aujourd'hui" : "il y a " + j + " jour" + (j > 1 ? "s" : "")) + '</small></span><button class="abtn' + (v ? " prim" : "") + '" data-fermer="' + esc(g.g) + '">Fermer les dossiers</button></li>'; }).join("") + '</ul>'
        : '<p class="l25-vide">Aucune donnée d\'élève gardée sur le serveur.</p>')
      + '<p class="sous" data-g-r></p></section>'
      /* 3. consultations */
      + '<section class="as-carte"><div class="as-th"><h3>Consultations des dossiers</h3><span class="sous">Chaque ouverture du dossier d\'un élève est notée : quel compte, quel élève (code), quand. Gardé 1 an.</span></div>'
      + '<div class="as-seg l25-per">' + [[7, "7 jours"], [30, "30 jours"], [365, "1 an"]].map(([n, t]) => '<button class="abtn' + (JOURS === n ? " prim" : "") + '" data-jours="' + n + '" aria-pressed="' + (JOURS === n) + '">' + t + '</button>').join("") + '</div>'
      + (CONS && CONS.length ? (() => { const P = {}; CONS.forEach(c => { P[c.ens] = (P[c.ens] || 0) + 1; });
          return '<p class="l25-res">' + Object.entries(P).sort((a, b) => b[1] - a[1]).map(([e, n]) => '<span class="l25-p">' + esc(nomCpt(e)) + ' · ' + n + '</span>').join("") + '</p>'
            + '<table class="l25-t"><thead><tr><th>Quand</th><th>Compte</th><th>Élève</th></tr></thead><tbody>' + CONS.slice(0, 200).map(c => '<tr><td>' + esc(heure(c.t)) + '</td><td>' + esc(nomCpt(c.ens)) + '</td><td>' + esc(c.cible) + '</td></tr>').join("") + '</tbody></table>'; })()
        : '<p class="l25-vide">Aucune consultation pour cette période.</p>')
      + '</section></div>';

    z.querySelector("[data-inc-nv]")?.addEventListener("click", () => { EDIT = "nv"; dessiner(z); });
    z.querySelectorAll("[data-inc-mod]").forEach(b => b.onclick = () => { EDIT = +b.dataset.incMod; dessiner(z); });
    z.querySelector("[data-inc-non]")?.addEventListener("click", () => { EDIT = null; dessiner(z); });
    z.querySelector("[data-inc-ok]")?.addEventListener("click", async ev => { const f = z.querySelector("[data-f]"), d = {}, R = z.querySelector("[data-inc-r]");
      f.querySelectorAll("[data-k]").forEach(i => d[i.dataset.k] = i.type === "checkbox" ? i.checked : i.value.trim());
      if (d.quoi.length < 5) { R.textContent = "Décris ce qui s'est passé."; return; }
      ev.currentTarget.disabled = true; try { const id = await rpc("incident_noter", Object.assign({ p_id:EDIT === "nv" ? null : EDIT, p_data:d }, cle())); if (!id) throw 0; EDIT = null; charger(z); }
      catch(e){ R.textContent = "Pas enregistré : réessaie."; ev.currentTarget.disabled = false; } });
    z.querySelectorAll("[data-fermer]").forEach(b => b.onclick = async () => { const g = b.dataset.fermer, R = z.querySelector("[data-g-r]");
      const t = prompt("Fermer les dossiers du groupe " + g + " ?\n\nTout ce que Métier+ garde sur ses élèves sera effacé pour de bon (absences, commandes, avis, santé-sécurité, mentions, messages).\n\nÉcris le code du groupe pour confirmer :");
      if (t == null) return; if (t.trim().toUpperCase().replace(/\s/g, "") !== g) { R.textContent = "Code différent : rien n'a été effacé."; return; }
      b.disabled = true; try { const r = await rpc("groupe_fermer", Object.assign({ p_groupe:g }, cle())); if (!r || !r.ok) throw 0; R.textContent = "Dossiers du groupe " + g + " fermés : " + r.n + " donnée" + (r.n > 1 ? "s" : "") + " effacée" + (r.n > 1 ? "s" : "") + "."; charger(z); }
      catch(e){ R.textContent = "Pas effacé : réessaie."; b.disabled = false; } });
    z.querySelectorAll("[data-jours]").forEach(b => b.onclick = () => { JOURS = +b.dataset.jours; charger(z); });
  }

  function vue(z){ if (!z) return; INC = null; dessiner(z); charger(z); }
  return { vue };
})();
