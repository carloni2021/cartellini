# Cartellini

Detti prodotto, provenienza e prezzo e stampi il cartellino in formato A6, oppure 4 cartellini su un foglio A4 da tagliare.

## Pubblicazione

Il sito è fatto solo di file statici, senza build.

- **Vercel:** importa la cartella o il repository, con framework "Other". In alternativa usa `vercel` da terminale dentro questa cartella.
- **HTTPS è obbligatorio:** senza HTTPS Chrome blocca il microfono. Vercel lo fornisce già.

## Uso su Android

1. Apri il sito con **Chrome** e tocca **Installa** in alto (oppure menu ⋮ → **Installa app**). Il pulsante non compare quando l'app è già installata.
2. Al primo utilizzo del microfono, consenti il permesso.
3. Detta una frase così: «Mele **categoria** Envy **provenienza** Trentino **prezzo** tre e cinquanta al chilo».
   - Le parole chiave sono `categoria` (oppure `varietà`, facoltativa), `provenienza` (oppure `origine`) e `prezzo`. Se non dici "prezzo", il prezzo inizia dal primo numero detto.
   - Formati di prezzo riconosciuti: "1,80", "uno e ottanta", "2 euro e 50", "4 virgola 5", "80 centesimi".
   - Unità riconosciute: "al chilo", "cadauno"/"al pezzo", "al mazzo", "alla confezione" o "alla vaschetta".
4. **Recenti:** gli ultimi 10 cartellini stampati compaiono a destra dell'anteprima, come le app aperte del telefono: scorri a sinistra per vederli, toccane uno per ricaricarlo: di solito basta cambiare il prezzo e ristampare. Con la × lo togli dall'elenco. Mentre scrivi, prodotto, categoria e provenienza ti suggeriscono i valori già usati (e le regioni/paesi più comuni).
5. Correggi i campi a mano o con i microfoni piccoli, poi premi **Stampa**.

## Ordini

Scheda **Ordini** (in alto): trasforma un messaggio d'ordine in una lista da stampare in A6, con un quadratino ☐ per ogni voce.

- **Da WhatsApp:** tieni premuto il messaggio → Condividi → **Cartellini**. Si apre Ordini con la lista già pronta (serve l'app installata; dopo l'aggiornamento può servire reinstallarla perché compaia tra le app di condivisione).
- In alternativa **incolla** il testo o **dettalo**.
- La lista si divide da sola anche se scritta male («4kg mele 3kg pere 2 finocchi»): ogni quantità apre una nuova voce. Righe, quantità e prodotti si possono correggere, togliere o aggiungere.
- Scrivi il **cliente** (WhatsApp non lo passa) e le eventuali **note**, poi **Stampa**. Gli ordini lunghi vanno su più fogli A6.

## Testo

Scheda **Testo**: scrivi o detta un testo (es. «CHIUSO PER FERIE»), il carattere si ingrandisce da solo al massimo che entra in **un solo foglio orizzontale**, A6 o A4 (scelta in alto). Gli a capo che scrivi vengono rispettati; con **Tutto maiuscolo** il testo esce in maiuscolo. Nella finestra di stampa scegli il formato e il layout **orizzontale**.

## Impostazioni di stampa (finestra di Android)

- **Formato carta:** A6 oppure A4, a seconda della modalità scelta in alto.
- **Margini:** nessuno. **Scala:** 100% (non "adatta alla pagina").
- Android ricorda le ultime impostazioni usate, quindi dalla seconda volta basta premere Stampa.

## Struttura dei file

| File | Contenuto |
|---|---|
| `index.html` | Struttura della pagina |
| `style.css` | Grafica dell'app e del cartellino (misure in mm, regole `@media print`) |
| `parse.js` | Riconosce prodotto, provenienza e prezzo nella frase dettata |
| `app.js` | Dettatura (Web Speech API), anteprima, coda A4, stampa |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installazione come app (PWA) |

## Note

- La dettatura usa i server di Google, quindi serve internet. Se la rete manca, l'app si apre lo stesso e puoi scrivere a mano.
- Dopo aver modificato un file, cambia `CACHE` in `sw.js` (per esempio `cartellini-v2`), così i telefoni scaricano la versione nuova.
