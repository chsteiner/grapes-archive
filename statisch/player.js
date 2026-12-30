/* Player: <audio> in der Bodenleiste (zwei Elemente im Wechsel, siehe reserve), außerhalb von <main>, damit der Ton beim Raumwechsel weiterläuft.
   Jede abspielbare Zeile hat einen Play-Knopf (.play[data-src]). Die Aufnahmen der Liste ([data-liste]), in der
   gestartet wurde, sind die Warteschlange. Media Session für den Sperrbildschirm. Kein Framework.
   Dieses Skript legt auch window.hbtg an: Seitenskripte (Konzertsuche, Mischpult) melden sich mit
   hbtg.reg({init, exit}) an, der Router (raum.js) ruft sie nach jedem Raumwechsel auf. */
(function () {
  'use strict';
  var hbtg = window.hbtg = window.hbtg || {};
  // Übersetzung für die englischen Seiten: texte-en.js setzt hbtg.woerterbuch (deutsch -> englisch), ohne Eintrag bleibt der deutsche String.
  // %s und %d werden der Reihe nach durch die weiteren Argumente ersetzt. Der Bau zieht jedes tr-Literal in die Tabelle ausstellung/i18n/en.csv.
  var woerter = hbtg.woerterbuch || {};
  hbtg.t = function (de) {
    var s = Object.prototype.hasOwnProperty.call(woerter, de) ? woerter[de] : de;
    var a = arguments;
    var i = 1;
    return s.replace(/%[sd]/g, function () { var v = a[i]; i += 1; return v === undefined ? '' : String(v); });
  };
  var tr = hbtg.t;
  hbtg.seiten = hbtg.seiten || [];
  hbtg.reg = function (o) { hbtg.seiten.push(o); };
  hbtg.initSeite = function () { hbtg.seiten.forEach(function (o) { try { o.init(); } catch (e) { if (window.console) { console.error(e); } } }); };
  hbtg.exitSeite = function () { hbtg.seiten.forEach(function (o) { try { if (o.exit) { o.exit(); } } catch (e) { if (window.console) { console.error(e); } } }); };

  // Wischen über einen Regler (Spulbalken, Fader): der Browser setzt den Wert schon beim Aufsetzen des Fingers und meldet ihn mit change, auch
  // wenn daraus ein Scrollen wird. Der Ton sprang so beim Scrollen, rechts aufgesetzt fast ans Ende (Jammi, grapes-intern#13). Darum zählt eine
  // Berührung nur als Tipp oder als Ziehen entlang des Reglers. Sonst kommt der alte Wert zurück, input und change bleiben stehen, und der
  // Regler bekommt das Ereignis „verworfen“. Jeder Finger wird für sich beurteilt, im Mischpult gehen zwei Fader zugleich. Nur ein Tipp gilt
  // nicht, solange ein anderer Finger am Schirm ist (Zoomen, ruhender Daumen).
  var gesten = [];   // je Finger auf einem Regler eine
  var RUHE = 6;      // px, bis dahin ist es ein Tipp
  function istRegler(el) { return !!el && el.tagName === 'INPUT' && el.type === 'range'; }
  function zurueckSetzen(g) {
    g.el.value = g.wert;
    g.el.dispatchEvent(new Event('verworfen'));
  }
  function neueGeste(el, id, x, y, tid) {   // id: pointerId, oder null und dafür tid: Touch.identifier
    var r = el.getBoundingClientRect();
    var schon = gesten.filter(function (g) { return g.el === el; })[0];   // zwei Finger auf einem Regler: der Wert vor dem ersten gilt
    gesten.push({ el: el, id: id, tid: tid, x: x, y: y, wert: schon ? schon.wert : el.value, hoch: r.height > r.width, laengs: 0, quer: 0, mehr: false, ende: false, verworfen: false });
  }
  function gesteVon(e) { return gesten.filter(function (g) { return g.id === e.pointerId && !g.ende; })[0]; }
  function gesteEnde(g, abbruch) {
    if (!g) { return; }
    g.ende = true;
    if (abbruch || (g.quer > RUHE && g.quer > g.laengs) || (g.mehr && g.laengs <= RUHE)) {
      g.verworfen = true;
      zurueckSetzen(g);
    }
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') { gesten = []; return; }   // Maus und Stift wie bisher
    if (istRegler(e.target)) { neueGeste(e.target, e.pointerId, e.clientX, e.clientY); }
  }, true);
  function bewegt(g, x, y) {
    if (!g) { return; }
    var dx = Math.abs(x - g.x);
    var dy = Math.abs(y - g.y);
    g.laengs = Math.max(g.laengs, g.hoch ? dy : dx);
    g.quer = Math.max(g.quer, g.hoch ? dx : dy);
  }
  document.addEventListener('pointermove', function (e) { bewegt(gesteVon(e), e.clientX, e.clientY); }, true);
  document.addEventListener('pointerup', function (e) { gesteEnde(gesteVon(e), false); }, true);
  document.addEventListener('pointercancel', function (e) { gesteEnde(gesteVon(e), true); }, true);
  // Wie viele Finger am Schirm sind, sagt touchstart (es kommt nach pointerdown). Scrollt der erste Finger schon, bekommt der zweite in Chrome
  // gar kein pointerdown, der Regler spult aber trotzdem: seine Geste entsteht dann hier und folgt touchmove und touchend.
  function jeTouch(e, tu) {   // tu(Geste, Touch) für jeden geänderten Finger mit so einer Geste
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      gesten.forEach(function (g) { if (g.id === null && g.tid === t.identifier && !g.ende) { tu(g, t); } });
    });
  }
  document.addEventListener('touchmove', function (e) { jeTouch(e, function (g, t) { bewegt(g, t.clientX, t.clientY); }); }, { capture: true, passive: true });
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length > 1) {
      Array.prototype.forEach.call(e.changedTouches, function (t) {
        if (!istRegler(t.target) || gesten.some(function (g) { return g.el === t.target && g.id !== null && !g.ende; })) { return; }
        neueGeste(t.target, null, t.clientX, t.clientY, t.identifier);
      });
      gesten.forEach(function (g) { g.mehr = true; });
    } else {
      gesten = gesten.slice(-1).filter(function (g) { return g.el === e.target && !g.ende; });   // Reste früherer Berührungen
    }
  }, { capture: true, passive: true });
  ['touchend', 'touchcancel'].forEach(function (art) {
    document.addEventListener(art, function (e) {
      if (!istRegler(e.target)) { return; }
      // change kommt direkt nach touchend. Danach ist die Geste vorbei, sonst schluckte der Regler auch Tasten und Screenreader.
      jeTouch(e, function (g) { gesteEnde(g, art === 'touchcancel'); });
      var fertig = gesten.filter(function (g) { return g.el === e.target && g.ende; });
      window.setTimeout(function () { gesten = gesten.filter(function (g) { return fertig.indexOf(g) < 0; }); }, 0);
    }, true);
  });
  ['input', 'change'].forEach(function (art) {
    document.addEventListener(art, function (e) {
      var g = gesten.filter(function (x) { return x.verworfen && x.el === e.target; })[0];
      if (!g) { return; }
      e.stopImmediatePropagation();
      zurueckSetzen(g);
    }, true);
  });

  var audio = document.getElementById('audio');
  var titel = document.getElementById('p-titel');
  var knopf = document.getElementById('p-knopf');
  var zurueck = document.getElementById('p-zurueck');
  var weiter = document.getElementById('p-weiter');
  var pos = document.getElementById('p-pos');
  var zeit = document.getElementById('p-zeit');
  var laeuftHinweis = document.getElementById('setlist-laeuft');
  if (!audio) { return; }
  // Zwei Audio-Elemente im Wechsel (Jammi, grapes-intern#18: bei gesperrtem Display lief der Balken des zweiten Stücks, aber ohne Ton). Vermutung,
  // am Gerät nicht geprüft: Android nimmt einer Seite im Hintergrund in der Pause zwischen zwei Stücken den Ton weg. Darum lädt das zweite Element (reserve) das nächste Stück vor und startet
  // kurz vor dem Ende des laufenden: es gibt keinen Moment ohne Ton. Klappt das nicht, geht es wie davor nach dem Ende im selben Element weiter.
  var reserve = document.createElement('audio');
  reserve.preload = 'none';
  audio.parentNode.insertBefore(reserve, audio.nextSibling);
  var beide = [audio, reserve];
  var VORLADEN = 25;     // Sekunden vor dem Ende lädt das nächste Stück
  var VORLAUF = .4;      // Sekunden vor dem Ende startet es (timeupdate kommt etwa alle 0,25 s)
  var geladen = '';      // Adresse des Stücks in reserve
  var wechsel = 0;       // Nummer des laufenden Wechsels, 0 = keiner
  var wechselNr = 0;
  var frei = false;      // reserve ist durch einen Tipp freigegeben (Safari verlangt das je Element)
  var queue = [];      // [{src (absolut), titel}]
  var idx = -1;
  var aktuellSrc = ''; // absolute URL der laufenden Aufnahme
  var ziehen = false;
  var KEIN = tr('Nichts läuft.');
  // Spulbalken in der Zeile des laufenden Stücks: ein zweiter Regler neben dem der Leiste, markiere() hängt ihn in die Zeile.
  var zpos = document.createElement('input');
  zpos.type = 'range'; zpos.min = '0'; zpos.max = '1000'; zpos.value = '0';
  zpos.className = 'spur-pos';
  zpos.setAttribute('aria-label', tr('Position im Stück'));

  function absolut(s) { return new URL(s, document.baseURI).href; }
  function fmt(s) {
    if (!isFinite(s) || s < 0) { s = 0; }
    s = Math.floor(s);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function zeile(k) { return k.closest('.spur') || k.parentNode; }
  function setzeTitel(t) {
    titel.textContent = t;
    titel.title = t;
    if (laeuftHinweis) { laeuftHinweis.textContent = t === KEIN ? KEIN : tr('Läuft: %s', t); }
  }
  function leiste() {
    var d = audio.duration;
    var ok = isFinite(d) && d > 0;
    pos.disabled = !ok;
    if (!ziehen) {
      pos.value = ok ? Math.round(audio.currentTime / d * 1000) : 0;
    }
    pos.style.setProperty('--fort', (pos.value / 10) + '%');
    zpos.disabled = !ok;
    zpos.value = pos.value;
    zpos.style.setProperty('--fort', (pos.value / 10) + '%');
    zeit.textContent = fmt(ziehen && ok ? pos.value / 1000 * d : audio.currentTime) + ' / ' + fmt(ok ? d : 0);
    if (ok && 'mediaSession' in navigator && navigator.mediaSession.setPositionState) {
      try { navigator.mediaSession.setPositionState({ duration: d, playbackRate: audio.playbackRate || 1, position: Math.min(audio.currentTime, d) }); } catch (e) {}
    }
  }
  // Dieselbe Aufnahme kann mehrfach auf einer Seite stehen (Kassette, Demos-Sheet, Liste): der Balken gehört in die Zeile,
  // die man sieht. Zuerst die im offenen Dialog, dann die erste sichtbare, sonst die erste.
  function balkenSetzen() {
    if (ziehen) { return; }
    var alle = Array.prototype.slice.call(document.querySelectorAll('.spur.spielt'));
    var sichtbar = alle.filter(function (z) { return z.offsetParent !== null; });
    var lz = sichtbar.filter(function (z) { return z.closest('dialog[open]'); })[0] || sichtbar[0] || alle[0];
    if (lz) { if (zpos.parentNode !== lz) { lz.appendChild(zpos); } }
    else if (zpos.parentNode) { zpos.parentNode.removeChild(zpos); }
  }
  function laeuft() { return !!wechsel || (!audio.paused && !audio.ended); }   // auch, während das nächste Stück gerade startet
  function markiere() {
    var spielt = laeuft();
    document.body.classList.toggle('laeuft', spielt);
    Array.prototype.forEach.call(document.querySelectorAll('.play[data-src]'), function (k) {
      var an = aktuellSrc !== '' && absolut(k.getAttribute('data-src')) === aktuellSrc;
      var z = zeile(k);
      if (z) { z.classList.toggle('spielt', an); }
      k.setAttribute('aria-pressed', an && spielt ? 'true' : 'false');
      var t = k.getAttribute('data-titel') || '';
      k.setAttribute('aria-label', an && spielt ? tr('Pause: %s', t) : tr('Abspielen: %s', t));
    });
    balkenSetzen();
    knopf.disabled = !aktuellSrc;
    knopf.setAttribute('aria-pressed', spielt ? 'true' : 'false');
    knopf.setAttribute('aria-label', spielt ? tr('Pause') : tr('Abspielen'));
    zurueck.disabled = !aktuellSrc;
    weiter.disabled = !(aktuellSrc && idx + 1 < queue.length);
    Array.prototype.forEach.call(document.querySelectorAll('.kassette-start'), function (ks) {
      var liste = document.querySelector('[data-liste="' + ks.getAttribute('data-ziel') + '"]');
      var an = spielt && liste && !!liste.querySelector('.play[aria-pressed="true"]');
      if (!ks.hasAttribute('data-an')) { ks.setAttribute('data-an', ks.textContent); }
      ks.textContent = an ? (ks.getAttribute('data-aus') || tr('Anhalten')) : ks.getAttribute('data-an');
      ks.setAttribute('aria-pressed', an ? 'true' : 'false');
    });
    if ('mediaSession' in navigator) { navigator.mediaSession.playbackState = spielt ? 'playing' : (aktuellSrc ? 'paused' : 'none'); }
    leiste();
  }
  function meta(eintrag) {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) { return; }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: eintrag.titel, artist: 'hidden by the grapes', album: tr('20 Jahre, Online-Ausstellung') });
    } catch (e) {}
  }
  function wechselAus() {   // ein eben begonnener Wechsel gilt nicht mehr, und kein Rest des vorigen Stücks klingt nach
    wechsel = 0;
    reserve.pause();
  }
  function anhalten() { wechselAus(); audio.pause(); markiere(); }   // markiere: ein schon beendetes Stück meldet kein pause
  function springeZu(s) {   // bricht einen eben begonnenen Wechsel ab, das Stück spielt dann von dort weiter, auch wenn es schon zu Ende war
    var lief = laeuft();
    wechselAus();
    audio.currentTime = s;
    if (lief && audio.paused) { var p = audio.play(); if (p && p.catch) { p.catch(markiere); } }
    markiere();
  }
  function vorbereiten() {   // bei jedem timeupdate des laufenden Stücks
    var rest = audio.duration - audio.currentTime;
    var e = queue[idx + 1];
    if (!e || !isFinite(rest) || audio.paused || ziehen || wechsel || !reserve.paused) { return; }
    if (rest < VORLADEN && geladen !== e.src) {
      geladen = e.src;
      reserve.preload = 'auto';
      reserve.src = e.src;
      reserve.load();
    }
    if (rest < VORLAUF && geladen === e.src && reserve.readyState >= 3) { wechseln(e); }
  }
  function wechseln(e) {
    var n = wechsel = ++wechselNr;
    if (reserve.currentTime > 0) { reserve.currentTime = 0; }
    var zuEnde = function () {   // nicht gestartet: weiter wie nach einem gewöhnlichen Ende
      if (wechsel !== n) { return; }
      wechselAus();
      geladen = '';
      if (audio.ended) { markiere(); naechste(); }
    };
    var p = reserve.play();
    if (!p || !p.then) { zuEnde(); return; }
    p.then(function () {
      if (wechsel !== n) { return; }
      wechsel = 0;
      var alt = audio;
      audio = reserve;
      reserve = alt;       // klingt noch bis zu seinem Ende aus
      geladen = '';
      idx += 1;
      aktuellSrc = e.src;
      setzeTitel(e.titel);
      meta(e);
      markiere();
    }, zuEnde);
    window.setTimeout(zuEnde, 2000);
  }
  function spieleIndex(i) {
    if (i < 0 || i >= queue.length) { return; }
    wechselAus();
    idx = i;
    var e = queue[i];
    aktuellSrc = e.src;
    audio.src = e.src;
    setzeTitel(e.titel);
    meta(e);
    if (hbtg.mischpultPause) { hbtg.mischpultPause(); }
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (err) {
        if (err && err.name === 'AbortError') { return; }
        setzeTitel(tr('Konnte nicht abspielen: %s', e.titel));
        markiere();
      });
    }
    markiere();
  }
  function umschalten() {
    if (!aktuellSrc) { return; }
    if (laeuft()) { anhalten(); return; }
    if (audio.ended && idx + 1 < queue.length) { naechste(); return; }   // angehalten, als das nächste Stück gerade startete
    if (hbtg.mischpultPause) { hbtg.mischpultPause(); }
    var p = audio.play(); if (p && p.catch) { p.catch(function () {}); }
  }
  function startePerKnopf(k) {
    if (!frei) { frei = true; reserve.load(); }
    var src = absolut(k.getAttribute('data-src'));
    if (src === aktuellSrc && audio.getAttribute('src')) { umschalten(); return; }
    var liste = k.closest('[data-liste]');
    var knoepfe = liste ? Array.prototype.slice.call(liste.querySelectorAll('.play[data-src]')) : [k];
    queue = knoepfe.map(function (x) { return { src: absolut(x.getAttribute('data-src')), titel: x.getAttribute('data-titel') || '' }; });
    spieleIndex(Math.max(0, knoepfe.indexOf(k)));
  }
  // Kassetten der Startseite: je Demo-Gruppe ein .einleger, sichtbar ist einer. Die Pfeile (.k-wahl) blättern im Kreis,
  // Etikett der Kassette und Ziel des Startknopfs ziehen mit. Was läuft, läuft weiter.
  function kassetteZeigen(i) {
    var box = document.querySelector('.eingang');
    var e = box ? box.querySelectorAll('.einleger') : [];
    if (!e.length) { return; }
    i = (i % e.length + e.length) % e.length;
    Array.prototype.forEach.call(e, function (x, j) { x.hidden = j !== i; });
    var name = e[i].getAttribute('data-name') || '';
    var jahr = e[i].getAttribute('data-jahr') || '';
    var tn = box.querySelector('.k-name');
    var tj = box.querySelector('.k-jahr');
    var svg = box.querySelector('.kassette');
    if (tn) { tn.textContent = name; tn.setAttribute('font-size', e[i].getAttribute('data-groesse') || '30'); tn.setAttribute('y', jahr ? '80' : '88'); }
    if (tj) { tj.textContent = jahr; }
    if (svg) { svg.setAttribute('aria-label', tr('Kassette: %s', name + (jahr ? ', ' + jahr : ''))); }
    var ks = box.querySelector('.kassette-start');
    var liste = e[i].querySelector('[data-liste]');
    if (ks && liste) { ks.setAttribute('data-ziel', liste.getAttribute('data-liste')); }
    var st = box.querySelector('.k-stand');
    if (st) {   // sichtbar die Nummer, für Screenreader dazu der Name (.nur-lesen)
      st.textContent = tr('Kassette %d von %d', i + 1, e.length);
      var sn = document.createElement('span');
      sn.className = 'nur-lesen';
      sn.textContent = ': ' + name + (jahr ? ', ' + jahr : '');
      st.appendChild(sn);
    }
    box.setAttribute('data-kassette', String(i));
    markiere();
  }
  function kassettenInit() {
    var w = document.querySelector('.kassette-wahl');
    if (!w) { return; }
    w.hidden = false;
    var i = 0;   // läuft gerade eine Aufnahme einer Kassette, liegt diese Kassette oben
    Array.prototype.forEach.call(document.querySelectorAll('.eingang .einleger'), function (x, j) { if (x.querySelector('.spur.spielt')) { i = j; } });
    kassetteZeigen(i);
  }
  function naechste() { if (idx + 1 < queue.length) { spieleIndex(idx + 1); } }
  function vorige() {
    if (audio.currentTime > 3 || idx <= 0) { springeZu(0); return; }
    spieleIndex(idx - 1);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) { return; }
    // ganze Zeile ist Tap-Ziel (außer Links und Knöpfe darin)
    var z = t.closest('.spur');
    var k = t.closest('.play[data-src]');
    if (!k && z && !t.closest('a, button, input, summary')) { k = z.querySelector('.play[data-src]'); }
    if (k) { e.preventDefault(); startePerKnopf(k); return; }
    var kw = t.closest('.k-wahl');
    if (kw) {
      var box = kw.closest('.eingang');
      kassetteZeigen((parseInt(box && box.getAttribute('data-kassette'), 10) || 0) + (parseInt(kw.getAttribute('data-schritt'), 10) || 1));
      return;
    }
    var ks = t.closest('.kassette-start');
    if (ks) {
      var liste = document.querySelector('[data-liste="' + ks.getAttribute('data-ziel') + '"]');
      var ziel = liste ? (liste.querySelector('.spur.spielt .play[data-src]') || liste.querySelector('.play[data-src]')) : null;
      if (ziel) { startePerKnopf(ziel); }
      return;
    }
    var v = t.closest('button[data-yt]');
    if (v) {
      anhalten();
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.getAttribute('data-yt')) + '?autoplay=1';
      f.title = v.getAttribute('data-titel') || tr('Video');
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      var li = v.closest('.video');
      if (li) { li.classList.add('aktiv'); }
      v.parentNode.replaceChild(f, v);
    }
  });
  knopf.addEventListener('click', umschalten);
  zurueck.addEventListener('click', vorige);
  weiter.addEventListener('click', naechste);
  function springen() {
    var d = audio.duration;
    if (isFinite(d) && d > 0) { springeZu(pos.value / 1000 * d); }
    ziehen = false;
    leiste();
  }
  pos.addEventListener('input', function () { ziehen = true; leiste(); });
  pos.addEventListener('change', springen);
  zpos.addEventListener('input', function () { ziehen = true; pos.value = zpos.value; leiste(); });
  zpos.addEventListener('change', function () { pos.value = zpos.value; springen(); });
  [pos, zpos].forEach(function (r) { r.addEventListener('verworfen', function () { ziehen = false; leiste(); }); });
  // Beide Elemente melden sich, es zählt nur das laufende
  function hoere(art, tu) { beide.forEach(function (x) { x.addEventListener(art, function () { if (x === audio) { tu(); } }); }); }
  hoere('play', function () {   // umgekehrt: läuft der Player, stehen die Riff-Videos
    Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) { v.pause(); });
    markiere();
  });
  hoere('pause', function () {
    if (wechsel && audio.ended) { return; }   // das Ende, das nächste Stück startet schon
    if (!audio.ended) { wechselAus(); }        // angehalten, auch vom System (Anruf, Kopfhörer): der Ausklang des vorigen hört mit auf
    markiere();
  });
  hoere('timeupdate', function () { leiste(); balkenSetzen(); vorbereiten(); });
  // Dialog auf oder zu, andere Kassette: nach jedem Klick nachsehen, welche Zeile jetzt zu sehen ist
  document.addEventListener('click', function () { setTimeout(balkenSetzen, 0); });
  hoere('loadedmetadata', leiste);
  hoere('durationchange', leiste);
  hoere('ended', function () { if (wechsel) { return; } markiere(); naechste(); });   // läuft ein Wechsel, übernimmt er oder zuEnde
  hoere('error', function () { if (audio.getAttribute('src')) { setzeTitel(tr('Datei nicht ladbar.')); markiere(); } });

  if ('mediaSession' in navigator) {
    var ms = navigator.mediaSession;
    [['play', function () { if (!laeuft()) { umschalten(); } }], ['pause', anhalten],
     ['previoustrack', vorige], ['nexttrack', naechste],
     ['seekto', function (d) { if (d && isFinite(d.seekTime)) { springeZu(d.seekTime); } }]].forEach(function (a) {
      try { ms.setActionHandler(a[0], a[1]); } catch (e) {}
    });
  }

  // Ein Riff-Video (Werkstatt) hält den Ton an, der läuft; play feuert nicht nach oben, darum Capture.
  document.addEventListener('play', function (e) {
    if (e.target && e.target.tagName === 'VIDEO') {
      anhalten();
      if (hbtg.mischpultPause) { hbtg.mischpultPause(); }
    }
  }, true);

  // Sprachwechsel: die Seite lädt ganz neu (raum.js, intern), der Ton wäre weg (Jammi, grapes-intern#13). Darum merkt sich der Tipp auf DE oder EN,
  // was läuft und wo, und die neue Seite macht dort weiter. Verbietet der Browser den Start ohne Tipp, steht die Aufnahme angehalten an der Stelle.
  var MERKER = 'hbtg-weiter';
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[data-sprache]') : null;
    if (!a || !aktuellSrc || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    try {
      window.sessionStorage.setItem(MERKER, JSON.stringify({ queue: queue, idx: idx, zeit: audio.currentTime, spielt: laeuft(), wann: Date.now() }));
    } catch (x) {}
  });
  function weiterNachSprachwechsel() {
    var m = null;
    try {
      m = JSON.parse(window.sessionStorage.getItem(MERKER) || 'null');
      window.sessionStorage.removeItem(MERKER);
    } catch (x) { return; }
    if (!m || !Array.isArray(m.queue) || !m.queue[m.idx] || !(Date.now() - m.wann < 60000)) { return; }
    queue = m.queue;
    idx = m.idx;
    aktuellSrc = queue[idx].src;
    var src = aktuellSrc;
    audio.addEventListener('loadedmetadata', function () { if (aktuellSrc === src && m.zeit > 0) { audio.currentTime = m.zeit; } }, { once: true });
    audio.preload = 'metadata';
    audio.src = src;
    setzeTitel(queue[idx].titel);
    meta(queue[idx]);
    if (m.spielt) { var p = audio.play(); if (p && p.catch) { p.catch(function () { markiere(); }); } }
  }

  // Das Mischpult hält den Player an (und umgekehrt, siehe hbtg.mischpultPause).
  hbtg.playerPause = anhalten;
  hbtg.reg({ init: function () { markiere(); kassettenInit(); } });
  setzeTitel(KEIN);
  weiterNachSprachwechsel();
  markiere();
  kassettenInit();
})();
