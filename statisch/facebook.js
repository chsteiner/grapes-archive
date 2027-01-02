/* Video von Facebook auf Antippen (Saitensprünge, Feld facebook einer Projektdatei). Die Seite lädt nichts von Facebook, bis jemand den Knopf
   antippt: dann ersetzt dieses Skript ihn durch den iframe des Facebook-Players (Adresse im data-facebook) und hält den Player der Site an.
   Videos im Kontaktbogen des Fotoarchivs (.kontakt) spielt lightbox.js.
   Der Knopf ist ein Link auf das Video: ohne JavaScript, mit Strg, Umschalt, Alt, Befehl oder der mittleren Taste führt er dorthin. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var PRAEFIX = 'https://www.facebook.com/plugins/video.php?';
  var abbau = null;

  function klick(e) {
    var k = e.target.closest ? e.target.closest('a[data-facebook]') : null;
    if (!k || k.closest('.kontakt') || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
    var url = k.getAttribute('data-facebook') || '';
    if (url.indexOf(PRAEFIX) !== 0) { return; }
    e.preventDefault();
    if (hbtg && hbtg.playerPause) { hbtg.playerPause(); }
    var f = document.createElement('iframe');
    f.src = url;
    f.className = 'facebook-player';
    var v = k.getAttribute('data-verhaeltnis') || '16 / 9';
    f.style.aspectRatio = v;
    var m = /^(\d+) \/ (\d+)$/.exec(v);
    if (m && +m[1] < +m[2]) { f.classList.add('hochkant'); }   // sonst wäre ein Reel im Hochformat am Desktop höher als das Fenster
    f.title = k.getAttribute('data-titel') || 'Facebook';
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.allowFullscreen = true;
    k.parentNode.replaceChild(f, k);
    f.focus();
  }

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt || !haupt.querySelector('a[data-facebook]')) { return; }
    haupt.addEventListener('click', klick);
    abbau = function () { haupt.removeEventListener('click', klick); abbau = null; };
  }

  if (hbtg && hbtg.reg) { hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } }); }
})();
