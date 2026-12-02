/* Roue de la chance (1er déc. 2026, Jeremy : « si tu as d'autres idées, genre une roue de la chance »).
   ROUE.ouvrir(noms, { titre }) : plein écran (TNI ou ordinateur), la roue tourne 5 s et s'arrête sur un nom au hasard
   (crypto.getRandomValues), petit clic à chaque case, nom gagnant en grand. « Retirer et relancer » enlève le gagnant
   (tirer plusieurs élèves sans répétition). Rien n'est envoyé ni gardé : les prénoms restent sur l'appareil.
   Version claire et foncée, pas d'émoji, couleurs de la bibliothèque. */
(function(){
  "use strict";
  const COUL = ["#EB6A22", "#2f6fe0", "#12a39a", "#283247", "#d9961a", "#5b6cc9", "#c2417a", "#3f8a4c"];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
  let css = false;
  function styles(){ if (css) return; css = true; const st = document.createElement("style"); st.textContent = `
.roue-ov{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(14,18,28,.72);backdrop-filter:blur(6px);animation:roueF .25s both;font-family:inherit}
.roue-b{position:relative;width:min(94vw,980px);max-height:94vh;overflow:auto;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px;align-items:center;padding:26px;border-radius:28px;background:#fff;color:#141b2b;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:roueM .35s cubic-bezier(.2,.9,.3,1.2) both}
.roue-b h2{margin:0 0 6px;font-size:1.5rem}
.roue-z{position:relative;aspect-ratio:1;width:min(100%,calc(94vh - 60px));margin:auto}
.roue-z svg.r{width:100%;height:100%;filter:drop-shadow(0 10px 24px rgba(30,42,68,.25))}
.roue-z .f{position:absolute;left:50%;top:-6px;width:34px;height:44px;margin-left:-17px;z-index:2;filter:drop-shadow(0 3px 5px rgba(0,0,0,.3));transform-origin:50% 20%}
.roue-z .f.t{animation:roueT .12s ease-out}
.roue-c{position:absolute;left:50%;top:50%;width:18%;height:18%;transform:translate(-50%,-50%);border-radius:50%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);display:grid;place-items:center;font-weight:800;color:#EB6A22;font-size:clamp(.8rem,1.6vw,1.1rem)}
.roue-d{display:grid;gap:12px;align-content:center}
.roue-g{min-height:120px;display:grid;place-items:center;text-align:center;border-radius:20px;background:#f4f6fb;padding:14px}
.roue-g b{display:block;font-size:clamp(1.8rem,4vw,2.8rem);line-height:1.1;animation:roueG .5s cubic-bezier(.2,.9,.3,1.5) both}
.roue-g small{color:#5b6478}
.roue-d button{min-height:54px;border-radius:27px;border:0;font:inherit;font-weight:700;font-size:1.05rem;cursor:pointer}
.roue-p{background:#EB6A22;color:#1d0f06}.roue-p:disabled{opacity:.55}
.roue-s{background:#fff;color:#141b2b;border:1px solid rgba(30,42,68,.15)!important}
.roue-n{font-size:.85rem;color:#5b6478;text-align:center}
.roue-eqc[hidden],.roue-eq[hidden],.roue-g[hidden]{display:none!important}
.roue-eqc{display:grid;gap:8px;padding:10px;border-radius:16px;background:#f4f6fb}
.roue-eqc small{font-weight:700;color:#5b6478}
.roue-tl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.roue-tl button{min-height:46px!important;border-radius:14px!important;background:#fff;border:1px solid rgba(30,42,68,.15)!important;font-size:1.2rem!important}
.roue-vite{display:flex;align-items:center;gap:8px;font-size:.9rem;font-weight:600}
.roue-vite input{width:20px;height:20px;accent-color:#EB6A22}
.roue-eq h3{margin:0 0 6px;font-size:1rem}
.roue-eqg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.roue-e{padding:8px 10px;border-radius:16px;background:#f4f6fb;animation:roueM .3s both;animation-delay:calc(var(--i) * 50ms)}
.roue-e b{color:#EB6A22}
.roue-e ul{margin:6px 0 0;padding:0;list-style:none;display:grid;gap:3px;font-weight:700}
.roue-e li{animation:roueG .35s cubic-bezier(.2,.9,.3,1.5) both}
@media (max-width:760px){.roue-b{grid-template-columns:1fr;padding:18px;gap:14px}.roue-z{width:min(100%,44vh)}}
@media (prefers-color-scheme:dark){html:not(.clair) .roue-b{background:#1b2232;color:#eef1f7}html:not(.clair) .roue-g{background:#252e42}html:not(.clair) .roue-s{background:#252e42;color:#eef1f7}}
@keyframes roueF{from{opacity:0}}
@keyframes roueM{from{opacity:0;transform:translateY(20px) scale(.96)}}
@keyframes roueT{0%{transform:rotate(0)}40%{transform:rotate(-18deg)}100%{transform:rotate(0)}}
@keyframes roueG{from{opacity:0;transform:scale(.5)}}
@media (prefers-reduced-motion:reduce){.roue-ov,.roue-b,.roue-g b{animation:none}}`; document.head.appendChild(st); }

  function hasard(n){ const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; }
  let AC = null; function clic(){ try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain();
    o.type = "triangle"; o.frequency.value = 1400; g.gain.setValueAtTime(.12, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .05);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .06); } catch(e){} }
  function fanfare(){ try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * .11;
    o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .5);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .55); }); } catch(e){} }

  function dessin(noms){
    const n = noms.length, R = 200, a = 2 * Math.PI / n, pt = t => [R + R * Math.sin(t), R - R * Math.cos(t)];
    const taille = Math.max(11, Math.min(22, 300 / Math.max(6, n)));
    return '<svg class="r" viewBox="0 0 400 400"><g class="rr" style="transform-origin:200px 200px">' + noms.map((nm, i) => {
      const [x1, y1] = pt(i * a), [x2, y2] = pt((i + 1) * a), coul = COUL[(n % COUL.length === 1 && i === n - 1) ? 2 : i % COUL.length], mid = (i + .5) * a * 180 / Math.PI;
      const tranche = n === 1 ? '<circle cx="200" cy="200" r="200" fill="' + coul + '"/>' : '<path d="M200 200L' + x1 + ' ' + y1 + 'A200 200 0 ' + (a > Math.PI ? 1 : 0) + ' 1 ' + x2 + ' ' + y2 + 'Z" fill="' + coul + '" stroke="#fff" stroke-width="2"/>';
      return tranche + '<text transform="rotate(' + (mid - 90) + ' 200 200)" x="382" y="' + (200 + taille * .35) + '" text-anchor="end" font-size="' + taille + '" font-weight="700" fill="#fff" style="font-family:inherit">' + esc(String(nm).slice(0, 14)) + '</text>';
    }).join("") + '</g><circle cx="200" cy="200" r="198" fill="none" stroke="#fff" stroke-width="5"/></svg>'; }

  function ouvrir(noms, o){
    o = o || {}; styles(); let L = (noms || []).map(String).filter(Boolean); if (!L.length) return;
    const ov = document.createElement("div"); ov.className = "roue-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Roue de la chance");
    ov.innerHTML = '<div class="roue-b"><div class="roue-z"><svg class="f" viewBox="0 0 34 44"><path d="M17 42 3 12a14 14 0 1 1 28 0z" fill="#141b2b" stroke="#fff" stroke-width="2.5"/></svg><div class="rw"></div><div class="roue-c">Tourner</div></div>'
      + '<div class="roue-d"><h2>' + esc(o.titre || "Roue de la chance") + '</h2><div class="roue-g" aria-live="polite"><small>Touche « Tourner » pour tirer au hasard.</small></div><div class="roue-eq" hidden></div>'
      + '<button type="button" class="roue-p" data-r="go">Tourner</button><button type="button" class="roue-s" data-r="retirer" hidden>Retirer et relancer</button>'
      + '<button type="button" class="roue-s" data-r="equipes">Faire des équipes</button>'
      + '<div class="roue-eqc" hidden><small>Combien par équipe ?</small><div class="roue-tl">' + [2, 3, 4, 5].map(n => '<button type="button" data-t="' + n + '">' + n + '</button>').join("") + '</div>'
      + '<label class="roue-vite"><input type="checkbox" id="roueVite"> Tout de suite (sans tourner)</label></div>'
      + '<button type="button" class="roue-s" data-r="fermer">Fermer</button><p class="roue-n"></p></div></div>';
    document.body.appendChild(ov);
    const q = s => ov.querySelector(s), go = q('[data-r="go"]'), ret = q('[data-r="retirer"]'); let angle = 0, gagnant = -1, tourne = false;
    const peindre = () => { q(".rw").innerHTML = dessin(L); q(".roue-n").textContent = L.length + " nom" + (L.length > 1 ? "s" : "") + " sur la roue"; q(".rr").style.transform = "rotate(" + angle + "deg)"; };
    peindre();
    const fermer = () => { ov.remove(); document.removeEventListener("keydown", clav); };
    const clav = e => { if (e.key === "Escape") fermer(); else if ((e.key === " " || e.key === "Enter") && !tourne && document.activeElement !== q('[data-r="fermer"]')) { e.preventDefault(); lancer(); } };
    document.addEventListener("keydown", clav);
    ov.addEventListener("click", e => { if (e.target === ov) fermer(); });
    q('[data-r="fermer"]').onclick = fermer;
    q(".roue-c").onclick = () => { if (!go.disabled) lancer(); };
    /* 1er déc. 16 h 35 (Jeremy : « une option qui pourrait décider des équipes ») : la roue tire les noms un à un et les place
       à tour de rôle dans les équipes (taille 2 à 5; le reste va dans les dernières équipes). « Tout de suite » : mélange sans tourner. */
    const btEq = q('[data-r="equipes"]'), boiteEq = q(".roue-eqc"), zoneEq = q(".roue-eq"), TOUS = L.slice();
    btEq.onclick = () => { if (tourne) return; boiteEq.hidden = !boiteEq.hidden; };
    boiteEq.querySelectorAll("[data-t]").forEach(b => b.onclick = () => equipes(+b.dataset.t, q("#roueVite").checked));
    async function equipes(taille, vite){
      if (tourne) return; boiteEq.hidden = true; q(".roue-g").hidden = false; L = TOUS.slice(); angle = 0; peindre(); const nb = Math.max(1, Math.floor(L.length / taille)), E = Array.from({ length:nb }, () => []);
      zoneEq.hidden = false; zoneEq.innerHTML = '<h3>' + nb + ' équipe' + (nb > 1 ? "s" : "") + ' (environ ' + taille + ' par équipe)</h3><div class="roue-eqg">' + E.map((_, i) => '<div class="roue-e" style="--i:' + i + '"><b>Équipe ' + (i + 1) + '</b><ul></ul></div>').join("") + '</div>';
      const ul = [...zoneEq.querySelectorAll("ul")]; go.disabled = btEq.disabled = true; ret.hidden = true;
      for (let k = 0; L.length; k++) { let nom;
        if (vite) { nom = L.splice(hasard(L.length), 1)[0]; }
        else { await new Promise(ok => lancer(1700, ok)); nom = L[gagnant]; L.splice(gagnant, 1); gagnant = -1; peindre(); }
        const e = k % nb; E[e].push(nom); const li = document.createElement("li"); li.textContent = nom; ul[e].appendChild(li);
        if (vite) await new Promise(r => setTimeout(r, 90)); }
      fanfare(); go.disabled = btEq.disabled = false; btEq.textContent = "Refaire les équipes"; L = TOUS.slice(); peindre();
      q(".roue-g").innerHTML = '<div><small>Équipes prêtes</small><b>' + nb + ' équipe' + (nb > 1 ? "s" : "") + '</b></div>'; q(".roue-g").hidden = true; }
    function lancer(duree, fini){
      if (tourne || !L.length) return; duree = typeof duree === "number" ? duree : 5200; tourne = true; go.disabled = true; ret.hidden = true; q(".roue-g").innerHTML = "<small>…</small>";
      const n = L.length, pas = 360 / n; gagnant = hasard(n);
      /* 1er déc. (Jeremy, « le hasard n'est pas vraiment au hasard ») : jamais le même nom deux fois de suite quand on relance sans retirer */
      if (n > 2 && L[gagnant] === lancer.dernier) gagnant = (gagnant + 1 + hasard(n - 1)) % n;
      lancer.dernier = L[gagnant];
      const cible = 360 - (gagnant + .2 + .6 * (hasard(1000) / 1000)) * pas;   /* la flèche est en haut : la case gagnante vient sous elle */
      const depart = angle % 360, fin = angle - depart + 360 * (duree < 3000 ? 2 + hasard(2) : 6 + hasard(3)) + cible, t0 = performance.now(), rr = q(".rr"), f = q(".f");
      let derniere = Math.floor(depart / pas);
      const pas1 = now => { const t = Math.min(1, (now - t0) / duree), e = 1 - Math.pow(1 - t, 4), a = angle + (fin - angle) * e;
        rr.style.transform = "rotate(" + a + "deg)";
        const k = Math.floor(a / pas); if (k !== derniere) { derniere = k; clic(); f.classList.remove("t"); void f.offsetWidth; f.classList.add("t"); }
        if (t < 1) requestAnimationFrame(pas1); else { angle = fin; tourne = false;
          q(".roue-g").innerHTML = '<div><small>' + esc(o.gagne || "La roue a choisi") + '</small><b>' + esc(L[gagnant]) + '</b></div>';
          if (fini) return fini(); go.disabled = false; go.textContent = "Tourner encore"; fanfare(); ret.hidden = L.length < 2; } };
      requestAnimationFrame(pas1); }
    go.onclick = () => { zoneEq.hidden = true; q(".roue-g").hidden = false; lancer(); };
    ret.onclick = () => { if (gagnant < 0) return; L.splice(gagnant, 1); gagnant = -1; peindre(); lancer(); };
    setTimeout(() => go.focus(), 50);
  }
  window.ROUE = { ouvrir };
})();
