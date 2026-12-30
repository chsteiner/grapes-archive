/* Raumwechsel ohne Neuladen, damit der Ton nicht abreißt: interne Links werden per fetch geladen, <main> und
   <title> ersetzt (History API). Das <audio> und der Player stehen außerhalb von <main>. Fällt das Netz aus, wird der Abruf
   wiederholt (WARTEN). Hilft das nicht, bleibt die Seite stehen, solange Ton läuft, sonst wird der Link ganz normal geöffnet, ebenso
   bei jedem anderen Fehler (etwa kein <main> in der Antwort) und wenn die Site inzwischen in einer neuen Fassung online ist (neueFassung).
   Ohne JavaScript bleiben es normale Links.
   Bei der Zurück-Taste ist die Adresse sofort neu, der Inhalt erst nach dem Abruf: bis dahin hält ein <base> die relativen Pfade am gezeigten Raum.
   Dazu: die Sheets Setlist und Demos (<dialog>) und das Öffnen von <details>, in denen ein Anker liegt. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var tr = (window.hbtg && window.hbtg.t) || function (s) { return s; };   // Übersetzung: deutscher String als Schlüssel, siehe player.js
  var d = document;
  var main = d.getElementById('inhalt');
  var hinweis = d.getElementById('seitenhinweis');
  if (!hbtg) { return; }
  if (!main || !window.fetch || !window.URL || !window.DOMParser || !history.pushState) { hbtg.initSeite(); return; }
  if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; }
  var zaehler = 0;
  var stand = location.pathname + location.search;
  // Das Icon steht im <head> der ersten Seite mit relativem Pfad. Sobald sich die Adresse ändert (pushState, Zurück-Taste),
  // löst der Browser ihn gegen die neue Adresse auf, auch bevor shellAnpassen läuft (404 unter songs/ und fotoarchiv/).
  // Darum einmal absolut setzen, solange Adresse und Pfad noch zusammenpassen.
  var icon = d.querySelector('link[rel="icon"]');
  if (icon && icon.href) { icon.setAttribute('href', icon.href); }

  // ---- Sheets (<dialog>): Setlist und Demos. Beide stehen außerhalb von <main> und bleiben beim Raumwechsel erhalten, nie beide zugleich offen.
  var sheets = [];
  function sheetAnlegen(dlg, auf, zu, vorOeffnen) {
    if (dlg && auf && zu && typeof dlg.showModal === 'function') {
      sheets.push(dlg);
      auf.addEventListener('click', function () {
        if (dlg.open) { return; }
        sheets.forEach(function (o) { if (o !== dlg && o.open) { o.close(); } });
        if (vorOeffnen) { vorOeffnen(); }
        dlg.showModal();
        auf.setAttribute('aria-expanded', 'true');
        var z = dlg.querySelector('.spur.spielt');
        if (z && z.scrollIntoView) { z.scrollIntoView({ block: 'nearest' }); }
      });
      zu.addEventListener('click', function () { dlg.close(); });
      dlg.addEventListener('close', function () { auf.setAttribute('aria-expanded', 'false'); });
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) { dlg.close(); return; }   // Tipp auf den Hintergrund
        var a = e.target.closest ? e.target.closest('a') : null;
        if (a) { dlg.close(); }
      });
    } else {
      if (auf) { auf.hidden = true; }
      d.documentElement.classList.add('ohne-dialog');
    }
  }
  function sheetsSchliessen() { sheets.forEach(function (o) { if (o.open) { o.close(); } }); }
  sheetAnlegen(d.getElementById('setlist'), d.getElementById('p-setlist'), d.getElementById('setlist-zu'));
  // Demos: die Gruppe mit der laufenden Aufnahme klappt beim Öffnen auf
  var demosDlg = d.getElementById('demos');
  sheetAnlegen(demosDlg, d.getElementById('p-demos'), d.getElementById('demos-zu'), function () {
    var z = demosDlg.querySelector('.spur.spielt');
    var g = z ? z.closest('details') : null;
    if (g) { g.open = true; }
  });

  // ---- Anker: <details> öffnen, in denen das Ziel liegt
  function ankerOeffnen() {
    var id = decodeURIComponent((location.hash || '').slice(1));
    if (!id) { return null; }
    var ziel = d.getElementById(id);
    if (!ziel) { return null; }
    var el = ziel;
    while (el) {
      if (el.tagName === 'DETAILS') { el.open = true; }
      el = el.parentElement;
    }
    return ziel;
  }
  window.addEventListener('hashchange', function () {
    var z = ankerOeffnen();
    if (z) { z.scrollIntoView(); }
  });
  hbtg.ankerOeffnen = ankerOeffnen;

  // ---- Shell nach dem Wechsel nachziehen
  function shellAnpassen(root, pfad, raum, mroot) {
    d.body.setAttribute('data-root', root);
    d.body.setAttribute('data-mroot', mroot);
    d.body.setAttribute('data-pfad', pfad);
    d.body.setAttribute('data-raum', raum);
    // Demos-Sheet: sein Inhalt stammt von der ersten Seite, data-src trägt deren Präfix; data-ziel ist der Pfad ab site/
    Array.prototype.forEach.call(d.querySelectorAll('#demos .play[data-ziel]'), function (k) {
      k.setAttribute('data-src', mroot + k.getAttribute('data-ziel'));
    });
    // Sprachschalter (nur im Bau mit en): beide Links zeigen auf die Seite, auf der man jetzt steht. Im englischen Baum (lang="en") liegt die
    // deutsche Fassung eine Ebene höher (mroot), die englische bei root, im deutschen Baum die englische unter root + 'en/'.
    var englisch = d.documentElement.getAttribute('lang') === 'en';
    Array.prototype.forEach.call(d.querySelectorAll('a[data-sprache]'), function (a) {
      var de = a.getAttribute('data-sprache') === 'de';
      a.setAttribute('href', (englisch ? (de ? mroot : root) : (de ? root : root + 'en/')) + pfad);
    });
    Array.prototype.forEach.call(d.querySelectorAll('a[data-pfad]'), function (a) {
      a.setAttribute('href', root + a.getAttribute('data-pfad'));
      if (a.getAttribute('data-pfad') === pfad) { a.setAttribute('aria-current', 'page'); }
      else if (a.getAttribute('data-raum') === raum) { a.setAttribute('aria-current', 'true'); }
      else { a.removeAttribute('aria-current'); }
    });
  }
  function melde(text) {
    if (!hinweis) { return; }
    hinweis.textContent = '';
    window.setTimeout(function () { hinweis.textContent = text; }, 50);
  }

  function intern(a) {
    if (!a || !a.getAttribute('href')) { return null; }
    if (a.hasAttribute('data-sprache')) { return null; }   // Sprachwechsel: ganz normal laden, damit lang, Wörterbuch und Adressen der Seite stimmen
    if (a.target && a.target !== '_self') { return null; }
    if (a.hasAttribute('download')) { return null; }
    var u;
    try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin) { return null; }
    if (!/\.html$|\/$/.test(u.pathname)) { return null; }
    return u;
  }

  // Volles Neuladen beendet den Ton („Nichts läuft.“, Jammi, grapes-intern#13). Ein kurzer Aussetzer im Mobilnetz soll das nicht auslösen:
  // Netzfehler und HTTP 5xx werden nach diesen Pausen (ms) noch einmal versucht. HTTP 4xx nicht, daran ändert Warten nichts.
  var WARTEN = [400, 1200, 2500];
  // no-cache: vor jedem Wechsel beim Server nachfragen (meist 304). Aus dem Cache des Browsers kämen nach einem Update bis zu 10 Minuten lang
  // noch alte Seiten, und jeder Wechsel zwischen alt und neu lüde ganz (neueFassung). Antwortet der Server nach allen Versuchen nicht, gilt doch
  // der Cache: ein schon besuchter Raum geht auch im Funkloch auf.
  var ausCache = 0;   // Nummer des Wechsels, dessen Seite aus dem Cache kam
  function hole(url, n, versuch) {
    return fetch(url, { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) { var f = new Error('HTTP ' + r.status); f.endgueltig = r.status < 500; throw f; }
      return r.text();
    }).catch(function (f) {
      if (n !== zaehler || f.endgueltig) { throw f; }
      if (versuch >= WARTEN.length) {
        return fetch(url, { credentials: 'same-origin', cache: 'force-cache' }).then(function (r) {
          if (!r.ok) { throw f; }
          ausCache = n;
          return r.text();
        }).catch(function () { f.netz = true; throw f; });
      }
      return new Promise(function (ok) { window.setTimeout(ok, WARTEN[versuch]); }).then(function () {
        if (n !== zaehler) { throw f; }
        return hole(url, n, versuch + 1);
      });
    });
  }
  // Sichtbarer Hinweis über der Bodenleiste, wenn eine Seite nicht zu laden ist und der Ton weiterlaufen soll
  var hinweisUhr = 0;
  function hinweisZeigen(text) {
    if (!hinweis) { return; }
    melde(text);
    hinweis.className = 'netzhinweis';
    window.clearTimeout(hinweisUhr);
    hinweisUhr = window.setTimeout(hinweisWeg, 7000);
  }
  function hinweisWeg() { if (hinweis) { hinweis.className = 'nur-lesen'; } }

  // Nach Zurück oder Vorwärts zeigt die Adresse schon den neuen Raum, <main> und Shell noch den alten (stand), bei schlechtem Netz sekundenlang
  // oder bis zum nächsten Tipp. Ohne <base> lösten sich Links, Bilder und data-src dann gegen den falschen Ordner auf (songs/kino.html, 404).
  var basis = null;
  function basisSetzen() {
    if (!basis) { basis = d.createElement('base'); d.head.insertBefore(basis, d.head.firstChild); }
    basis.setAttribute('href', location.origin + stand);
  }
  function basisWeg() { if (basis) { basis.parentNode.removeChild(basis); basis = null; } }

  // Ein Tab, der über ein Update hinweg offen bleibt, behält Skripte und CSS der alten Fassung, das neue <main> passt dann nicht zu ihnen (Jammi,
  // grapes-intern#16: Videos liefen winzig in der Kachel). Jede Datei unter statisch/ trägt ihre Fassung als ?v=. Weicht eine ab, kommt
  // eine dazu oder fällt eine weg, wird die Seite ganz geladen. Das beendet den Ton.
  function fassungen(doc) {
    var aus = {};
    Array.prototype.forEach.call(doc.querySelectorAll('script[src], link[rel="stylesheet"][href]'), function (e) {
      var m = /statisch\/([^\/]+)\?v=([0-9a-f]+)$/.exec(e.getAttribute('src') || e.getAttribute('href'));
      if (m) { aus[m[1]] = m[2]; }
    });
    return aus;
  }
  var meine = null;   // erst beim ersten Wechsel gelesen: läuft raum.js, stehen die Skripte nach ihm noch nicht im Dokument
  function neueFassung(doc) {
    var f = fassungen(doc);
    if (!meine) { meine = fassungen(d); }
    return Object.keys(f).some(function (n) { return meine[n] !== f[n]; }) || Object.keys(meine).some(function (n) { return !(n in f); });
  }

  // ---- Zurück an dieselbe Stelle (Jammi, grapes-intern#17): beim Verlassen merkt sich der Wechsel, was zu sehen war. Zurück und Vorwärts, der Link „eine Ebene
  // höher“ und „Zurück ins Regal“ stellen es wieder her: aufgeklappte Abschnitte, Suche und Stempel (merken und zurueck der Seitenskripte) und die Stelle.
  // Die Stelle ist ein Element und sein Abstand vom oberen Rand, nicht pageYOffset: die Jahre im Regal haben eine geschätzte Höhe, bis sie einmal im
  // Bild waren (content-visibility), dieselbe Zahl zeigte danach eine andere Zeile.
  // Zurück und Vorwärts nehmen den Ort ihres Eintrags im Verlauf (derselbe Raum kann mehrmals darin stehen, jedes Mal an anderer Stelle), der Link nach
  // oben nimmt den letzten Besuch des Raums. Der Eintrag trägt seine Nummer in history.state.ort.
  var orte = {};          // Nummer des Eintrags -> gemerkter Ort
  var ortVonPfad = {};    // Pfad -> Ort beim letzten Besuch
  var lauf = Date.now().toString(36), nummern = 0;   // eindeutig auch nach einem vollen Laden im selben Tab
  function neueNummer() { nummern += 1; return lauf + '-' + nummern; }
  function nummerHier() { return (history.state && history.state.ort) || ''; }
  var hier = nummerHier() || neueNummer();   // Eintrag, zu dem der gezeigte Raum gehört
  function marken() { return Array.prototype.slice.call(main.querySelectorAll('a[href], li')); }
  function sichtbar(el) { return !!el && el.getClientRects().length > 0; }
  function imBild(el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; }
  function ortMerken(link) {
    var m = marken();
    var i = link ? m.indexOf(link) : -1;
    if (i < 0 || !sichtbar(link) || !imBild(link)) { i = m.map(function (el) { return sichtbar(el) && el.getBoundingClientRect().top >= 0; }).indexOf(true); }
    orte[hier] = ortVonPfad[stand] = {
      y: window.pageYOffset, marke: i, oben: i < 0 ? 0 : m[i].getBoundingClientRect().top,
      offen: Array.prototype.map.call(main.querySelectorAll('details'), function (x) { return x.open; }),
      seiten: hbtg.seiten.map(function (o) { return o.merken ? o.merken() : null; })
    };
  }
  // Scrollt, bis das Element so weit vom oberen Rand steht: erst beim Hinscrollen bekommen die Jahre dazwischen ihre echte Höhe, darum über ein paar Bilder
  function hinscrollen(el, oben, n) {
    function schritt(i) {
      if (n !== zaehler || !el.isConnected) { return; }
      var weg = el.getBoundingClientRect().top - oben;
      if (Math.abs(weg) >= 1) { window.scrollBy(0, weg); }
      if (i > 0) { window.requestAnimationFrame(function () { schritt(i - 1); }); }
    }
    schritt(6);
  }
  function ortHerstellen(ort, n) {
    hbtg.seiten.forEach(function (o, i) { if (o.zurueck && ort.seiten[i] !== null) { o.zurueck(ort.seiten[i]); } });
    var det = main.querySelectorAll('details');
    if (det.length === ort.offen.length) { Array.prototype.forEach.call(det, function (x, i) { x.open = ort.offen[i]; }); }
    window.scrollTo(0, ort.y);
    var el = marken()[ort.marke];
    if (ort.y > 0 && sichtbar(el)) { hinscrollen(el, ort.oben, n); }
  }
  // Eine Ebene höher: war die Kachel der verlassenen Seite nicht zu sehen (über die Kiste oder den Nachbarkarton gekommen), kommt sie in die Mitte
  function kachelZeigen(pfad, n) {
    var a = marken().filter(function (x) { return x.tagName === 'A' && x.pathname === pfad && !x.closest('nav'); })[0];
    if (!a) { return false; }
    for (var el = a.parentElement; el && el !== main; el = el.parentElement) { if (el.tagName === 'DETAILS') { el.open = true; } }
    if (!sichtbar(a)) { return false; }
    if (!imBild(a)) { hinscrollen(a, Math.max(0, (window.innerHeight - a.getBoundingClientRect().height) / 2), n); }
    return true;
  }

  // y: Stelle aus dem Verlauf (Zurück, Vorwärts). link: der getippte Link. hoch: er führt eine Ebene höher.
  function lade(u, pushen, y, link, hoch) {
    var n = ++zaehler;
    hole(u.href, n, 0).then(function (text) {
      if (n !== zaehler) { return; }
      var doc = new DOMParser().parseFromString(text, 'text/html');
      var neu = doc.getElementById('inhalt');
      if (!neu || !doc.body) { throw new Error('kein main'); }
      if (neueFassung(doc)) {
        if (ausCache === n) { var f = new Error('ohne Netz'); f.netz = true; throw f; }   // ganz laden ginge ohne Netz schief und beendet den Ton
        if (pushen && !basis) { history.replaceState({ y: window.pageYOffset }, ''); }   // für die Zurück-Taste, wie unten
        throw new Error('neue Fassung');
      }
      hinweisWeg();
      var von = stand;
      ortMerken(link);
      hbtg.exitSeite();
      // Einträge der Lightbox haben keine Nummer: für sie gilt der letzte Besuch
      var pfad = u.pathname + u.search;
      var nummer = pushen ? neueNummer() : nummerHier();
      var ort = hoch ? ortVonPfad[pfad] : typeof y === 'number' ? (nummer ? orte[nummer] : ortVonPfad[pfad]) : null;
      if (ort && hoch) { u.hash = ''; }   // „Zurück ins Regal“ nennt das Jahr, die gemerkte Stelle ist genauer
      if (pushen) {
        if (!basis) { history.replaceState({ y: window.pageYOffset, ort: hier }, ''); }   // mit <base> gehört der Eintrag dem Raum der Adresse, pageYOffset aber dem gezeigten
        history.pushState({ y: 0, ort: nummer }, '', u.href);
      }
      hier = nummer || neueNummer();
      basisWeg();
      main.innerHTML = neu.innerHTML;
      stand = u.pathname + u.search;
      d.title = doc.title;
      // Die kanonische Adresse gehört zur Seite und wechselt mit: count.js nimmt den Pfad von dort, nicht aus der Adresszeile, und zählte sonst
      // jeden Raumwechsel als die Seite, auf der der Besuch begann.
      var kanon = d.querySelector('link[rel="canonical"]'), kanonNeu = doc.querySelector('link[rel="canonical"]');
      if (kanon && kanonNeu) { kanon.setAttribute('href', kanonNeu.getAttribute('href')); }
      else if (kanon) { kanon.parentNode.removeChild(kanon); }   // ohne kanonische Adresse nimmt count.js die Adresszeile
      // Seitenzähler (zaehler.js): count.js zählt nur den ersten Aufruf, jeder Raumwechsel wird hier gemeldet. Ohne
      // Herkunft: document.referrer bleibt beim Raumwechsel die Seite, von der der Besuch kam, und gälte sonst für jeden Raum.
      if (window.goatcounter && typeof window.goatcounter.count === 'function') { window.goatcounter.count({ referrer: '' }); }
      shellAnpassen(doc.body.getAttribute('data-root') || '', doc.body.getAttribute('data-pfad') || '', doc.body.getAttribute('data-raum') || '', doc.body.getAttribute('data-mroot') || doc.body.getAttribute('data-root') || '');
      sheetsSchliessen();
      hbtg.initSeite();
      if (ort) { ortHerstellen(ort, n); }
      else {
        var ziel = ankerOeffnen();
        if (ziel) { ziel.scrollIntoView(); }
        else { window.scrollTo(0, typeof y === 'number' ? y : 0); }
      }
      if (hoch) { kachelZeigen(von, n); }
      var h1 = main.querySelector('h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); try { h1.focus({ preventScroll: true }); } catch (e) { h1.focus(); } }
      melde(tr('Seite geöffnet: %s', h1 ? h1.textContent : doc.title));
    }).catch(function (f) {
      if (n !== zaehler) { return; }
      if (f && f.netz && d.body.classList.contains('laeuft')) { hinweisZeigen(tr('Seite nicht erreichbar, die Musik läuft weiter. Bitte noch einmal tippen.')); return; }
      if (pushen) { location.href = u.href; } else { location.reload(); }
    });
  }

  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    var a = e.target.closest ? e.target.closest('a') : null;
    var u = intern(a);
    if (!u) { return; }
    if (u.pathname === location.pathname && u.search === location.search) {
      if (u.hash) { return; }   // gleiche Seite: nativer Anker
      // Gleiche Seite ohne Anker: der Browser würde sie neu laden und der Ton wäre weg. Das trifft auch den zweiten Tipp auf denselben
      // Eintrag, wenn die Seite inzwischen da ist (grapes-intern#13). Darum nur nach oben, der Anker in der Adresse fällt weg.
      e.preventDefault();
      if (u.pathname + u.search !== stand) { lade(u, false); return; }   // die Adresse ist schon neu (Zurück-Taste), der Inhalt noch nicht
      zaehler += 1;   // ein noch laufender Wechsel in einen anderen Raum gilt nicht mehr
      if (location.hash) { history.replaceState({ y: 0, ort: hier }, '', u.href); }
      window.scrollTo(0, 0);
      return;
    }
    e.preventDefault();
    lade(u, true, undefined, a, !!a.closest('.eltern, .fa-regal'));
  });
  window.addEventListener('popstate', function (e) {
    if (location.pathname + location.search === stand) {   // nur der Anker hat sich geändert, oder die Lightbox ging zu
      // oder Zurück und gleich wieder Vorwärts: der Abruf des anderen Raums gilt nicht mehr
      if (basis) { zaehler += 1; basisWeg(); hinweisWeg(); }
      return;
    }
    basisSetzen();
    lade(new URL(location.href), false, e.state && typeof e.state.y === 'number' ? e.state.y : 0);
  });

  hbtg.initSeite();
  var erstes = ankerOeffnen();
  if (erstes) { erstes.scrollIntoView(); }
  else if (history.state && history.state.y > 0) { window.scrollTo(0, history.state.y); }   // zurück auf eine Seite, die der Browser ganz lädt
})();
