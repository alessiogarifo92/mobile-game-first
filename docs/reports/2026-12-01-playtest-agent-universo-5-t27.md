# Playtest agent — Universo 5, verifica dei fix #293 e #277 (turno T27)

Build di main `181969b` (versione 0.7.0, con #294 e #295), tag `playtest-u5-4`. Moduli in `docs/playtest/sessioni/T27/`, config `scripts/playtest/turn-27.json`. Stessi pacchetti e profili di T26 ([report](2026-11-28-playtest-agent-universo-5-t26.md)), da cui nasce #293.

## In breve
- **Nessun bug** segnalato dagli agenti, nessun blocco, nessun testo tagliato a 360×640. 29 livelli vinti su 30: A01 ha saltato il 409 (3 tentativi, 3 ingorghi), l'unico salto del turno.
- **#277 (mappa)**: verificato, il nome del livello corrente non copre mai il cerchio (sezione 3).
- **#293 (pill "↩N" prima della scheda)**: la regola regge in ciò che ho visto (sezione 2), ma **la confusione sul simbolo "↩N" non è sparita**: tutti e tre gli agenti lo riportano ancora come non capito, anche dopo la scheda.
- Ingorghi: A01 su 7 livelli (402, 403, 405, 406, 408, 409, 410), A05 su 3 (442, 449, 450), A14 su 4 (481, 484, 488, 490). Quasi tutti risolti col "+1 slot".

## 1. Chi ha giocato
| Agente | Profilo | Schermo | Pacchetto | Esito | Ingorghi (livelli) | Divertimento |
|---|---|---|---|---|---|---|
| A01 | P01 (bambina 8 anni) | 360×640 it | S41 (401–410) | 9 vinti, 409 saltato | 402, 403, 405, 406, 408, 409, 410 | 3 |
| A05 | P05 (non legge i testi) | 412×915 it | S45 (441–450) | 10 vinti | 442, 449, 450 | 3 |
| A14 | P14 (legge tutto) | 360×640 en | S49 (481–490) | 10 vinti, tutti al primo tentativo | 481, 484, 488, 490 | 4 |

Confronto con T26 (stessi livelli, **non** stessa partita: gli agenti sono diversi a ogni turno): divertimento 4/4/4 → 3/3/4; A01 ha avuto più livelli con ingorgo (7 contro 3) e un salto, A05 uno in più (449), A14 due in più (481, 484).
Il 409 risulta `saltato` nell'harness; il resoconto a voce di A01 diceva di averlo vinto al terzo tentativo, ma vale il modulo (nessuna vittoria registrata).

## 2. Domanda 1 — i badge "↩N" ora si capiscono?
**Pill prima della scheda: non ne ho viste.**
- A05 al 441 (prima del suo "Perché è tornato", comparso al 442): attese vuote, nessuna pill (`prove/A05-441-senza-pill.png`).
- A14 al 481 (la scheda arriva al 482): in attesa due secchielli piccoli (1 e 3) **senza** pill né riga di uscita (`prove/A14-481-senza-pill-prima-della-scheda.png`); nel feedback del 481 non cita nessun "↩". Il 481 finisce in ingorgo proprio per quei secchielli tornati.
- A01: la scheda "Perché è tornato" (e "Corsia bloccata") compare già all'avvio del 401, quindi le pill vengono dopo; A05 al 442 vede la scheda con le pill disegnate (`prove/A05-442-scheda-perche-e-tornato.png`).
- Limite: ho controllato gli screenshot di quei due punti, non ogni schermata; la telemetria non registra le pill.

**Si capiscono? No, non del tutto — 3 agenti su 3 (≥ 3: UX confermata).**
- **A01** (non legge): "il simbolo freccia con numero e '!'" e le scritte lunghe in alto non capite in 401, 402, 408, 409; vive gli ingorghi come ingiusti ("colpa mia" 1–2 su 5; 409 = 1).
- **A05** (non legge): non ha letto la scheda al 442; non capisce "le freccette con il numero e il punto esclamativo" né perché i secchielli restano in attesa, e cita questo come causa dei suoi ingorghi (442, 449).
- **A14** (legge tutto): la scheda al 482 è chiara "a parole", ma in partita non distingue la pill gialla "↩N" da quella scura "↩N!" e i numeri che cambiano; gioca seguendo la riga in cima ("Lancia prima quello senza ↩") senza capire perché. Al 490 la riga "Tutti tornerebbero: cambia ordine" arriva a ingorgo già fatto.
- I tre agenti che avevano ingorghi in T26 (402, 408, 409) ne hanno ancora (402, 408, 409 per A01; 442/450 per A05; 488/490 per A14 in T26, ora anche 481 e 484).
- Lettura: il fix toglie le pill *prima* che servano, ma non rende più chiaro il significato *dopo*, né spiega l'ingorgo causato da secchielli piccoli rimasti in attesa quando non c'è ancora nessun segno (A14 481). Il 481 è un'ipotesi (1 agente).

## 3. Domanda 2 — nomi lunghi sulla mappa (#277)
Verificato io a 360×640 e 412×915, IT ed EN, come livello corrente: "Libro degli incantesimi" (98), "Il sistema solare" (410, boss), "La cometa di Halley" (415), "Arcobaleno sulle colline" (391), "Stella della barriera" (314), "Lighthouse in the storm" (384), "Rainbow over the hills" (391), "Halley's Comet", "Twinkle star", "Stellina". In tutti i 20 casi l'etichetta resta fuori dall'anello (bordo ≥ nodo ± raggio+7 px) e dentro la larghezza 720 della scena. Screenshot a 360×640 in `docs/playtest/sessioni/T27/mappa-277/` (il più largo, il 98, arriva a ~351 px su 360 senza essere tagliato). Nessun agente ha segnalato problemi sulla mappa (la mappa non fa parte del loro percorso, quindi questo punto non viene dagli agenti).

## 4. Domanda 3 — bug e regressioni
Nessun bug, nessuna regressione visibile. Osservazioni (nessun ticket):
- **Tocchi per colonna/slot che saltano** (A01 "no such target on screen" con `c1..c4`/`s1..s2`; A05 "i nomi delle colonne si spostavano a metà partita"; A14 "ho toccato colonne che si erano spostate"): 3 agenti, ma è il modo in cui l'harness numera le colonne ancora piene (README), non un difetto del gioco. Tre agenti hanno comunque rinunciato alla comodità e usato coordinate.
- **Tocchi rifiutati con nastro pieno** (A05: 14 rifiuti al 449, 7 al 446 e al 450; A14: "i tocchi non fanno nulla dopo un lancio"): già noto da #75.
- **Ancora non capiti** (come in T24–T26): chiavi, lucchetti, galleria, pixel con "?" (A01, A05, A14, 3 agenti — già in #288), "+N" sotto le colonne e "NASTRO 0/2" (A01, A05, A14), premio "nuovo stile dei secchielli" a fine boss (A01, A05, A14).

## 5. Ipotesi (1–2 agenti)
- I secchielli piccoli rimasti in attesa intasano gli slot senza che il giocatore ne veda il motivo (A14 481, 490; A01).
- Boss 490: due secchielli rossi inutili in attesa, ingorgo con 32 pixel mancanti, "si salva per fortuna" (A14).
- Livelli stancanti: 449 e 450 (A05).

## 6. Limiti e copertura
Un agente per livello, un solo tentativo di turno, agenti sonnet. Copertura invariata: 401–410, 441–450, 481–490 (di nuovo); non toccati 411–420, 428–440, 451–460, 466–480. Il confronto con T26 è indicativo: agenti e scelte diverse a ogni turno, quindi il numero di ingorghi non misura il fix. P01 e P05 non leggono le schede per profilo: per loro nessuna scheda cambia il quadro. Il divertimento vero lo misura il playtest umano (#42).
