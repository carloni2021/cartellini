/*
 * Riconosce prodotto, provenienza e prezzo da una frase dettata.
 * Esempio: "Arance provenienza Sicilia prezzo uno e ottanta al chilo"
 * Funziona sia nel browser (window.Cartellini) sia in Node (per i test).
 */
(function (root) {
  'use strict';

  var UNITA = { zero: 0, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9 };
  var DIECINE_SPECIALI = { dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18, diciannove: 19 };
  var DECINE = { venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90 };

  // Unità di vendita riconosciute a voce -> codice interno
  var UNITA_VENDITA = [
    { code: 'kg', re: /\b(?:al|il|a|per)\s+(?:chilo|kilo|kg|chilogrammo|kilogrammo)\b|\/\s*kg\b|\bal\s*kg\b/ },
    { code: 'pz', re: /\b(?:al|a|per)\s+(?:pezzo|pz)\b|\bcadauno\b|\bcad\b|\bciascuno\b|\bl'?\s?uno\b|\bl'?\s?una\b/ },
    { code: 'mazzo', re: /\b(?:al|a|per)\s+(?:mazzo|mazzetto)\b/ },
    { code: 'conf', re: /\b(?:alla|a|per)\s+(?:confezione|cassetta|vaschetta|retina|busta)\b/ }
  ];

  function normalizza(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '') // via gli accenti: tré -> tre
      .toLowerCase()
      .replace(/€/g, ' euro ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // "ottanta" -> 80, "trentacinque" -> 35, "ventuno" -> 21, "12" -> 12
  function parolaInNumero(w) {
    if (/^\d+$/.test(w)) return parseInt(w, 10);
    if (Object.prototype.hasOwnProperty.call(UNITA, w)) return UNITA[w];
    if (Object.prototype.hasOwnProperty.call(DIECINE_SPECIALI, w)) return DIECINE_SPECIALI[w];
    if (w === 'cento') return 100;
    for (var t in DECINE) {
      if (w === t) return DECINE[t];
      var radice = t.slice(0, -1); // vent, trent, quarant...
      if (w.indexOf(radice) === 0) {
        var resto = w.slice(radice.length);
        if (Object.prototype.hasOwnProperty.call(UNITA, resto) && resto !== 'un' && resto !== 'una') return DECINE[t] + UNITA[resto]; // ventuno, ventotto
        var dopo = resto.slice(1);
        if (resto[0] === t.slice(-1) && Object.prototype.hasOwnProperty.call(UNITA, dopo)) return DECINE[t] + UNITA[dopo]; // venticinque
      }
    }
    return null;
  }

  function trovaUnita(s) {
    for (var i = 0; i < UNITA_VENDITA.length; i++) {
      var m = s.match(UNITA_VENDITA[i].re);
      if (m) return { code: UNITA_VENDITA[i].code, match: m[0] };
    }
    return null;
  }

  /*
   * Interpreta un prezzo detto a voce.
   * Restituisce { valore: Number|null, unita: 'kg'|'pz'|'mazzo'|'conf'|null }
   */
  function parsePrezzo(testo) {
    var s = normalizza(testo);
    var u = trovaUnita(s);
    if (u) s = s.replace(u.match, ' ');
    var risultato = { valore: null, unita: u ? u.code : null };

    // 1) cifre con decimali: "1,80" "1.80" "1,8"
    var m = s.match(/(\d+)\s*[,.]\s*(\d{1,2})\b/);
    if (m) {
      var dec = m[2].length === 1 ? m[2] + '0' : m[2];
      risultato.valore = parseInt(m[1], 10) + parseInt(dec, 10) / 100;
      return risultato;
    }

    // 2) a parole o cifre separate: "uno e ottanta", "2 euro e 50", "1 virgola 8", "80 centesimi"
    var tok = s.replace(/[^a-z0-9' ]/g, ' ').split(' ').filter(Boolean);
    for (var i = 0; i < tok.length; i++) {
      var a = parolaInNumero(tok[i]);
      if (a === null) continue;

      var j = i + 1;
      if (tok[j] === 'centesimi' || tok[j] === 'cent') { risultato.valore = a / 100; return risultato; }
      if (tok[j] === 'euro') j++;

      if (tok[j] === 'virgola' && j + 1 < tok.length) {
        var cifre = tok[j + 1];
        var bv = /^\d+$/.test(cifre) ? cifre : String(parolaInNumero(cifre));
        if (bv !== 'null') {
          var d = bv.length === 1 ? bv + '0' : bv.slice(0, 2);
          risultato.valore = a + parseInt(d, 10) / 100;
          return risultato;
        }
      }
      if (tok[j] === 'e' && j + 1 < tok.length) {
        var b = parolaInNumero(tok[j + 1]);
        if (b !== null && b < 100) { risultato.valore = a + b / 100; return risultato; }
      }
      risultato.valore = a;
      return risultato;
    }
    return risultato;
  }

  function formattaPrezzo(v) {
    if (v === null || v === undefined || isNaN(v)) return '';
    return v.toFixed(2).replace('.', ',');
  }

  function maiuscola(s) {
    s = String(s || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function pulisci(s) {
    return String(s || '').replace(/^[\s,.;:\-]+|[\s,.;:\-]+$/g, '').replace(/\s+/g, ' ');
  }

  var RE_PRODOTTO = /\bprodotto\b/i;
  var RE_CATEGORIA = /\b(?:categoria|variet[aà])(?=\s|$)/i;
  var RE_PROVENIENZA = /\b(?:provenienza|origine|provenienti\s+da|proveniente\s+da)\b/i;
  // niente "costa": confonderebbe "Costa Rica" / "Costa d'Avorio"
  var RE_PREZZO = /\b(?:prezzo|costo|costano)\b/i;
  var PAROLE_NUMERO = /\b(?:\d+|zero|un|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette|diciotto|diciannove|venti\w*|vent\w+|trent\w+|quarant\w+|cinquant\w+|sessant\w+|settant\w+|ottant\w+|novant\w+)\b|€/i;

  /*
   * Divide la frase in prodotto / provenienza / prezzo usando le parole chiave.
   * Se manca la parola "prezzo", il prezzo inizia al primo numero dopo la provenienza.
   */
  function parseFrase(testo) {
    var frase = String(testo || '').replace(/\s+/g, ' ').trim();
    var out = { prodotto: '', categoria: '', provenienza: '', prezzo: '', unita: null, mancanti: [] };
    if (!frase) { out.mancanti = ['prodotto', 'provenienza', 'prezzo']; return out; }

    var marcatori = [];
    function segna(campo, re) {
      var m = re.exec(frase);
      if (m) marcatori.push({ campo: campo, inizio: m.index, fine: m.index + m[0].length });
    }
    segna('prodotto', RE_PRODOTTO);
    segna('categoria', RE_CATEGORIA);
    segna('provenienza', RE_PROVENIENZA);
    segna('prezzo', RE_PREZZO);

    // Nessuna parola "prezzo": cerco il primo numero dopo l'ultima parola chiave (o dall'inizio)
    if (!marcatori.some(function (k) { return k.campo === 'prezzo'; })) {
      var ultimo = marcatori.reduce(function (a, k) { return !a || k.fine > a.fine ? k : a; }, null);
      var da = ultimo ? ultimo.fine : 0;
      var coda = frase.slice(da);
      // salta la prima parola dopo la parola chiave (paese o categoria non sono mai un numero)
      var primaParola = ultimo ? (coda.match(/^\s*\S+/) || [''])[0].length : 0;
      var m = PAROLE_NUMERO.exec(coda.slice(primaParola));
      if (m) {
        var pos = da + primaParola + m.index;
        marcatori.push({ campo: 'prezzo', inizio: pos, fine: pos });
      }
    }

    marcatori.sort(function (x, y) { return x.inizio - y.inizio; });

    var testa = marcatori.length ? frase.slice(0, marcatori[0].inizio) : frase;
    if (pulisci(testa) && !marcatori.some(function (k) { return k.campo === 'prodotto'; })) {
      out.prodotto = pulisci(testa);
    }
    for (var i = 0; i < marcatori.length; i++) {
      var fine = i + 1 < marcatori.length ? marcatori[i + 1].inizio : frase.length;
      var pezzo = pulisci(frase.slice(marcatori[i].fine, fine));
      if (marcatori[i].campo === 'provenienza' || marcatori[i].campo === 'categoria') {
        pezzo = pezzo.replace(/^(?:e|da|dal|dallo|dalla|dalle|dai|dagli|di|del|dello|della|delle|dei|degli)\s+/i, '');
      }
      out[marcatori[i].campo] = pezzo;
    }

    out.prodotto = maiuscola(out.prodotto);
    out.provenienza = maiuscola(out.provenienza);
    out.categoria = maiuscola(out.categoria);

    if (out.prezzo) {
      var p = parsePrezzo(out.prezzo);
      out.unita = p.unita;
      out.prezzo = formattaPrezzo(p.valore);
    }

    ['prodotto', 'provenienza', 'prezzo'].forEach(function (k) { if (!out[k]) out.mancanti.push(k); });
    return out;
  }

  var api = { parseFrase: parseFrase, parsePrezzo: parsePrezzo, formattaPrezzo: formattaPrezzo, parolaInNumero: parolaInNumero, maiuscola: maiuscola };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cartellini = api;
})(this);
