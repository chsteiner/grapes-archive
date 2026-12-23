/* Seitenzähler (GoatCounter, ohne Cookies; Christian 04.12.2026: „ja goatcounter is fine“, den Code des Kontos hat er
   am selben Tag genannt). Läuft nur auf hiddenbythegrapes.com und ihren Subdomains: das Staging und eine lokale Kopie
   zählen nicht. Vor dem Pfad steht der Host, weil die Hauptseite in dieselbe GoatCounter-Site zählt
   („archive.hiddenbythegrapes.com/kino.html“), und ein index.html am Ende fällt weg, damit „/“ und „/index.html“
   dieselbe Zeile sind. count.js zählt den ersten Aufruf selbst. Jeden Raumwechsel ohne Neuladen
   meldet raum.js über window.goatcounter.count(). */
(function () {
  'use strict';
  if (!/(^|\.)hiddenbythegrapes\.com$/.test(location.hostname)) { return; }
  window.goatcounter = {
    path: function (p) { return location.host + p.replace(/(^|\/)index\.html(?=$|\?)/, '$1'); }
  };
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://hiddenbythegrapes.goatcounter.com/count');
  document.head.appendChild(s);
})();
