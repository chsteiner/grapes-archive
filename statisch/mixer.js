/* Mischpult: lädt die Spuren erst auf Tipp auf "Spuren laden" (Web Audio, je Spur ein Puffer), startet sie mit
   gemeinsamer Startzeit (je ein AudioBufferSourceNode, alle mit demselben start(t0, offset)). Je Spur ein Pad
   (Tippen: stumm oder wieder an; stumm gewinnt immer, auch bei Solo), Solo und ein waagrechter Lautstärke-Regler, dazu ein gemeinsamer Abspielen-Knopf
   und ein gemeinsamer Fortschrittsbalken. Ab 900 px zeigt das CSS die Regler senkrecht.
   Die Spurliste steht als JSON in der Seite (#stems-json), die Dateien liegen unter data-basis.
   Beim Verlassen der Seite (auch per fetch-Navigation, siehe raum.js) werden Quellen gestoppt, Puffer freigegeben
   und der AudioContext geschlossen. Web Audio holt die Dateien per fetch(): das geht über http(s), nicht file://. */
(function () {
  'use strict';
  var hbtg = window.hbtg;
  var tr = (window.hbtg && window.hbtg.t) || function (s) { return s; };   // Übersetzung: deutscher String als Schlüssel, siehe player.js
  var aufraeumen = null;

  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function dekodiere(ctx, buf) {
    return new Promise(function (ok, fehl) {
      var p = ctx.decodeAudioData(buf, ok, fehl);   // ältere Safari kennen nur die Callbacks
      if (p && p.then) { p.then(ok, fehl); }
    });
  }

  function init() {
    var wurzel = document.getElementById('mischpult');
    if (!wurzel) { return; }
    var inline = document.getElementById('stems-json');
    var basis = wurzel.getAttribute('data-basis');
    var status = document.getElementById('mischpult-status');
    var ladeKnopf = document.getElementById('mischpult-laden');
    var bedienung = document.getElementById('mischpult-bedienung');
    var reglerBox = document.getElementById('mischpult-regler');
    if (!inline || !ladeKnopf) { return; }
    var liste;
    try { liste = JSON.parse(inline.textContent); } catch (e) { status.textContent = tr('Die Spurliste ist unlesbar.'); return; }
    if (!Array.isArray(liste) || !liste.length) { status.textContent = tr('Die Spurliste ist leer.'); return; }
    ladeKnopf.hidden = false;
    ladeKnopf.disabled = false;

    var ctx = null;
    var spuren = [];
    var beendet = false;
    var laeuft = false;
    var offset = 0;       // Position in Sekunden, wenn gerade nicht gespielt wird (oder beim letzten Start)
    var t0 = 0;           // ctx.currentTime, zu dem offset gespielt wurde
    var lauf = 0;         // zählt Starts, damit ein altes onended nichts beendet
    var dauer = 0;
    var play, pos, zeit;
    var ziehen = false;   // Finger oder Maus am Fortschrittsbalken: zeige() lässt Balken und Zeit dann in Ruhe
    var knoepfe = [];

    function gains() {
      var irgendSolo = spuren.some(function (s) { return s.solo; });
      spuren.forEach(function (s, i) {
        var an = !s.stumm && (!irgendSolo || s.solo);   // Mute gewinnt immer, Solo schaltet nur die anderen aus
        s.gain.gain.value = an ? s.vol : 0;
        var k = knoepfe[i];
        k.pad.setAttribute('aria-pressed', String(s.stumm));
        k.zustand.textContent = s.stumm ? tr('stumm') : (irgendSolo && !s.solo ? tr('aus (Solo)') : tr('an'));
        k.solo.setAttribute('aria-pressed', String(s.solo));
        k.zug.classList.toggle('aus', !an);
      });
    }
    function position() {
      if (!laeuft) { return offset; }
      return Math.min(dauer, offset + Math.max(0, ctx.currentTime - t0));
    }
    function zeige() {
      if (!pos || ziehen) { return; }   // sonst setzt die Schleife beim Spielen den Balken jedes Bild zurück
      var p = position();
      pos.value = dauer ? Math.round(p / dauer * 1000) : 0;
      pos.style.setProperty('--fort', (pos.value / 10) + '%');
      zeit.textContent = fmt(p) + ' / ' + fmt(dauer);
    }
    function schleife() {
      if (!laeuft || beendet) { return; }
      if (position() >= dauer) { anhalten(true); return; }
      zeige();
      requestAnimationFrame(schleife);
    }
    function stopQuellen() {
      lauf += 1;
      spuren.forEach(function (s) {
        if (s.quelle) { s.quelle.onended = null; try { s.quelle.stop(); } catch (e) {} s.quelle = null; }
      });
    }
    function setzeZustand(an) {
      laeuft = an;
      wurzel.setAttribute('data-zustand', an ? 'spielt' : 'pause');
      if (play) {
        play.textContent = an ? tr('Pause') : tr('Abspielen');
        play.setAttribute('aria-pressed', String(an));
      }
    }
    function abspielen() {
      if (hbtg.playerPause) { hbtg.playerPause(); }
      ctx.resume().then(function () {
        if (beendet) { return; }
        var meine = ++lauf;
        var start = ctx.currentTime + 0.15;   // gemeinsame Startzeit aller Spuren
        spuren.forEach(function (s) {
          var q = ctx.createBufferSource();
          q.buffer = s.buffer;
          q.connect(s.gain);
          q.start(start, offset);
          s.quelle = q;
        });
        spuren[0].quelle.onended = function () { if (meine === lauf && laeuft) { anhalten(true); } };
        t0 = start;
        setzeZustand(true);
        requestAnimationFrame(schleife);
      });
    }
    function anhalten(ende) {
      var p = position();
      stopQuellen();
      offset = ende ? 0 : p;
      setzeZustand(false);
      zeige();
    }
    function springe(sek) {
      var war = laeuft;
      if (war) { stopQuellen(); laeuft = false; }
      offset = Math.min(Math.max(0, sek), dauer);
      if (war) { abspielen(); } else { zeige(); }
    }
    hbtg.mischpultPause = function () { if (laeuft) { anhalten(false); } };

    function bauKanaele() {
      reglerBox.textContent = '';
      spuren.forEach(function (s, i) {
        var zug = document.createElement('div');
        zug.className = 'kanal';
        var pad = document.createElement('button');
        pad.type = 'button'; pad.className = 'pad';
        pad.setAttribute('aria-label', tr('%s stumm', s.name));
        var name = document.createElement('span');
        name.className = 'kanal-name'; name.textContent = s.name;
        var zustand = document.createElement('span');
        zustand.className = 'pad-zustand'; zustand.textContent = 'an';
        pad.appendChild(name); pad.appendChild(zustand);
        pad.addEventListener('click', function () { s.stumm = !s.stumm; gains(); });
        var solo = document.createElement('button');
        solo.type = 'button'; solo.className = 'solo'; solo.textContent = tr('Solo'); solo.setAttribute('aria-label', tr('Solo: %s', s.name));
        solo.addEventListener('click', function () { s.solo = !s.solo; gains(); });
        var vol = document.createElement('input');
        vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.01; vol.value = s.vol; vol.className = 'fader';
        vol.setAttribute('aria-label', tr('Lautstärke %s', s.name));
        ['input', 'verworfen'].forEach(function (art) { vol.addEventListener(art, function () { s.vol = parseFloat(vol.value); gains(); }); });   // verworfen: Wischen über den Fader, siehe player.js
        [pad, solo, vol].forEach(function (n) { zug.appendChild(n); });
        reglerBox.appendChild(zug);
        knoepfe.push({ zug: zug, pad: pad, zustand: zustand, solo: solo });
      });
    }
    function bauTransport() {
      bedienung.textContent = '';
      play = document.createElement('button');
      play.type = 'button'; play.className = 'knopf haupt'; play.textContent = tr('Abspielen'); play.setAttribute('aria-pressed', 'false');
      pos = document.createElement('input');
      pos.type = 'range'; pos.min = 0; pos.max = 1000; pos.step = 1; pos.value = 0; pos.className = 'pult-pos';
      pos.setAttribute('aria-label', tr('Position im Stück'));
      zeit = document.createElement('span');
      zeit.className = 'pult-zeit'; zeit.textContent = '0:00 / ' + fmt(dauer);
      play.addEventListener('click', function () { if (laeuft) { anhalten(false); } else { abspielen(); } });
      pos.addEventListener('pointerdown', function () { ziehen = true; });
      ['pointercancel', 'verworfen'].forEach(function (art) { pos.addEventListener(art, function () { ziehen = false; zeige(); }); });   // verworfen: siehe player.js
      pos.addEventListener('input', function () {
        ziehen = true;
        pos.style.setProperty('--fort', (pos.value / 10) + '%');
        zeit.textContent = fmt(pos.value / 1000 * dauer) + ' / ' + fmt(dauer);
      });
      pos.addEventListener('change', function () { ziehen = false; springe(pos.value / 1000 * dauer); });
      // Loslassen ohne Wertänderung feuert kein change: dann wieder der Wiedergabe folgen
      pos.addEventListener('pointerup', function () { setTimeout(function () { if (ziehen) { ziehen = false; zeige(); } }, 0); });
      [play, pos, zeit].forEach(function (n) { bedienung.appendChild(n); });
    }

    function laden() {
      // Alles Hörbare beginnt im Tipp: iOS schaltet Web Audio sonst mit dem Stummschalter stumm oder lässt den Context ruhen.
      try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; } } catch (e) {}
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { status.textContent = tr('Dieser Browser kann kein Web Audio.'); return; }
      ladeKnopf.disabled = true;
      ctx = new AC();
      ctx.resume();
      spuren = liste.map(function (s) {
        var g = ctx.createGain();
        g.connect(ctx.destination);
        return { name: s.name || s.datei, url: basis + s.datei, gain: g, vol: 0.8, stumm: false, solo: false, buffer: null, quelle: null };
      });
      var geladen = 0;
      wurzel.setAttribute('data-zustand', 'lädt');
      function meldeLaden() { status.textContent = tr('lädt %d von %d', geladen, spuren.length); }
      meldeLaden();
      Promise.all(spuren.map(function (s) {
        return fetch(s.url).then(function (r) {
          if (!r.ok) { throw new Error(s.name + ': HTTP ' + r.status); }
          return r.arrayBuffer();
        }).then(function (b) {
          if (beendet) { throw new Error('beendet'); }
          return dekodiere(ctx, b);
        }).then(function (buf) {
          if (beendet) { throw new Error('beendet'); }
          s.buffer = buf; geladen += 1; meldeLaden();
        });
      })).then(function () {
        dauer = Math.min.apply(null, spuren.map(function (s) { return s.buffer.duration; }));
        status.textContent = tr('%d Spuren geladen, %s lang. Tippe ein Pad, um die Spur stumm zu schalten.', spuren.length, fmt(dauer));
        ladeKnopf.hidden = true;
        bauTransport();
        bauKanaele();
        gains();
        wurzel.setAttribute('data-zustand', 'bereit');
        zeige();
      }).catch(function (e) {
        if (beendet) { return; }
        status.textContent = tr('Fehler beim Laden: %s', e.message);
        wurzel.setAttribute('data-zustand', 'fehler');
        ladeKnopf.disabled = false;
        try { ctx.close(); } catch (x) {}
        ctx = null;
      });
    }
    ladeKnopf.addEventListener('click', function () { if (!ctx) { laden(); } });

    aufraeumen = function () {
      beendet = true;
      laeuft = false;
      stopQuellen();
      spuren.forEach(function (s) { s.buffer = null; try { s.gain.disconnect(); } catch (e) {} });
      spuren = [];
      if (ctx) { try { ctx.close(); } catch (e) {} ctx = null; }
      hbtg.mischpultPause = null;
      try { if (navigator.audioSession) { navigator.audioSession.type = 'auto'; } } catch (e) {}
      aufraeumen = null;
    };
  }

  hbtg.reg({ init: init, exit: function () { if (aufraeumen) { aufraeumen(); } } });
})();
