/* Bandcamp-Player auf Antippen (Diskographie mit Titelliste, dazu auf den Songseiten der Track-Player, 120 px). Die Seite lädt nichts von bandcamp.com, bis jemand den Knopf „Auf Bandcamp anhören“
   antippt: dann ersetzt dieses Skript den Knopf durch den iframe des Bandcamp-Players (Adresse im data-bandcamp des Knopfs) und hält den
   Player der Site an. Ein zuvor geöffneter Bandcamp-Player wird durch seinen Knopf ersetzt, damit nur einer läuft. Jeder Knopf (Album-Knopf der
   Diskographie, Track-Knopf der Songseiten und der Trackliste) ist selbst ein Link auf Bandcamp (<a href data-bandcamp>, Album-, Track- oder
   Albumseite), den dieses Skript abfängt: ohne JavaScript ist der Link der Weg. Ein <button data-bandcamp> ohne Linkziel setzt bei jedem Klick den
   Player ein. Nach einem Raumwechsel ist der iframe mit <main> verschwunden. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var tr = (window.hbtg && window.hbtg.t) || function (s) { return s; };   // Übersetzung: deutscher String als Schlüssel, siehe player.js
  var PRAEFIX = 'https://bandcamp.com/EmbeddedPlayer/';
  var abbau = null;

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt) { return; }
    var knoepfe = haupt.querySelectorAll('[data-bandcamp]');
    if (!knoepfe.length) { return; }
    Array.prototype.forEach.call(knoepfe, function (k) { if (k.parentNode) { k.parentNode.hidden = false; } });
    var offen = null;   // { knopf, frame } des geöffneten Bandcamp-Players
    function schliesse() {
      if (offen && offen.hinweis.parentNode) { offen.hinweis.parentNode.removeChild(offen.hinweis); }
      if (offen && offen.frame.parentNode) { offen.frame.parentNode.replaceChild(offen.knopf, offen.frame); }
      offen = null;
    }
    function klick(e) {
      var k = e.target.closest ? e.target.closest('[data-bandcamp]') : null;
      if (!k) { return; }
      // Jeder Knopf ist ein <a href> auf Bandcamp (der Weg ohne JavaScript): ein Tipp ersetzt ihn durch den Player, ein Klick mit Strg,
      // Umschalt, Alt, Befehl oder der mittleren Taste öffnet den Link wie gewohnt. Ein <button> hat kein Linkziel: dort setzt
      // jeder Klick den Player ein.
      if (k.tagName === 'A' && (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) { return; }
      var url = k.getAttribute('data-bandcamp') || '';
      if (url.indexOf(PRAEFIX) !== 0) { return; }
      e.preventDefault();
      schliesse();
      if (hbtg && hbtg.playerPause) { hbtg.playerPause(); }
      var f = document.createElement('iframe');
      f.src = url;
      f.className = 'bandcamp-player';
      var hoehe = parseInt(k.getAttribute('data-hoehe'), 10);   // Titelliste: Höhe nach der Zahl der Tracks (ausstellung_bauen.py)
      if (hoehe >= 120 && hoehe <= 1200) { f.style.height = hoehe + 'px'; }   // 120: Track-Player ohne Titelliste
      f.title = k.getAttribute('data-titel') || tr('Bandcamp-Player');
      // Bandcamp antwortet manchmal erst nach vielen Sekunden (am 04.12.2026 einmal nach 21 s gemessen): bis der iframe geladen ist,
      // steht ein Hinweis darüber, sonst sieht die Stelle leer aus.
      var hinweis = document.createElement('p');
      hinweis.className = 'bandcamp-laedt';
      hinweis.setAttribute('role', 'status');
      hinweis.textContent = tr('Bandcamp lädt …');
      f.addEventListener('load', function () { if (hinweis.parentNode) { hinweis.parentNode.removeChild(hinweis); } });
      k.parentNode.replaceChild(f, k);
      f.parentNode.insertBefore(hinweis, f);
      offen = { knopf: k, frame: f, hinweis: hinweis };
    }
    haupt.addEventListener('click', klick);
    abbau = function () {
      haupt.removeEventListener('click', klick);
      offen = null;
      abbau = null;
    };
  }

  if (hbtg && hbtg.reg) { hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } }); }
})();
