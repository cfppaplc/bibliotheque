// Fonction Supabase « panier-avis » (25 nov.) : avis Web Push de Métier+ aux enseignants (sans application à installer).
// GET  → clé publique des avis (créée la première fois, gardée dans panier_vapid, jamais montrée à personne).
// POST {avis} → appelée par panier_signaler (règlement du magasin). POST {absence} → absence_signaler (27 nov.). POST {id, eleve} → avis à l'élève.
// POST {id} → appelée par panier_envoyer : avertit les appareils de l'enseignant du panier (une seule fois, panier de moins de 2 min).
// POST {id, rappel} → appelée chaque minute par panier_rappels (pg_cron, outils/magasin-rappel.sql, 28 nov.) : panier en attente depuis 5 min → rappel à l'enseignant
//   (une seule fois : panier_rappels met rappel = true avant l'appel). Aucun avis à l'enseignant après l'approbation.
// 28 nov. (sécurité) : chaque POST doit porter l'en-tête x-mp-secret = secret MP_SECRET (Edge Functions → Secrets), le même que le secret
//   « mp_secret » du coffre (vault) de la base, envoyé par public.mp_avis (outils/securite-28nov.sql). Sans lui : refusé (401). Le GET reste public.
//   Chaque avis est « pris » une seule fois (drapeau avise… mis à true avant l'envoi) : un rejeu ne renvoie rien. CORS : metierplus.app seulement.
// 29 nov. : POST {sst} → appelée par sst_signaler (outils/sst.sql) : rappel santé-sécurité à l'élève (abonnement de sa dernière commande).
//   Le corps ne contient que le manquement (jamais la note, aucun nom). Une seule fois (drapeau sst_signal.avise).
// 29 nov. : avis au prof selon l'horaire (outils/horaire-avis.sql) : panier.avis_a et absence.avis_a sont choisis par la base (déclencheurs);
//   ici, l'absence va à avis_a s'il est rempli (la commande et le rappel lisaient déjà avis_a).
// 2 déc. : POST {message} → appelée par message_envoyer (outils/messages.sql) : message de l'enseignant aux cellulaires de son groupe.
// 1er déc. : POST {tempete} → appelée par tempete_aviser (outils/tempete-avis.sql) : avis de fermeture aux élèves (eleve_abo + paniers récents) et aux enseignants.
// À déployer dans Supabase → Edge Functions (nom : panier-avis, « Verify JWT » désactivé).
import * as webpush from "jsr:@negrel/webpush";
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY"))!);
const cors = { "Access-Control-Allow-Origin": "https://metierplus.app", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Vary": "Origin" };
const SECRET = Deno.env.get("MP_SECRET") || "";
/* comparaison en temps constant (le secret ne se devine pas caractère par caractère) */
function egal(a: string, b: string) { const A = new TextEncoder().encode(a), B = new TextEncoder().encode(b);
  if (!A.length || A.length !== B.length) return false; let d = 0; for (let i = 0; i < A.length; i++) d |= A[i] ^ B[i]; return d === 0; }
/* « prendre » un avis : met le drapeau à true seulement s'il était à false; faux = déjà avisé (rejeu) */
async function prendre(table: string, drapeau: string, id: unknown) {
  const { data } = await sb.from(table).update({ [drapeau]: true }).eq("id", id).eq(drapeau, false).select("id");
  return !!(data && data.length); }
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function cles() {
  let { data } = await sb.from("panier_vapid").select("cles").eq("id", 1).maybeSingle();
  if (!data) {
    const k = await webpush.generateVapidKeys({ extractable: true });
    await sb.from("panier_vapid").insert({ id: 1, cles: await webpush.exportVapidKeys(k) });
    ({ data } = await sb.from("panier_vapid").select("cles").eq("id", 1).maybeSingle());
  }
  return await webpush.importVapidKeys(data!.cles, { extractable: true });
}

/* avis à tous les appareils des enseignants nommés (propriétaire du groupe + collègues du partage) */
async function envoyer(ids: string[], msg: string, k: unknown) {
  const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k as never }); let n = 0;
  for (const ens of [...new Set(ids)]) {
    const { data: pr } = await sb.from("panier_prof").select("abonnements").eq("ens", ens).maybeSingle(); if (!pr) continue;
    const gardes: unknown[] = [];
    for (const s of (pr.abonnements || []) as unknown[]) {
      try { await app.subscribe(s as never).pushTextMessage(msg, {}); gardes.push(s); n++; }
      catch (e) { if (!/\b(404|410)\b|gone|expired/i.test(String(e))) gardes.push(s); }   // appareil désabonné : on l'oublie
    }
    await sb.from("panier_prof").update({ abonnements: gardes }).eq("ens", ens);
  }
  return n;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET" && req.method !== "POST") return json({ ok: false }, 405);
  if (req.method === "POST" && !(SECRET && egal(req.headers.get("x-mp-secret") || "", SECRET))) return json({ ok: false }, 401);
  try {
    const k = await cles();
    if (req.method === "GET") {   /* clé publique en base64url (format attendu par PushManager.subscribe) */
      const raw = new Uint8Array(await crypto.subtle.exportKey("raw", (k as CryptoKeyPair).publicKey));
      return json({ cle: btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") });
    }
    const { id, eleve, avis, comptoir, absence, boite, pret, rappel, sst, tempete, message, rdvrep } = await req.json();
    if (sst) {   /* 29 nov. (Jeremy : « l'élève reçoit un rappel ET c'est ajouté au dossier ») */
      const SST = ["", "Lunettes de sécurité", "Bottes de sécurité", "Protection auditive", "Gants", "Cheveux attachés / bijoux", "Ménage du poste", "Usage dangereux d'un outil", "Soudage / brasage : protection inadéquate", "Autre"];
      const { data: s } = await sb.from("sst_signal").select("id,t,code,regle").eq("id", sst).maybeSingle();
      if (!s || Date.now() - new Date(s.t).getTime() > 120000 || !(await prendre("sst_signal", "avise", sst))) return json({ ok: false });
      const { data: P } = await sb.from("panier").select("abo").eq("code", s.code).not("abo", "is", null).order("t", { ascending: false }).limit(1);
      const abo = P && P[0] && P[0].abo; if (!abo) return json({ ok: true, n: 0 });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const msg = JSON.stringify({ title: "Rappel santé-sécurité", body: SST[s.regle] || "Mesures de santé-sécurité", url: "/magasin.html", tag: "sst-" + s.code });
      try { await app.subscribe(abo).pushTextMessage(msg, {}); } catch (_) { return json({ ok: true, n: 0 }); }
      return json({ ok: true, n: 1 });
    }
    if (message) {   /* 2 déc. (Jeremy : « envoyer une remarque à mes élèves ») : outils/messages.sql; appareils du groupe seulement */
      const { data: M } = await sb.from("groupe_message").select("*").eq("id", message).maybeSingle();
      if (!M || Date.now() - new Date(M.t).getTime() > 120000 || !(await prendre("groupe_message", "avise", message))) return json({ ok: false });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const { data: A } = await sb.from("eleve_abo").select("endpoint,abo,actif,groupe,code_h");
      const off = new Set((A || []).filter((x: { actif: boolean }) => !x.actif).map((x: { endpoint: string }) => x.endpoint)), vus = new Set<string>(), L: unknown[] = [];
      /* 2 déc. : M.code_h rempli = message pour UN élève (outils/messages-eleve.sql) : seulement ses appareils */
      const h = async (c: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|eleve|" + c)))].map(b => b.toString(16).padStart(2, "0")).join("");
      for (const x of (A || []) as { endpoint: string, abo: unknown, actif: boolean, groupe: string, code_h?: string }[]) if (x.actif && x.abo && (M.code_h ? x.code_h === M.code_h : x.groupe === M.groupe) && !vus.has(x.endpoint)) { vus.add(x.endpoint); L.push(x.abo); }
      const { data: P } = await sb.from("panier").select("abo,groupe,code").not("abo", "is", null).gte("t", new Date(Date.now() - 60 * 864e5).toISOString());
      for (const x of (P || []) as { abo: { endpoint?: string }, groupe: string, code: string }[]) { const e = x.abo && x.abo.endpoint;
        if (!e || vus.has(e) || off.has(e) || String(x.groupe || "").replace(/ /g, "").toUpperCase() !== M.groupe) continue;
        if (M.code_h && (await h(String(x.code))) !== M.code_h) continue; vus.add(e); L.push(x.abo); }
      const msg = JSON.stringify({ title: M.rdv ? "Rendez-vous ajouté à ton horaire" : M.code_h ? "Message personnel de ton enseignant" : "Message de ton enseignant", body: String(M.texte).slice(0, 180), url: "/carte.html", tag: "msg-" + M.id });
      let n = 0; for (const s of L) { try { await app.subscribe(s as never).pushTextMessage(msg, {}); n++; } catch (_) { /* appareil désabonné */ } }
      return json({ ok: true, n });
    }
    if (tempete) {   /* 1er déc. (Jeremy : « la tempête devrait déclencher une notif aux élèves ») : outils/tempete-avis.sql
         élèves : appareils de eleve_abo actifs + appareils des paniers des 60 derniers jours (cloche du magasin), sauf désactivés; enseignants : tous. */
      const { data: T } = await sb.from("tempete_avis").select("*").eq("id", tempete).maybeSingle();
      if (!T || Date.now() - new Date(T.t).getTime() > 120000 || !(await prendre("tempete_avis", "avise", tempete))) return json({ ok: false });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const { data: A } = await sb.from("eleve_abo").select("endpoint,abo,actif");
      const off = new Set((A || []).filter((x: { actif: boolean }) => !x.actif).map((x: { endpoint: string }) => x.endpoint)), vus = new Set<string>(), L: unknown[] = [];
      for (const x of (A || []) as { endpoint: string, abo: unknown, actif: boolean }[]) if (x.actif && x.abo && !vus.has(x.endpoint)) { vus.add(x.endpoint); L.push(x.abo); }
      const { data: P } = await sb.from("panier").select("abo").not("abo", "is", null).gte("t", new Date(Date.now() - 60 * 864e5).toISOString());
      for (const x of (P || []) as { abo: { endpoint?: string } }[]) { const e = x.abo && x.abo.endpoint; if (e && !vus.has(e) && !off.has(e)) { vus.add(e); L.push(x.abo); } }
      const msgE = JSON.stringify({ title: "Centre fermé (tempête)", body: String(T.texte).slice(0, 180), url: "/carte.html", tag: "tempete-" + T.jour });
      let n = 0; for (const s of L) { try { await app.subscribe(s as never).pushTextMessage(msgE, {}); n++; } catch (_) { /* appareil désabonné */ } }
      let ens: string[] = []; try { const { data: E } = await sb.from("enseignants").select("id"); ens = (E || []).map((x: { id: string }) => x.id); } catch (_) { ens = []; }
      const msgP = JSON.stringify({ title: "Centre fermé (tempête)", body: String(T.texte).slice(0, 180), url: "/index.html", tag: "tempete-" + T.jour });
      return json({ ok: true, eleves: n, enseignants: await envoyer(ens, msgP, k) });
    }
    if (boite) {   /* 27 nov. (Loi 25) : la boîte remplace ntfy.sh; demandes d'accès, propositions, signalements et pannes → cellulaire des administrateurs */
      const { data: m } = await sb.from("boite").select("*").eq("id", boite).maybeSingle();
      if (!m || Date.now() - new Date(m.t).getTime() > 120000 || !(await prendre("boite", "avise", boite))) return json({ ok: false });
      /* 28 nov. : administrateurs = table enseignants (serveur); secours : comptes.json */
      let adm: string[] = []; try { const { data: E } = await sb.from("enseignants").select("id").eq("admin", true); adm = (E || []).map((x: { id: string }) => x.id); } catch (_) { adm = []; }
      if (!adm.length) { try { const C = (await (await fetch("https://metierplus.app/comptes.json")).json()).comptes || {}; adm = Object.keys(C).filter(x => C[x].admin); } catch (_) { adm = ["jeremy.raymond"]; } }
      const dem = /^DEMANDE-/.test(m.corps), prop = /^PROPOSITION-/.test(m.corps);
      const msg = JSON.stringify({ title: dem ? "Demande d'accès à Métier+" : prop ? "Proposition d'un enseignant" : (m.titre || "Métier+"),
        body: dem || prop ? "À voir dans Administration." : String(m.corps).slice(0, 160), url: "/index.html", tag: "boite-" + m.id });
      return json({ ok: true, n: await envoyer(adm, msg, k) });
    }
    if (comptoir) {   /* iPad du comptoir : nouvelle commande approuvée (code et nombre de raccords seulement) */
      const { data: p } = await sb.from("panier").select("id,code,items,etat,t_app").eq("id", id).maybeSingle();
      if (!p || p.etat !== "approuve" || Date.now() - new Date(p.t_app).getTime() > 120000 || !(await prendre("panier", "avise_comptoir", id))) return json({ ok: false });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const msg = JSON.stringify({ title: "Magasin : nouvelle commande", body: `Élève ${p.code} · ${(p.items || []).length} raccord(s) à préparer`, url: "/magasin.html?mode=magasin", tag: "comptoir-" + p.id });
      const { data: L } = await sb.from("magasin_abo").select("endpoint,abo"); let n = 0;
      for (const x of (L || [])) { try { await app.subscribe(x.abo).pushTextMessage(msg, {}); n++; } catch (e) { if (/\b(404|410)\b|gone|expired/i.test(String(e))) await sb.from("magasin_abo").delete().eq("endpoint", x.endpoint); } }
      return json({ ok: true, n });
    }
    if (rdvrep) {   /* 23 déc. : l'élève a accepté ou refusé un rendez-vous (outils/rdv-reponse-avis.sql) → l'enseignant qui l'a envoyé */
      const { data: g } = await sb.from("groupe_message").select("id, ens, rdv, reponse, groupe").eq("id", rdvrep).maybeSingle();
      if (!g || !g.ens || !g.rdv || !["oui", "non"].includes(g.reponse)) return json({ ok: false });
      const r = g.rdv as Record<string, string>, jr = r.d ? new Date(r.d + "T12:00:00").toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" }) : "";
      const msg = JSON.stringify({ title: (g.reponse === "oui" ? "Rendez-vous accepté" : "Rendez-vous refusé") + (r.c ? " : élève " + r.c : ""), code: r.c || "", body: [r.type, jr, r.de ? r.de.replace(":", " h ") : ""].filter(Boolean).join(" · "), url: "/magasin.html?mode=prof", tag: "rdv-" + g.id });
      return json({ ok: true, n: await envoyer([g.ens], msg, k) });
    }
    if (absence) {   /* 27 nov. : absence signalée par l'élève (Ma carte) → enseignants qu'il a choisis */
      const MOT = ["", "Raison personnelle", "Rendez-vous", "Raison personnelle", "Services aux élèves", "Activité autorisée", "Autre"], G: Record<string, string> = { absence: "Absence", retard: "Retard", depart: "Départ hâtif" };
      const { data: a } = await sb.from("absence").select("*").eq("id", absence).maybeSingle();
      if (!a || Date.now() - new Date(a.t).getTime() > 120000 || !(await prendre("absence", "avise", absence))) return json({ ok: false });
      const j = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-CA", { weekday: "short", day: "numeric", month: "short" });
      const quand = a.du === a.au ? j(a.du) : j(a.du) + " au " + j(a.au), part = a.part === "am" ? " (avant-midi)" : a.part === "pm" ? " (après-midi)" : "";
      /* 27 nov. (Jeremy : « nom de l'élève plus son DEP ») : même calcul que js/session-dep.js (2608PLCA1 = début août 2026) */
      const dep = (g: string) => { if (g === "ESSAI") return " DEP1";   /* carte d'essai */
        const m = String(g || "").match(/^(\d{2})(\d{2})/); if (!m || +m[2] < 1 || +m[2] > 12) return ""; const d = new Date();
        const e = (d.getFullYear() - (2000 + +m[1])) * 12 + (d.getMonth() + 1 - +m[2]); return " DEP" + (e < 0 ? 1 : Math.floor(e / 6) + 1); };
      const chif = a.genre === "chiffre";   /* 27 nov. : genre, motif et moment chiffrés pour l'enseignant; l'avis n'en dit rien */
      const msg = JSON.stringify({ title: chif ? `Absence : L'élève ${a.code}${dep(a.groupe)}` : `${G[a.genre] || "Absence"} : L'élève ${a.code} (${a.groupe})`, code: a.code, body: chif ? quand : `${quand}${part}${a.heure ? " · " + a.heure.replace(":", " h ") : ""} · ${MOT[a.motif] || "?"}`, url: "/magasin.html?mode=prof", tag: "abs-" + a.id });
      /* 29 nov. (outils/horaire-avis.sql) : avis_a = enseignant qui a ce groupe en ce moment selon l'horaire; sinon tous les enseignants choisis */
      return json({ ok: true, n: await envoyer(a.avis_a ? [a.avis_a] : (a.profs || []), msg, k) });
    }
    if (avis) {   /* règlement du magasin non respecté : avis à l'enseignant de l'élève */
      const REG = ["", "Ne connaissait pas le nom exact du raccord", "Sans carte étudiante", "Consignes d'accès non respectées", "Matériel rendu sale", "Sans feuille de l'enseignant", "Bris ou usage personnel"];
      const { data: a } = await sb.from("magasin_avis").select("*").eq("id", avis).maybeSingle();
      if (!a || Date.now() - new Date(a.t).getTime() > 120000 || !(await prendre("magasin_avis", "avise", avis))) return json({ ok: false });
      const msg = JSON.stringify({ title: `Magasin : L'élève ${a.code} (${a.groupe})`, code: a.code, body: "Règlement : " + (REG[a.regle] || "?"), url: "/magasin.html?mode=prof", tag: "avis-" + a.id });
      return json({ ok: true, n: await envoyer([a.ens, ...(a.profs || [])], msg, k) });
    }
    const { data: p } = await sb.from("panier").select("*").eq("id", id).maybeSingle();
    if (rappel) {   /* 28 nov. (Jeremy : « une commande demandée depuis 5 min sans acceptation devrait envoyer un rappel ») : même étiquette que l'avis d'origine, qu'il remplace */
      const age = p ? Date.now() - new Date(p.t).getTime() : 0;
      if (!p || p.etat !== "attente" || age > 7200000 || !(await prendre("panier", "avise_rappel", id))) return json({ ok: false });
      const msg = JSON.stringify({ title: `Rappel : L'élève ${p.code} attend ton approbation`, code: p.code,   /* prénom remis par sw.js, comme l'avis d'origine */
        body: `Commande envoyée il y a ${Math.round(age / 60000)} min · ${(p.items || []).length} article(s)`, url: "/magasin.html?mode=prof", tag: "panier-" + p.id });
      return json({ ok: true, n: await envoyer(p.avis_a ? [p.avis_a] : [p.ens, ...(p.profs || [])], msg, k) });   /* 28 nov. : enseignant choisi par l'élève (avis_a) */
    }
    if (pret) {   /* 28 nov. (Jeremy) : le magasinier a placé la commande dans une boîte de l'étagère (1 à 4) ou au comptoir */
      if (!p || !p.abo || p.avise_pret || p.etat !== "remis" || !p.lieu || Date.now() - new Date(p.t_remis).getTime() > 120000 || !(await prendre("panier", "avise_pret", id))) return json({ ok: false });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const c = p.lieu === "comptoir";
      const msg = JSON.stringify({ title: c ? "Commande prête · au comptoir" : `Commande prête · boîte ${p.lieu}`, body: c ? "Va la chercher au comptoir du magasin." : `Elle t'attend sur l'étagère du magasin, boîte ${p.lieu}.`, url: "/magasin.html", tag: "panier-pret-" + p.code });   /* même étiquette par élève : les commandes réunies ne donnent qu'une notification */
      try { await app.subscribe(p.abo).pushTextMessage(msg, {}); } catch (_) { /* appareil désabonné */ }
      return json({ ok: true });
    }
    if (eleve) {   /* avis à l'élève : son enseignant vient de décider (une seule fois) */
      /* 30 nov. (Jeremy : « une notification de trop : ça dit viens chercher ta commande même si elle n'est pas prête ») : plus d'avis à l'acceptation;
         la commande change seulement d'état dans la page; l'élève est averti quand elle est prête (boîte ou comptoir). Le refus reste avisé. */
      if (p && p.etat === "approuve") return json({ ok: false, raison: "acceptation sans avis" });
      if (!p || !p.abo || p.avise_eleve || !["approuve", "refuse"].includes(p.etat) || !(await prendre("panier", "avise_eleve", id))) return json({ ok: false });
      const app = await webpush.ApplicationServer.new({ contactInformation: "https://metierplus.app", vapidKeys: k });
      const ok = p.etat === "approuve";
      const msg = JSON.stringify({ title: ok ? "Accepté · viens chercher ta commande" : "Ton panier est refusé", body: ok ? "Va au comptoir du magasin avec ta carte."   /* 27 nov. (Jeremy) */ : (p.motif ? "Motif : " + p.motif : "Parle à ton enseignant."), url: "/magasin.html", tag: "panier-eleve-" + p.id });
      try { await app.subscribe(p.abo).pushTextMessage(msg, {}); } catch (_) { /* appareil désabonné */ }
      return json({ ok: true });
    }
    if (!p || p.avise || p.etat !== "attente" || Date.now() - new Date(p.t).getTime() > 120000 || !(await prendre("panier", "avise", id))) return json({ ok: false });
    const items = (p.items || []) as { q?: number; nom?: string }[];
    const msg = JSON.stringify({
      title: `L'élève ${p.code} a fait une commande`, code: p.code,   /* 27 nov. : le prénom est remis par le cellulaire de l'enseignant (sw.js), jamais lu par le serveur */
      /* 29 nov. (Jeremy : « la liste des raccords est tellement petite que ça ne sert à rien ») : résumé court; le détail est dans le Portail */
      body: `${items.reduce((s, i) => s + (i.q || 1), 0)} article(s) · touche pour approuver`,
      url: "/magasin.html?mode=prof", tag: "panier-" + p.id,
    });
    return json({ ok: true, n: await envoyer(p.avis_a ? [p.avis_a] : [p.ens, ...(p.profs || [])], msg, k) });   /* 28 nov. : enseignant choisi par l'élève (avis_a) */
  } catch (e) { console.error(e); return json({ ok: false, err: "erreur" }, 500); }   /* 28 nov. : message générique (le détail reste dans les journaux de la fonction) */
});
