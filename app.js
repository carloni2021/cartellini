(function () {
  'use strict';

  var C = window.Cartellini;
  var $ = function (id) { return document.getElementById(id); };

  var UNITA_TESTO = { kg: 'al kg', pz: 'al pezzo', conf: 'a confezione', mazzo: 'al mazzo', '': '' };
  var MAX_FOGLIO = 4;

  // ---------- Stato (salvato sul telefono) ----------
  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('cartellini.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('cartellini.' + k, JSON.stringify(v)); } catch (e) { /* storage non disponibile */ } }
  };
  var mode = store.get('mode', 'a6');      // 'a6' | 'a4'
  var coda = store.get('coda', []);        // cartellini in attesa (modalità A4)

  var campi = {
    prodotto: $('f-prodotto'),
    categoria: $('f-categoria'),
    provenienza: $('f-provenienza'),
    prezzo: $('f-prezzo'),
    unita: $('f-unita')
  };
  campi.unita.value = store.get('unita', 'kg');

  function datiCorrenti() {
    return {
      prodotto: campi.prodotto.value.trim(),
      categoria: campi.categoria.value.trim(),
      provenienza: campi.provenienza.value.trim(),
      prezzo: campi.prezzo.value.trim(),
      unita: campi.unita.value
    };
  }

  // ---------- Cartellino ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function creaCard(d) {
    var el = document.createElement('div');
    el.className = 'card' + (d.categoria ? ' con-categoria' : '');
    // dall'alto: prezzo, prodotto (e categoria), provenienza
    el.innerHTML =
      '<div class="c-prezzo"><div class="amount ' + (d.prezzo ? '' : 'vuoto') + '"><span class="eur">€</span><span class="num">' + esc(d.prezzo || '0,00') + '</span></div>' +
      (UNITA_TESTO[d.unita] ? '<div class="unit">' + UNITA_TESTO[d.unita] + '</div>' : '') + '</div>' +
      '<div class="c-prodotto"><div class="nome"><span class="' + (d.prodotto ? '' : 'vuoto') + '">' + esc(d.prodotto || 'Prodotto') + '</span></div>' +
      (d.categoria ? '<div class="categoria"><span class="lbl">Categoria</span><span class="val">' + esc(d.categoria) + '</span></div>' : '') + '</div>' +
      '<div class="c-origine"><span class="lbl">Provenienza</span><span class="val ' + (d.provenienza ? '' : 'vuoto') + '">' + esc(d.provenienza || '—') + '</span></div>';
    return el;
  }

  // Riduce il carattere finché il testo entra nel suo riquadro.
  // scrollWidth/clientWidth ignorano le trasformazioni CSS, quindi funziona anche nell'anteprima scalata.
  function adatta(el, box, max, min, soloLarghezza) {
    var size = max;
    el.style.fontSize = size + 'px';
    while (size > min && (box.scrollWidth > box.clientWidth + 1 || (!soloLarghezza && box.scrollHeight > box.clientHeight + 1))) {
      size -= 2;
      el.style.fontSize = size + 'px';
    }
  }

  function adattaCard(card) {
    var mm = 3.78; // px per mm (CSS)
    var nome = card.querySelector('.c-prodotto .nome');
    adatta(nome, nome, 22 * mm, 7 * mm);
    // la categoria al massimo grande quanto il nome del prodotto; su una riga, conta solo la larghezza
    var cat = card.querySelector('.c-prodotto .categoria .val');
    if (cat) adatta(cat, cat, Math.min(parseFloat(nome.style.fontSize), 18 * mm), 6 * mm, true);
    var val = card.querySelector('.c-origine .val');
    adatta(val, val, 14 * mm, 6 * mm, true); // una riga: conta solo la larghezza
    var amount = card.querySelector('.c-prezzo .amount');
    adatta(amount, card.querySelector('.c-prezzo'), 34 * mm, 10 * mm);
    // il prezzo deve stare anche in larghezza
    while (amount.scrollWidth > card.querySelector('.c-prezzo').clientWidth && parseFloat(amount.style.fontSize) > 10 * mm) {
      amount.style.fontSize = (parseFloat(amount.style.fontSize) - 2) + 'px';
    }
  }

  // ---------- Anteprima ----------
  var previewBox = $('preview-box');
  var previewScale = $('preview-scale');

  // larghezza del cartellino attuale: lascia spazio a destra per far spuntare il precedente
  function larghezzaAttuale() {
    var w = $('carosello').clientWidth;
    var l = Math.min(Math.round(w * 0.74), 300);
    $('carosello').style.setProperty('--lato', Math.max(16, Math.round((w - l) / 2)) + 'px');
    return l;
  }

  function aggiornaAnteprima() {
    var d = datiCorrenti();
    previewScale.innerHTML = '';
    var card = creaCard(d);
    previewScale.appendChild(card);
    adattaCard(card);
    var larghezza = larghezzaAttuale();
    var s = larghezza / card.offsetWidth;
    previewScale.style.transform = 'scale(' + s + ')';
    previewBox.style.width = larghezza + 'px';
    previewBox.style.height = (card.offsetHeight * s) + 'px';
    store.set('unita', d.unita);
    aggiornaPulsanti();
  }

  // ---------- Modalità A6 / 4 su A4 ----------
  function impostaModo(m) {
    mode = m;
    store.set('mode', m);
    document.querySelectorAll('.mode button').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.mode === m));
    });
    $('queue').hidden = m !== 'a4';
    $('btn-add').hidden = m !== 'a4';
    $('tip-size').textContent = m === 'a4' ? 'A4' : 'A6';
    $('page-size').textContent = '@page { size: ' + (m === 'a4' ? '210mm 297mm' : '105mm 148mm') + '; margin: 0; }';
    renderCoda();
    aggiornaPulsanti();
  }

  function renderCoda() {
    var lista = $('queue-list');
    lista.innerHTML = '';
    coda.forEach(function (d, i) {
      var li = document.createElement('li');
      li.innerHTML = '<span>' + esc(d.prodotto) + (d.categoria ? ' ' + esc(d.categoria) : '') + ' — € ' + esc(d.prezzo) + '</span>';
      var x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.setAttribute('aria-label', 'Rimuovi ' + d.prodotto);
      x.onclick = function () { coda.splice(i, 1); salvaCoda(); };
      li.appendChild(x);
      lista.appendChild(li);
    });
    $('queue-count').textContent = 'Foglio: ' + coda.length + '/' + MAX_FOGLIO;
  }

  function salvaCoda() { store.set('coda', coda); renderCoda(); aggiornaPulsanti(); }

  function completo(d) { return d.prodotto && d.prezzo; }

  function aggiornaPulsanti() {
    var d = datiCorrenti();
    if (mode === 'a4') {
      $('btn-add').disabled = !completo(d) || coda.length >= MAX_FOGLIO;
      var tot = coda.length + (completo(d) && coda.length < MAX_FOGLIO ? 1 : 0);
      $('btn-print').disabled = tot === 0;
      $('btn-print').textContent = 'Stampa (' + tot + '/' + MAX_FOGLIO + ')';
    } else {
      $('btn-print').disabled = !completo(d);
      $('btn-print').textContent = 'Stampa';
    }
  }

  // ---------- Recenti: cartellini già stampati ----------
  var MAX_RECENTI = 10;
  var recenti = store.get('recenti', []);

  function chiave(d) {
    return [d.prodotto, d.categoria || '', d.provenienza].join('|').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // un prodotto (nome + categoria + provenienza) compare una volta sola, in cima all'ultimo uso
  function ricorda(d) {
    var k = chiave(d);
    var prima = recenti.filter(function (r) { return chiave(r) === k; })[0];
    recenti = recenti.filter(function (r) { return chiave(r) !== k; });
    // se esisteva già, tengo la scrittura salvata (maiuscole) e aggiorno prezzo e unità
    recenti.unshift({
      prodotto: prima ? prima.prodotto : C.maiuscola(d.prodotto),
      categoria: prima ? prima.categoria : C.maiuscola(d.categoria || ''),
      provenienza: prima ? prima.provenienza : C.maiuscola(d.provenienza),
      prezzo: d.prezzo, unita: d.unita
    });
    if (recenti.length > MAX_RECENTI) recenti.length = MAX_RECENTI;
    store.set('recenti', recenti);
    renderRecenti();
    aggiornaSuggerimenti();
  }

  // i precedenti come cartellini veri, più piccoli, a destra dell'attuale
  function renderRecenti() {
    var car = $('carosello');
    car.querySelectorAll('.slide.recente').forEach(function (n) { n.remove(); });
    $('carosello-hint').hidden = recenti.length === 0;
    var w = Math.round(larghezzaAttuale() * 0.8);
    recenti.forEach(function (r) {
      var slide = document.createElement('div');
      slide.className = 'slide recente';
      var mini = document.createElement('div');
      mini.className = 'mini';
      var scala = document.createElement('div');
      scala.className = 'scala';
      mini.appendChild(scala);
      slide.appendChild(mini);
      car.appendChild(slide);

      var card = creaCard(r);
      scala.appendChild(card);
      adattaCard(card);
      var s = w / card.offsetWidth;
      scala.style.transform = 'scale(' + s + ')';
      mini.style.width = w + 'px';
      mini.style.height = Math.round(card.offsetHeight * s) + 'px';

      var usa = document.createElement('button');
      usa.type = 'button';
      usa.className = 'usa';
      usa.setAttribute('aria-label', 'Riusa ' + r.prodotto);
      usa.onclick = function () { usaRecente(r); };
      var togli = document.createElement('button');
      togli.type = 'button';
      togli.className = 'togli';
      togli.textContent = '×';
      togli.setAttribute('aria-label', 'Togli ' + r.prodotto + ' dai recenti');
      togli.onclick = function (e) {
        e.stopPropagation();
        var k = chiave(r);
        recenti = recenti.filter(function (x) { return chiave(x) !== k; });
        store.set('recenti', recenti);
        renderRecenti();
        aggiornaSuggerimenti();
      };
      slide.appendChild(usa);
      slide.appendChild(togli);
    });
  }

  // riempie i campi con un cartellino recente: di solito resta da cambiare solo il prezzo
  function usaRecente(r) {
    campi.prodotto.value = r.prodotto;
    campi.categoria.value = r.categoria || '';
    campi.provenienza.value = r.provenienza;
    campi.prezzo.value = r.prezzo;
    campi.unita.value = r.unita || 'kg';
    document.querySelectorAll('.field').forEach(function (f) { f.classList.remove('missing'); });
    var fPrezzo = campi.prezzo.closest('.field');
    fPrezzo.classList.add('evidenzia');
    setTimeout(function () { fPrezzo.classList.remove('evidenzia'); }, 2500);
    aggiornaAnteprima();
    stato('Controlla il prezzo e premi ' + (mode === 'a4' ? 'Aggiungi al foglio' : 'Stampa'));
    // torna sul cartellino attuale, che ora è quello scelto
    $('carosello').scrollTo({ left: 0, behavior: 'smooth' });
  }


  // ---------- Suggerimenti mentre scrivi ----------
  var PROVENIENZE_BASE = [
    'Italia', 'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia Romagna', 'Friuli Venezia Giulia', 'Lazio',
    'Liguria', 'Lombardia', 'Marche', 'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
    'Trentino', 'Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto',
    'Spagna', 'Francia', 'Grecia', 'Portogallo', 'Paesi Bassi', 'Belgio', 'Germania', 'Polonia', 'Turchia',
    'Marocco', 'Egitto', 'Tunisia', 'Israele', 'Sudafrica', 'Costa Rica', 'Ecuador', 'Colombia', 'Perù', 'Cile',
    'Argentina', 'Brasile', 'Messico', 'Stati Uniti', 'Nuova Zelanda', "Costa d'Avorio", 'Camerun', 'Cina'
  ];

  // valori unici senza distinguere maiuscole, i più recenti per primi
  function unici(valori) {
    var visti = {}, out = [];
    valori.forEach(function (v) {
      v = (v || '').trim();
      var k = v.toLowerCase();
      if (v && !visti[k]) { visti[k] = true; out.push(v); }
    });
    return out;
  }

  function riempi(id, valori) {
    var dl = $(id);
    dl.innerHTML = '';
    valori.forEach(function (v) { var o = document.createElement('option'); o.value = v; dl.appendChild(o); });
  }

  function aggiornaSuggerimenti() {
    riempi('dl-prodotto', unici(recenti.map(function (r) { return r.prodotto; })));
    riempi('dl-categoria', unici(recenti.map(function (r) { return r.categoria; })));
    riempi('dl-provenienza', unici(recenti.map(function (r) { return r.provenienza; }).concat(PROVENIENZE_BASE)));
  }

  // se un valore dettato coincide (a parte maiuscole/accenti) con uno noto, uso la forma già salvata
  function normalizza(campo, valore) {
    var lista = campo === 'prodotto' ? recenti.map(function (r) { return r.prodotto; })
      : campo === 'categoria' ? recenti.map(function (r) { return r.categoria; })
      : recenti.map(function (r) { return r.provenienza; }).concat(PROVENIENZE_BASE);
    var semplice = function (s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };
    var v = semplice(valore);
    for (var i = 0; i < lista.length; i++) if (lista[i] && semplice(lista[i]) === v) return lista[i];
    return valore;
  }

  // ---------- Stampa ----------
  function stampa(lista) {
    lista.forEach(ricorda);
    var root = $('print-root');
    root.innerHTML = '';
    if (mode === 'a6') {
      lista.forEach(function (d) {
        var sheet = document.createElement('div');
        sheet.className = 'sheet a6';
        sheet.appendChild(creaCard(d));
        root.appendChild(sheet);
      });
    } else {
      var sheet = document.createElement('div');
      sheet.className = 'sheet a4';
      for (var i = 0; i < MAX_FOGLIO; i++) {
        var cell = document.createElement('div');
        cell.className = 'cell';
        if (lista[i]) cell.appendChild(creaCard(lista[i]));
        sheet.appendChild(cell);
      }
      root.appendChild(sheet);
    }
    root.querySelectorAll('.card').forEach(adattaCard);
    // un frame per applicare gli stili, poi la finestra di stampa di Android
    requestAnimationFrame(function () { setTimeout(function () { window.print(); }, 50); });
  }

  $('btn-print').onclick = function () {
    var d = datiCorrenti();
    if (mode === 'a6') {
      if (!completo(d)) return segnalaMancanti(d);
      stampa([d]);
    } else {
      if (completo(d) && coda.length < MAX_FOGLIO) { coda.push(d); salvaCoda(); pulisciCampi(); }
      if (coda.length) stampa(coda.slice());
    }
  };

  $('btn-add').onclick = function () {
    var d = datiCorrenti();
    if (!completo(d)) return segnalaMancanti(d);
    if (coda.length >= MAX_FOGLIO) return;
    coda.push(d);
    salvaCoda();
    pulisciCampi();
    stato(coda.length === MAX_FOGLIO ? 'Foglio completo: premi Stampa' : 'Aggiunto. Detta il prossimo');
  };

  $('queue-clear').onclick = function () { coda = []; salvaCoda(); };
  $('btn-new').onclick = function () { pulisciCampi(); stato('Tocca e detta il cartellino'); $('transcript').textContent = ''; };

  function pulisciCampi() {
    campi.prodotto.value = '';
    campi.categoria.value = '';
    campi.provenienza.value = '';
    campi.prezzo.value = '';
    document.querySelectorAll('.field').forEach(function (f) { f.classList.remove('missing'); });
    aggiornaAnteprima();
  }

  function segnalaMancanti(d) {
    ['prodotto', 'provenienza', 'prezzo'].forEach(function (k) {
      campi[k].closest('.field').classList.toggle('missing', !d[k]);
    });
    stato('Mancano dei campi: completali a voce o a mano', true);
  }

  // ---------- Riconoscimento vocale ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var attivo = null; // { rec, bottone }

  function stato(testo, errore) {
    var el = $('status');
    el.textContent = testo;
    el.classList.toggle('error', !!errore);
  }

  var ERRORI = {
    'not-allowed': 'Permesso microfono negato: abilitalo nelle impostazioni del sito',
    'service-not-allowed': 'Riconoscimento vocale non disponibile',
    'no-speech': 'Non ho sentito nulla, riprova',
    'audio-capture': 'Microfono non trovato',
    'network': 'Serve una connessione internet per il riconoscimento vocale'
  };

  function ascolta(bottone, onFinale) {
    if (!SR) { stato('Questo browser non supporta la dettatura: usa Chrome', true); return; }
    if (attivo) { var stessa = attivo.bottone === bottone; attivo.rec.stop(); if (stessa) return; }

    var rec = new SR();
    rec.lang = 'it-IT';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    var finale = '';
    attivo = { rec: rec, bottone: bottone };
    bottone.classList.add('listening');
    stato('Ti ascolto…');
    $('transcript').textContent = '';

    rec.onresult = function (e) {
      // ricostruisco tutto ad ogni evento: su Android i risultati parziali si ripetono
      var f = '', parziale = '';
      for (var i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) f += e.results[i][0].transcript;
        else parziale += e.results[i][0].transcript;
      }
      finale = f;
      $('transcript').textContent = '«' + (f + parziale).trim() + '»';
    };
    rec.onerror = function (e) {
      if (e.error !== 'aborted') stato(ERRORI[e.error] || ('Errore: ' + e.error), true);
    };
    rec.onend = function () {
      bottone.classList.remove('listening');
      if (attivo && attivo.rec === rec) attivo = null;
      if (finale.trim()) onFinale(finale.trim());
      else if (!$('status').classList.contains('error')) stato('Tocca e detta il cartellino');
    };

    try { rec.start(); } catch (err) { bottone.classList.remove('listening'); attivo = null; stato('Impossibile avviare il microfono', true); }
  }

  // Microfono grande: frase intera
  $('mic').onclick = function () {
    ascolta(this, function (testo) {
      var r = C.parseFrase(testo);
      ['prodotto', 'provenienza', 'prezzo'].forEach(function (k) {
        if (r[k]) campi[k].value = k === 'prezzo' ? r[k] : normalizza(k, r[k]);
        campi[k].closest('.field').classList.toggle('missing', !r[k]);
      });
      campi.categoria.value = r.categoria ? normalizza('categoria', r.categoria) : '';
      if (r.unita) campi.unita.value = r.unita;
      aggiornaAnteprima();
      if (r.mancanti.length) stato('Non ho capito: ' + r.mancanti.join(', ') + '. Usa i microfoni piccoli', true);
      else stato(mode === 'a4' ? 'Controlla e aggiungi al foglio' : 'Controlla e premi Stampa');
    });
  };

  // Microfoni piccoli: un campo alla volta
  document.querySelectorAll('.mini-mic').forEach(function (b) {
    b.onclick = function () {
      var campo = b.dataset.field;
      ascolta(b, function (testo) {
        if (campo === 'prezzo') {
          var p = C.parsePrezzo(testo);
          if (p.valore !== null) campi.prezzo.value = C.formattaPrezzo(p.valore);
          if (p.unita) campi.unita.value = p.unita;
        } else {
          campi[campo].value = normalizza(campo, C.maiuscola(testo.replace(/[.,;:]+$/, '')));
        }
        if (campo !== 'categoria') campi[campo].closest('.field').classList.toggle('missing', !campi[campo].value);
        aggiornaAnteprima();
        stato('Fatto');
      });
    };
  });

  // ---------- Inserimento a mano ----------
  ['prodotto', 'categoria', 'provenienza', 'prezzo'].forEach(function (k) {
    campi[k].addEventListener('input', function () {
      campi[k].closest('.field').classList.remove('missing');
      aggiornaAnteprima();
    });
  });
  campi.unita.addEventListener('change', aggiornaAnteprima);
  // all'uscita dal campo: maiuscola iniziale e, se il valore è già noto, la sua scrittura salvata
  ['prodotto', 'categoria', 'provenienza'].forEach(function (k) {
    campi[k].addEventListener('blur', function () {
      var v = campi[k].value.trim();
      if (!v) return;
      var n = normalizza(k, C.maiuscola(v));
      if (n !== campi[k].value) { campi[k].value = n; aggiornaAnteprima(); }
    });
  });
  // normalizza il prezzo scritto a mano: "1.8" -> "1,80"
  campi.prezzo.addEventListener('blur', function () {
    var p = C.parsePrezzo(campi.prezzo.value);
    if (p.valore !== null) { campi.prezzo.value = C.formattaPrezzo(p.valore); aggiornaAnteprima(); }
  });

  document.querySelectorAll('.mode button').forEach(function (b) {
    b.onclick = function () { impostaModo(b.dataset.mode); };
  });
  window.addEventListener('resize', function () { aggiornaAnteprima(); renderRecenti(); });

  // sul PC: trascina il carosello col mouse (sul telefono basta il dito)
  (function () {
    var car = $('carosello'), giu = false, x0 = 0, s0 = 0, mosso = false;
    car.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      giu = true; mosso = false; x0 = e.clientX; s0 = car.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!giu) return;
      var dx = e.clientX - x0;
      if (Math.abs(dx) > 5) { mosso = true; car.style.scrollSnapType = 'none'; }
      if (mosso) car.scrollLeft = s0 - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!giu) return;
      giu = false;
      car.style.scrollSnapType = '';
    });
    // dopo un trascinamento non vale come tocco sul cartellino
    car.addEventListener('click', function (e) { if (mosso) { e.stopPropagation(); e.preventDefault(); mosso = false; } }, true);
  })();

  if (!SR) stato('Dettatura non supportata qui: apri la pagina con Chrome', true);

  impostaModo(mode);
  aggiornaAnteprima();
  renderRecenti();
  aggiornaSuggerimenti();

  // ---------- Pulsante "Installa": solo nel browser, mai nell'app installata ----------
  (function () {
    var btn = $('btn-installa'), richiesta = null;
    function installata() {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    }
    // Chrome avvisa la pagina quando l'app si può installare (non succede se è già installata)
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      richiesta = e;
      btn.hidden = installata();
    });
    btn.onclick = async function () {
      if (!richiesta) return;
      richiesta.prompt();
      try { await richiesta.userChoice; } catch (err) { /* finestra chiusa */ }
      richiesta = null;
      btn.hidden = true;
    };
    window.addEventListener('appinstalled', function () { richiesta = null; btn.hidden = true; });
  })();

  // ---------- App installabile (PWA) ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  // per i test automatici
  window.__cartellini = { stampa: stampa, impostaModo: impostaModo, campi: campi, aggiornaAnteprima: aggiornaAnteprima };
})();
