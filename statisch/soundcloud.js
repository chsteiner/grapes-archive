/* SoundCloud-Player auf Antippen (Saitensprünge, Feld soundcloud einer Projektdatei). Die Seite lädt nichts von SoundCloud, bis jemand einen Knopf
   antippt: dann ersetzt dieses Skript ihn durch den iframe des Players (Adresse im data-soundcloud) und hält den Player der Site an.
   Der Knopf ist ein Link auf den Track: ohne JavaScript, mit Strg, Umschalt, Alt, Befehl oder der mittleren Taste führt er dorthin. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var PRAEFIX = 'https://w.soundcloud.com/player/?';
  var abbau = null;

  function klick(e) {
    var k = e.target.closest ? e.target.closest('a[data-soundcloud]') : null;
    if (!k || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
    var url = k.getAttribute('data-soundcloud') || '';
    if (url.indexOf(PRAEFIX) !== 0) { return; }
    e.preventDefault();
    if (hbtg && hbtg.playerPause) { hbtg.playerPause(); }
    var f = document.createElement('iframe');
    f.src = url;
    f.className = 'soundcloud-player';
    f.title = k.getAttribute('data-titel') || 'SoundCloud';
    f.allow = 'autoplay; encrypted-media';
    k.parentNode.replaceChild(f, k);
    f.focus();
  }

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt || !haupt.querySelector('a[data-soundcloud]')) { return; }
    haupt.addEventListener('click', klick);
    abbau = function () { haupt.removeEventListener('click', klick); abbau = null; };
  }

  if (hbtg && hbtg.reg) { hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } }); }
})();
