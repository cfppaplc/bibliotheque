/* =====================================================================
   Ventilation3D.anim — Visseuse à chocs 3D : animation des deux outils.
   Gâchette (marche / arrêt), vis « libre » (tout tourne ensemble) ou
   « qui force » (cycle du marteau : il recule contre le ressort, saute
   par-dessus les oreilles de l'enclume, frappe). Le courant se voit par
   les fils et les bobines qui s'allument (jamais de flèches).
   Vitesses très ralenties pour l'enseignement (aucune valeur réelle).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }

  function creer(E, mod) {
    var PI = Math.PI, D = PI / 180, RED = 4.8, RAP = mod.RAP, CONTACT = -28 * D, AVANCE = 14 * D, RECUL = 5.6;
    var on = false, vis = 'libre', lent = 1, u = 0, temps = 0;
    function outil(F, wLibre, periode) {
      return { F: F, w: wLibre, T: periode, thc: 0, an: 0, a0: 0, n: 0, p: 0, mode: 'libre', coups: 0, eclat: 0, chaleur: 0, bob: [0, 0, 0] };
    }
    var O = [outil(mod.fx.f, 2.5, 1.5), outil(mod.fx.b, 1.8, 1.9)];

    function poser(o) {
      var F = o.F, rel = CONTACT, recul = 0, i;
      if (o.mode === 'force') {
        var p = o.p, q;
        if (p < .42) { recul = RECUL * ease(p / .42); }
        else if (p < .52) { recul = RECUL; rel = (-28 + 58 * (p - .42) / .1) * D; }
        else if (p < .86) { q = (p - .52) / .34; recul = RECUL * (1 - ease(Math.min(1, q / .7))); rel = (30 + 122 * q * q) * D; }
        else { q = (p - .86) / .14; rel = 152 * D; o.an = o.a0 + AVANCE * (1 - (1 - q) * (1 - q)); o.eclat = Math.max(o.eclat, 1 - q); }
        if (p < .86) o.an = o.a0;
      }
      var thm = o.thc * RED, h = o.an + rel + o.n * PI;
      F.rotM.forEach(function (g) { g.rotation.x = thm; });
      F.soleil.rotation.x = thm;
      F.rotC.forEach(function (g) { g.rotation.x = o.thc; });
      F.planetes.forEach(function (pl) { var b = o.thc + pl.a; pl.g.position.set(0, 12 * Math.sin(b), -12 * Math.cos(b)); pl.g.rotation.x = b * (1 - RAP); });
      F.rotA.forEach(function (g) { g.rotation.x = o.an; });
      F.marteau.rotation.x = h; F.marteau.position.x = F.xMarteau - recul;
      F.ressort.scale.x = (F.lRessort - recul) / F.lRessort;
      F.gachette.position.x = F.gachette.userData.x0 - 5 * u;
      F.del.emissiveIntensity = 1.6 * u;
      F.mChocM.emissiveIntensity = F.mChocE.emissiveIntensity = .9 * o.eclat;
      var pulse = .75 + .25 * Math.sin(temps * 9);
      F.fils.forEach(function (m) { m.emissiveIntensity = u * pulse * .6; });
      if (F.fuel) {   // les bobines s'allument chacune leur tour, guidées par la position du rotor
        var pas = ((Math.floor(thm / (PI / 6)) % 3) + 3) % 3;
        for (i = 0; i < 3; i++) o.bob[i] += ((u > .05 && i === pas ? 1 : 0) - o.bob[i]) * .45;
        F.bobines.forEach(function (m, k) { m.emissiveIntensity = .85 * o.bob[k % 3]; });
        F.phases.forEach(function (m, k) { m.emissiveIntensity = .8 * o.bob[k]; });
        F.signal.emissiveIntensity = .5 * u; F.voyant.emissiveIntensity = 1.4 * u;
      } else {       // balais : petites étincelles discrètes au contact du collecteur, chaleur qui monte
        F.chauds.forEach(function (m) { m.emissiveIntensity = .42 * o.chaleur; });
        var ps = F.etinc.geometry.attributes.position; F.etinc.visible = u > .15;
        if (F.etinc.visible) {
          for (i = 0; i < ps.count; i++) {
            var sg = i % 2 ? 1 : -1, vu = Math.random() < .38 * u;
            if (vu) ps.setXYZ(i, 11.5 + (Math.random() - .5) * 7, sg * (8.2 + Math.random() * 1.6), (Math.random() - .5) * 7 + (Math.random() < .5 ? 2.5 : -2.5));
            else ps.setXYZ(i, 0, 0, 1e5);
          }
          ps.needsUpdate = true;
        }
      }
    }
    function avancer(o, dt) {
      var w = u * lent;
      if (o.mode === 'libre' && vis === 'force' && u > .2) { o.mode = 'force'; o.a0 = o.an; o.p = 0; }
      if (o.mode === 'libre') { var d = o.w * w * dt; o.thc += d; o.an += d; }
      else {
        o.thc += (PI + AVANCE) / o.T * w * dt; o.p += w * dt / o.T;
        if (o.p >= 1) { o.p -= 1; o.a0 += AVANCE; o.an = o.a0; o.n++; o.coups++; if (vis === 'libre') { o.mode = 'libre'; o.p = 0; } }
      }
      o.eclat = Math.max(0, o.eclat - dt * 5);
      o.chaleur = Math.max(0, Math.min(1, o.chaleur + (on ? dt / 9 : -dt / 5)));
    }
    O.forEach(function (o) { o.F.gachette.userData.x0 = o.F.gachette.position.x; poser(o); });

    return {
      setOn: function (v) { on = !!v; },
      setVis: function (v) { vis = v === 'force' ? 'force' : 'libre'; },
      setLent: function (f) { lent = f || 1; },
      actif: function () { return on; },
      stabiliser: function () { u = on ? 1 : 0; },
      frame: function (dt) {
        temps += dt; u += ((on ? 1 : 0) - u) * Math.min(1, dt * 5); if (!on && u < .004) u = 0;
        O.forEach(function (o) { avancer(o, dt); poser(o); });
      },
      etat: function () { return { on: on, vis: vis, u: u, coupsF: O[0].coups, coupsB: O[1].coups, modeF: O[0].mode, modeB: O[1].mode, pF: O[0].p, chaleur: O[1].chaleur }; },
      liberer: function () {}
    };
  }
  C3.anim = Object.freeze({ creer: creer });
})(Ventilation3D);
