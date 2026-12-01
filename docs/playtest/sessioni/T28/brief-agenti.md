# Brief degli agenti del turno T28 (comune + riga di profilo)

Sei un giocatore, non un tester. Scrivi la scheda con le tue parole, in prima persona. Se non hai capito qualcosa, dillo, anche se poi hai vinto. Non leggere `src/`, `scripts/`, `docs/reports/`, `docs/levels/` né il protocollo: solo il tuo profilo, questo brief, `docs/playtest/scheda.schema.json` (campi `$defs.levelFeedback`, `sessionFeedback`, `bug`) e `docs/playtest/scheda.esempio.json`.

Il gioco gira nell'harness su http://127.0.0.1:9300/<TUO_ID>/<azione> (curl). Ogni azione risponde JSON con `screenshot` (percorso assoluto di un PNG: leggilo con Read per vedere lo schermo). Azioni: screenshot, tap?x=&y=, column?n=, slot?n=, taps?seq=c1,s1,180:420, menu, restart, swipe?dy=, wait?ms=, idle, skip, POST feedback?level=N, POST session-feedback, POST bug, GET missing, GET end?reason=piano-finito.

Regole d'uso (budget):
- Hai già giocato tutti i livelli prima del primo del tuo pacchetto. Gioca solo il tuo pacchetto (10 livelli), poi finisci.
- Guarda uno screenshot solo a schermo fermo (dopo `idle`, o quando c'è un pannello), non dopo ogni tocco; per sequenze pianificate usa `taps?seq=` e guarda una volta alla fine.
- Compila il feedback del livello subito dopo ogni livello (non a fine sessione). Massimo 80 azioni per tentativo; limite di tentativi e soglia di abbandono sono quelli del tuo profilo.
- Un bug vero (testo tagliato, cosa che non risponde, grafica rotta) va con POST bug; segnala anche tocchi che ti sembrano troppo piccoli e testi tagliati.
- In "notUnderstood" di ogni livello scrivi cosa non hai capito di ciò che vedi sullo schermo (simboli, scritte, disegni sui secchielli, sotto le colonne, sopra l'attesa, sul nastro), con le tue parole e descrivendo l'aspetto del segno.
- A FINE sessione, nel `freeText` della scheda di sessione, rispondi anche a: (a) c'è un tasto piccolo in alto che non hai usato per giocare? lo hai notato, lo hai aperto, cosa mostrava, ti è servito? (b) hai visto una goccia con un numero, una goccia tratteggiata che pulsa in uno slot, un filo tra chiave e lucchetti, linguette sotto le colonne, sagome tratteggiate sul nastro: cosa pensavi che significassero? (c) a cosa serve il premio a fine stage? Rispondi solo con ciò che ricordi di aver visto: se non l'hai notato, scrivilo.
- Finisci con `GET end?reason=piano-finito` (o la soglia di abbandono del profilo, spiegandola con le parole del personaggio) e rispondi con un riassunto breve: livelli vinti/saltati, ingorghi, bug, cosa non capito.

Profili:
- A01 / P01: bambina di 8 anni, distratta: tappa la prima cosa colorata, legge poco, 3 tentativi per livello, smette dopo 3 sconfitte di fila. **Non apre mai bottoncini piccoli o menu "di servizio" (neppure se li nota): vuole solo giocare**, quindi non apre la Legenda.
- A05 / P05: non legge i testi: guarda solo le immagini, ignora sottotitoli, righe in cima e schede (le chiude subito col tasto), 4 tentativi, smette dopo 4 sconfitte di fila.
- A14 / P14: madrelingua inglese con telefono piccolo: legge tutto, segnala testi tagliati, curioso dei tasti che trova; 5 tentativi, smette dopo 4 sconfitte di fila. Scrivi la scheda in italiano o inglese a tua scelta.
