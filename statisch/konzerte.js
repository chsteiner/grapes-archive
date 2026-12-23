/* Konzerte: "Warst du dabei?" Das Suchfeld filtert die Abende nach Text, die Jahre sind <details> (am Telefon nur
   das neueste offen, eine Suche öffnet alle Jahre mit Treffern), die Mitspieler setzen ihren Namen
   ins Suchfeld. Ohne JavaScript bleibt die ganze Liste offen, das Suchformular ist dann versteckt. Einen Teilen-Knopf je
   Abend gibt es seit dem 04.12.2026 nicht mehr (Christian: „Knopf entfernen“), ein Abend bleibt über seinen Anker
   (konzerte.html#<id>) verlinkbar. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var abbau = null;

  function falte(s) {
    return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/’/g, "'");
  }

  function init() {
    var form = document.querySelector('form.suche');
    var feld = document.getElementById('suche');
    var zahl = document.getElementById('treffer-n');
    if (!form || !feld || !zahl) { return; }
    form.hidden = false;
    var eintraege = Array.prototype.slice.call(document.querySelectorAll('li.auftritt[data-suche]'));
    var bloecke = Array.prototype.slice.call(document.querySelectorAll('details.jahrblock'));
    var mq = window.matchMedia ? window.matchMedia('(max-width: 43.6875rem)') : { matches: false };

    function standardOffen() {
      bloecke.forEach(function (b, i) { b.open = mq.matches ? i === 0 : true; });
    }
    function filtere() {
      var teile = falte(feld.value).split(/\s+/).filter(Boolean);
      var n = 0;
      eintraege.forEach(function (li) {
        var t = li.getAttribute('data-suche');
        var treffer = teile.every(function (w) { return t.indexOf(w) >= 0; });
        li.hidden = !treffer;
        if (treffer) { n += 1; }
      });
      bloecke.forEach(function (b) {
        var hat = !!b.querySelector('li.auftritt:not([hidden])');
        b.hidden = !hat;
        if (teile.length && hat) { b.open = true; }
      });
      if (!teile.length) { standardOffen(); }
      zahl.textContent = String(n);
    }
    feld.addEventListener('input', filtere);
    standardOffen();
    filtere();

    function klick(e) {
      var t = e.target.closest ? e.target.closest('button.name') : null;
      if (!t) { return; }
      feld.value = t.getAttribute('data-name');
      filtere();
      feld.scrollIntoView({ block: 'center' });
    }
    var haupt = document.getElementById('inhalt');
    haupt.addEventListener('click', klick);
    if (mq.addEventListener) { mq.addEventListener('change', filtere); }
    abbau = function () {
      haupt.removeEventListener('click', klick);
      if (mq.removeEventListener) { mq.removeEventListener('change', filtere); }
      abbau = null;
    };
  }

  hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } } });
})();
