/* Video von Instagram auf Antippen (Saitensprünge, Feld instagram einer Projektdatei). Die Seite lädt nichts von Instagram, bis jemand den Knopf
   antippt: dann ersetzt dieses Skript ihn durch den iframe des Instagram-Players (Adresse im data-instagram) und hält den Player der Site an.
   Der Knopf ist ein Link auf das Video: ohne JavaScript, mit Strg, Umschalt, Alt, Befehl oder der mittleren Taste führt er dorthin. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var PRAEFIX = 'https://www.instagram.com/reel/';
  var abbau = null;

  function klick(e) {
    var k = e.target.closest ? e.target.closest('a[data-instagram]') : null;
    if (!k || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
    var url = k.getAttribute('data-instagram') || '';
    if (url.indexOf(PRAEFIX) !== 0) { return; }
    e.preventDefault();
    if (hbtg && hbtg.playerPause) { hbtg.playerPause(); }
    var f = document.createElement('iframe');
    f.src = url;
    f.className = 'instagram-player';
    f.title = k.getAttribute('data-titel') || 'Instagram';
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.allowFullscreen = true;
    k.parentNode.replaceChild(f, k);
    f.focus();
  }

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt || !haupt.querySelector('a[data-instagram]')) { return; }
    haupt.addEventListener('click', klick);
    abbau = function () { haupt.removeEventListener('click', klick); abbau = null; };
  }

  if (hbtg && hbtg.reg) { hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } }); }
})();
