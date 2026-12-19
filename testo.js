(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var store = {
    get: function (k, def) { try { var v = localStorage.getItem('cartellini.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('cartellini.' + k, JSON.stringify(v)); } catch (e) { /* storage non disponibile */ } }
  };

  // fogli orizzontali (mm)
  var FORMATI = { a6: { w: 148, h: 105, nome: 'A6' }, a4: { w: 297, h: 210, nome: 'A4' } };
  var bozza = store.get('testo', { testo: '', formato: 'a6', maiuscolo: false });
  var formato = FORMATI[bozza.formato] ? bozza.formato : 'a6';
  var maiuscolo = !!bozza.maiuscolo;
  var area = $('t-testo');
  area.value = bozza.testo || '';

  function salva() { store.set('testo', { testo: area.value, formato: formato, maiuscolo: maiuscolo }); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function stato(t, errore) {
    var el = $('t-status');
    el.textContent = t || '';
    el.classList.toggle('error', !!errore);
  }

  function testoPulito() {
    var t = area.value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '');
    // numeri e unità restano sulla stessa riga: "2 kg", "10 €", "€ 10"
    t = t.replace(/(\d)[ \t]+(?=(?:kg|g|hg|pz|%|€)(?![\wÀ-ÿ]))/gi, '$1\u00A0').replace(/€[ \t]+(?=\d)/g, '€\u00A0');
    return maiuscolo ? t.toLocaleUpperCase('it-IT') : t;
  }

  /*
   * Crea il foglio orizzontale e cerca (ricerca binaria) il carattere più grande
   * per cui il testo entra tutto: né righe fuori dal foglio, né parole più larghe del foglio.
   */
  function costruisciFoglio() {
    var f = FORMATI[formato];
    var root = $('print-root');
    root.innerHTML = '';
    var sheet = document.createElement('div');
    sheet.className = 'sheet foglio-testo';
    sheet.style.width = f.w + 'mm';
    sheet.style.height = (f.h - 0.5) + 'mm';
    sheet.innerHTML = '<div class="ft-area"><div class="ft-testo"></div></div>';
    root.appendChild(sheet);

    var box = sheet.querySelector('.ft-area');
    var el = sheet.querySelector('.ft-testo');
    var t = testoPulito();
    el.innerHTML = esc(t);
    if (!t) return { sheet: sheet, size: 0 };

    // misuro con il testo allineato a sinistra: se centrato, una parola troppo lunga
    // uscirebbe anche a sinistra e scrollWidth non se ne accorgerebbe
    el.style.textAlign = 'left';
    // spazio utile = riquadro meno i margini interni
    var cs = getComputedStyle(box);
    var maxW = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var maxH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var entra = function (px) {
      el.style.fontSize = px + 'px';
      return el.scrollWidth <= maxW + 0.5 && el.offsetHeight <= maxH + 0.5;
    };
    var lo = 4, hi = Math.max(maxH * 1.2, 8);
    if (!entra(lo)) { el.style.textAlign = ''; return { sheet: sheet, size: lo, troppo: true }; }
    for (var i = 0; i < 30 && hi - lo > 0.25; i++) {
      var mid = (lo + hi) / 2;
      if (entra(mid)) lo = mid; else hi = mid;
    }
    entra(lo);
    el.style.textAlign = '';
    return { sheet: sheet, size: lo };
  }

  function aggiorna() {
    salva();
    var r = costruisciFoglio();
    var box = $('t-anteprima');
    box.innerHTML = '';
    var f = FORMATI[formato];
    var larghezza = Math.min(box.clientWidth || 340, 360);
    var foglio = r.sheet;
    var wrap = document.createElement('div');
    wrap.className = 'po-anteprima';
    var scala = document.createElement('div');
    scala.className = 'po-scala';
    scala.appendChild(foglio.cloneNode(true));
    wrap.appendChild(scala);
    box.appendChild(wrap);
    var k = larghezza / foglio.offsetWidth;
    scala.style.transform = 'scale(' + k + ')';
    wrap.style.width = larghezza + 'px';
    wrap.style.height = Math.round(foglio.offsetHeight * k) + 'px';

    $('t-stampa').disabled = !r.size;
    if (!r.size) stato('');
    else if (r.troppo) stato('Il testo è molto lungo: anche al minimo non entra tutto in un foglio', true);
    else stato('Carattere: ' + Math.round(r.size / 3.78 * 2.835) + ' pt');   // px -> mm -> punti tipografici
  }

  function impostaFormato(fm) {
    formato = fm;
    document.querySelectorAll('[data-formato]').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.formato === fm)); });
    var f = FORMATI[fm];
    $('page-size').textContent = '@page { size: ' + f.w + 'mm ' + f.h + 'mm; margin: 0; }';
    $('t-tip').textContent = f.nome;
    aggiorna();
  }

  document.querySelectorAll('[data-formato]').forEach(function (b) {
    b.onclick = function () { impostaFormato(b.dataset.formato); };
  });

  function impostaMaiuscolo(v) {
    maiuscolo = v;
    $('t-maiuscolo').setAttribute('aria-pressed', String(v));
    $('t-maiuscolo').classList.toggle('attivo', v);
  }
  $('t-maiuscolo').onclick = function () { impostaMaiuscolo(!maiuscolo); aggiorna(); };

  area.addEventListener('input', aggiorna);
  window.addEventListener('resize', aggiorna);

  $('t-stampa').onclick = function () {
    var r = costruisciFoglio();
    if (!r.size) return;
    requestAnimationFrame(function () { setTimeout(function () { window.print(); }, 50); });
  };
  $('t-nuovo').onclick = function () { area.value = ''; aggiorna(); area.focus(); };

  // ---------- Dettatura (si aggiunge al testo, a capo) ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  $('t-detta').onclick = function () {
    var b = this;
    if (!SR) { stato('Dettatura non supportata qui: usa Chrome', true); return; }
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = false;
    var finale = '';
    b.classList.add('listening');
    stato('Ti ascolto…');
    rec.onresult = function (e) {
      var f = '', p = '';
      for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) f += e.results[i][0].transcript; else p += e.results[i][0].transcript; }
      finale = f;
      stato('«' + (f + p).trim() + '»');
    };
    rec.onerror = function (e) { if (e.error !== 'aborted') stato(e.error === 'not-allowed' ? 'Permesso microfono negato' : 'Errore: ' + e.error, true); };
    rec.onend = function () {
      b.classList.remove('listening');
      rec = null;
      if (finale.trim()) {
        var t = window.Cartellini ? window.Cartellini.maiuscola(finale.trim()) : finale.trim();
        area.value = (area.value.trim() ? area.value.replace(/\s+$/, '') + '\n' : '') + t;
        aggiorna();
      }
    };
    try { rec.start(); } catch (err) { b.classList.remove('listening'); rec = null; }
  };

  impostaMaiuscolo(maiuscolo);
  impostaFormato(formato);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
