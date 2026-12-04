// Monde fictif pour filmer les modules « Classe / Élèves / Atelier » : enseignant Alex Martin, collègues fictifs,
// groupe 2608PLC1, élèves fictifs (prénoms inventés), horaire chiffré, réponses Supabase simulées.
const nc = require("crypto"), zlib = require("zlib"), fs = require("fs");
const sub = crypto.subtle, enc = new TextEncoder(), B = x => Buffer.from(x).toString("base64");
const JOUR = [2026, 11, 7, 9, 20];   // lundi 7 décembre 2026, 9 h 20
const iso = (j, h = "12:00") => `2026-12-${String(j).padStart(2, "0")}T${h}:00-05:00`, dj = j => `2026-12-${String(j).padStart(2, "0")}`;
async function compte(mdp){
  const kp = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), j = await sub.exportKey("jwk", kp.privateKey);
  const sel = nc.randomBytes(16), iv = nc.randomBytes(12);
  const cm = await sub.deriveKey({ name: "PBKDF2", salt: sel, iterations: 250000, hash: "SHA-256" }, await sub.importKey("raw", enc.encode(mdp), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, cm, Buffer.from(j.d, "base64url")));
  return { pub: { kty: "EC", crv: "P-256", x: j.x, y: j.y }, priv: { s: B(sel), i: B(iv), c: B(ct) } }; }
async function envPour(pub, txt){   // même enveloppe « E… » que le site
  const EC = { name: "ECDH", namedCurve: "P-256" }, eph = await sub.generateKey(EC, true, ["deriveBits"]);
  const cible = await sub.importKey("jwk", { kty: "EC", crv: "P-256", x: pub.x, y: pub.y }, EC, false, []);
  const k = await sub.importKey("raw", await sub.digest("SHA-256", await sub.deriveBits({ name: "ECDH", public: cible }, eph.privateKey, 256)), "AES-GCM", false, ["encrypt"]);
  const iv = nc.randomBytes(12), ct = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv }, k, typeof txt === "string" ? enc.encode(txt) : txt)), e = new Uint8Array(await sub.exportKey("raw", eph.publicKey));
  return { env: "E" + B(Buffer.concat([Buffer.from(e), iv, Buffer.from(ct)])), brut: Buffer.concat([Buffer.from(e), iv, Buffer.from(ct)]) }; }
const ELEVES = [["Léo", "41011", 1], ["Maya", "41012", 1], ["Zoé", "41013", 2], ["Félix", "41014", 2], ["Emma", "41015", 3], ["Nathan", "41016", 3], ["Rosalie", "41017", 4], ["Samuel", "41018", 4]];
function horaire(){
  const P = { alex: { nom: "Alex", complet: "Alex Martin", couleur: "#2f7fe0" }, samuel: { nom: "Samuel", complet: "Samuel Côté", couleur: "#e8664f" }, julie: { nom: "Julie", complet: "Julie Roy", couleur: "#1f9d58" } };
  const h = [], mod = [["Entretien et réparation sanitaire", "254 994", "alex"], ["Brasage", "254 983", "samuel"], ["Entretien et réparation sanitaire", "254 994", "alex"], ["Plans et devis", "254 976", "julie"], ["Entretien et réparation sanitaire", "254 994", "alex"]];
  for (let s = 0; s < 3; s++) for (let i = 0; i < 5; i++) { const j = 7 + s * 7 + i; if (j > 31) continue; const m = mod[(i + s) % 5], m2 = mod[(i + s + 2) % 5];
    h.push({ d: dj(j), de: "08:30", a: "11:50", type: "cours", module: m[0], code: m[1], local: "Atelier DEP1", prof: m[2] }, { d: dj(j), de: "12:50", a: "16:00", type: "cours", module: m2[0], code: m2[1], local: "Classe 112", prof: m2[2] }); }
  return { maj: "2026-12-01", source: "Essai", groupes: { "2608PLC1": { nom: "DEP 1 · Plomberie" } }, profs: P, horaire: { "2608PLC1": h } }; }
async function construire(){
  const C = JSON.parse(fs.readFileSync("/home/claude/bibliotheque/comptes.json", "utf8"));
  const garder = {}; for (const [id, c] of Object.entries(C.comptes)) if (c.eleve) garder[id] = c;
  const A = await compte("motdepasse1"), S = await compte("motdepasse1"), J = await compte("motdepasse1");
  garder["alex.martin"] = Object.assign({ nom: "Alex Martin", admin: false, prog: ["Plomberie et chauffage"] }, A);
  garder["samuel.cote"] = Object.assign({ nom: "Samuel Côté", admin: false, prog: ["Plomberie et chauffage"] }, S);
  garder["julie.roy"] = Object.assign({ nom: "Julie Roy", admin: false, prog: ["Plomberie et chauffage"] }, J);
  C.comptes = garder;
  const H = horaire(), cle = nc.randomBytes(32), iv = nc.randomBytes(12), ci = nc.createCipheriv("aes-256-gcm", cle, iv), z = zlib.gzipSync(Buffer.from(JSON.stringify(H)));
  const cles = {}; for (const id of ["alex.martin", "samuel.cote", "julie.roy"]) cles[id] = (await envPour(garder[id].pub, cle)).env;
  const P = { v: 1, maj: H.maj, cles, d: B(Buffer.concat([iv, ci.update(z), ci.final(), ci.getAuthTag()])) };
  const D = { el: {}, val: {}, grp: { "2608PLC1": { t: 1 } } };
  ELEVES.forEach(([p, c, eq], i) => D.el["e" + i] = { p, c, k: "K" + c + "Q", g: "2608PLC1", eq });
  const sig = n => { const T = []; for (let k = 0; k < 2; k++) { const t = []; for (let x = 0; x <= 24; x++) t.push([30 + k * 120 + x * 4, 55 + Math.sin(x / 2.2 + n + k) * (18 - k * 6) + (x % 5) * 1.5]); T.push(t); } return T; };
  const T = j => new Date(2026, 11, j, 10, 15).getTime();
  [["e0", "meuleuse", 1, 2], ["e0", "perceuse", 1, 2], ["e1", "meuleuse", 2, 3], ["e1", "perceuse", 2, 0], ["e2", "meuleuse", 3, 4], ["e3", "meuleuse", 1, 0], ["e3", "chalumeau-propane", 3, 4],
   ["e4", "meuleuse", 2, 3], ["e4", "perceuse", 3, 4], ["e4", "chalumeau-propane", 4, 0], ["e5", "meuleuse", 4, 0], ["e6", "perceuse", 2, 3], ["e7", "meuleuse", 3, 4]]
    .forEach(([e, o, j, m], i) => D.val[e + "|" + o] = { d: T(j), s: sig(i), n: 6, m: m ? T(m) : undefined, t: T(j) + i });
  // absences (chiffrées pour Alex) : Zoé aujourd'hui (journée), Nathan retard demain
  const ab = async (id, code, du, au, o) => ({ id, t: iso(7, "07:40"), code, groupe: "2608PLC1", du, au, profs: ["alex.martin"], vu: false, data: (await envPour(A.pub, JSON.stringify(o))).env });
  const ABS = [await ab("a1", "41013", dj(7), dj(7), { g: "absence", m: 7, p: "j", h: "", c: ["alex.martin"] }), await ab("a2", "41016", dj(8), dj(8), { g: "retard", m: 6, p: "j", h: "9:15", c: ["alex.martin"] }),
    await ab("a3", "41011", dj(10), dj(11), { g: "absence", m: 7, p: "j", h: "", c: ["alex.martin"] })];
  return { C, P, D, H, ABS, A }; }
module.exports = { construire, JOUR, iso, dj, ELEVES, envPour };
