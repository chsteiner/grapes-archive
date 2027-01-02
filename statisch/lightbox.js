/* Lightbox für jede Fotoliste .fotos (nur der Link um das Bild, .fotos li > a, nicht ein Link im Hinweis .foto-info):
   ein Klick öffnet die große Fassung in einem <dialog> über der Seite,
   mit der Namensnennung (.foto-urheber) darunter, bei einem Flyer der Konzertliste (.flyerlink) mit Ort und Datum (data-zeile). Es wird nie navigiert, der Player läuft weiter. Ohne JavaScript bleibt
   es ein Link auf die Datei. Event-Delegation am document, darum funktioniert es auch nach einem Raumwechsel (raum.js
   ersetzt nur <main>). History: beim Öffnen ein eigener Eintrag mit gleicher URL (state.lb), den raum.js im popstate
   als "gleiche Seite" überspringt; die Zurück-Taste schließt die Lightbox. Wechselt raum.js den Raum, während die
   Lightbox offen ist, schließt sie sich über den exit-Hook (hbtg.reg) ohne Zurück. Ihr Eintrag bleibt dann im
   Verlauf, ein Zurück-Schritt ohne sichtbare Wirkung: nach einem Wechsel über einen Link als zweiter Eintrag des
   alten Raums, nach einem Wechsel über den Verlauf (Zurück, Vorwärts) als zweiter Eintrag des neuen Raums, und
   dort entfallen die Einträge, die vorwärts folgten.

   Stapel (Fotoarchiv): ein Link im Kontaktbogen (.kontakt li > a) öffnet dieselbe Lightbox als Stapel über alle Fotos des
   Bogens. Weiter: Tipp auf die rechte Hälfte, Pfeil rechts, Wischen nach links. Zurück: linke Hälfte, Pfeil links, Wischen nach
   rechts (am Ende geht es im Kreis weiter). Schließen: Knopf, Escape, Wischen nach unten. Über dem Bild: der Name der Galerie
   (data-titel am Kontaktbogen, Jammi, grapes-intern#24). Unter dem Bild: Zähler, Credit
   (data-foto am Link) und der Info-Knopf aus dem <template id="fa-hinweis"> der Seite. Beim Schließen geht der Fokus an das
   Thumbnail des zuletzt gezeigten Fotos. Von außen: hbtg.lightboxOeffnen(<a>) öffnet den Stapel an diesem Link (fotoarchiv.js).
   Videos im Stapel (Jammi, grapes-intern#16, Variante A): ein Link mit data-video zeigt zuerst das Standbild mit Startknopf. Erst der Tipp darauf
   setzt den Player an seine Stelle, ein <video> für eine Datei aus dem Archiv oder den iframe von Facebook (data-facebook). Während er läuft,
   stehen die Pfeile unter ihm (.lb.spielt), damit sie seine Bedienung nicht verdecken. Weiter, Zurück und Schließen entfernen ihn.
   „Weitergraben“ (Jammi, 12.12.2026): im Stapel ein Knopf zentral unter dem Foto, der wie „Griff in die Kiste“ ein weiteres zufälliges
   Foto zeigt. Er erscheint nur im Stapel und nur, wo fotoarchiv.js hbtg.weitergraben anbietet (fetch und URL vorhanden). */
(function () {
  'use strict';
  var d = document;
  var tr = (window.hbtg && window.hbtg.t) || function (s) { return s; };   // Übersetzung: deutscher String als Schlüssel, siehe player.js
  var dlg = null;
  var kopf, box, bild, status, text, urheber, zu, vor, weiter, zaehler, info, grabenZeile, graben;
  var start, quelle, spieler = null;   // Startknopf, Zeile unter dem Standbild und laufender Player eines Videos im Stapel
  var GRABEN_TEXT = tr('Weitergraben');
  var grabt = false;     // ein Weitergraben läuft (kiste.json wird geholt oder der Stapel wechselt den Bogen)
  var opener = null;
  var eintrag = false;   // unser History-Eintrag ist aktiv
  var liste = null;      // Stapel: alle Links des Bogens, sonst null
  var idx = 0;
  var wischte = false;   // ein Wisch ist eben beendet worden: der Klick danach zählt nicht

  function bauen() {
    dlg = d.createElement('dialog');
    dlg.className = 'lb';
    dlg.setAttribute('aria-label', tr('Foto'));
    kopf = d.createElement('p');
    kopf.className = 'lb-titel';
    kopf.hidden = true;
    box = d.createElement('div');
    box.className = 'lb-box';
    status = d.createElement('p');
    status.className = 'lb-status';
    status.setAttribute('role', 'status');
    bild = d.createElement('img');
    bild.className = 'lb-bild';
    bild.hidden = true;
    vor = d.createElement('button');
    vor.type = 'button';
    vor.className = 'lb-nav lb-vor';
    vor.setAttribute('aria-label', tr('Voriges Foto'));
    vor.hidden = true;
    vor.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg>';
    weiter = d.createElement('button');
    weiter.type = 'button';
    weiter.className = 'lb-nav lb-weiter';
    weiter.setAttribute('aria-label', tr('Nächstes Foto'));
    weiter.hidden = true;
    weiter.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg>';
    box.appendChild(status);
    box.appendChild(bild);
    start = d.createElement('button');
    start.type = 'button';
    start.className = 'lb-start';
    start.setAttribute('aria-label', tr('Video abspielen'));
    start.hidden = true;
    start.addEventListener('click', function () { if (!wischte) { spiele(); } });
    box.appendChild(vor);
    box.appendChild(start);
    quelle = d.createElement('p');
    quelle.className = 'lb-quelle';
    quelle.hidden = true;
    box.appendChild(quelle);
    box.appendChild(weiter);
    var fuss = d.createElement('div');
    fuss.className = 'lb-fuss';
    urheber = d.createElement('p');
    urheber.className = 'lb-urheber';
    zaehler = d.createElement('p');
    zaehler.className = 'lb-zaehler';
    zaehler.setAttribute('aria-live', 'polite');
    zaehler.hidden = true;
    zu = d.createElement('button');
    zu.type = 'button';
    zu.className = 'lb-zu';
    zu.textContent = tr('Schließen');
    zu.addEventListener('click', function () { dlg.close(); });
    fuss.appendChild(urheber);
    fuss.appendChild(zaehler);
    fuss.appendChild(zu);
    // „Weitergraben“: im Stapel zentral unter dem Foto, nur wenn fotoarchiv.js die Kiste anbietet (hbtg.weitergraben)
    grabenZeile = d.createElement('div');
    grabenZeile.className = 'lb-graben-zeile';
    grabenZeile.hidden = true;
    graben = d.createElement('button');
    graben.type = 'button';
    graben.className = 'knopf haupt lb-graben';
    graben.textContent = GRABEN_TEXT;
    graben.addEventListener('click', weitergraben);
    grabenZeile.appendChild(graben);
    dlg.appendChild(kopf);
    dlg.appendChild(box);
    dlg.appendChild(grabenZeile);
    dlg.appendChild(fuss);
    d.body.appendChild(dlg);

    dlg.addEventListener('click', function (e) {
      if (wischte) { return; }   // das Ende eines Wischs landet als Klick auf dem gemeinsamen Elternelement
      if (e.target === dlg || e.target === box || e.target === kopf) { dlg.close(); }   // Tipp auf den Hintergrund
    });
    dlg.addEventListener('close', function () {
      bild.removeAttribute('src');
      if (eintrag) { eintrag = false; history.back(); }
      stapelAus();
      if (opener && opener.isConnected) {
        // Ist das Bild noch zu sehen, auch nur am Rand, bleibt die Seite stehen. Nach dem Blättern im Stapel springt sie zum zuletzt gezeigten.
        var r = opener.getBoundingClientRect();
        try { opener.focus({ preventScroll: r.bottom > 0 && r.top < window.innerHeight }); } catch (e) {}
      }
      opener = null;
    });
    // Läuft schon ein Video, kommt sein Standbild zu spät: es (oder die Fehlermeldung) stünde neben dem Player
    bild.addEventListener('load', function () { if (spieler) { return; } status.hidden = true; bild.hidden = false; });
    bild.addEventListener('error', function () {
      if (spieler) { return; }
      status.textContent = '';
      status.hidden = false;
      status.appendChild(d.createTextNode(tr('Das Foto lässt sich nicht laden. ')));
      var a = d.createElement('a');
      a.href = bild.getAttribute('data-gross') || '#';
      a.textContent = tr('Zur Datei');
      status.appendChild(a);
    });

    // Stapel: Knöpfe, Tasten, Wischen
    vor.addEventListener('click', function () { if (!wischte) { gehe(-1); } });
    weiter.addEventListener('click', function () { if (!wischte) { gehe(1); } });
    // am document: beim Öffnen über die Adresse (#fN) liegt der Fokus nicht im Dialog
    d.addEventListener('keydown', function (e) {
      if (!liste || e.altKey || e.ctrlKey || e.metaKey) { return; }
      if (e.target === spieler) { return; }   // Pfeiltasten im Video spulen
      if (e.key === 'ArrowRight') { e.preventDefault(); gehe(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); gehe(-1); }
    });
    var sx = 0, sy = 0, tippt = false;
    box.addEventListener('pointerdown', function (e) {
      if (!liste || (e.pointerType === 'mouse' && e.button !== 0) || e.target === spieler) { return; }   // Wischen auf dem Video gehört dem Video
      tippt = true; wischte = false; sx = e.clientX; sy = e.clientY;
    });
    box.addEventListener('pointerup', function (e) {
      if (!tippt || !liste) { return; }
      tippt = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { wischte = true; gehe(dx < 0 ? 1 : -1); }
      else if (dy > 80 && dy > Math.abs(dx) * 1.2) { wischte = true; dlg.close(); }
      if (wischte) { window.setTimeout(function () { wischte = false; }, 400); }
    });
    box.addEventListener('pointercancel', function () { tippt = false; });
  }

  // Größe eines Videos im Stapel: so groß wie der Platz, höchstens doppelt so groß wie die Quelle
  function masse(a) {
    var m = /^(\d+)x(\d+)$/.exec(a.getAttribute('data-masse') || '') || [0, 640, 360];
    var s = window.getComputedStyle(box);
    var b = box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    var h = box.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
    var f = Math.min(b / m[1], h / m[2], 2);
    return [Math.max(1, Math.floor(m[1] * f)), Math.max(1, Math.floor(m[2] * f))];
  }
  function setzeMasse(el, a) {
    var m = masse(a);
    el.style.width = m[0] + 'px';
    el.style.height = m[1] + 'px';
    return m;
  }
  function videoAus() {
    if (spieler) {
      if (spieler.pause) { spieler.pause(); }
      if (spieler.parentNode) { spieler.parentNode.removeChild(spieler); }
      spieler = null;
    }
    dlg.classList.remove('spielt', 'video');
    start.hidden = quelle.hidden = true;
    bild.style.width = bild.style.height = '';
  }
  function spiele() {
    var a = liste ? liste[idx] : null;
    if (!a || spieler || !a.hasAttribute('data-video')) { return; }
    var hb = window.hbtg;
    if (hb && hb.playerPause) { hb.playerPause(); }
    dlg.classList.add('spielt');
    start.hidden = quelle.hidden = true;
    bild.hidden = true;
    status.hidden = true;
    var fb = a.getAttribute('data-facebook');
    if (fb) {
      spieler = d.createElement('iframe');
      spieler.allow = 'autoplay; encrypted-media; picture-in-picture';
      spieler.allowFullscreen = true;
    } else {
      spieler = d.createElement('video');
      spieler.controls = true;
      spieler.setAttribute('controlsList', 'nodownload');
      spieler.setAttribute('playsinline', '');
    }
    spieler.className = 'lb-video';
    spieler.title = bild.alt;
    var m = setzeMasse(spieler, a);
    spieler.src = fb ? fb.replace(/width=\d+&height=\d+/, 'width=' + m[0] + '&height=' + m[1]) : a.getAttribute('href');
    box.insertBefore(spieler, vor);
    if (spieler.play) {
      var los = spieler.play();
      if (los && los.catch) { los.catch(function () {}); }
    }
    spieler.focus();
  }
  window.addEventListener('resize', function () {
    var a = liste ? liste[idx] : null;
    if (a && a.hasAttribute('data-video')) { setzeMasse(spieler || bild, a); }
  });

  function stapelAus() {
    liste = null;
    if (!dlg) { return; }
    videoAus();
    dlg.classList.remove('stapel');
    vor.hidden = true;
    weiter.hidden = true;
    zaehler.hidden = true;
    kopf.hidden = true;
    grabenZeile.hidden = true;
    grabt = false;
    graben.disabled = false;
    graben.textContent = GRABEN_TEXT;
    if (info && info.parentNode) { info.parentNode.removeChild(info); }
    info = null;
  }

  // Weitergraben: wie „Griff in die Kiste“ ein weiteres zufälliges Foto. Liegt es auf dem Bogen, der schon offen ist, zeigt der Stapel es
  // an Ort und Stelle. Sonst schließt sich der Stapel (mit dem Zurück auf seinen History-Eintrag), und der Link auf den anderen
  // Bogen läuft über raum.js, das den Stapel dort über #fN wieder öffnet. Ohne den Umweg bliebe je Griff ein Eintrag im Verlauf, der nichts bewirkt.
  function weitergraben() {
    var hb = window.hbtg;
    if (!liste || grabt || !hb || typeof hb.weitergraben !== 'function') { return; }
    var li = liste[idx] ? liste[idx].closest('li') : null;
    var jetzt = li && /^f(\d+)$/.test(li.id) ? parseInt(li.id.slice(1), 10) : 0;
    grabt = true;
    graben.disabled = true;
    hb.weitergraben(jetzt).then(function (ziel) {
      if (!liste) { return; }   // der Stapel wurde inzwischen geschlossen
      var hier = ziel.slug === ziel.aktuell;
      var treffer = hier ? d.getElementById('f' + ziel.nr) : null;
      var ai = treffer ? liste.indexOf(treffer.querySelector('a')) : -1;
      if (ai >= 0) {
        zeige(ai);
        grabt = false;
        graben.disabled = false;
        return;
      }
      var a = d.createElement('a');
      a.href = ziel.href;
      a.hidden = true;
      var los = function () {
        if (!a.parentNode) { d.body.appendChild(a); a.click(); d.body.removeChild(a); }
      };
      var zurueck = function () { window.removeEventListener('popstate', zurueck); window.clearTimeout(frist); los(); };
      var frist = window.setTimeout(zurueck, 800);   // falls kein popstate kommt
      window.addEventListener('popstate', zurueck);
      dlg.close();   // der close-Handler geht mit history.back() zurück
    }).catch(function () {
      grabt = false;
      graben.disabled = false;
      graben.textContent = tr('Die Kiste klemmt');
      window.setTimeout(function () { if (graben) { graben.textContent = GRABEN_TEXT; } }, 2500);
    });
  }

  function oeffnen(a) {
    if (!dlg) { bauen(); }
    var li = a.closest('li');
    var thumb = a.querySelector('img');
    var u = li ? li.querySelector('.foto-urheber') : null;
    opener = a;
    urheber.textContent = u ? u.textContent : a.getAttribute('data-zeile') || '';   // Flyer der Konzertliste: Ort und Datum
    urheber.hidden = !urheber.textContent;
    var gross = a.getAttribute('href');
    bild.hidden = true;
    bild.alt = (thumb ? thumb.getAttribute('alt') : a.getAttribute('aria-label')) || '';
    bild.setAttribute('data-gross', gross);
    status.hidden = false;
    status.textContent = tr('Lädt …');
    dlg.showModal();
    history.pushState({ lb: 1 }, '');
    eintrag = true;
    bild.src = gross;
  }

  // Adresse des Bilds im Stapel: bei einem Video das Standbild der Kachel
  function bildVon(a) { return a.hasAttribute('data-video') ? a.querySelector('img').getAttribute('src') : a.getAttribute('href'); }

  // Stapel: zeigt das Foto i der Liste (im Kreis)
  function zeige(i) {
    idx = (i + liste.length) % liste.length;
    var a = liste[idx];
    var thumb = a.querySelector('img');
    var video = a.hasAttribute('data-video');
    videoAus();
    var gross = bildVon(a);
    opener = a;
    urheber.textContent = a.getAttribute('data-foto') || '';
    urheber.hidden = !urheber.textContent;
    zaehler.textContent = (idx + 1) + '/' + liste.length;
    if (info) { info.open = false; }
    bild.hidden = true;
    bild.alt = thumb ? thumb.getAttribute('alt') || '' : '';
    bild.setAttribute('data-gross', gross);
    status.hidden = false;
    status.textContent = tr('Lädt …');
    bild.src = gross;
    if (video) {
      dlg.classList.add('video');
      var dauer = a.querySelector('.fa-dauer').textContent;
      quelle.textContent = a.hasAttribute('data-facebook') ? tr('Video von Facebook, %s', dauer) : tr('Video, %s', dauer);
      start.hidden = quelle.hidden = false;
      setzeMasse(bild, a);
    }
    // die Nachbarn vorladen
    [1, -1].forEach(function (s) {
      var n = liste[(idx + s + liste.length) % liste.length];
      if (n && n !== a) { (new Image()).src = bildVon(n); }
    });
  }
  function gehe(s) { if (liste) { zeige(idx + s); } }

  function oeffnenStapel(a) {
    if (!dlg) { bauen(); }
    var bogen = a.closest('.kontakt');
    liste = Array.prototype.slice.call(bogen.querySelectorAll('li > a'));
    idx = liste.indexOf(a);
    dlg.classList.add('stapel');
    vor.hidden = false;
    weiter.hidden = false;
    zaehler.hidden = false;
    kopf.textContent = bogen.getAttribute('data-titel') || '';
    kopf.hidden = !kopf.textContent;
    grabenZeile.hidden = !(window.hbtg && typeof window.hbtg.weitergraben === 'function');
    // Info-Knopf: Kopie des <template> der Seite, zwischen Credit und Zähler
    var tpl = d.getElementById('fa-hinweis');
    info = null;
    if (tpl && tpl.content) {
      info = tpl.content.firstElementChild ? tpl.content.firstElementChild.cloneNode(true) : null;
      if (info) { urheber.parentNode.insertBefore(info, zaehler); }
    }
    dlg.showModal();
    zeige(idx);
    history.pushState({ lb: 1 }, '');
    eintrag = true;
    try { zu.focus({ preventScroll: true }); } catch (e) { zu.focus(); }
  }

  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    var a = e.target.closest ? e.target.closest('.fotos li > a, .kontakt li > a, .flyerlink') : null;   // nur der Link um das Bild, nicht der Mail-Link im Hinweis .foto-info
    if (!a || !a.getAttribute('href')) { return; }
    if (typeof HTMLDialogElement === 'undefined' || !window.history || !history.pushState) { return; }
    e.preventDefault();
    if (dlg && dlg.open) { return; }
    if (a.closest('.kontakt')) { oeffnenStapel(a); } else { oeffnen(a); }
  });

  window.addEventListener('popstate', function () {
    if (dlg && dlg.open && eintrag) {
      eintrag = false;   // der Eintrag ist schon weg: beim close nicht noch einmal zurück
      dlg.close();
    }
  });

  // Raumwechsel bei offener Lightbox (ein Raumlink wurde getippt, sein fetch kam erst nach dem Öffnen an): raum.js
  // ruft exitSeite, bevor es unseren Eintrag per replaceState übernimmt und den neuen Raum pusht. Hier ohne
  // history.back schließen, sonst käme das Zurück nach dem Push an und lüde den alten Raum wieder.
  if (window.hbtg && window.hbtg.reg) {
    window.hbtg.reg({
      init: function () {},
      exit: function () {
        if (dlg && dlg.open) { eintrag = false; dlg.close(); }
      }
    });
    // Von fotoarchiv.js: den Stapel an diesem Foto öffnen (Griff in die Kiste, Adresse mit #fN)
    window.hbtg.lightboxOeffnen = function (a) {
      if (!a || (dlg && dlg.open) || typeof HTMLDialogElement === 'undefined' || !window.history || !history.pushState) { return false; }
      oeffnenStapel(a);
      return true;
    };
  }
})();
