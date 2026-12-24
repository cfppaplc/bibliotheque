/* Bibliothèque des livres animés — mode hors ligne.
   - Les pages du site (bibliothèque, accueil, index de recherche) : réseau d'abord, copie gardée si Internet manque.
   - Les livres : copie gardée sur l'ordinateur, ouverte tout de suite; on vérifie en arrière-plan s'il existe une nouvelle version.
   - Les plans et les activités (PDF) : réseau d'abord (version à jour), copie gardée si Internet manque. */
const CACHE = "biblio-v425";
/* 27 nov. (audit de stabilité) : les livres ont leur propre cache, gardée d'une version à l'autre (avant : 62 Mo retéléchargés sur chaque appareil à chaque publication) */
const LIVRES = "biblio-livres";
const BASE = ["./", "index.html", "accueil.html", "recherche.json", "nouveautes.json", "carte.html", "js/code128.js?v=1", "js/horaire-base.js?v=1", "js/horaire-mobile.js?v=29", "css/horaire-mobile.css?v=24", "js/qrcode.js?v=2", "css/dossier-eleve.css?v=14", "js/dossier-eleve.js?v=22", "img/metier-plus-blanc.svg", "img/metier-plus.svg", "img/metier-plus-icone.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const ks = await caches.keys(), L = await caches.open(LIVRES);
    for (const k of ks) { if (k === CACHE || k === LIVRES) continue;   /* on garde les livres des anciennes versions avant d'effacer */
      try { const c = await caches.open(k); for (const r of await c.keys()) if (/\/livres\//.test(new URL(r.url).pathname) && !(await L.match(r))) { const m = await c.match(r); if (m) await L.put(r, m); } } catch(x){}
      await caches.delete(k); }
    await self.clients.claim();
  })());
});

const estFichierLourd = u => /\/(livres|plans|activites)\//.test(u.pathname);
const estExterne = u => /(^|\.)(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);

function avecDelai(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("délai")), ms))]); }

/* Réseau d'abord (4 s), sinon la copie.
   27 nov. (audit) : « ?t= / ?r= / ?frais= » (anti-cache) ne sont pas gardés (la cache grossissait sans fin);
   un script ou une feuille avec « ?v= » ne reçoit jamais une autre version gardée tant que le réseau peut répondre (mélange vieux/neuf);
   la réponse arrivée après les 4 s est quand même gardée. */
const anti = u => /[?&](t|r|frais|_)=/.test(u.search);
async function reseauDabord(req) {
  const c = await caches.open(CACHE), u = new URL(req.url), versionne = /[?&]v=/.test(u.search) && /\.(js|css)$/.test(u.pathname);
  const net = fetch(req, { cache: "no-cache" }).then(r => { if (r && r.ok && !anti(u)) c.put(req, r.clone()).catch(() => {}); return r; });
  try { return await avecDelai(net, 4000); }
  catch (e) {
    const exact = await c.match(req); if (exact) return exact;
    if (versionne) { try { return await avecDelai(net, 15000); } catch(x){} }   /* pas la bonne version gardée : on attend encore le réseau */
    const m = await c.match(req, { ignoreSearch: true });
    if (m) return m;
    if (req.mode === "navigate") { const i = await c.match("index.html"); if (i) return i; }
    return net;
  }
}

/* Copie d'abord; mise à jour discrète si le fichier a changé sur le site */
async function copieDabord(req, evt) {
  const c = await caches.open(LIVRES);
  const url = req.url.split("?")[0];
  /* « ?frais=… » : la copie gardée est périmée (ex. livre rechiffré) → on prend le fichier du site et on remplace la copie */
  if (new URL(req.url).searchParams.has("frais")) {
    try { const r = await fetch(url, { cache: "no-store" });
      if (r.status === 200) await c.put(url, r.clone());
      return r; }
    catch (e) { const g = await c.match(url); if (g) return g; throw e; }   /* hors ligne : la copie gardée plutôt qu'une erreur */
  }
  const m = await c.match(url);
  const verifier = async () => {
    try {
      const h = {};
      if (m && m.headers.get("etag")) h["If-None-Match"] = m.headers.get("etag");
      else if (m && m.headers.get("last-modified")) h["If-Modified-Since"] = m.headers.get("last-modified");
      const r = await fetch(url, { headers: h, cache: "no-store" });
      if (r.status === 200) { await c.put(url, r.clone()); return r; }
    } catch (e) {}
    return null;
  };
  if (m) { evt.waitUntil(verifier()); return m; }
  const r = await verifier();
  if (r) return r;
  return fetch(req);
}

/* Bibliothèques externes (lecteur de PDF, polices) : copie gardée */
async function externe(req) {
  const c = await caches.open(CACHE);
  const m = await c.match(req);
  if (m) return m;
  const r = await fetch(req);
  if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone());
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (/\/livres\//.test(u.pathname)) e.respondWith(copieDabord(req, e));        /* livres : copie d'abord (gros fichiers) */
    else if (/\/(plans|activites)\//.test(u.pathname)) e.respondWith(reseauDabord(req));   /* plans et activités : toujours la version à jour si Internet marche */
    else e.respondWith(reseauDabord(req));
  } else if (estExterne(u)) {
    e.respondWith(externe(req));
  }
});

/* 25 nov. : avis du magasin (Web Push envoyé par la fonction Supabase « panier-avis ») */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch(x){ d = { title: e.data && e.data.text() }; }
  /* 27 nov. (Loi 25) : le serveur n'envoie que le code; le prénom vient de la liste gardée sur cet appareil par la page de l'enseignant */
  const prenom = () => d.code ? caches.open("mp-prenoms").then(c => c.match("/__prenoms")).then(r => r ? r.json() : {}).then(async N => { let n = N[d.code];
    /* 27 nov. (Jeremy : « donne un nom à mon compte d'essai ») : la carte d'essai s'appelle « Essai » (code reconnu par son empreinte seulement) */
    if (!n) { const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("metier+|essai|" + d.code)))].map(b => b.toString(16).padStart(2, "0")).join("");
      if (h === "8f2f917e3d5ac0a9e8f455e8448e41577d02c10718efa3099c8e396e5bf0ca5a") n = "Kaleb"; }
    if (n) d.title = String(d.title || "").replace("L'élève " + d.code, n); }).catch(() => {}) : Promise.resolve();
  e.waitUntil(prenom().then(() => self.registration.showNotification(d.title || "Métier+ · Magasin", { body: d.body || "", tag: d.tag || "magasin", icon: "img/metier-plus-icone.svg", badge: "img/metier-plus-icone.svg", data: { url: d.url || "/magasin.html?mode=prof" }, renotify: true })));
});
self.addEventListener("notificationclick", e => {
  /* 20 déc. (Jeremy : « la notification ouvre la commande ») : avis d'un panier (tag panier-<id>) → la fiche de cette commande s'ouvre dans le Portail */
  const pid = /^panier-(.+)$/.exec(e.notification.tag || ""), u0 = new URL((e.notification.data && e.notification.data.url) || "/magasin.html?mode=prof", self.location.origin);
  if (pid && u0.search.includes("mode=prof")) u0.searchParams.set("cmd", pid[1]);
  e.notification.close(); const url = u0.href, voulu = url.includes("mode=prof") ? "mode=prof" : url.includes("mode=magasin") ? "mode=magasin" : "magasin.html";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(L => { const c = L.find(w => w.url.includes("magasin.html") && (voulu !== "magasin.html" || !w.url.includes("mode=")) && w.url.includes(voulu)); if (c) { c.navigate(url).catch(() => {}); return c.focus(); } return clients.openWindow(url); }));
});
