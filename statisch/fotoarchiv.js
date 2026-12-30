/* Fotoarchiv: Stempel-Filter (LIVE, PROMO, OTHER) und Jahresleiste im Regal, „Griff in die Kiste“ auf dem Regal und auf jedem
   Kontaktbogen, und das Öffnen des Stapels über die Adresse (#fN öffnet den Bogen an Foto N). Ohne JavaScript bleibt alles
   sichtbar: der Filter und der Kistenknopf sind dann hidden, jedes Thumbnail ist ein Link auf das große Bild. Der Stapel selbst
   (Weiter, Zurück, Wischen, Credit) steckt in lightbox.js. Beim Raumwechsel ersetzt raum.js nur <main>: init läuft nach jedem Wechsel
   neu, exit nimmt die Listener am <main> und am Fenster wieder ab. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var tr = (window.hbtg && window.hbtg.t) || function (s) { return s; };   // Übersetzung: deutscher String als Schlüssel, siehe player.js
  var abbau = null;
  var ort = null;   // die gewählten Stempel, für den Rücksprung (raum.js)
  var cache = {};   // URL der kiste.json -> Promise mit den Daten

  function init() {
    var haupt = document.getElementById('inhalt');
    if (!haupt || !hbtg) { return; }
    var gruppe = haupt.querySelector('.fa-stempel');
    var knoepfe = Array.prototype.slice.call(haupt.querySelectorAll('.kiste-knopf'));
    var bogen = haupt.querySelector('.kontakt');
    if (!gruppe && !knoepfe.length && !bogen) { return; }

    // ---- Stempel-Filter
    var tasten = gruppe ? Array.prototype.slice.call(gruppe.querySelectorAll('button[data-kat]')) : [];
    var eintraege = Array.prototype.slice.call(haupt.querySelectorAll('.fa-eintrag'));
    var abschnitte = Array.prototype.slice.call(haupt.querySelectorAll('.fa-jahr'));
    var chips = Array.prototype.slice.call(haupt.querySelectorAll('.fa-jahre a.chip'));
    var stand = haupt.querySelector('.fa-stand');
    function aktiv() {
      return tasten.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).map(function (t) { return t.getAttribute('data-kat'); });
    }
    function anwenden() {
      var an = aktiv();
      var n = 0;
      eintraege.forEach(function (li) {
        var zeigen = an.indexOf(li.getAttribute('data-kat')) >= 0;
        li.hidden = !zeigen;
        if (zeigen) { n += 1; }
      });
      abschnitte.forEach(function (s) { s.hidden = !s.querySelector('.fa-eintrag:not([hidden])'); });
      chips.forEach(function (c) {
        var s = document.getElementById((c.getAttribute('href') || '').slice(1));
        var aus = !s || s.hidden;
        c.classList.toggle('aus', aus);
        if (aus) { c.setAttribute('aria-disabled', 'true'); c.setAttribute('tabindex', '-1'); }
        else { c.removeAttribute('aria-disabled'); c.removeAttribute('tabindex'); }
      });
      if (stand) { stand.textContent = n === 1 ? tr('%d Karton im Regal', n) : tr('%d Kartons im Regal', n); }
    }
    if (gruppe) {
      gruppe.hidden = false;
      anwenden();
      ort = { lies: aktiv, setze: function (an) {
        tasten.forEach(function (t) { t.setAttribute('aria-pressed', an.indexOf(t.getAttribute('data-kat')) >= 0 ? 'true' : 'false'); });
        anwenden();
      } };
    }
    function stempel(t) {
      var an = aktiv();
      var alle = an.length === tasten.length;
      if (alle) {
        // alle an: ein Tipp wählt nur diese Art
        tasten.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      } else {
        t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        // keine Art mehr an: wieder alle
        if (!aktiv().length) { tasten.forEach(function (x) { x.setAttribute('aria-pressed', 'true'); }); }
      }
      anwenden();
    }

    // ---- Griff in die Kiste: erst ein Anlass, dann ein Foto daraus, dann auf dessen Bogen mit offenem Stapel
    var meldung = null;
    function sage(text) {
      Array.prototype.forEach.call(haupt.querySelectorAll('.fa-meldung'), function (m) { m.textContent = text; });
    }
    function laden(url) {
      if (!cache[url]) {
        cache[url] = fetch(url, { credentials: 'same-origin' }).then(function (r) {
          if (!r.ok) { throw new Error('HTTP ' + r.status); }
          return r.json();
        });
      }
      return cache[url];
    }
    function aktuell() {
      var m = /([^\/]+)\.html$/.exec(location.pathname);
      return (m ? m[1] : '') + location.hash;
    }
    function seite() {
      var m = /([^\/]+)\.html$/.exec(location.pathname);
      return m ? m[1] : '';
    }
    // ein zufälliges Foto aus der Kiste: { slug, nr, href }. Nicht das, das gerade offen ist (aktuell: Adresse mit #fN)
    function zufall(url, gleich) {
      return laden(url).then(function (daten) {
        var l = daten && daten.anlaesse;
        if (!l || !l.length) { throw new Error('leer'); }
        var an, nr;
        for (var versuch = 0; versuch < 8; versuch += 1) {
          an = l[Math.floor(Math.random() * l.length)];
          nr = 1 + Math.floor(Math.random() * an.fotos);
          if (!gleich(an.slug, nr)) { break; }
        }
        return { slug: an.slug, nr: nr, href: an.slug + '.html#f' + nr };
      });
    }
    function griff(knopf) {
      var url = new URL(knopf.getAttribute('data-src'), document.baseURI).href;
      sage('');
      zufall(url, function (slug, nr) { return slug + '#f' + nr === aktuell(); }).then(function (z) {
        var ziel = z.href;
        var a = document.createElement('a');
        a.href = ziel;
        a.hidden = true;
        document.body.appendChild(a);
        a.click();   // raum.js lädt den Bogen ohne Neuladen, auf derselben Seite springt nur der Anker
        document.body.removeChild(a);
      }).catch(function () {
        cache[url] = null;
        sage(tr('Die Kiste klemmt. Versuch es noch einmal.'));
      });
    }
    if (window.fetch && window.URL) {
      knoepfe.forEach(function (k) { k.hidden = false; });
      // „Weitergraben“ im offenen Stapel (lightbox.js): ein weiteres zufälliges Foto, nicht das offene (jetzt: seine Nummer, 0 wenn unbekannt)
      if (knoepfe.length) {
        var kiste = new URL(knoepfe[0].getAttribute('data-src'), document.baseURI).href;
        hbtg.weitergraben = function (jetzt) {
          return zufall(kiste, function (slug, nr) { return slug === seite() && nr === jetzt; }).then(function (z) {
            z.aktuell = seite();
            return z;
          }, function (fehler) {
            cache[kiste] = null;
            throw fehler;
          });
        };
      }
    }

    // ---- #fN: Stapel an Foto N öffnen
    function ausAdresse() {
      var m = /^#f(\d+)$/.exec(location.hash);
      if (!m || !hbtg.lightboxOeffnen) { return; }
      var li = document.getElementById('f' + m[1]);
      var a = li && li.parentNode && li.parentNode.classList.contains('kontakt') ? li.querySelector('a') : null;
      if (a) { hbtg.lightboxOeffnen(a); }
    }

    function klick(e) {
      var t = e.target.closest ? e.target.closest('button[data-kat], .kiste-knopf, .fa-jahre a.chip') : null;
      if (!t) { return; }
      if (t.classList.contains('kiste-knopf')) { griff(t); return; }
      if (t.tagName === 'A') {
        if (t.getAttribute('aria-disabled') === 'true') { e.preventDefault(); }
        return;
      }
      stempel(t);
    }
    haupt.addEventListener('click', klick);
    window.addEventListener('hashchange', ausAdresse);
    if (bogen) { ausAdresse(); }
    abbau = function () {
      haupt.removeEventListener('click', klick);
      window.removeEventListener('hashchange', ausAdresse);
      delete hbtg.weitergraben;
      abbau = ort = null;
    };
  }

  if (hbtg && hbtg.reg) {
    hbtg.reg({ init: init, exit: function () { if (abbau) { abbau(); } },
      merken: function () { return ort ? ort.lies() : null; }, zurueck: function (an) { if (ort) { ort.setze(an); } } });
  }
})();
