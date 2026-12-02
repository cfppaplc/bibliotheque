/* © 2026 Jérémy Raymond. Métier+ — Fermeture pour tempête (1er déc. 2026; Jeremy : « je veux voir une belle animation, ça doit être la tempête dans l'écran »).
   Lit horaires/fermetures.json (public, écrit par Administration → Horaire → Calendrier scolaire, type « Fermeture (tempête) ») :
   { v:1, L:[{ d:"2026-12-03", nom, rep:{ groupe:"2026-12-12" }, sauf:[groupes] }] }.
   mpTempete(groupe) : si le centre est fermé aujourd'hui (ou demain, dès midi), plein écran animé : neige poussée par le vent, rafales, carte « Centre fermé » + reprise.
   Sans groupe (enseignants) : les reprises de tous les groupes. Une fois par jour et par appareil (bouton « Revoir » possible via mpTempete(g, true)). */
(function(){
  "use strict";
  const JS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], MS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const iso = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  const dt = d => new Date(d + "T12:00:00"), jour = d => { const x = dt(d); return JS[x.getDay()] + " " + x.getDate() + " " + MS[x.getMonth()]; };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const prochainOuvrable = x => { const y = new Date(x); do y.setDate(y.getDate() + 1); while (!y.getDay() || y.getDay() === 6); return iso(y); };
  const norm = g => String(g || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

  async function mpTempete(groupe, forcer){
    let F; try { F = await (await fetch("horaires/fermetures.json", { cache:"no-cache" })).json(); } catch(e){ return false; }
    const L = (F && F.L) || [], n = new Date(), auj = iso(n), dem = prochainOuvrable(n), g = norm(groupe);
    const pour = e => !g || !(e.sauf || []).map(norm).includes(g);
    let e = L.find(x => x.d === auj && pour(x)), demain = false;
    if (!e && n.getHours() >= 12) { e = L.find(x => x.d === dem && pour(x)); demain = !!e; }
    if (!e) return false;
    const cle = "mpTempeteVu|" + e.d + "|" + g;
    try { if (!forcer && localStorage.getItem(cle)) return true; localStorage.setItem(cle, "1"); } catch(err){}
    montrer(e, g, demain); return true; }

  function montrer(e, g, demain){
    document.getElementById("mpTempete")?.remove();
    const rep = e.rep || {}, cles = Object.keys(rep), repG = g ? cles.find(k => norm(k) === g) : null;
    const reprise = g ? (repG ? "Reprise de tes heures : <b>" + esc(jour(rep[repG])) + "</b>" : "Date de reprise à venir")
      : cles.length ? cles.sort().map(k => esc(k) + " : <b>" + esc(jour(rep[k])) + "</b>").join("<br>") : "Dates de reprise à venir";
    const o = document.createElement("div"); o.id = "mpTempete"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-labelledby", "mpTpT");
    o.innerHTML = `<style>
#mpTempete{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:radial-gradient(120% 90% at 50% 0%,#3b4f6e 0%,#1d2a40 55%,#0e1626 100%);font:16px/1.4 "DM Sans","Segoe UI",Roboto,system-ui,-apple-system,sans-serif;color:#fff;animation:mpTpIn .6s ease-out}
#mpTempete canvas{position:absolute;inset:0;width:100%;height:100%}
#mpTempete .tp-brume{position:absolute;inset:0;background:linear-gradient(100deg,transparent 15%,rgba(220,235,255,.16) 40%,rgba(255,255,255,.06) 55%,transparent 75%);background-size:300% 100%;animation:mpTpBrume 7s linear infinite;pointer-events:none}
#mpTempete .tp-c{position:relative;max-width:440px;width:100%;padding:30px 26px 24px;border-radius:30px;text-align:center;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.28);box-shadow:0 30px 80px rgba(0,0,0,.45);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:mpTpCarte .9s cubic-bezier(.2,.9,.3,1.25) .25s both}
#mpTempete .tp-f{width:86px;height:86px;margin:0 auto 12px;animation:mpTpTourne 14s linear infinite;filter:drop-shadow(0 0 18px rgba(170,210,255,.8))}
#mpTempete small{display:block;font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:.78rem;color:#bcd6ff}
#mpTempete h2{margin:6px 0 4px;font-size:2.3rem;line-height:1.05;color:#fff}
#mpTempete .tp-j{font-size:1.15rem;font-weight:700;color:#e6efff}
#mpTempete .tp-n{margin:4px 0 0;color:#bcd0ee}
#mpTempete .tp-r{margin:18px 0 0;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.14);color:#fff;font-size:1rem}
#mpTempete .tp-r b{color:#fff}
#mpTempete button{margin-top:20px;min-height:52px;min-width:180px;padding:0 26px;border:0;border-radius:99px;background:#fff;color:#1d2a40;font:inherit;font-weight:800;font-size:1.05rem;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.3);outline:none}#mpTempete button:focus-visible{outline:3px solid #9cc4ff;outline-offset:3px}
#mpTempete.fin{animation:mpTpOut .45s ease-in forwards}
@keyframes mpTpIn{from{opacity:0}}@keyframes mpTpOut{to{opacity:0}}
@keyframes mpTpCarte{from{opacity:0;transform:translateY(40px) scale(.9)}}
@keyframes mpTpTourne{to{transform:rotate(360deg)}}
@keyframes mpTpBrume{from{background-position:150% 0}to{background-position:-150% 0}}
@media (prefers-reduced-motion:reduce){#mpTempete .tp-f,#mpTempete .tp-brume{animation:none}}
</style><canvas aria-hidden="true"></canvas><div class="tp-brume" aria-hidden="true"></div>
<div class="tp-c"><svg class="tp-f" viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true">
<g id="mpTpBr"><path d="M32 4v56"/><path d="M32 14l-7-7M32 14l7-7M32 50l-7 7M32 50l7 7M32 24l-5-5M32 24l5-5M32 40l-5 5M32 40l5 5"/></g>
<use href="#mpTpBr" transform="rotate(60 32 32)"/><use href="#mpTpBr" transform="rotate(120 32 32)"/></svg>
<small>${demain ? "Demain" : "Aujourd'hui"} · tempête hivernale</small><h2 id="mpTpT">Centre fermé</h2>
<div class="tp-j">${esc(jour(e.d).replace(/^./, c => c.toUpperCase()))}</div>${e.nom && !/^temp[êe]te hivernale$/i.test(e.nom.trim()) ? `<p class="tp-n">${esc(e.nom)}</p>` : ""}
<div class="tp-r">${reprise}</div><button type="button">Compris</button></div>`;
    document.body.appendChild(o);
    const fermer = () => { o.classList.add("fin"); setTimeout(() => { arret = true; o.remove(); }, 450); };
    o.querySelector("button").onclick = fermer; o.querySelector("button").focus({ focusVisible:false });
    addEventListener("keydown", function k(ev){ if (ev.key === "Escape") { fermer(); removeEventListener("keydown", k); } });
    /* neige poussée par le vent : 3 couches (loin, milieu, près), rafales qui accélèrent et inclinent la neige */
    const cv = o.querySelector("canvas"), cx = cv.getContext("2d"), calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, arret = false, t0 = performance.now();
    const taille = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; }; taille(); addEventListener("resize", taille);
    const N = calme ? 60 : Math.min(380, Math.round(innerWidth * innerHeight / 2000));
    const P = Array.from({ length:N }, () => { const z = Math.random(); return { x:Math.random() * W, y:Math.random() * H, z, r:.8 + z * 2.8, v:.6 + z * 2.2, o:.35 + z * .6, ph:Math.random() * 6.28 }; });
    function image(t){
      if (arret || !o.isConnected) return;
      const s = (t - t0) / 1000, rafale = Math.max(0, Math.sin(s * .7)) ** 2, vent = 1.2 + rafale * 7 + Math.sin(s * 1.7) * .6;
      cx.clearRect(0, 0, W, H);
      for (const p of P) {
        if (!calme) { p.x += (vent * (.4 + p.z) + Math.sin(s * 2 + p.ph) * .5); p.y += p.v * (1 + rafale * .6); }
        if (p.y > H + 6) { p.y = -6; p.x = Math.random() * W; } if (p.x > W + 20) { p.x = -20; p.y = Math.random() * H; }
        cx.globalAlpha = p.o; cx.fillStyle = "#fff";
        if (rafale > .35 && p.z > .55 && !calme) { cx.strokeStyle = "rgba(255,255,255," + (p.o * .6) + ")"; cx.lineWidth = p.r * .9; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - vent * 3.2, p.y - p.v * 1.5); cx.stroke(); }
        else { cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); } }
      cx.globalAlpha = 1; if (!calme) requestAnimationFrame(image); }
    requestAnimationFrame(image); }

  window.mpTempete = mpTempete;
})();
