(function () {
  'use strict';

  var C = window.Cartellini;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Stato (bozza salvata sul telefono) ----------
  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('cartellini.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('cartellini.' + k, JSON.stringify(v)); } catch (e) { /* storage non disponibile */ } }
  };
  var bozza = store.get('ordine', { cliente: '', note: '', testo: '', voci: [] });
  var voci = bozza.voci || [];

  var campi = { cliente: $('o-cliente'), note: $('o-note'), testo: $('o-testo') };
  campi.cliente.value = bozza.cliente || '';
  campi.note.value = bozza.note || '';
  campi.testo.value = bozza.testo || '';

  function salva() {
    store.set('ordine', { cliente: campi.cliente.value, note: campi.note.value, testo: campi.testo.value, voci: voci });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function stato(testo, errore) {
    var el = $('o-status');
    el.textContent = testo || '';
    el.classList.toggle('error', !!errore);
  }

  // ---------- Lista modificabile ----------
  function creaListaDalTesto() {
    voci = C.parseOrdine(campi.testo.value);
    renderVoci();
    aggiorna();
    stato(voci.length ? 'Lista creata: ' + voci.length + (voci.length === 1 ? ' voce' : ' voci') + '. Controlla e premi Stampa' : 'Non ho trovato voci nel testo', !voci.length);
  }

  function renderVoci() {
    var ul = $('o-voci');
    ul.innerHTML = '';
    $('o-voci-box').hidden = voci.length === 0 && !campi.testo.value.trim();
    voci.forEach(function (v, i) {
      var li = document.createElement('li');
      li.innerHTML =
        '<input class="qta" aria-label="Quantità" placeholder="qtà" value="' + esc(v.qta) + '">' +
        '<input class="prod" aria-label="Prodotto" placeholder="prodotto" value="' + esc(v.prodotto) + '">' +
        '<button type="button" class="togli" aria-label="Togli riga">×</button>';
      li.querySelector('.qta').oninput = function () { voci[i].qta = this.value; aggiorna(); };
      li.querySelector('.prod').oninput = function () { voci[i].prodotto = this.value; aggiorna(); };
      li.querySelector('.togli').onclick = function () { voci.splice(i, 1); renderVoci(); aggiorna(); };
      ul.appendChild(li);
    });
  }

  $('o-aggiungi').onclick = function () {
    voci.push({ qta: '', prodotto: '' });
    renderVoci();
    aggiorna();
    var ultimi = $('o-voci').querySelectorAll('.qta');
    if (ultimi.length) ultimi[ultimi.length - 1].focus();
  };
  $('o-lista').onclick = creaListaDalTesto;

  // ---------- Pagine A6 (anteprima e stampa) ----------
  function dataOra() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function nuovaPagina(root, cliente, note, continua) {
    var sheet = document.createElement('div');
    sheet.className = 'sheet a6';
    sheet.innerHTML =
      '<div class="pagina-ordine">' +
        '<div class="po-testa">' +
          '<span class="po-label">' + (continua ? 'Ordine (segue)' : 'Ordine') + '</span>' +
          '<span class="po-data">' + esc(dataOra()) + '</span>' +
        '</div>' +
        '<div class="po-cliente">' + esc(cliente || '—') + '</div>' +
        (note && !continua ? '<div class="po-note">' + esc(note) + '</div>' : '') +
        '<ul class="po-lista"></ul>' +
        '<div class="po-piede"></div>' +
      '</div>';
    root.appendChild(sheet);
    return sheet;
  }

  function costruisciPagine() {
    var root = $('print-root');
    root.innerHTML = '';
    var cliente = campi.cliente.value.trim(), note = campi.note.value.trim();
    var valide = voci.filter(function (v) { return (v.prodotto || '').trim() || (v.qta || '').trim(); });
    var sheet = nuovaPagina(root, cliente, note, false);
    var pagine = [sheet];
    valide.forEach(function (v) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="po-box"></span><span class="po-qta">' + esc((v.qta || '').trim()) + '</span><span class="po-prod">' + esc((v.prodotto || '').trim()) + '</span>';
      var pag = sheet.querySelector('.pagina-ordine');
      sheet.querySelector('.po-lista').appendChild(li);
      // la riga non entra: va su una nuova pagina
      var lista = sheet.querySelector('.po-lista');
      var trabocca = lista.scrollHeight > lista.clientHeight + 1 || pag.scrollHeight > pag.clientHeight + 1;
      if (trabocca && lista.children.length > 1) {
        li.remove();
        sheet = nuovaPagina(root, cliente, note, true);
        pagine.push(sheet);
        sheet.querySelector('.po-lista').appendChild(li);
      }
    });
    if (pagine.length > 1) {
      pagine.forEach(function (s, i) { s.querySelector('.po-piede').textContent = 'Pagina ' + (i + 1) + ' di ' + pagine.length; });
    }
    return { pagine: pagine, voci: valide.length };
  }

  function aggiorna() {
    salva();
    var r = costruisciPagine();
    var box = $('o-anteprima');
    box.innerHTML = '';
    var larghezza = Math.min(box.clientWidth || 300, 300);
    r.pagine.forEach(function (s) {
      var pagina = s.querySelector('.pagina-ordine');
      var wrap = document.createElement('div');
      wrap.className = 'po-anteprima';
      var scala = document.createElement('div');
      scala.className = 'po-scala';
      scala.appendChild(pagina.cloneNode(true));
      wrap.appendChild(scala);
      box.appendChild(wrap);
      var k = larghezza / pagina.offsetWidth;
      scala.style.transform = 'scale(' + k + ')';
      wrap.style.width = larghezza + 'px';
      wrap.style.height = Math.round(pagina.offsetHeight * k) + 'px';
    });
    $('o-stampa').disabled = r.voci === 0;
    $('o-stampa').textContent = r.pagine.length > 1 ? 'Stampa (' + r.pagine.length + ' fogli)' : 'Stampa';
  }

  $('o-stampa').onclick = function () {
    var r = costruisciPagine();   // ricostruisce con l'ora attuale
    if (!r.voci) return;
    requestAnimationFrame(function () { setTimeout(function () { window.print(); }, 50); });
  };

  $('o-nuovo').onclick = function () {
    campi.cliente.value = ''; campi.note.value = ''; campi.testo.value = '';
    voci = [];
    renderVoci(); aggiorna(); stato('');
  };

  campi.cliente.addEventListener('input', aggiorna);
  campi.note.addEventListener('input', aggiorna);
  campi.testo.addEventListener('input', salva);
  // incollando il messaggio la lista si crea da sola
  campi.testo.addEventListener('paste', function () { setTimeout(creaListaDalTesto, 0); });
  window.addEventListener('resize', aggiorna);

  // ---------- Dettatura ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var attivo = null;
  var ERRORI = {
    'not-allowed': 'Permesso microfono negato: abilitalo nelle impostazioni del sito',
    'no-speech': 'Non ho sentito nulla, riprova',
    'audio-capture': 'Microfono non trovato',
    'network': 'Serve una connessione internet per la dettatura'
  };

  function ascolta(bottone, onFinale) {
    if (!SR) { stato('Dettatura non supportata qui: usa Chrome', true); return; }
    if (attivo) { var stessa = attivo.bottone === bottone; attivo.rec.stop(); if (stessa) return; }
    var rec = new SR();
    rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    var finale = '';
    attivo = { rec: rec, bottone: bottone };
    bottone.classList.add('listening');
    stato('Ti ascolto…');
    rec.onresult = function (e) {
      var f = '', parz = '';
      for (var i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) f += e.results[i][0].transcript; else parz += e.results[i][0].transcript;
      }
      finale = f;
      stato('«' + (f + parz).trim() + '»');
    };
    rec.onerror = function (e) { if (e.error !== 'aborted') stato(ERRORI[e.error] || ('Errore: ' + e.error), true); };
    rec.onend = function () {
      bottone.classList.remove('listening');
      if (attivo && attivo.rec === rec) attivo = null;
      if (finale.trim()) onFinale(finale.trim());
    };
    try { rec.start(); } catch (err) { bottone.classList.remove('listening'); attivo = null; stato('Impossibile avviare il microfono', true); }
  }

  document.querySelectorAll('.mini-mic').forEach(function (b) {
    b.onclick = function () {
      var campo = b.dataset.campo;
      ascolta(b, function (t) {
        campi[campo].value = C.maiuscola(t.replace(/[.,;:]+$/, ''));
        aggiorna(); stato('');
      });
    };
  });

  // la dettatura si aggiunge al testo: si può dettare a pezzi
  $('o-detta').onclick = function () {
    ascolta(this, function (t) {
      campi.testo.value = (campi.testo.value.trim() ? campi.testo.value.trim() + '\n' : '') + t;
      creaListaDalTesto();
    });
  };

  // ---------- Condivisione da WhatsApp (share target) ----------
  (function () {
    var q = new URLSearchParams(location.search);
    var testo = [q.get('titolo'), q.get('testo'), q.get('link')].filter(Boolean).join('\n').trim();
    if (!testo) return;
    campi.testo.value = testo;
    voci = [];
    history.replaceState(null, '', location.pathname);   // via i parametri: un ricarica non lo reimporta
    creaListaDalTesto();
    stato('Ordine ricevuto. Scrivi il nome del cliente, controlla la lista e premi Stampa');
    campi.cliente.focus();
  })();

  renderVoci();
  aggiorna();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
