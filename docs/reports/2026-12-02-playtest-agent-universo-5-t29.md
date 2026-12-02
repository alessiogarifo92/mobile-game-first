# Playtest agent — Universo 5, ingorghi: comprensione o difficoltà? (turno T29)

Build di main `78809c7` (segni nuovi di #297, pannello "Ingorgo" corretto da #300), tag `playtest-u5-6`. Moduli in `docs/playtest/sessioni/T29/`, config `scripts/playtest/turn-29.json`, brief `docs/playtest/sessioni/T29/brief-agenti.md`. Stesso formato di T28 ([report](2026-12-01-playtest-agent-universo-5-t28.md)), T27 ([report](2026-12-01-playtest-agent-universo-5-t27.md)) e T26 ([report](2026-11-28-playtest-agent-universo-5-t26.md)). Tre agenti sonnet **nuovi** (profili mai usati prima in questi turni), un pacchetto ciascuno su livelli dell'universo 5 mai giocati da agenti.

## In breve
- **Tutti e 30 i livelli vinti**, nessun abbandono: A04 10/10 (413 e 416 al 2° tentativo), A10 10/10 (tutti al 1°), A07 10/10 (480 al 2°).
- **Ingorghi: 11 livelli su 30 (0,37 per livello)**, contro 15 su 29 (0,52) in T28, 14/30 in T27, 7/30 in T26. Gli eventi di ingorgo (telemetria `jams`) sono 16: A04 8, A10 2, A07 6.
- **La difficoltà casuale non spiega gli ingorghi.** Il win rate casuale medio dei 11 livelli con ingorgo è 0,52, quello dei 19 senza è 0,54; i livelli "larghi" (≥ 0,55) hanno ingorgo nel 50% dei casi, quelli medi (0,45–0,55) nel 20%. Spiegabili con la **comprensione 7 su 11**, con un errore di mossa 3, con il livello oggettivamente stretto 1 (480).
- **Il profilo conta più del livello**: chi ha aperto la Legenda (A10) ha avuto 2 livelli con ingorgo su 10, chi ha letto le schede ma non la Legenda (A07) 4 su 10, chi non legge niente (A04) 5 su 10. Il confronto è confuso con il pacchetto (sezione 3), quindi è un indizio, non una misura.
- **UX confermata (≥ 3 agenti su 3)**: (1) la goccia col numero viene letta male al primo incontro; (2) i pixel con cerchio/puntino colorato non sono capiti; (3) le sagome del nastro non si notano o non si capiscono. Il filo chiave→lucchetti non è capito da 2 su 3: ipotesi (4 su 6 agenti in T28+T29).
- **Nessun bug nuovo.** Il pannello "Ingorgo" a 360×640 con "+1 slot già usato" non ha testo sovrapposto (verificato su 2 screenshot): il fix di #300 regge, con il limite della sezione 6.

## 1. Chi ha giocato
| Agente | Profilo | Schermo | Pacchetto (win rate casuale medio) | Esito | Livelli con ingorgo | Eventi di ingorgo | Divertimento |
|---|---|---|---|---|---|---|---|
| A04 | P04 (impaziente, non legge né apre nulla) | 360×640 en | S42 (411–420, 0,57) | 10 vinti (413, 416 al 2° tentativo) | 413, 414, 415, 416, 417 (5) | 8 | 3 |
| A10 | P10 (esploratore di menu: apre "Come si gioca" e la Legenda) | 412×915 it | S46 (451–460, 0,53) | 10 vinti, tutti al 1° | 451, 460 (2) | 2 | 4 |
| A07 | P07 (over 65, legge tutto, schede comprese) | 412×915 it | S48 (471–480, 0,49) | 10 vinti (480 al 2°) | 473, 475, 476, 480 (4) | 6 | 3 |

Per profilo: A04 chiude le schede senza leggerle e non apre nessun tasto; A10 apre l'ingranaggio della mappa e legge "Come si gioca" (15 schermate), poi la Legenda "i" già al 451; A07 legge le schede che compaiono da sole e le righe in cima, ma **non** apre "i" né "Come si gioca". Tutti i dati qui sotto sono ricontrollati sulla telemetria dei moduli, non sul solo resoconto a voce (gli eventi di A04 sono 8, non 7 come nel suo riassunto).

## 2. Ogni ingorgo (domanda 2)
Fascia = fascia in `src/levels/difficulty.json` (tutti "hard") e win rate casuale. "Capito" = il simbolo/meccanica in gioco nel momento dell'ingorgo, secondo l'agente. "Causa" è il mio giudizio sul racconto dell'agente e sulla telemetria: non è dimostrata (un agente per livello).

| Livello | Fascia / win casuale | Agente | Capito il simbolo in gioco? (con la sua spiegazione) | Causa più probabile | "+1 slot" |
|---|---|---|---|---|---|
| 413 (a1: 2 ingorghi; a2: 1) | hard 0,63 | A04 | **No**: "goccia col numero = contatore/punteggio; goccia tratteggiata = segnaposto vuoto"; non sa "cosa fare di diverso" (`jamFairness` 2) | Comprensione | a1: usato, **non bastato** (2° ingorgo, poi Riprova); a2: usato, **risolto** |
| 414 | hard 0,56 | A04 | No (stesse letture) | Comprensione | usato, risolto |
| 415 | hard 0,60 | A04 | No | Comprensione | usato, risolto |
| 416 (a1: 2 ingorghi) | hard 0,62 | A04 | No; ingorgo "ingiusto" (2), a 4 pixel dalla fine | Comprensione (e livello vicino al limite: 4 pixel) | usato, **non bastato**; a2 vinto senza ingorgo |
| 417 | hard 0,575 | A04 | No; la riga in cima "All would come back: try another order" notata e "sensata" | Comprensione | usato, risolto (ingorgo a 51 pixel) |
| 451 | hard 0,645 | A10 | **In parte**: la goccia letta come "pixel rimasti" finché non ha aperto la Legenda; ha lanciato "troppe colonne in blind" | Comprensione (in parte) + errore di mossa | usato, risolto |
| 460 (boss) | hard 0,285 | A10 | **Sì** ("goccia piena = bloccato"), ma ha lanciato un giallo di fila ignorando il suggerimento in cima | Errore di mossa (livello oggettivamente stretto come attenuante) | usato, risolto |
| 473 | hard 0,52 | A07 | **In parte**: "il numero nella goccia è la vernice rimasta", ha toccato di fila i blu e l'attesa si è riempita (4, 8, 7) | Comprensione (in parte) | usato, risolto |
| 475 | hard 0,55 | A07 | In parte: la goccia tratteggiata = "posto riservato", capita solo dopo; blu tornato con due rossi con goccia già in attesa | Errore di mossa / comprensione | usato, risolto |
| 476 | hard 0,50 | A07 | Sì, in parte; mancavano **3 pixel** ("per un pelo") | Errore di mossa | usato, risolto |
| 480 (boss) (a1: 2 ingorghi; a2: 1) | hard **0,225** | A07 | In parte; 83 pixel mancanti al 1° ingorgo; stanca; a voce dice 4 ingorghi, la telemetria ne registra 3 | **Livello oggettivamente stretto** (boss, win casuale più basso del pacchetto) + comprensione parziale | a1: usato, **non bastato** al 2° ingorgo (non più offerto, Riprova); a2: usato, risolto |

Totali (11 livelli): comprensione 7 (413, 414, 415, 416, 417 di A04; 451 e 473 in parte), errore di mossa 3 (460, 475, 476), livello stretto 1 (480). "+1 slot" è stato usato in tutti gli 11 livelli e ha **risolto** l'ingorgo in 8 (414, 415, 417, 451, 460, 473, 475, 476); **non è bastato** al primo tentativo di 413, 416 e 480 (ingorgo ripetuto, poi Riprova); il tentativo seguente è stato vinto in tutti e tre, in 413 e 480 usando ancora il "+1 slot". Il pannello dice "A bucket has nowhere to wait" ma non indica **quale** secchiello né perché (A04, A07 lo notano).

## 3. Domanda 1 — quota di ingorghi rispetto a T28 e per fascia
| | T26 | T27 | T28 | **T29** |
|---|---|---|---|---|
| Livelli con ingorgo / giocati | 7 / 30 | 14 / 30 | 15 / 29 | **11 / 30** |
| Quota per livello | 0,23 | 0,47 | 0,52 | **0,37** |

Per fascia di difficoltà (win rate casuale, `difficulty.json`):
| Win rate casuale | Livelli | Con ingorgo | Quota |
|---|---|---|---|
| ≥ 0,55 | 16 | 8 | 0,50 |
| 0,45–0,55 | 10 | 2 | 0,20 |
| < 0,45 (boss e picchi) | 4 | 2 | 0,50 |

Per fascia a 3 livelli (`normal`, `hard`): 29 dei 30 livelli sono `hard` (solo 411 `normal`, senza ingorgo), quindi la fascia in sé non discrimina in questo universo: ho usato il win rate. **La relazione non è monotona**: i livelli più facili per un giocatore casuale hanno quote *più alte* perché sono quasi tutti di A04 (S42, il pacchetto più "largo" e l'agente che non legge). Il calo rispetto a T28 (0,37 contro 0,52) non è un effetto dei segni nuovi: gli agenti, i profili e i pacchetti sono diversi (S42, S46, S48 contro S41, S45, S49, i cui livelli sono in media più stretti: S49 0,23–0,48), e il pacchetto di T28 con più ingorghi (A14, S49) è il più difficile.

## 4. Domanda 2 — comprensione o difficoltà?
- **Comprensione: la causa principale** (7 su 11 ingorghi, 5 solo di A04). A04 gioca 10 livelli senza capire né la goccia né la sagoma, e ha ingorgo su 5 livelli con win casuale 0,56–0,63, cioè non stretti. Il confronto con T28 va nello stesso verso: A05 (non legge) ha 5 livelli con ingorgo su 10.
- **Chi legge la spiegazione sbaglia meno ma non è immune**: A10 con la Legenda ha 2 ingorghi su 10 e li attribuisce a un errore di mossa ("colpa mia", "non sapevo ancora leggere la goccia" al 451); A07 con le schede ma senza Legenda ne ha 4 e legge ancora il numero come "vernice rimasta" (473).
- **Difficoltà oggettiva: solo il boss 480** (win casuale 0,225, fascia hard, `perceivedDifficulty` 5, 3 eventi di ingorgo in 2 tentativi (2+1)). Gli altri ingorghi su livelli con win casuale 0,5–0,65 non si spiegano con la stretta del livello. 460 (0,285) ha ingorgo, ma vinto al primo tentativo e dichiarato "colpa mia".
- Limite: ogni livello è giocato da un solo agente; la causa è il mio giudizio sul racconto dell'agente (gli agenti sonnet non sanno sempre dire perché hanno perso).

## 5. Domanda 3 — livelli troppo duri o con picchi (candidati a #289)
Nessun livello è confermato (regola: ≥ 3 agenti). Ipotesi (1 agente):
- **480 (boss S48)**: 3 ingorghi, "+1 slot" non basta al secondo; A07 lo chiude stanca al 2° tentativo e lo cita come momento peggiore. Win casuale 0,225, ma 420 (0,33) e 460 (0,285) sono andati bene: il 480 ha un picco più alto di quello atteso dalla fascia, non verificabile con un agente.
- **413 e 416** (A04, `perceivedDifficulty` 4, `jamFairness` 2): ingorghi "ingiusti" per un agente che non legge i segni, non per una stretta oggettiva (win 0,63 e 0,62).
- **#289** riguarda 461–465 e il boss 500, livelli non giocati in questo turno: il 480 e il 460 non danno un dato su quelli.
Per la curva servono 3 agenti sullo stesso livello: nessun candidato da un solo giro di S48/S46/S42.

## 6. Domanda 4 — simboli non capiti da 3 o più agenti
| Segno | A04 | A10 | A07 | Esito |
|---|---|---|---|---|
| Goccia col numero | "contatore/punteggio", mai capita | "pixel rimasti" finché non apre la Legenda, poi giusta | "vernice rimasta" in partita; la scheda "Perché è tornato" la spiega a parole | **Letta male al primo incontro: 3 su 3** (capita dopo Legenda/scheda: 2) |
| Goccia tratteggiata che pulsa nello slot | "segnaposto vuoto", non la collega al pericolo | giusta ("verrebbe preso, attenzione all'ingorgo") dopo la Legenda | "posto riservato" prima, giusta dopo l'ingorgo | Capita da 2 su 3, **dopo** una spiegazione o un ingorgo |
| Filo chiave→lucchetti | "decorazione" | giusto (Legenda), ma non ha visto lo sblocco in gioco | non capito ("servisse a sbloccare", i lucchetti sono spariti) | Non capito in gioco 2 su 3 (T28: 2 su 3): ipotesi |
| Linguette sotto le colonne | "barrette: quanti ne restano" (giusto, "no idea") | giusto | "forse quanti secchielli restano" | Capite nella sostanza da 3 su 3 |
| Sagome del nastro | vede "tre ovali grigi a sinistra di WAITING", "no idea" (`prove/A04-411-sagome-nastro-ovali-grigi.png`) | non le ricorda | non notate | **Non notate o non capite: 3 su 3** |
| Pixel con cerchio tratteggiato/puntino colorato | "spicchio rosso con un puntino" | "pellicola?" | "cerchi rossi, blu e gialli bordati di tratteggio" | **Non capito: 3 su 3** |
| Premio a fine stage | "solo estetico", saltato | "cambia l'aspetto dei secchielli" (giusto) | "decorazione" | Capito come estetico da 3 su 3 |
| Pietre/galleria/ghiaccio/"?" | pietre e "quadratini di pietra" | pietre, galleria | ghiaccio, "?" marrone, tubo e "dado" grigi | Ognuno da 1–2 agenti: ipotesi |

Legenda ("i"): **A10 la apre** (prima di giocare ha aperto l'ingranaggio della mappa, poi la "i" al 451) e la legge tutta, "mi è servita molto"; A04 e A07 la vedono e non la aprono (A04 per profilo, A07 "ho letto solo ciò che compariva da sola"). 1 su 3.

## 7. Domanda 5 — bug e regressioni
- **Nessun bug segnalato dagli agenti** (0 POST bug), nessun blocco, `uncaughtErrors` e `stuckScreens` vuoti, nessun testo tagliato.
- **Pannello "Ingorgo" a 360×640 con "+1 slot" già usato** (413 e 416 di A04, `prove/A04-413-ingorgo-slot-gia-usato-360x640.png`, `prove/A04-416-ingorgo-4-pixel-360x640.png`): titolo, "10/4 pixels to go", anteprima, "You already used '+1 slot'…" e "Retry" sono leggibili e **non sovrapposti**. Il fix di #300 regge in questo caso. Limite: in questi due pannelli non compare la riga "tougher levels" che si sovrapponeva in T28 (B02 su 489), quindi la variante con quella riga non è stata rivista da nessun agente.
- **Tocchi < 44 px**: nessun agente li segnala. Sullo screenshot a 360×640 i tasti in alto (◀, i, ♪, ⟲) sono larghi circa 42 e alti 28 px (visivi, come in T28): ipotesi, area di tocco reale non misurata (#42).
- **Harness, non gioco**: tutti e 3 gli agenti riportano che `column?n=`/`taps?seq=cN` saltano le colonne vuote e hanno poi usato le coordinate (già noto da T27/T28). A04 ha avuto un rifiuto del feedback del 413 perché `mood` era in inglese (la scheda lo vuole in italiano): ricordarlo nel brief degli agenti in inglese.

## 8. Ipotesi (1–2 agenti)
- Il pannello "Ingorgo" non dice quale secchiello è il problema (A04, A07).
- Un solo "+1 slot" per tentativo non basta nei livelli lunghi (413, 416, 480: 3 su 11).
- 480: picco di difficoltà sopra la fascia (A07).
- Il filo chiave→lucchetti non si capisce senza Legenda; lo sblocco non si nota (A04, A07; A10 lo capisce ma non lo vede).
- Le sagome del nastro (gli ovali grigi) si vedono ma non si capiscono (A04).

## 9. Tabella ingorghi T26 / T27 / T28 / T29
| | T26 (a2321a8) | T27 (181969b) | T28 (279080c) | T29 (78809c7) |
|---|---|---|---|---|
| Agenti | A01 / A05 / A14 | A01 / A05 / A14 | A01 / A05 / A14 | A04 / A10 / A07 |
| Livelli con ingorgo per agente | 3 / 2 / 2 | 7 / 3 / 4 | 3 / 5 / 7 | 5 / 2 / 4 |
| Totale | 7 | 14 | 15 | 11 |
| Livelli giocati | 30 | 30 | 29 | 30 |
| Quota per livello | 0,23 | 0,47 | 0,52 | 0,37 |
| Livelli vinti | 30 | 29 | 28 | 30 |
| Divertimento (agente per agente) | 4 / 4 / 4 | 3 / 3 / 4 | 4 / 4 / 3 | 3 / 4 / 3 |
| Bug confermati | 0 | 0 | 1 (B02) | 0 |
| Goccia / "↩N" non capita al primo incontro | 3 | 3 | 2 (capita 1) | 3 (capita dopo spiegazione: 2) |

Il confronto fra turni è indicativo: agenti, profili e pacchetti sono diversi a ogni turno e il numero di ingorghi non misura da solo l'effetto di un fix.

## 10. Limiti e copertura
Un agente per livello, un solo giro per turno, agenti sonnet: nessuna conferma statistica. **Profilo e pacchetto sono confusi** (A04 solo S42, A10 solo S46, A07 solo S48): la differenza di ingorghi fra "non legge", "legge le schede" e "apre la Legenda" è un indizio, non una misura. Ho scelto profili diversi da T26–T28: P04 (non legge), P10 (esploratore, apre la Legenda), P07 (legge tutto con attenzione); P10 e P07 giocano a 412×915, quindi solo A04 controlla i testi a 360×640. A07 non ha mai aperto la Legenda né "Come si gioca", e A10 l'ha letta prima del livello, quindi nessun agente ha confrontato un ingorgo "prima/dopo" la Legenda sullo stesso livello. Gli agenti non vedono i ticket e riportano a memoria: i conteggi di ingorghi li ho ricavati dalla telemetria, le cause sono mie. Non misurati con una persona vera: tatto, ritmo, area di tocco dei tasti (#42). Copertura aggiunta: 411–420, 451–460, 471–480; restano non toccati 428–440, 461–470 (461–465 sono l'oggetto di #289). Costo: ~645k token dei tre agenti, durata fra 14 e 58 minuti.
