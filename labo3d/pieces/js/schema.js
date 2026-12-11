/* =====================================================================
   Ventilation3D.schemas — schéma à échelle affiché à côté de la 3D,
   synchronisé avec elle (12 déc.). Une entrée par pièce qui en a un.
   relaisem : redessin du schéma de Jérémy (L1-L2 120 V c.a., échelons
   1 à 6 ; S1 + primaire H1-H2 de T1 ; secondaire X1-X2 24 V → bobine
   CR1 A1-A2 ; contact NO CR1 13-14 → pompe P ; cadre du relais).
   En couleur : le courant passe (jaune 120 V, vert 24 V), sinon gris.
   Toucher un élément du schéma choisit la pièce 3D correspondante.
   L1 = phase, L2 = neutre (le courant revient par lui à l'alimentation).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', GRIS = '#9aa3ad', NOIR = '#3a4350', JAUNE = '#ffb400', VERT = '#19c56b', ROUGE = '#e5402a';

  function panneau(fig, titre, svg, onClic) {
    var d = document.createElement('div'); d.className = 'schema';
    var etroit = window.matchMedia && window.matchMedia('(max-width:560px)').matches;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'schema-t'; b.textContent = titre;
    b.setAttribute('aria-expanded', String(!etroit)); d.classList.toggle('replie', etroit);
    b.addEventListener('click', function () { var r = !d.classList.contains('replie'); d.classList.toggle('replie', r); b.setAttribute('aria-expanded', String(!r)); });
    d.appendChild(b);
    var c = document.createElement('div'); c.className = 'schema-c'; c.innerHTML = svg; d.appendChild(c);
    [].forEach.call(c.querySelectorAll('[data-p]'), function (e) {
      e.addEventListener('click', function (ev) { ev.stopPropagation(); onClic(e.getAttribute('data-p')); });
    });
    ['pointerdown', 'wheel', 'touchstart'].forEach(function (n) { d.addEventListener(n, function (ev) { ev.stopPropagation(); }, { passive: true }); });
    fig.appendChild(d);
    return d;
  }

  /* bosses d'un enroulement (vers le haut) entre x0 et x0 + 4 × 12,5 */
  function bosses(x0, y) { var s = 'M' + (x0 - 6) + ',' + y + ' H' + x0; for (var i = 0; i < 4; i++) s += ' a6.25,6.25 0 0 1 12.5,0'; return s + ' h6'; }

  C3.schemas = {
    relaisem: function (fig, onClic) {
      var Y = { 1: 80, 2: 120, 3: 160, 4: 200, 5: 240, 6: 280 }, num = '', i;
      for (i = 1; i <= 6; i++) num += '<text x="16" y="' + (Y[i] + 4) + '" class="num">' + i + '</text>';
      var svg = '<svg viewBox="0 0 400 320" role="img" aria-label="Schéma à échelle du relais CR1">' +
        '<text x="40" y="22" class="gr">L1</text><text x="40" y="36" class="pe">(phase)</text><text x="200" y="30" class="gr">120 V c.a.</text>' +
        '<text x="360" y="22" class="gr">L2</text><text x="360" y="36" class="pe">(neutre)</text>' + num +
        /* rails */
        '<g data-p="alim"><path id="sL1" d="M40,46 V300" class="f" stroke-width="3.2"/><path d="M28,46 V300" class="zone"/></g>' +
        '<g data-p="neutre"><path id="sL2" d="M360,46 V300" class="f" stroke-width="3.2"/><path d="M372,46 V300" class="zone"/></g>' +
        /* échelon 2 : S1 puis primaire H1-H2 */
        '<g data-p="filsP"><path id="sR2" d="M40,120 H76 M98,120 H149 M211,120 H360" class="f"/></g>' +
        '<g data-p="interrupteur"><circle cx="76" cy="120" r="2.6" class="pt"/><circle cx="98" cy="120" r="2.6" class="pt"/>' +
        '<path id="sS1" d="M76,120 L96,107" class="f" stroke-width="2.6"/><text x="86" y="98" class="gr">S1</text><rect x="66" y="92" width="42" height="36" class="zone"/></g>' +
        /* T1 : primaire, noyau, secondaire */
        '<g data-p="transfo24"><path id="sPri" d="' + bosses(155, 120) + '" class="f"/>' +
        '<path d="M152,131 H208 M152,136 H208" stroke="' + NOIR + '" stroke-width="2"/>' +
        '<path id="sSec" d="' + bosses(155, 152) + '" class="f"/>' +
        '<text x="180" y="93" class="pe">Primaire 120 V</text><text x="180" y="105" class="gr">T1</text>' +
        '<text x="146" y="113" class="pe">H1</text><text x="214" y="113" class="pe">H2</text>' +
        '<text x="146" y="166" class="pe">X1</text><text x="214" y="166" class="pe">X2</text><text x="180" y="178" class="pe">Secondaire 24 V</text>' +
        '<rect x="138" y="82" width="86" height="100" class="zone"/></g>' +
        /* boucle 24 V : X1 → A1, A2 → X2 */
        '<g data-p="filsC"><path id="sB24" d="M149,152 H110 V240 H189 M211,240 H290 V152 H211" class="f"/></g>' +
        /* cadre du relais CR1 (bobine + contact = même relais) */
        '<g data-p="boitier"><rect x="150" y="222" width="100" height="80" fill="none" stroke="' + NOIR + '" stroke-width="2"/></g>' +
        '<g data-p="bobine"><circle id="sCoil" cx="200" cy="240" r="11" class="f" fill="#fff"/><text x="200" y="244" class="cr" id="sCoilT">CR1</text>' +
        '<text x="179" y="234" class="pe">A1</text><text x="221" y="234" class="pe">A2</text></g>' +
        /* échelon 6 : L1 → contact NO 13-14 → P → L2 */
        '<g data-p="filsP"><path id="sR6" d="M40,280 H196 M204,280 H289 M311,280 H360" class="f"/></g>' +
        '<g data-p="contactNO"><path id="sNO" d="M196,270 V290 M204,270 V290" class="f" stroke-width="2.6"/><path id="sNOf" d="M196,280 H204" class="f" stroke-width="2.6"/>' +
        '<text x="200" y="265" class="cr0" id="sNOt">CR1</text><text x="190" y="298" class="pe">13</text><text x="211" y="298" class="pe">14</text>' +
        '<rect x="184" y="256" width="32" height="44" class="zone"/></g>' +
        '<g data-p="pompe"><circle id="sP" cx="300" cy="280" r="11" class="f" fill="#fff"/><text x="300" y="284" class="cr" id="sPT">P</text></g>' +
        '</svg>';
      var d = panneau(fig, 'Schéma à échelle', svg, onClic), $ = function (k) { return d.querySelector('#' + k); }, cle = '', selP = '';
      function coul(e, c) { e.style.stroke = c; }   // style (et non attribut) : la feuille de style l'emporterait sur l'attribut
      return {
        maj: function (s, actif) {
          var s1 = actif && s.S1 === 'ferme', no = actif && s.NO, p = actif && s.pompe, k = [actif, s1, no, p, s.bobine && actif].join();
          if (k === cle) return; cle = k;
          coul($('sL1'), s1 || no ? JAUNE : GRIS); coul($('sL2'), s1 || no ? JAUNE : GRIS);   // un rail n'est coloré que si un courant y passe (L2 : retour par le neutre)
          $('sS1').setAttribute('d', s1 ? 'M76,120 L98,120' : 'M76,120 L96,107');
          ['sR2', 'sS1', 'sPri'].forEach(function (n) { coul($(n), s1 ? JAUNE : GRIS); });
          ['sSec', 'sB24'].forEach(function (n) { coul($(n), s1 ? VERT : GRIS); });
          coul($('sCoil'), s1 ? VERT : GRIS); $('sCoil').style.fill = s1 ? '#d9f7e6' : '#fff'; $('sCoilT').style.fill = s1 ? '#0f8a48' : '#5d6670';
          ['sR6', 'sNO', 'sNOf'].forEach(function (n) { coul($(n), no ? JAUNE : GRIS); });
          $('sNOf').style.display = no ? '' : 'none'; $('sNOt').style.fill = no ? '#0f8a48' : '#5d6670';
          coul($('sP'), p ? ROUGE : GRIS); $('sP').style.fill = p ? '#fde3df' : '#fff'; $('sPT').style.fill = p ? ROUGE : '#5d6670';
        },
        sel: function (pid) {
          if (pid === selP) return; selP = pid || '';
          [].forEach.call(d.querySelectorAll('[data-p]'), function (e) { e.classList.toggle('sel', e.getAttribute('data-p') === selP); });
        },
        retirer: function () { if (d.parentNode) d.parentNode.removeChild(d); }
      };
    }
  };
})(Ventilation3D);
