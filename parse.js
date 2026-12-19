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

  // ---------- Ordini (testo libero da WhatsApp o dettato) ----------
  var NUM_PAROLE = 'mezzo|mezza|un|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|quindici|venti|trenta';
  var UNITA_ORDINE = 'kg|kilo|kili|chilo|chili|chilogrammi|chilogrammo|g|gr|grammi|grammo|hg|etto|etti|pz|pezzo|pezzi|cespo|cespi|mazzo|mazzi|mazzetto|mazzetti|cassa|casse|cassetta|cassette|confezione|confezioni|conf|vaschetta|vaschette|retina|retine|busta|buste|sacchetto|sacchetti|pacco|pacchi|cesto|cesti|casco|caschi|testa|teste|l|lt|litro|litri|bottiglia|bottiglie|barattolo|barattoli|dozzina|dozzine';
  var UNITA_NORMALI = { kilo: 'kg', kili: 'kg', chilo: 'kg', chili: 'kg', chilogrammi: 'kg', chilogrammo: 'kg', gr: 'g', grammi: 'g', grammo: 'g', lt: 'l', litro: 'l', litri: 'l', pezzo: 'pz', pezzi: 'pz' };
  // quantità: numero (anche 1,5 / 1/2 / ½ / a parole) + unità facoltativa, oppure solo l'unità con "un/una" davanti
  var Q_SRC = '(?:(?:\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|½|' + NUM_PAROLE + ')\\s*(?:(?:' + UNITA_ORDINE + ')\\.?(?![\\w\u00C0-\u00FF]))?(?:\\s*e\\s*mezz[oa])?)';
  var RE_Q_INIZIO = new RegExp('^' + Q_SRC + '(?![\\w\u00C0-\u00FF])', 'i');
  var RE_Q_FINE = new RegExp('(?:^|\\s)' + Q_SRC + '$', 'i');
  var RE_Q_OVUNQUE = new RegExp('(^|\\s)(' + Q_SRC + ')(?![\\w\u00C0-\u00FF])', 'gi');

  var RE_CHIACCHIERE = /\b(?:buon\w*|salve|ciao|vorrei|volevo|vorremmo|mi\s+serv\w*|ci\s+serv\w*|per\s+favore|grazie|potete|potresti|prendo|prenderei|ordino|ordine|avrei\s+bisogno)\b/i;
  var RE_SALUTO = /^(?:buon\w*|salve|ciao|grazie(?:\s+mille)?|a\s+dopo|saluti|per\s+favore|ok|okay|perfetto)[\s!.]*$/i;

  function pulisciQta(q) {
    q = q.trim().toLowerCase().replace(/\.$/, '');
    q = q.replace(/^(\d+(?:[.,]\d+)?|\d+\/\d+|½)\s*([a-z]+)/, '$1 $2');           // 4kg -> 4 kg
    q = q.replace(/^(mezzo|mezza)\b/, '½').replace(/^1\/2\b/, '½');
    q = q.replace(/\b([a-z]+)\b/g, function (w) { return UNITA_NORMALI[w] || w; });
    q = q.replace(/\s+/g, ' ');
    return q;
  }

  function pulisciProdotto(p) {
    p = p.replace(/^[\s,.;:\-–•*·]+|[\s,.;:\-–•*·]+$/g, '').replace(/^(?:di|d'|de)\s*/i, '').replace(/\s+/g, ' ').trim();
    p = p.replace(/\s+e$/i, '').replace(/^e\s+/i, '');
    p = p.replace(/\s+(?:grazie(?:\s+mille)?|per\s+favore|ciao|saluti|a\s+dopo)[\s!.]*$/i, '');   // "3 limoni grazie"
    return maiuscola(p);
  }

  // divide una riga in voci usando le quantità come punti di separazione
  function vociDaRiga(riga) {
    riga = riga.trim();
    if (!riga) return [];
    var posizioni = [], m;
    RE_Q_OVUNQUE.lastIndex = 0;
    while ((m = RE_Q_OVUNQUE.exec(riga)) !== null) {
      var inizio = m.index + m[1].length;
      posizioni.push({ inizio: inizio, fine: inizio + m[2].length });
    }
    // scarto i "numeri" che fanno parte del nome (es. "un" articolo a metà frase senza unità) solo se non servono
    var qInizio = RE_Q_INIZIO.test(riga);
    var qFine = RE_Q_FINE.test(riga);
    var voci = [];
    if (posizioni.length && qInizio) {
      // quantità prima del prodotto: "4kg mele 3kg pere"
      for (var i = 0; i < posizioni.length; i++) {
        var fine = i + 1 < posizioni.length ? posizioni[i + 1].inizio : riga.length;
        var qta = riga.slice(posizioni[i].inizio, posizioni[i].fine);
        var prod = riga.slice(posizioni[i].fine, fine);
        if (!pulisciProdotto(prod) && voci.length) { voci[voci.length - 1].qta += ' ' + pulisciQta(qta); continue; }
        voci.push({ qta: pulisciQta(qta), prodotto: pulisciProdotto(prod) });
      }
    } else if (posizioni.length && qFine) {
      // quantità dopo il prodotto: "mele 4kg pere 3kg"
      var da = 0;
      for (var j = 0; j < posizioni.length; j++) {
        var p = riga.slice(da, posizioni[j].inizio);
        voci.push({ qta: pulisciQta(riga.slice(posizioni[j].inizio, posizioni[j].fine)), prodotto: pulisciProdotto(p) });
        da = posizioni[j].fine;
      }
    } else if (posizioni.length) {
      // testo prima della prima quantità ("Buongiorno vorrei 2 kg di patate"):
      // se sono chiacchiere lo scarto, altrimenti diventa una voce senza quantità
      var prima = riga.slice(0, posizioni[0].inizio);
      if (!RE_CHIACCHIERE.test(prima) && pulisciProdotto(prima)) voci.push({ qta: '', prodotto: pulisciProdotto(prima) });
      return voci.concat(vociDaRiga(riga.slice(posizioni[0].inizio)));
    } else {
      voci.push({ qta: '', prodotto: pulisciProdotto(riga) });
    }
    return voci.filter(function (v) { return v.prodotto || v.qta; });
  }

  /*
   * Testo libero di un ordine -> [{ qta, prodotto }]
   * Separatori: a capo, virgole, punto e virgola, elenchi puntati, " e " prima di una quantità,
   * e soprattutto le quantità stesse.
   */
  function parseOrdine(testo) {
    var t = String(testo || '').replace(/\r/g, '');
    t = t.replace(/[•·*]\s*/g, '\n').replace(/^\s*[-–]\s+/gm, '\n');
    t = t.replace(/;+/g, '\n').replace(/(?<!\d),|,(?!\d)/g, '\n');   // la virgola di "1,5" resta
    t = t.replace(/\s+-\s+/g, '\n');
    var righe = t.split('\n').filter(function (r) { return !RE_SALUTO.test(r.trim()); });
    var voci = [];
    righe.forEach(function (r) { voci = voci.concat(vociDaRiga(r)); });
    return voci;
  }

  var api = { parseOrdine: parseOrdine, parseFrase: parseFrase, parsePrezzo: parsePrezzo, formattaPrezzo: formattaPrezzo, parolaInNumero: parolaInNumero, maiuscola: maiuscola };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cartellini = api;
})(this);
