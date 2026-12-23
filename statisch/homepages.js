/* Alte Homepages: jede alte Seite steht in einem iframe mit fester virtueller Breite (data-breite am .hp-rahmen, in px). Dieses Skript
   rechnet aus der Spaltenbreite den Faktor, setzt ihn als CSS-Variable --hp-f und schaltet die Skalierung ein (data-skaliert), die
   style.css per transform: scale() ausführt. Die Image Maps der alten Seiten skalieren mit. Ohne JavaScript bleibt der Rahmen in
   voller Breite und waagrecht scrollbar, nichts bricht. Der Faktor wird nie größer als 1. Beim Raumwechsel ersetzt raum.js nur <main>:
   init läuft nach jedem Wechsel neu, exit trennt den Beobachter. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var abbau = null;

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt || !window.ResizeObserver) { return; }
    var rahmen = Array.prototype.slice.call(haupt.querySelectorAll('.hp-rahmen'));
    if (!rahmen.length) { return; }
    function anpassen(r) {
      var b = parseFloat(r.getAttribute('data-breite'));
      var spalte = r.parentNode;
      if (!(b > 0) || !spalte) { return; }
      var cs = window.getComputedStyle(r);
      var rand = (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
      var f = Math.min(1, (spalte.clientWidth - rand) / b);
      if (!(f > 0)) { return; }
      r.style.setProperty('--hp-f', String(Math.round(f * 10000) / 10000));
      r.setAttribute('data-skaliert', '');
    }
    var beobachter = new ResizeObserver(function () { rahmen.forEach(anpassen); });
    rahmen.forEach(function (r) { anpassen(r); beobachter.observe(r.parentNode); });
    abbau = function () { beobachter.disconnect(); abbau = null; };
  }

  if (hbtg && hbtg.reg) {
    hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } });
  }
})();
