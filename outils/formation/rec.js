// Enregistre les vidéos de formation (Playwright) : sous-titres notés avec leur temps, toucher visible (cercle orange)
const { chromium } = require("playwright"); const fs = require("fs"), nc = require("crypto");
const BASE = "http://localhost:8791/", OUT = "/tmp/form/out";
async function compte(){ const sub = crypto.subtle, enc = new TextEncoder(), B = x => Buffer.from(x).toString("base64");
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), j = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode("motdepasse1"), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(j.d, "base64url")));
  const C = JSON.parse(fs.readFileSync("/home/claude/bibliotheque/comptes.json", "utf8"));
  C.comptes["alex.martin"] = { nom: "Alex Martin", pub: { kty: "EC", crv: "P-256", x: j.x, y: j.y }, priv: { s: B(sel), i: B(iv), c: B(ct) }, admin: false, prog: ["Plomberie et chauffage"] };
  return C; }
const MAIN = `(() => { if (window.__tap) return; window.__tap = (x, y) => { const d = document.createElement("div"); d.style.cssText = "position:fixed;z-index:2147483647;left:" + (x - 26) + "px;top:" + (y - 26) + "px;width:52px;height:52px;border-radius:50%;background:rgba(235,106,34,.35);border:3px solid #EB6A22;pointer-events:none;transition:transform .5s,opacity .5s"; document.documentElement.appendChild(d); requestAnimationFrame(() => { d.style.transform = "scale(1.5)"; d.style.opacity = "0"; }); setTimeout(() => d.remove(), 700); }; })();`;
async function filmer(nom, opts, scenario){
  const b = await chromium.launch(); const C = opts.C;
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, screen: { width: 1280, height: 720 }, recordVideo: { dir: OUT + "/brut", size: { width: 1280, height: 720 } }, serviceWorkers: "block", hasTouch: !!opts.touch, ...(opts.vp ? { viewport: opts.vp, screen: opts.vp, recordVideo: { dir: OUT + "/brut", size: opts.vp } } : {}) });
  await ctx.addInitScript(() => { localStorage.bienvenueVu = "1"; localStorage.mpFete = "0"; localStorage.qnVu = "999"; /* plein écran : en tournage, Chromium réduit l'image à 800×600 */ Element.prototype.requestFullscreen = function(){ return Promise.resolve(); }; Element.prototype.webkitRequestFullscreen = function(){}; });
  if (opts.prep) await opts.prep(ctx); else { if (C) await ctx.route(/comptes\.json/, r => r.fulfill({ body: JSON.stringify(C), contentType: "application/json" }));
  await ctx.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "[]" })); }
  const p = await ctx.newPage(); let t0 = Date.now(); const caps = []; let debut = 0; const T0 = t0;
  const api = {
    p, attendre: ms => p.waitForTimeout(ms), debut: () => { debut = (Date.now() - T0) / 1000; t0 = Date.now(); },
    cap: async (texte, ms = 2600) => { caps.push({ t: (Date.now() - t0) / 1000, texte }); await p.waitForTimeout(ms * (+process.env.CAPX || 1)); },
    tap: async (sel, ms = 900) => { const el = typeof sel === "string" ? p.locator(sel).first() : sel; await el.scrollIntoViewIfNeeded().catch(() => {}); const bb = await el.boundingBox(); if (bb) { await p.evaluate(MAIN); await p.evaluate(([x, y]) => window.__tap(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]); await p.waitForTimeout(350); } await el.click(); await p.waitForTimeout(ms); },
    montrer: async (sel, ms = 900) => { const el = typeof sel === "string" ? p.locator(sel).first() : sel; const bb = await el.boundingBox().catch(() => null); if (bb) { await p.evaluate(MAIN); await p.evaluate(([x, y]) => window.__tap(x, y), [bb.x + bb.width / 2, bb.y + bb.height / 2]); } await p.waitForTimeout(ms); },
    ecrire: async (sel, t) => { await p.locator(sel).first().click(); await p.keyboard.type(t, { delay: 90 }); },
    photo: async n => p.screenshot({ path: OUT + "/" + nom + "-" + n + ".jpg", quality: 80, type: "jpeg" }) };
  await scenario(api);
  caps.push({ t: (Date.now() - t0) / 1000, texte: "" });
  const v = await p.video().path(); await ctx.close(); await b.close();
  fs.renameSync(v, OUT + "/" + nom + ".webm"); fs.writeFileSync(OUT + "/" + nom + ".json", JSON.stringify({ debut, caps }));
  console.log(nom, "ok", caps.length, "sous-titres"); }
module.exports = { filmer, compte };
