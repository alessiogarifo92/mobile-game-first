# Playtest agent — Universo 5, verifica dei segni di #293 e #288 (turno T28)

Build di main `279080c` (PR #297: goccia col numero, sagoma tratteggiata in urgenza, filo chiave→lucchetti, linguette, sagome del nastro, tasto "i" con Legenda), tag `playtest-u5-5`. Moduli in `docs/playtest/sessioni/T28/`, config `scripts/playtest/turn-28.json`, brief degli agenti `docs/playtest/sessioni/T28/brief-agenti.md`. Stessi pacchetti e profili di T27 ([report](2026-12-01-playtest-agent-universo-5-t27.md)) e T26 ([report](2026-11-28-playtest-agent-universo-5-t26.md)). Tre agenti sonnet, un pacchetto ciascuno; nessun agente ha visto il gioco prima di questo turno.

## In breve
- **Un bug confermato**: nel pannello "Ingorgo" a 360×640 la riga "Retry to start the level over." si stampa sopra "This is one of the tougher levels…" quando il "+1 slot" è già stato usato (A14, riprodotto, screenshot). Nessun altro bug confermato, nessun blocco, nessun testo tagliato.
- **I segni nuovi non sono ancora capiti da tutti, ma meglio di T27**: chi apre la Legenda li capisce tutti (A14); chi non la apre li legge in modo sbagliato (A01, A05: goccia = "contatore", sagoma = "posto dove mettere un secchiello", filo = "decorazione"). **Nessun simbolo raggiunge 3 agenti su 3**: sono ipotesi, nessun ticket UX da questo turno.
- **Ingorghi**: A01 3 livelli (406, 408, 409), A05 5 (442, 445, 447, 449, 450), A14 7 (481, 483, 485, 486, 487, 488, 489). In totale 15 livelli, contro 14 in T27 e 7 in T26: **non calano**, ma il confronto è indicativo (agenti diversi a ogni turno).
- Esito: A01 10/10 vinti, A05 10/10, **A14 8 vinti su 9 giocati: 489 abbandonato dopo 4 sconfitte di fila** (soglia di P14), 490 non giocato.

## 1. Chi ha giocato
| Agente | Profilo | Schermo | Pacchetto | Esito | Livelli con ingorgo | Sconfitte (tentativi persi) | Divertimento |
|---|---|---|---|---|---|---|---|
| A01 | P01 (bambina 8 anni, non apre bottoncini) | 360×640 it | S41 (401–410) | 10 vinti | 406, 408, 409 | 1 (406) | 4 |
| A05 | P05 (non legge i testi) | 412×915 it | S45 (441–450) | 10 vinti | 442, 445, 447, 449, 450 | 2 (442) | 4 |
| A14 | P14 (legge tutto, curioso) | 360×640 en | S49 (481–490) | 8 vinti, 489 abbandonato, 490 non giocato | 481, 483, 485, 486, 487, 488, 489 | 12 (481 1, 483 1, 485 2, 486 1, 487 1, 488 2, 489 4) | 3 |

Dato del modulo: A05 ha vinto il 442 al 3° tentativo (telemetria), il suo resoconto a voce dice 4°; vale il modulo. Gli altri ingorghi di A01 e A05 si risolvono con il "+1 slot" nello stesso tentativo (A01 406: il "+1 slot" non basta, ingorgo subito dopo).

## 2. Domanda 1 — goccia e sagoma in urgenza si capiscono? Ingorghi?
**Goccia col numero (A01, A05, A14).**
- A14 (legge tutto): la capisce solo dopo la Legenda o il pannello ("paint that would come back / how many pixels the bucket can still paint"), poi non la usa per decidere: al 486 la legge "solo dopo l'ingorgo".
- A01: "pensavo fosse un numero di quanti colpi mancavano". A05: "un contatore rosso sul secchiello". **2 agenti su 3 la leggono come numero di colpi**: ipotesi (1–2 agenti = nessun ticket), ma la stessa lettura sbagliata in due profili diversi è il dato da tenere d'occhio. In T27 il simbolo "↩N" era "non capito" per 3 su 3.

**Sagoma tratteggiata pulsante nell'ultimo slot libero in urgenza.**
- A01: "il posto dove mettere un secchiello". A05: "un posto vuoto dove mettere un secchiello". A14: "un fantasma del secchiello che riempirà l'ultimo slot, un avviso di ingorgo" (giusto), ma in 484 e 487 la vede anche come "errore": "i due slot con bordo rosso mi hanno fatto pensare che il secchiello fosse sbagliato".
- Lettura: segno **notato** da tutti e tre (nessuno lo ignora), **capito bene da 1 su 3**. Ipotesi.

**Ingorghi.** Livelli di confronto con T26/T27: 402 (T26 sì, T27 sì, T28 no), 408 (sì/sì/sì), 409 (sì/sì/sì). A01 passa da 7 livelli con ingorgo (T27) a 3, ma un solo agente: non è un effetto misurabile. A14 sale a 7 livelli (9 in 481–489) e al primo abbandono; A14 stesso lega le sconfitte a "non vedo quale secchiello non avrà un bersaglio" e a livelli intrinsecamente lunghi (488, 489), non ai segni nuovi. Ingorghi in generale: 15 livelli, non peggio di T27.

## 3. Domanda 2 — filo, linguette, nastro, premio
| Segno | A01 | A05 | A14 |
|---|---|---|---|
| Filo chiave→lucchetti | "decorazione, un filo dorato" | "decorazione gialla, non so come aprire i lucchetti" | capito dopo la Legenda ("finishing the key pixel opens the locks"); in 486 vede che si apre |
| Linguette sotto le colonne | "righine grigie, non so cosa siano" | "quanti secchielli restano nella colonna" (giusto nella sostanza) | "più secchielli in attesa dietro i tre mostrati" (giusto) |
| Sagome del nastro | non notate | non notate | "posti del nastro" (giusto) ma "non le ho notate bene" |
| Premio a fine stage | non capito ("Usalo subito", "Tocca Album"), preme Avanti | "solo estetica" (giusto, non lo prova) | non raggiunto (490 non giocato) |

- **Chiavi/lucchetti**: due agenti su tre non capiscono il filo; ancora una volta il problema è l'effetto sul gioco più che il segno (A05: "non ho usato i lucchetti apposta"). 2/3 = ipotesi.
- **Linguette**: capite da 2 su 3 (T27: "+N" non capito da 3 su 3). **Miglioramento**.
- **Nastro**: "NASTRO 0/2" non è più citato come simbolo incomprensibile, ma le sagome **non si notano** (2 su 3 non le vedono, il terzo le legge giusto). Resta da capire se serve che si notino.
- **Premio**: A01 non lo capisce; A05 lo prende per estetica. Il nuovo testo "disegno sui secchielli" non è stato letto (P01 e P05 chiudono le schede). Dato su un solo agente che lo ha letto: nessuno.

## 4. Domanda 3 — la Legenda
- **Scoperta**: A14 al 482, "right away" ("the small round i … next to the back arrow"), la apre, la usa come unica spiegazione di chiave/lucchetto/filo. **1 su 3**.
- A01 la vede ("un i piccolo ma non l'ho toccato") e non la apre, per profilo. A05 la vede ("la i, non mi serviva") e non la apre.
- **Capita**: A14: "very useful… the only place that explained the key and padlock thread"; la riga "brown pixel" la ritrova al 486. Nessun testo tagliato a 360×640 (`prove/A14-482-legenda-aperta.png`: titolo "What the signs mean", righe leggibili, riquadro in due colonne in fondo).
- Limite: la Legenda funziona per chi la cerca; chi non è curioso (2 profili su 3 per costruzione) non la apre mai. Ipotesi (1 agente la usa): il segno "i" è visibile ma non è un invito.

## 5. Domanda 4 — bug e regressioni
**Confermato (riprodotto, A14 con screenshot).**
- **B02 (A14, 489) — testo sovrapposto nel pannello "Ingorgo".** Dopo l'uso del "+1 slot", "You already used '+1 slot' in this attempt…" + "This is one of the tougher levels: retrying is normal." si sovrappone a "Retry to start the level over." a 360×640, con il tasto "Hint" visibile. Prova: `docs/playtest/sessioni/T28/prove/A14-489-popup-testo-sovrapposto.png`. Il testo "tougher levels" viene da #73; non ho verificato se la sovrapposizione esiste già prima di #297. Non c'è un secondo agente, ma regola ticket: bug confermato se riprodotto.

**Ipotesi (1 agente, non riprodotti) — nessun ticket.**
- **A14-B01 (488): terzo slot comparso e "+1 slot già usato"** senza che l'agente ricordi di averlo premuto; la telemetria registra `extraSlotUsed: true` al 1° tentativo. Quasi certamente un tocco a coordinate caduto sul tasto del pannello (`prove/A14-488-ingorgo-slot-gia-usato.png`: il pannello copre tutto il campo di gioco). Il pannello non protegge da tocchi fortuiti, ma non è dimostrato.
- **A05-B01 (446–449): "secchiello non parte al tocco della colonna"** (screenshot `prove/A05-446-secchiello-non-parte.png`: un solo secchiello blu con goccia, attese vuote). Descritto in forma simile da A01 ("non partiva, poi sì", 402/407/408) e A14 ("tapping a column did nothing"): 3 agenti, ma come in T27 il sospetto principale è la numerazione `cN` dell'harness (conta solo le colonne ancora piene) e l'animazione; non verificabile dagli agenti. Rifiuti per nastro pieno già noti da #75.
- **Tocchi < 44 px**: nessun agente li segnala. Misura mia sullo screenshot a 360×640: i tasti della barra in alto (◀, i, ♪, ⟲) sono larghi ~42 e alti ~28 px (visivi; l'area di tocco reale non verificata). Stessi tasti di prima di #297; ipotesi.
- **Pallini colorati sui pixel mezzi** troppo piccoli a 360×640 (A14, già A01 in T26): 2 agenti nel tempo, 1 in questo turno.
- **Linguette fuori schermo**: nessun caso visto.

## 6. Cosa non capito (ricorrente)
Ordine dei colori per pixel misti/marroni (A14, A05), ghiaccio col numero (A05 ×4), "?" e galleria (A14), righe di suggerimento in cima ("Launch first one with no drop: it empties" suona come "butta la vernice", A14 ×2), pannello "Corsia bloccata" (A01 in T27). Sono tutti già noti da T24–T27 e non sono effetto di #297.

## 7. Confronto T26 / T27 / T28
| | T26 (a2321a8) | T27 (181969b) | T28 (279080c) |
|---|---|---|---|
| Livelli vinti / giocati | 30 / 30 | 29 / 30 | 28 / 29 (489 abbandonato, 490 non giocato) |
| Livelli con ingorgo A01 / A05 / A14 | 3 / 2 / 2 (7) | 7 / 3 / 4 (14) | 3 / 5 / 7 (15) |
| Ingorghi su 402 / 408 / 409 (A01) | sì / sì / sì | sì / sì / sì | no / sì / sì |
| Divertimento A01 / A05 / A14 | 4 / 4 / 4 | 3 / 3 / 4 | 4 / 4 / 3 |
| Simbolo del ritorno | "↩N" non capito: 3 | "↩N" non capito: 3 | goccia = "contatore": 2; capita: 1 (A14, dopo la Legenda) |
| Sagoma/segno in urgenza | — | — | notata 3, capita 1 |
| Filo chiave→lucchetti | non capito (A05, A14) | non capito: 3 | non capito: 2; capito: 1 |
| "+N" → linguette | "+N" non spiegato (A14) | "+N" non capito: 3 | non capite: 1; capite: 2 |
| "NASTRO 0/2" → sagome | — | non capito: 3 | non notate: 2; capite: 1 |
| Premio a fine stage | — | non capito: 3 | non capito: 1; "estetica": 1; non raggiunto: 1 |
| Tasto "i" / Legenda | non esisteva | non esisteva | aperta: 1; vista e non aperta: 2 |
| Testi tagliati 360×640 | 0 | 0 | 0 (1 testo sovrapposto, B02) |
| Bug confermati | 0 | 0 | 1 (B02) |

## 8. Ipotesi (1–2 agenti)
- La goccia col numero viene letta come "contatore di colpi" da chi non apre la Legenda (A01, A05).
- La sagoma tratteggiata è letta come "posto libero dove mettere un secchiello"; i due slot con bordo rosso sembrano un errore (A01, A05, A14).
- Il filo chiave→lucchetti viene preso per una decorazione se non si apre la Legenda (A01, A05).
- Le sagome del nastro non si notano (A01, A05).
- A14, 488–489: livelli lunghi e a ordine rigido ("Twins"): 4 ingorghi di fila, abbandono per soglia. Un solo agente: nessun ticket di difficoltà.
- Il pannello "Ingorgo" non protegge da tocchi per sbaglio sul "+1 slot" (A14-B01).

## 9. Limiti e copertura
Un agente per livello, un solo tentativo di turno, agenti sonnet: nessuna conferma statistica. **La Legenda e i segni sono stati misurati su 3 agenti, di cui 2 per costruzione non la aprono** (A01 per profilo; A05 non legge i testi): il dato "viene scoperta" vale per 1 agente. Il 490 non è stato giocato, quindi il premio del boss di S49 non è stato visto da A14. A01 non ha toccato la Legenda e nessun agente ha confrontato la Legenda prima/dopo un ingorgo. Il confronto con T26/T27 è indicativo: gli agenti sono diversi a ogni turno e il numero di ingorghi non misura il fix. P01 e P05 non leggono le schede: per loro il testo nuovo del premio e delle schede non cambia il quadro. Non verificati con una persona vera: tatto, ritmo, area di tocco reale dei tasti in alto (#42). Copertura invariata: 401–410, 441–450, 481–490 (489 abbandonato, 490 non giocato); non toccati 411–420, 428–440, 451–460, 466–480.
