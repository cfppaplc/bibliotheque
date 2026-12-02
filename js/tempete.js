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
    const rep = e.rep || {}, cles = Object.keys(rep).sort(), repG = g ? cles.find(k => norm(k) === g) : null, maj = t => t.replace(/^./, c => c.toUpperCase());
    const ligne = (titre, val) => `<div class="tp-rl"><span>${titre}</span><b>${val}</b></div>`;
    const reprise = g ? ligne("Reprise de tes heures", repG ? esc(maj(jour(rep[repG]))) : "À confirmer")
      : cles.length ? cles.map(k => ligne(esc(k), esc(maj(jour(rep[k]))))).join("") : ligne("Reprise des heures", "À confirmer");
    const o = document.createElement("div"); o.id = "mpTempete"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-labelledby", "mpTpT");
    o.innerHTML = `<style>
#mpTempete{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;overflow:hidden;background:linear-gradient(180deg,#24344f 0%,#162238 45%,#0b1322 100%);font:16px/1.4 "DM Sans","Segoe UI",Roboto,system-ui,-apple-system,sans-serif;color:#fff;animation:mpTpIn .7s ease-out}
#mpTempete canvas{position:absolute;inset:0;width:100%;height:100%}
#mpTempete .tp-bru{position:absolute;width:140vmax;height:70vmax;border-radius:50%;filter:blur(40px);opacity:.35;pointer-events:none}
#mpTempete .tp-bru.b1{left:-60vmax;top:-20vmax;background:radial-gradient(closest-side,#9fb8dc,transparent);animation:mpTpB1 18s ease-in-out infinite alternate}
#mpTempete .tp-bru.b2{right:-70vmax;top:30vmax;background:radial-gradient(closest-side,#c9d8ef,transparent);opacity:.22;animation:mpTpB2 23s ease-in-out infinite alternate}
#mpTempete .tp-givre{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 18px rgba(220,235,255,.22);background:radial-gradient(60% 40% at 0 0,rgba(235,244,255,.18),transparent 70%),radial-gradient(60% 40% at 100% 0,rgba(235,244,255,.14),transparent 70%)}
#mpTempete .tp-banc{position:absolute;left:-5%;right:-5%;bottom:0;height:0;pointer-events:none;animation:mpTpBanc 9s cubic-bezier(.2,.7,.3,1) .6s forwards}
#mpTempete .tp-banc svg{position:absolute;inset:0;width:100%;height:100%}
#mpTempete .tp-c{position:relative;max-width:420px;width:100%;padding:34px 26px 24px;border-radius:32px;text-align:center;background:linear-gradient(160deg,rgba(255,255,255,.20),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.30);box-shadow:0 40px 90px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.35);backdrop-filter:blur(16px) saturate(1.2);-webkit-backdrop-filter:blur(16px) saturate(1.2);animation:mpTpCarte 1s cubic-bezier(.2,.9,.3,1.2) .3s both}
#mpTempete .tp-f{display:block;width:96px;height:96px;margin:0 auto 14px;filter:drop-shadow(0 0 22px rgba(170,210,255,.9))}
#mpTempete .tp-f g{animation:mpTpTourne 24s linear 2.2s infinite;transform-origin:32px 32px}
#mpTempete .tp-f path{stroke-dasharray:60;stroke-dashoffset:60;animation:mpTpTrace 1.6s ease-out .6s forwards}
#mpTempete .tp-a{opacity:0;animation:mpTpMonte .7s ease-out forwards}
#mpTempete small{display:inline-block;padding:5px 12px;border-radius:99px;background:rgba(255,255,255,.14);font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:.72rem;color:#d6e6ff}
#mpTempete h2{margin:12px 0 2px;font-size:2.6rem;line-height:1.02;letter-spacing:-.01em;color:#fff;text-shadow:0 4px 24px rgba(120,170,255,.45)}
#mpTempete .tp-j{font-size:1.15rem;font-weight:700;color:#dbe7fb}
#mpTempete .tp-n{margin:2px 0 0;color:#b9cbe6;font-size:.95rem}
#mpTempete .tp-r{margin:20px 0 0;display:grid;gap:6px}
#mpTempete .tp-rl{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px 16px;border-radius:18px;background:rgba(8,16,32,.35);border:1px solid rgba(255,255,255,.14);text-align:left}
#mpTempete .tp-rl span{font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a9c0e2}#mpTempete .tp-rl b{font-size:1.3rem;color:#fff}
#mpTempete button{margin-top:22px;min-height:54px;width:100%;border:0;border-radius:18px;background:#fff;color:#14213a;font:inherit;font-weight:800;font-size:1.05rem;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.35);outline:none}
#mpTempete button:focus-visible{outline:3px solid #9cc4ff;outline-offset:3px}
#mpTempete.fin{animation:mpTpOut .5s ease-in forwards}
@keyframes mpTpIn{from{opacity:0}}@keyframes mpTpOut{to{opacity:0;transform:scale(1.03)}}
@keyframes mpTpCarte{from{opacity:0;transform:translateY(46px) scale(.92)}}
@keyframes mpTpMonte{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes mpTpTrace{to{stroke-dashoffset:0}}@keyframes mpTpTourne{to{transform:rotate(360deg)}}
@keyframes mpTpB1{to{transform:translate(40vmax,10vmax)}}@keyframes mpTpB2{to{transform:translate(-45vmax,-12vmax)}}
@keyframes mpTpBanc{to{height:16vh}}
@media (prefers-reduced-motion:reduce){#mpTempete *{animation-duration:.01s!important;animation-iteration-count:1!important}#mpTempete .tp-f path{stroke-dashoffset:0}}
</style><div class="tp-bru b1"></div><div class="tp-bru b2"></div><canvas aria-hidden="true"></canvas>
<div class="tp-banc" aria-hidden="true"><svg viewBox="0 0 1000 200" preserveAspectRatio="none"><defs><linearGradient id="mpTpN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f8ff"/><stop offset="1" stop-color="#b9c9e2"/></linearGradient></defs>
<path d="M0 120C120 60 220 90 330 70S560 20 700 60 900 40 1000 80V200H0z" fill="#dfe8f6" opacity=".55"/><path d="M0 150C150 100 260 140 420 110S680 90 820 120 950 100 1000 115V200H0z" fill="url(#mpTpN)"/></svg></div>
<div class="tp-givre" aria-hidden="true"></div>
<div class="tp-c"><svg class="tp-f" viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><g>
<path d="M32 4v56M8 18l48 28M8 46l48-28"/><path d="M32 13l-6-6m6 6l6-6M32 51l-6 6m6-6l6 6M15 22l-8 2m8-2l-2-8M49 42l8-2m-8 2l2 8M15 42l-2 8m2-8l-8-2M49 22l2-8m-2 8l8 2"/></g></svg>
<div class="tp-a" style="animation-delay:.8s"><small>${demain ? "Demain" : "Aujourd'hui"} · tempête hivernale</small></div>
<h2 id="mpTpT" class="tp-a" style="animation-delay:.95s">Centre fermé</h2>
<div class="tp-j tp-a" style="animation-delay:1.1s">${esc(maj(jour(e.d)))}</div>${e.nom && !/^temp[êe]te hivernale$/i.test(e.nom.trim()) ? `<p class="tp-n tp-a" style="animation-delay:1.15s">${esc(e.nom)}</p>` : ""}
<div class="tp-r tp-a" style="animation-delay:1.3s">${reprise}</div><button type="button" class="tp-a" style="animation-delay:1.5s">Compris</button></div>`;
    document.body.appendChild(o);
    let arret = false;
    const fermer = () => { o.classList.add("fin"); setTimeout(() => { arret = true; o.remove(); }, 500); };
    o.querySelector("button").onclick = fermer; o.querySelector("button").focus({ focusVisible:false });
    addEventListener("keydown", function k(ev){ if (ev.key === "Escape") { fermer(); removeEventListener("keydown", k); } });
    /* neige : flocons doux (sprite à bord flou), 3 profondeurs, vent qui souffle en rafales (vagues qui traversent l'écran), tourbillons */
    const cv = o.querySelector("canvas"), cx = cv.getContext("2d"), calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sp = document.createElement("canvas"); sp.width = sp.height = 32; { const c2 = sp.getContext("2d"), gr = c2.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.45, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c2.fillStyle = gr; c2.fillRect(0, 0, 32, 32); }
    let W = 0, H = 0; const t0 = performance.now();
    const taille = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; }; taille(); addEventListener("resize", taille);
    const N = calme ? 70 : Math.min(520, Math.round(innerWidth * innerHeight / 1300));
    const P = Array.from({ length:N }, () => { const z = Math.random() ** 1.6; return { x:Math.random() * W, y:Math.random() * H, z, r:1 + z * 5.5, v:.5 + z * 2.4, o:.25 + z * .7, ph:Math.random() * 6.28 }; });
    function image(t){
      if (arret || !o.isConnected) return;
      const s = (t - t0) / 1000, rafale = Math.max(0, Math.sin(s * .6)) ** 2;
      cx.clearRect(0, 0, W, H);
      for (const p of P) {
        const onde = Math.max(0, Math.sin(s * 1.3 - p.x / W * 3)) * rafale, vent = 1 + rafale * 5 + onde * 6;
        if (!calme) { p.x += vent * (.35 + p.z) + Math.sin(s * 1.8 + p.ph) * .6; p.y += p.v * (1 + rafale * .5) + Math.cos(s * 1.2 + p.ph) * .3; }
        if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; } if (p.x > W + 20) { p.x = -20; p.y = Math.random() * H; }
        cx.globalAlpha = p.o;
        if (onde > .5 && p.z > .45 && !calme) { cx.strokeStyle = "rgba(255,255,255," + (p.o * .5).toFixed(2) + ")"; cx.lineWidth = p.r * .7; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - vent * 4, p.y - p.v * 2); cx.stroke(); }
        cx.drawImage(sp, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      cx.globalAlpha = 1; if (!calme) requestAnimationFrame(image); }
    requestAnimationFrame(image); }

  window.mpTempete = mpTempete;
})();
