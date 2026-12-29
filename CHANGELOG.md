# Changelog

## Non rilasciato

### Condividi il gioco (#324)

- Nelle impostazioni la riga **Condividi Mix & Splash** apre un codice QR a tutto schermo, con "Condividi" (il menu del telefono) e "Copia link".
- Dopo un quadro vinto, ogni tanto la sala mostra una scheda per sfidare un amico: la prima volta dopo 3 quadri nuovi, poi dopo altri 10. Si chiude con la ✕ e non torna più dopo aver condiviso, copiato il link, chiuso la scheda due volte o averla vista cinque volte.
- Sul web la nuova versione si carica da sola quando si è sulla mappa, mai durante un livello. Pronto il workflow che pubblica il gioco su GitHub Pages.
- Uno swipe laterale che finisce sopra un pulsante non lo preme più.

## 0.8.0 — la galleria (24 dicembre 2026)

**Il gioco ha una veste nuova**: la galleria. La mappa è un museo con le sue sale, i secchielli sono barattoli di vernice rotondi, la schermata di gioco, la vittoria e l'ingorgo sono ridisegnati e le animazioni sono nuove. Il disegno è più nitido e i font sono nel gioco, anche offline.

### Sale, pianta del museo e nuove schermate (#307)

- **Barattoli tondi** con l'anello della vernice che si svuota, in tutti gli stati (#309).
- **Schermata di gioco** nuova, con la disposizione pensata anche per i telefoni bassi (#310).
- **Mappa**: una sala per schermata, porte per passare da una sala all'altra e la "Pianta del museo" con i cinque universi (#312).
- **Vittoria e ingorgo**: il quadro finito resta in vista sotto la lampada; il pannello dell'ingorgo sale dal basso e non copre il quadro (#311).
- **Animazioni** nuove, ridotte con "riduci animazioni" (#313). "Sala" sostituisce "Stage" nei testi e l'etichetta "Mancano N" ha un rosso più leggibile.

### Gallery restyle 1/6: tokens, bundled fonts, sharp drawing, yellow vs orange (#308)

- Fredoka 600 and Nunito 700 (SIL OFL 1.1) ship with the game, offline included. The canvas uses the phone's real pixels, up to 1440 across. Unpainted cells have a light tint of their final colour and one sign per missing colour; finished yellow keeps a triangle, finished orange is plain, and the win screen has no signs. Direction and tokens in `docs/design/README.md`, screenshots in `docs/test-evidence/308-gallery-tokens-fonts/`.

### CI: i test e2e su 8 runner in parallelo (#305)

- La suite Playwright è divisa in 8 shard bilanciati sui tempi misurati; il job finale `e2e` è verde solo se tutti gli shard lo sono. Nessun cambiamento al gioco. `scripts/ci/shards-cli.ts` controlla dai log che ogni test sia girato una volta sola e ricalcola i pesi.

## 0.7.1 — simboli più leggibili e due correzioni (2 dicembre 2026)

**Quattro miglioramenti dai playtest dell'universo 5**: i segni sul campo si capiscono meglio (goccia al posto di "↩N", filo, linguette, sagome del nastro e un foglio Legenda con tutti i simboli), il nome lungo del livello sulla mappa non copre più il cerchio e il pannello "Ingorgo" non ha più testi sovrapposti.

### Segni al posto delle etichette e foglio Legenda (#293, #288)

- La pill "↩N" diventa una **goccia col numero**; in urgenza ("↩N!") l'ultimo slot libero si borda di rosso e una goccia tratteggiata pulsa (rispetta "riduci animazioni"). Un **filo tratteggiato** collega la chiave ai suoi lucchetti, le **linguette** impilate sostituiscono "+N" sotto le colonne, una striscia con **due sagome** sostituisce "NASTRO 0/2" e il premio si legge "disegno sui secchielli". Nel nuovo tasto **"i"** dell'intestazione si apre il foglio Legenda con i simboli (il gioco va in pausa, ✕ chiude): tabella unica in `src/core/legend.ts`, con test che ne controllano la completezza e i testi IT/EN.
- Test unit nuovi ed e2e `e2e/segni-direzione-b.spec.ts` a 360×640 e 412×915, IT ed EN; screenshot in `docs/test-evidence/293-288-direzione-b/`. Direzione scelta da un confronto visivo di tre proposte; verificata con i playtest T28 e T29 (linguette capite da 3 agenti su 3).

### Il nome del livello corrente sulla mappa non copre il cerchio (#277)

- L'etichetta parte 16 px oltre l'anello, sul lato con più spazio, e se non entra si riduce fino a 20 px e poi viene troncata con "…". Logica pura `placeNodeLabel` in `src/core/mapLayout.ts`, test unit ed e2e `e2e/map-label-277.spec.ts` (360×640 e 412×915, IT ed EN).

### Pannello "Ingorgo": nessun testo sovrapposto dopo "+1 slot" (#299)

- Dopo aver usato "+1 slot", su un livello difficile dopo tre sconfitte, la nota di tre righe "In questo tentativo hai già usato…" e la riga di conforto "Questo è uno dei livelli più impegnativi…" (#73) si stampavano una sopra l'altra, a 360×640 come a 412×915, in IT ed EN (playtest T28, A14). Non era una regressione di #297: la riga di conforto stava a una distanza fissa pensata per una nota di una riga sola.
- Ora il pannello misura i suoi testi e li impila: la nota, poi la riga di conforto, poi i pulsanti, e cresce quanto serve. Layout puro in `src/core/jamPanel.ts` (`jamPanelLayout`), test unit in `tests/jamPanel.test.ts` (tutte le combinazioni di righe e pulsanti, altezze non valide, il pannello più alto dentro 360×640) ed e2e `e2e/jam-panel-299.spec.ts` (due ingorghi nello stesso tentativo, 360×640 e 412×915, IT ed EN); screenshot prima/dopo in `docs/test-evidence/299-pannello-ingorgo/`.

### Il badge "↩N" arriva insieme alla sua scheda (#293)

- Le pill "↩N" / "↩N!" sui secchielli (#145) e la riga "come uscire dall'ingorgo" (#182) non compaiono più prima della scheda "Perché è tornato" che le spiega: un livello che non apre quella scheda (il livello 2 di un giocatore nuovo, che ha la scheda degli slot) gioca senza pill, come prima che esistessero. Il livello che apre la scheda disegna le prime pill dietro di essa, e restano dopo "Ho capito". Nel playtest T26 tre agenti su tre leggevano il badge come rumore finché la scheda non arrivava, un livello dopo.
- Regola pura `showsLeftoverHints` in `src/core/onboarding.ts`. Test unit (`tests/onboarding.test.ts`: casi della regola, una partita nuova giocata in ordine senza pill prima della scheda, che arriva entro il livello 3, e il caso T26 di un livello che apre un'altra scheda) ed e2e `e2e/badge-ritorno-293.spec.ts` a 360×640 e 412×915, IT ed EN; screenshot in `docs/test-evidence/293-badge-ritorno/`.

## 0.7.0 — universo 5 "Cosmo", 500 livelli (28 novembre 2026)

**Cento livelli nuovi**: l'universo 5 "Cosmo" (401–500), con le coppie di meccaniche mai viste insieme (ghiaccio + pellicola, ghiaccio + galleria, pixel nascosti + pellicola, pixel nascosti + galleria) e un gran finale con tutte le coppie nello stesso quadro. Ora il gioco ha **500 livelli in 5 universi**, completo. Corretto un blocco sugli schermi piccoli (360×640): la scheda "Perché è tornato" e le altre schede di suggerimento ora si chiudono al primo tocco su "Ho capito" (#286).

### La scheda di suggerimento si chiude anche su schermo piccolo (#286)

- Su schermi bassi la scheda viene rimpicciolita e con lei "Ho capito": la zona di tocco scendeva a 35 px, sotto il minimo di 44. Ora il pulsante tiene sempre almeno 44 px reali e anche la fascia al piede della scheda vale "Ho capito". Test unit (`tests/layout.test.ts`) ed e2e a 360×640 (`e2e/tip-dismiss-286.spec.ts`). Trovato dal playtest agent T24, verificato dal T25.

### Stage 50 "Finale": livelli 491–500, l'ultimo stage dell'universo 5 "Cosmo" e del gioco, tutte le coppie insieme (#275, #103)

- **Dieci figure in pixel art originale** sul gran finale (`scripts/stages/stage-50.ts`): il sipario, il big bang, il podio, la fanfara, il riflettore, il bis, i coriandoli, il teatro, i fuochi d'artificio e il boss finale del gioco, il gran finale (16×16). Foglio di anteprima in `docs/levels/stage-50.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Tutte le coppie insieme**: in ogni livello ghiaccio, pellicola, pixel nascosti e una galleria nello stesso quadro, cioè le quattro coppie dell'universo 5. Il solver dimostra risolvibili tutti e dieci i livelli, quindi la combinazione regge e non è servito sostituirla. Il sipario (491) è il debutto, molto facile, con la sua card "Tutto insieme" (`allPairs`, #77) e la pagina in Come si gioca dopo le altre coppie.
- **Per restare giusta**: un solo segno per pixel, ghiaccio solo sui primari, pellicole mai sul marrone né sul loro colore, ogni "?" con accanto un pixel visibile, niente pietre e niente secchielli coperti; marrone con chiavi e lucchetti (tutti su pixel marroni) su cinque livelli, il boss con più lucchetti (6).
- **Universo 5 completo**: lo stage 50 è segnato `complete`, la mappa non dice più "Altri livelli in arrivo" e la scheda dell'universo 5 risulta completa (100 livelli). Vincere il 500 mostra la festa dell'universo già esistente; la festa finale e il murale sono #91.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tela entro 16×16, il gran finale leggibile a 360×640 (screenshot in `docs/test-evidence/275-stage-50/`); ≥ 30% di pixel secondari o marroni su ogni livello.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 46,5 · 41,5 · 41 · 42,5 · 47 · 43,5 · 43,5 · 34 · 23%, media 46,3% (stage 49: 47,1%; obiettivo dell'universo 45%); solo il debutto è molto facile, il boss 500 è il più duro dello stage e sopra il 20%. Il boss più duro dell'universo resta il 470 (20,5%), differenza dentro il rumore. Report dell'universo in `docs/reports/2026-11-27-curva-universo-5.md`.
- Test: unit `tests/stage50.test.ts` (nomi, card, tele, le quattro meccaniche su ogni livello, un segno per pixel, gallerie, lucchetti sul marrone, debutto, risolvibilità, curva, universo completo, sblocco dopo il 490) e casi della combinazione in `tests/onboarding.test.ts`, `tests/curve.test.ts`, `tests/howto.test.ts`; e2e `e2e/stage-50.spec.ts`: mappa dopo il 490 senza "in arrivo", card al 491 a schermo e livello vinto (360×640 e 412×915), big bang vinto senza card, boss 500 vinto alle due misure (limite 360 s). Aggiornati gli e2e e gli unit degli stage 41–49 (mappa con lo stage 50, universo 5 completo), di Come si gioca e lo schema della scheda di playtest.

### Stage 49 "Buchi neri": livelli 481–490 dell'universo 5 "Cosmo", la coppia nuova pixel nascosti + galleria (#274, #103)

- **Dieci figure in pixel art originale** sui buchi neri (`scripts/stages/stage-49.ts`): l'orizzonte degli eventi, il disco di accrescimento, il vortice, il getto, la singolarità, la sonda, la stella "a spaghetti", la lente gravitazionale, i gemelli (14×11) e il boss, il divoratore (16×16). Foglio di anteprima in `docs/levels/stage-49.png`; nomi IT/EN corti (≤ 11 caratteri, #277), tutti diversi dal "buco nero" dello stage 48.
- **Coppia nuova pixel nascosti + galleria**, mai vista insieme prima: in ogni livello pixel "?" disegnati a mano e una galleria sul nastro piazzata dal generatore. Il solver dimostra risolvibili tutti e dieci i livelli, quindi la coppia regge. L'orizzonte (481) è il debutto, molto facile, con la sua card (`hiddenTunnel`, #77, una card per livello) e la pagina in Come si gioca dopo le altre coppie.
- **Niente ghiaccio e niente pellicole**, così nessun livello somma due coppie; marrone con chiavi e lucchetti (tutti su pixel marroni) su cinque livelli, il boss con più lucchetti (6). Ogni pixel nascosto ha accanto un pixel visibile.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tela entro 16×16, il divoratore leggibile a 360×640 (screenshot in `docs/test-evidence/274-stage-49/`); ≥ 30% di pixel secondari o marroni su ogni livello, debutto compreso.
- **Curva** a dente di sega (#88): vittorie a caso 97 · 47 · 46 · 40 · 43,5 · 48 · 45 · 45,5 · 36,5 · 22,5%, media 47,1% (stage 48: 48,8%); solo il debutto è molto facile, il boss è il più duro dello stage e sopra il minimo dell'universo (20%).
- Test: unit `tests/stage49.test.ts` (nomi, card, tele, meccaniche per livello, galleria, lucchetti sul marrone, debutto della coppia, risolvibilità, curva, sblocco dopo il 480) e casi della coppia in `tests/onboarding.test.ts`, `tests/curve.test.ts`, `tests/howto.test.ts`; e2e `e2e/stage-49.spec.ts`: mappa dopo il 480, card della coppia al 481 a schermo e livello vinto (360×640 e 412×915), disco vinto senza card, boss 490 vinto alle due misure (limite 360 s). Aggiornati gli e2e degli stage 41–48 (mappa con lo stage 49), di Come si gioca e lo schema della scheda di playtest.

### Stage 48 "Galassia": livelli 471–480 dell'universo 5 "Cosmo" (#273, #103)

- **Dieci figure in pixel art originale** sulla galassia (`scripts/stages/stage-48.ts`): la spirale, la pulsar, la Via Lattea, il buco nero, la quasar, Orione, la meteora, l'eclissi, il wormhole (14×13) e il boss, Andromeda (16×16). Foglio di anteprima in `docs/levels/stage-48.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Nessuna coppia nuova e nessuna card**: ogni livello ripete una combinazione già vista prima del 471 (marrone + lucchetto; marrone + pietra + lucchetto + pellicola; ghiaccio + pellicola e ghiaccio + galleria, con o senza marrone e lucchetti; pixel nascosti + pellicola con marrone e lucchetti), mai due coppie nello stesso livello. La novità della finestra 461–480 (#157) resta la coppia nascosti + pellicola del 461. Chiavi e lucchetti sempre su pixel marroni, il boss con più lucchetti (6).
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tela entro 16×16, Andromeda leggibile a 360×640 (screenshot in `docs/test-evidence/273-stage-48/`); ≥ 30% di pixel secondari o marroni su ogni livello, respiro compreso.
- **Curva** a dente di sega (#88), senza livelli molto facili: vittorie a caso 61,5 · 55,5 · 52 · 46 · 55 · 50 · 50 · 53,5 · 42 · 22,5%, media 48,8% (stage 47: 51,3%); il boss è il più duro dello stage e sopra il minimo dell'universo (20%).
- Test: unit `tests/stage48.test.ts` (nomi, tele, meccaniche per livello, lucchetti sul marrone, nessuna combinazione nuova, nessuna card, risolvibilità, curva, sblocco dopo il 470); e2e `e2e/stage-48.spec.ts`: mappa dopo il 470, la spirale a schermo e vinta (360×640 e 412×915), Via Lattea e Orione vinti senza card, il boss 480 vinto alle due misure (limite 360 s, come i boss 460 e 470). Aggiornati gli e2e degli stage 41–47 (mappa con lo stage 48).

### Stage 47 "Mito": livelli 461–470 dell'universo 5 "Cosmo", la coppia nuova pixel nascosti + pellicola (#272, #103)

- **Dieci figure in pixel art originale** sul mito (`scripts/stages/stage-47.ts`): la lira, l'anfora, Pegaso, il tridente, la corona d'alloro, il minotauro, la sirena, il grifone, il ciclope (14×14) e il boss, l'idra (16×16). Foglio di anteprima in `docs/levels/stage-47.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Coppia nuova pixel nascosti + pellicola**, mai vista insieme prima: in ogni livello pixel "?" e pellicole, disegnati a mano. Il solver dimostra risolvibili tutti e dieci i livelli, quindi la coppia regge. La lira (461) è il debutto, molto facile, con la sua card (`hiddenFilm`, #77, una card per livello) e la pagina in Come si gioca dopo le altre coppie.
- **Niente ghiaccio e niente gallerie**, così nessun livello somma due coppie; marrone con chiavi e lucchetti (tutti su pixel marroni) su cinque livelli, il boss con più lucchetti (6). Pellicole mai sul marrone né sul loro colore; ogni pixel nascosto ha accanto un pixel visibile.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tela entro 16×16, l'idra leggibile a 360×640 (screenshot in `docs/test-evidence/272-stage-47/`); ≥ 30% di pixel secondari o marroni su ogni livello, debutto compreso.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 52 · 49,5 · 48,5 · 47,5 · 51 · 50 · 50,5 · 43,5 · 20,5%, media 51,3% (stage 46: 52,9%); solo il debutto è molto facile, il boss è il più duro dello stage e sopra il minimo dell'universo (20%).
- Test: unit `tests/stage47.test.ts` (nomi, card, tele, meccaniche per livello, lucchetti sul marrone, debutto della coppia, risolvibilità, curva, sblocco dopo il 460) e casi della coppia in `tests/onboarding.test.ts`, `tests/curve.test.ts`, `tests/howto.test.ts`; e2e `e2e/stage-47.spec.ts`: mappa dopo il 460, card della coppia al 461 a schermo e livello vinto (360×640 e 412×915), anfora vinta senza card, boss 470 vinto alle due misure. Aggiornati gli e2e degli stage 41–46 (mappa con lo stage 47), di Come si gioca e lo schema della scheda di playtest.

### Stage 46 "Cristalli": livelli 451–460 dell'universo 5 "Cosmo" (#271, #103)

- **Dieci figure in pixel art originale** sui cristalli (`scripts/stages/stage-46.ts`): il quarzo, lo smeraldo, il diamante, l'anello, la geode, il fiocco di neve, il diadema, l'ametista, la grotta (14×13) e il boss, il golem di cristallo (16×16). Foglio di anteprima in `docs/levels/stage-46.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Nessuna coppia nuova e nessuna card**: ogni livello ripete una combinazione già vista prima del 451 (marrone + lucchetto; marrone + pietra + lucchetto + pellicola; ghiaccio + pellicola e ghiaccio + galleria, con o senza marrone e lucchetti), mai due coppie nello stesso livello. La novità della finestra 441–460 (#157) resta la coppia ghiaccio + galleria del 441. Chiavi e lucchetti sempre su pixel marroni, il boss con più lucchetti (5).
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tela entro 16×16, il golem leggibile a 360×640 (screenshot in `docs/test-evidence/271-stage-46/`); ≥ 30% di pixel secondari o marroni su ogni livello, respiro compreso.
- **Curva** a dente di sega (#88), senza livelli molto facili: vittorie a caso 64,5 · 53,5 · 59 · 52 · 56,5 · 58,5 · 51,5 · 57,5 · 47 · 28,5%, media 52,9% (stage 45: 53,3%); il boss è il più duro dello stage.
- Test: unit `tests/stage46.test.ts` (nomi, tele, meccaniche per livello, lucchetti sul marrone, nessuna combinazione nuova, nessuna card, risolvibilità, curva, sblocco dopo il 450); e2e `e2e/stage-46.spec.ts`: mappa dopo il 450, il quarzo a schermo e vinto (360×640 e 412×915), smeraldo e geode vinti senza card, il boss 460 vinto alle due misure. Aggiornati gli e2e degli stage 41–45 (mappa con lo stage 46).

### Stage 45 "Sogni": livelli 441–450, la coppia nuova ghiaccio + galleria e le prime tele 16×16 (#270, #103)

- **Dieci figure in pixel art originale** sui sogni (`scripts/stages/stage-45.ts`): il cuscino, la pecorella, la luna, l'orsetto, il lumino, la nuvoletta, l'unicorno, il berretto da notte, il castello (16×15) e il boss, il sognatore (16×16, un bambino che dorme sotto luna e stelle). Foglio di anteprima in `docs/levels/stage-45.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Coppia nuova: ghiaccio + galleria**, mai insieme prima, in ogni livello: ghiaccio solo su primari (disegnato in `overlay`), una galleria di 4–6 corsie sul nastro (`special.tunnel`). Il solver prova che regge: tutti i livelli sono dimostrati risolvibili al primo giro di taratura, senza sostituire la coppia. Marrone con chiavi e lucchetti (tutti su pixel marroni) su metà dei livelli, il boss con più lucchetti; nessuna pellicola, così nessun livello somma due coppie.
- **Card di debutto della coppia** (#77, una card per livello) al cuscino (441), molto facile (100% di vittorie a caso): "Ghiaccio e galleria" / "Ice and tunnel together", con l'illustrazione condivisa da card e "Come si gioca" (dove diventa una regola sbloccata). Seconda voce di `PAIR_TIPS` (`iceTunnel`), contata dalla curva come `ice+tunnel`.
- **Prime tele 16×16 dell'universo 5** (`maxCanvas` 16): castello e sognatore, verificati leggibili a 360×640 (screenshot in `docs/test-evidence/270-stage-45/`). **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; dal 442 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 52 · 51 · 48,5 · 56,5 · 52,5 · 49 · 54,5 · 42,5 · 26%, media 53,3% (stage 44: 56,1%); il boss è il più duro dello stage.
- Test: unit `tests/stage45.test.ts` (nomi, tele 16×16, ghiaccio + galleria ovunque, lucchetti sul marrone, debutto della coppia al 441, risolvibilità, card una sola volta, curva, sblocco dopo il 440) e casi della coppia in `tests/onboarding.test.ts`, `tests/curve.test.ts` e `tests/howto.test.ts`; e2e `e2e/stage-45.spec.ts`: mappa dopo il 440, la card al 441 (360×640 e 412×915) e il livello vinto, il castello a schermo, il 442 senza card, il boss 450 vinto alle due misure. Aggiornati i test degli stage 41–44, di "Come si gioca" e lo schema della scheda di playtest (la card `iceTunnel`).

### Stage 44 "Laboratorio": livelli 431–440 dell'universo 5 "Cosmo" (#269, #103)

- **Dieci figure in pixel art originale** sul laboratorio (`scripts/stages/stage-44.ts`): la provetta, l'elisir, il magnete, il microscopio, l'atomo, la lampadina, il DNA, il becher, l'alambicco e il boss, l'esperimento (14×14, un pallone che bolle sul fornello). Foglio di anteprima in `docs/levels/stage-44.png`; nomi IT/EN corti (≤ 11 caratteri, #277).
- **Nessuna coppia nuova, nessuna card, nessun livello molto facile**: ogni livello ripete una combinazione già vista prima del 431 (marrone + lucchetto con pellicole e pietre come negli stage 41–42, ghiaccio + pellicola con o senza marrone come nello stage 43). La novità della finestra 421–440 (#157) resta la coppia ghiaccio + pellicola del 421. Chiavi e lucchetti tutti su pixel marroni (nove livelli su dieci; il boss ha più lucchetti di tutti), ghiaccio solo su primari, pellicole mai sul marrone, pietre su celle vuote.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tele entro 14×14; ≥ 30% di pixel secondari o marroni su ogni livello.
- **Curva** a dente di sega (#88): vittorie a caso 73 · 60,5 · 61 · 55,5 · 58,5 · 60,5 · 56,5 · 55 · 51 · 29,5%, media 56,1% (stage 43: 57,4%); il boss è il più duro dello stage. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit `tests/stage44.test.ts` (nomi, tele, meccaniche per livello e loro posizioni, nessuna combinazione nuova, nessuna card, risolvibilità, curva, sblocco dopo il 430); e2e `e2e/stage-44.spec.ts`: mappa dopo il 430, la provetta (431, a 360×640 e 412×915), il magnete (433) e il boss 440 vinti senza card. Aggiornati i test degli stage 41–43 (lo stage 44 sulla mappa e nel selettore).

### Stage 43 "Robot": livelli 421–430 e la coppia nuova ghiaccio + pellicola (#268, #103)

- **Dieci figure in pixel art originale** sui robot (`scripts/stages/stage-43.ts`): il bullone, la rotella, la testa robot, la pila, il chip, il drone, il cane robot, il rover, l'androide e il boss, il robottone (14×14). Foglio di anteprima in `docs/levels/stage-43.png`; nomi IT/EN corti (≤ 11 caratteri, per non sovrapporsi al nodo sulla mappa, #277).
- **Coppia nuova: ghiaccio + pellicola**, mai insieme prima, in ogni livello. Il solver prova che regge: tutti i livelli sono dimostrati risolvibili (ogni seme provato durante la taratura lo era). Dal 424 tornano marrone, chiavi e lucchetti (tutti su pixel marroni) su metà dei livelli.
- **Card di debutto della coppia** (#77, una card per livello) al bullone (421), molto facile (100% di vittorie a caso): "Ghiaccio e pellicola" / "Ice and film together", con l'illustrazione condivisa da card e "Come si gioca" (dove diventa una regola sbloccata). Le coppie con card stanno in `PAIR_TIPS` (`src/core/onboarding.ts`): la curva le conta come meccanica a sé (`ice+film`), così il debutto molto facile rispetta la regola 1 di #88; pronta per le coppie degli stage 45, 47 e 49.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tele entro 14×14; dal 422 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 57,5 · 57,5 · 56 · 60 · 57 · 53,5 · 55,5 · 45,5 · 31,5%, media 57,4% (stage 42: 57,75%); il boss è il più duro dello stage.
- Test: unit `tests/stage43.test.ts` (nomi, tele, ghiaccio + pellicola ovunque, lucchetti sul marrone, debutto della coppia al 421, risolvibilità, card una sola volta, curva, sblocco dopo il 420) e casi della coppia in `tests/onboarding.test.ts` e `tests/curve.test.ts`; e2e `e2e/stage-43.spec.ts`: mappa dopo il 420, la card al 421 (360×640 e 412×915) e il livello vinto, il 422 senza card, il boss 430 vinto. Aggiornati i test degli stage 41–42, di "Come si gioca" e lo schema della scheda di playtest (la card `iceFilm`).

### Stage 42 "Stelle": livelli 411–420 dell'universo 5 "Cosmo" (#267, #103)

- **Dieci figure in pixel art originale** su stelle e cielo notturno (`scripts/stages/stage-42.ts`): la stellina, la stella cadente, la falce di luna, l'osservatorio, la cometa di Halley, il telescopio, la supernova, la nebulosa, la galassia a spirale e il boss, il cielo stellato (14×14, con il Grande Carro). Foglio di anteprima in `docs/levels/stage-42.png`; nomi IT/EN.
- **Marrone + lucchetto in ogni livello**, chiavi e lucchetti tutti su pixel marroni, con pellicole e pietre già note dall'universo 4. Nessuna meccanica né coppia nuova, quindi nessuna card e nessun livello molto facile; il telescopio (416) riunisce per la prima volta marrone, pietre, lucchetti e pellicole in un livello, la novità della finestra 401–420 (#157).
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tele entro 14×14; dal 412 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 70 · 64 · 63 · 56 · 60 · 62 · 57,5 · 60 · 52 · 33%, media 57,75% (stage 41: 60,75%; fine dell'universo 4: 48,7%); il boss è il più duro dello stage. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit `tests/stage42.test.ts` (nomi, tele, marrone + lucchetto, nessuna coppia nuova, novità della finestra, curva, sblocco dopo il 410, selettore a 20 livelli); e2e `e2e/stage-42.spec.ts`: la mappa dell'universo 5 mostra lo stage 42 dopo il 410, il 411 (360×640 e 412×915), il 416 e il boss 420 si giocano fino alla vittoria. `tests/stage41.test.ts` ed `e2e/stage-41.spec.ts` ora si aspettano anche lo stage 42 nell'universo 5.

### Universo 5 "Cosmo" e stage 41 "Pianeti": livelli 401–410, la coppia marrone + lucchetto (#265, #103)

- **Nasce l'universo 5 "Cosmo"** (IT/EN, tela fino a 16×16 come da #103): si apre completando il livello 400, l'ultimo dell'universo 4; la festa dell'universo 4 ora porta alla sua mappa, e selettore, murale e album lo mostrano come gli altri. Per ora ha solo lo stage 41.
- **Dieci figure in pixel art originale** sui pianeti (`scripts/stages/stage-41.ts`): Marte, Mercurio, Venere, la Terra, Giove, Saturno, Urano, Nettuno, Plutone e il boss, il sistema solare (14×14). Foglio di anteprima in `docs/levels/stage-41.png`; nomi IT/EN.
- **Marrone + lucchetto in ogni livello**: chiavi e lucchetti disegnati a mano, tutti su pixel marroni (la chiave vuole i tre colori prima di aprire); nessun'altra meccanica. Nessuna card nuova e nessun livello molto facile: la coppia è già nota dallo stage 22.
- **Nastro 2, slot 2**, mai sopra la fine dell'universo 4; tele entro 14×14; dal 402 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 75,5 · 65 · 62 · 59,5 · 62 · 66,5 · 60,5 · 64,5 · 54 · 38%, media 60,75% (obiettivo ~62%, tra la fine dell'universo 4, 48,7%, e il suo inizio, 68%); il boss è il più duro dello stage. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit su universo 5, stage, sblocco dopo il 400, selettore/murale/album a cinque universi (`tests/stage41.test.ts`; `tests/stage40.test.ts` ora si aspetta l'universo 5 aperto dopo il 400); e2e `e2e/stage-41.spec.ts`: vincere il 400 porta alla mappa dell'universo 5 con solo il 401 aperto, il selettore mostra cinque universi a 360×640 e 412×915, il 401 e il boss 410 si giocano fino alla vittoria; `e2e/stage-40.spec.ts`: la festa dell'universo 4 indica l'universo 5 come prossimo.

### Pannello del codice: pulsanti sempre visibili (#263)

- **Pulsanti subito sotto il titolo, pannello in alto** (`src/game/codePanel.ts`): su un Samsung la tastiera copre il basso della pagina senza ridurre la `visualViewport`, quindi il pannello centrato finiva con Annulla e Importa dietro la tastiera. Ora il pannello è ancorato in alto: titolo, pulsanti, poi il campo, alto circa tre righe e fisso, in cui il codice scorre (nessuno lo legge intero) senza spostare nulla. Stesso ordine anche per Tab; il campo ha ancora il fuoco quando si apre per incollare.
- Test: e2e in `e2e/save-code-259.spec.ts` (a 412×915 senza riduzione della `visualViewport` titolo, pulsanti e campo stanno nel 40% alto dello schermo e non si spostano con un codice di ~5,5 KB; a 360×500 i pulsanti restano sullo schermo e Importa carica il codice da 166 livelli; Shift+Tab dal campo arriva a Importa e Annulla, Escape chiude senza importare).

### Release da un workflow, con controlli e prova a secco

- **Input `version` e `dry_run`** nel workflow *Android APK* (`.github/workflows/android.yml`, Run workflow su `main`): pubblica la release `v<version>` con l'APK e le note del `CHANGELOG.md`, e il tag lo crea GitHub stesso, così una release si fa anche da una sessione Claude remota, che non può fare push di tag. Prima di compilare controlla che la versione sia `X.Y.Z` senza suffissi, coincida con `package.json`, abbia una sezione non vuota nel `CHANGELOG.md`, che il tag non esista, che il run sia su `main` e che la CI del commit sia verde (`scripts/release/checks.ts`). `dry_run` è acceso di default: compila e mostra nel riepilogo del run tag, titolo, APK e note, senza creare nulla. Push dei rami, push dei tag `v*` e l'input `prerelease` funzionano come prima.
- Le note della release si leggono ora con `scripts/release/cli.ts notes` invece di `awk`: stesso testo per ogni versione già rilasciata, ma la `0.6.1` non prenderebbe più le note di una `0.6.10`.
- Test: unit in `tests/release.test.ts` (forma della versione con `v`, suffissi, spazi e vuota; sezione del changelog esatta, ultima sezione, sezione mancante o vuota, il `CHANGELOG.md` vero; ogni controllo da solo e tutti insieme; CI assente, in corso, fallita, annullata), nella coverage.

## 0.6.0 — universi 3 e 4, codice di salvataggio corto (24 novembre 2026)

**Duecento livelli nuovi**: l'universo 3 "Viaggio" (201–300) e l'universo 4 "Mare e cielo" (301–400), con la pellicola colorata e le gallerie sul nastro. Ora il gioco ha **400 livelli in 4 universi**. Il codice di salvataggio è molto più corto (circa 5 volte) e si incolla in un pannello nel gioco che funziona anche con la tastiera aperta su telefono: i codici vecchi si importano ancora. L'universo 5 arriverà con un prossimo aggiornamento.

### Codice di salvataggio corto e incolla nel gioco (#259)

- **Formato `MS2`** (`src/core/saveCode.ts`): i livelli completati diventano intervalli (`"1-166,170"`), le chiavi una lettera, i suggerimenti visti una stringa sola. Un salvataggio da 166 livelli passa da ~1 000 a 193 caratteri; da 500 livelli (tutti i suggerimenti visti) da ~2 850 a 234. I codici `MS1` esportati dalle versioni precedenti si importano ancora; l'esportazione produce `MS2`.
- **Pannello nel gioco al posto di `window.prompt`** (`src/game/codePanel.ts`, schermata Dati): su Android il dialogo nativo, con un codice lungo, spingeva i pulsanti fuori schermo. Il campo ha un'altezza massima e scorre all'interno; Annulla e Importa restano sempre visibili, anche con la tastiera aperta (il pannello segue la `visualViewport` e resta aperto quando il gioco si riadatta). Senza appunti il codice da copiare compare nello stesso pannello, in sola lettura e già selezionato. Chiavi nuove IT/EN `data.import`, `data.close`.
- Test: unit in `tests/saveCode.test.ts` (intervalli, round trip con buchi, 500 livelli sotto 300 caratteri, codice `MS1` reale da 166 livelli, codici troncati, checksum errato, forma non valida, spazi e a capo); e2e `e2e/save-code-259.spec.ts` (a 412×915 il codice da 166 livelli si incolla e Importa è sullo schermo senza scorrere; con la "tastiera" i pulsanti restano visibili; copia in sola lettura a 360×640); `e2e/progress.spec.ts` usa ora il pannello invece dei dialoghi nativi.

### Stage 40 "Arcobaleno": livelli 391–400, fine dell'universo 4 "Mare e cielo" (#245, #102)

- **Dieci figure in pixel art originale** sull'arcobaleno (`scripts/stages/stage-40.ts`, decimo e ultimo stage dell'universo 4, completo): arcobaleno sulle colline, sole e arcobaleno, la pentola d'oro, aquilone arcobaleno, pesce arcobaleno, cuore arcobaleno, la vela arcobaleno, farfalla arcobaleno, doppio arcobaleno (l'arco interno ha i colori invertiti) e il boss finale dell'universo, il grande arcobaleno sul mare al tramonto (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-40.png`; nomi IT/EN.
- **Novità: tutto.** Gallerie (#99) e lucchetto (1–2 chiavi, 2–3 pixel chiusi) e **marrone** su ogni livello; dal 392 ognuno aggiunge almeno due tra pellicola (7 livelli), pietre (7) e secchielli coperti (~30%, 7); il boss le ha tutte, con 2 chiavi e 3 lucchetti. Nessuna card nuova e nessun livello "molto facile". Dal 392 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 69,5 · 52 · 50 · 48 · 52,5 · 52 · 51 · 51,5 · 38,5 · 22%, media 48,7% (obiettivo dell'universo 4: ~50% ± 5); il boss 400 (22%) è il più duro dello stage e **di tutto l'universo 4** (gli altri boss 23–31,5%), sopra il pavimento del 22%. Le regole di fine universo (3 e 5) passano: stage 39–40 al 50,6% contro il 67,6% degli stage 31–32.
- **Fine universo**: vincere il 400 apre la festa dell'universo 4 con il suo stile di secchiello ("bolle"); l'universo 5 non c'è ancora, quindi la scheda dice che è in arrivo. Nessuna modifica al codice: era già generico.
- **Report della curva dell'universo 4** in `docs/reports/2026-11-24-curva-universo-4.md`, con i dati per livello e il grafico rigenerati (`docs/reports/curva-difficolta.{json,png}`).
- Nessuna modifica a `src/core` oltre alle chiavi IT/EN in `src/core/i18n.ts`.
- Test: unit in `tests/stage40.test.ts` (chiavi IT/EN, universo e stage, livelli 391–400, tela, galleria, chiave, lucchetto e marrone su ogni livello senza card, almeno due tra pellicola/pietre/coperti dal 392, pixel secondari, nastro e slot, curva, media, boss; obiettivi dell'universo 4: primo stage ~68%, ultimo ~50%, 400 boss più duro dell'universo e ≥ 22%; fine universo, stile "bolle", nessun universo 5; sblocco); e2e `e2e/stage-40.spec.ts`: la mappa mostra lo stage 40 dopo il 390 con solo il 391 giocabile, il 391 si gioca fino alla vittoria a 360×640 e 412×915 senza card, il 397 e il boss 400 si giocano fino alla vittoria con i lucchetti aperti, e il 400 apre la festa dell'universo 4; gli e2e degli stage 31–39 includono ora tutto l'universo nella mappa (nodi 301–400, boss 310…400). Screenshot in `docs/test-evidence/245-stage-40/`.

### Stage 39 "Temporale": livelli 381–390, tutte le meccaniche dell'universo 4 insieme (#244, #102)

- **Dieci figure in pixel art originale** sul temporale (`scripts/stages/stage-39.ts`, nono stage dell'universo 4, completo): nuvola temporalesca, il fulmine, l'ombrello, faro nella tempesta, l'onda, albero nel vento, nave nella tempesta, dopo la pioggia (arcobaleno), nuvola di pioggia e il boss, la tempesta (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-39.png`; nomi IT/EN.
- **Novità: tutto.** Gallerie (#99) e lucchetto (1–2 chiavi, 2–3 pixel chiusi) e **marrone** su ogni livello; dal 382 ognuno aggiunge almeno due tra pellicola (7 livelli), pietre (7) e secchielli coperti (~30%, 7); il boss le ha tutte. Nessuna card nuova e nessun livello "molto facile". Dal 382 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 71 · 56 · 56 · 54,5 · 54,5 · 56,5 · 57 · 55,5 · 41,5 · 23%, media 52,55% (obiettivo ~52–53%, più dura dello stage 38, 55,55%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver; 389 e boss restano sotto il tetto di sparatori della regola 7.
- Nessuna modifica a `src/core` oltre alle chiavi IT/EN in `src/core/i18n.ts`.
- Test: unit in `tests/stage39.test.ts` (chiavi IT/EN, universo e stage, livelli 381–390, tela, galleria, chiave, lucchetto e marrone su ogni livello senza card, almeno due tra pellicola/pietre/coperti dal 382, pixel secondari, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-39.spec.ts`: la mappa mostra lo stage 39 dopo il 380 con solo il 381 giocabile, il 381 si gioca fino alla vittoria a 360×640 e 412×915 senza card, il 387 e il boss 390 si giocano fino alla vittoria con i lucchetti aperti; gli e2e degli stage 31–38 includono ora anche lo stage 39 nella mappa (nodi 301–390, boss 310…390). Screenshot in `docs/test-evidence/244-stage-39/`.

### Stage 38 "Mongolfiere": livelli 371–380, gallerie + lucchetto + marrone (#243, #102)

- **Dieci figure in pixel art originale** sulle mongolfiere (`scripts/stages/stage-38.ts`, ottavo stage dell'universo 4, completo): mongolfiera a strisce, la cesta, il bruciatore, due mongolfiere, mongolfiera a cuore, tra le nuvole, l'aeronauta, volo notturno, la festa delle mongolfiere e il boss, la grande mongolfiera (14×14, a spicchi, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-38.png`; nomi IT/EN.
- **Combinazione nuova: gallerie + lucchetto** (#99) su ogni livello (galleria di 5–6 corsie, 1–2 chiavi e 2–3 pixel chiusi), con il **marrone** (cesti e funi) su tutte le figure e le meccaniche già note: pellicola (4 livelli), pietre (5) e secchielli coperti (~30%, 4). Nessuna card nuova (galleria e lucchetto si sono già visti) e nessun livello "molto facile". Dal 372 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 75,5 · 55,5 · 60,5 · 58,5 · 60 · 56,5 · 61 · 59 · 44,5 · 24,5%, media 55,55% (obiettivo ~55–56%, più dura dello stage 37, 58,0%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver; 379 e boss restano sotto il tetto di sparatori della regola 7.
- Nessuna modifica a `src/core` oltre alle chiavi IT/EN in `src/core/i18n.ts`.
- Test: unit in `tests/stage38.test.ts` (chiavi IT/EN, universo e stage, livelli 371–380, tela, galleria, chiave, lucchetto e marrone su ogni livello senza card, pixel secondari, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-38.spec.ts`: la mappa mostra lo stage 38 dopo il 370 con solo il 371 giocabile, il 371 si gioca fino alla vittoria a 360×640 e 412×915 senza card, il 377 e il boss 380 si giocano fino alla vittoria con i lucchetti aperti; gli e2e degli stage 31–37 includono ora anche lo stage 38 nella mappa (nodi 301–380, boss 310…380). Screenshot in `docs/test-evidence/243-stage-38/`.

### Stage 37 "Uccelli": livelli 361–370, gallerie + pellicola (#242, #102)

- **Dieci figure in pixel art originale** sugli uccelli (`scripts/stages/stage-37.ts`, settimo stage dell'universo 4, completo): gabbiano, pinguino, fenicottero, colibrì, pellicano, pulcinella di mare, cacatua, falco, pavone e il boss, l'uccello di fuoco (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-37.png`; nomi IT/EN.
- **Combinazione nuova: gallerie + pellicola** (#99) su ogni livello (galleria di 5–6 corsie, pellicola 2–4), con le meccaniche già note: pietre (1–3, su 8 livelli su 10), secchielli coperti (~30%, su 5) e marrone. Nessuna card nuova (galleria e pellicola si sono già viste) e nessun livello "molto facile". Dal 362 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 79 · 60,5 · 58 · 61,5 · 64 · 59,5 · 61 · 58,5 · 47,5 · 30,5%, media 58,0% (obiettivo ~57%, un po' più dura dello stage 36, 58,7%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver; 369 e boss restano sotto il tetto di sparatori della regola 7.
- Nessuna modifica a `src/core`.
- Test: unit in `tests/stage37.test.ts` (chiavi IT/EN, universo e stage, livelli 361–370, tela, galleria e pellicola su ogni livello senza card, pixel secondari, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-37.spec.ts`: la mappa mostra lo stage 37 dopo il 360 con solo il 361 giocabile, il 361 si gioca fino alla vittoria a 360×640 e 412×915 senza card, il 367 e il boss 370 si giocano fino alla vittoria; gli e2e degli stage 31–36 includono ora anche lo stage 37 nella mappa (nodi 301–370, boss 310…370). Screenshot in `docs/test-evidence/242-stage-37/`.

### Stage 36 "Nuvole": livelli 351–360 (#241, #102)

- **Dieci figure in pixel art originale** sul cielo (`scripts/stages/stage-36.ts`, sesto stage dell'universo 4, completo): nuvoletta con il sole, arcobaleno, mongolfiera, aquilone, aereo di linea, uccellino, temporale con fulmine, sole, luna e stelle e il boss, il castello nel cielo (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-36.png`; nomi IT/EN.
- **Gallerie su ogni livello** (#99): nessun debutto e nessuna card nuova (la card della galleria si è vista al 341 e non ricompare); ogni livello ha una galleria di 5–6 corsie con le meccaniche già note: pellicola (2–4), pietre (1–3), secchielli coperti (~30%) e marrone. Nessun livello "molto facile". Dal 352 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 83,5 · 59,5 · 62 · 61 · 58,5 · 63 · 60,5 · 62 · 45,5 · 31,5%, media 58,7% (obiettivo ~59%, un po' più dura dello stage 35, 60,95%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver. 359 e boss restano sotto il tetto di sparatori della regola 7 (secchielli da 18 e 16 munizioni).
- Nessuna modifica a `src/core`.
- Test: unit in `tests/stage36.test.ts` (chiavi IT/EN, universo e stage, livelli 351–360, tela, galleria e meccaniche note senza card, pixel secondari, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-36.spec.ts`: la mappa mostra lo stage 36 dopo il 350 con solo il 351 giocabile, il 351 si gioca fino alla vittoria a 360×640 e 412×915 senza card, il 357 e il boss 360 si giocano fino alla vittoria; gli e2e degli stage 31–35 includono ora anche lo stage 36 nella mappa (nodi 301–360, boss 310…360). Screenshot in `docs/test-evidence/241-stage-36/`.

### Stage 35 "Pirati": livelli 341–350, debutto delle corsie cieche (#240, #102, #99)

- **Dieci figure in pixel art originale** sui pirati (`scripts/stages/stage-35.ts`, quinto stage dell'universo 4, completo): bandiera pirata, nave nera, bordata di cannone, la X del tesoro, uncino, pappagallo pirata, bussola, forziere, timone e il boss, il capitano (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-35.png`; nomi IT/EN.
- **Debutto della galleria sul nastro** (#99): il 341 (la bandiera, 11×9) è l'unico livello molto facile dello stage (100% a caso) e ha una galleria di 6 corsie (`special: { tunnel: 6 }`) senza altre meccaniche, con la card `tunnel` una tantum già implementata; nastro 2 e slot 3 solo al debutto. Dal 342 ogni livello ha una galleria di 5–6 corsie insieme a pellicola, pietre, secchielli coperti e marrone già noti (pellicole 2–4, pietre 2–3, coperti ~30%); nessuna card nuova. Dal 342 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2** (3 solo al 341): mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 60,5 · 62,5 · 59,5 · 61,5 · 60,5 · 60,5 · 67,5 · 47,5 · 29,5%, media 60,95% (obiettivo ~61%, un po' più dura dello stage 34, 62,25%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver. Il boss usa secchielli da 16 munizioni: con 24 e la galleria il win rate cadeva sotto il 5%.
- **Regola condivisa** (`src/core/curveReport.ts`): `tunnel` entra in `MECHANICS` (come era stato per `film`), così la regola "una novità ogni 20 livelli" e le combinazioni della curva trattano la galleria come meccanica; il debutto al 341 chiude la finestra 341–360.
- Test: unit in `tests/stage35.test.ts` (chiavi IT/EN, universo e stage, livelli 341–350, tela, debutto della galleria e card una tantum, galleria nei livelli seguenti senza card nuove, pixel secondari, nastro e slot, curva, media, boss, finestra di novità, sblocco); `tests/tunnel.test.ts`: 341 è il primo livello con una galleria. E2e `e2e/stage-35.spec.ts`: la mappa mostra lo stage 35 dopo il 340 con solo il 341 giocabile, il 341 mostra la card della galleria a 360×640 e 412×915 e si gioca fino alla vittoria, la card non si ripete, il 342 si gioca senza card, il boss 350 si gioca fino alla vittoria; gli e2e degli stage 31–34 includono ora anche lo stage 35 nella mappa (nodi 301–350, boss 310/320/330/340/350). Screenshot in `docs/test-evidence/240-stage-35/`.

### Stage 34 "Isola": livelli 331–340 (#239, #102)

- **Dieci figure in pixel art originale** sull'isola (`scripts/stages/stage-34.ts`, quarto stage dell'universo 4, completo): palma da cocco, faro, capanna di palma, vulcano, tartaruga verde, granchio di sabbia, mappa del tesoro, amaca, falò e il boss, l'isola (14×12, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-34.png`; nomi IT/EN.
- **Meccaniche**: pellicola (nota dal 301), pietre (note dal 261), secchielli coperti (noti dal 281) e marrone; nessuna card nuova e nessun'altra meccanica. Pellicole: 2 nella palma, 3 in faro, capanna e tartaruga e granchio, 4 in vulcano, mappa, amaca e falò, 5 nel boss; pietre 2 nei primi tre livelli, 3 dal quarto; secchielli coperti circa il 30%. Nessun livello molto facile (non è un debutto); dal 332 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 82 · 69 · 63,5 · 63,5 · 65,5 · 67 · 57,5 · 74 · 52,5 · 28%, media 62,25% (obiettivo ~63%, un po' più dura dello stage 33, 64,25%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit in `tests/stage34.test.ts` (chiavi IT/EN, universo e stage, livelli 331–340, tela, pellicole, pietre, coperti e marrone, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-34.spec.ts`: la mappa mostra lo stage 34 dopo il 330 con solo il 331 giocabile, il 331 si gioca fino alla vittoria a 360×640 e 412×915, il boss 340 si gioca fino alla vittoria; gli e2e degli stage 31, 32 e 33 includono ora anche lo stage 34 nella mappa.

### Stage 33 "Abissi": livelli 321–330 (#238, #102)

- **Dieci figure in pixel art originale** sugli abissi (`scripts/stages/stage-33.ts`, terzo stage dell'universo 4, completo): ancora affondata, pesce abissale con la lanterna, medusa degli abissi, calamaro gigante, relitto, forziere, sottomarino, pesce spada, palombaro e il boss, il kraken (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-33.png`; nomi IT/EN.
- **Meccaniche**: pellicola (nota dal 301), chiave e lucchetto (noti dal 261) e marrone; nessuna card nuova e nessun'altra meccanica. Pellicole: 3 nell'ancora, 2 nel pesce abissale, 3 in medusa e calamaro, 4 in relitto, pesce spada e palombaro, 5 nel forziere, 6 nel sottomarino, 7 nel boss; ogni livello ha una chiave e 2 lucchetti (il boss 2 chiavi e 3 lucchetti). Nessun livello molto facile (non è un debutto); dal 322 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 88,5 · 69,5 · 71 · 67 · 69 · 64,5 · 61,5 · 73 · 51 · 27,5%, media 64,25% (obiettivo ~65%, un po' più dura dello stage 32, 67,05%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit in `tests/stage33.test.ts` (chiavi IT/EN, universo e stage, livelli 321–330, tela, pellicole, chiavi, lucchetti e marrone, nastro e slot, curva, media, boss, sblocco); e2e `e2e/stage-33.spec.ts`: la mappa mostra lo stage 33 dopo il 320 con solo il 321 giocabile, il 321 si gioca fino alla vittoria a 360×640 e 412×915, il boss 330 si gioca fino alla vittoria; gli e2e degli stage 31 e 32 includono ora anche lo stage 33 nella mappa.

### Stage 32 "Barriera corallina": livelli 311–320 (#237, #102)

- **Dieci figure in pixel art originale** sulla barriera (`scripts/stages/stage-32.ts`, secondo stage dell'universo 4, completo): alghe, pesce pagliaccio, cavalluccio marino, stella della barriera, tridacna, tartaruga marina, ramo di corallo, polpo, pesce angelo e il boss, la barriera (14×14, la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-32.png`; nomi IT/EN.
- **Meccaniche**: quelle dell'universo 3 più pellicola (già nota dal 301, nessuna card nuova) e marrone; nessun'altra. Pellicole: 2 nelle alghe, 3 in pagliaccio e cavalluccio, 4 in stella e tridacna, 5 nella tartaruga, 7 nel corallo, 6 in polpo e pesce angelo, 8 nel boss. Nessun livello molto facile (non è un debutto); dal 312 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 3.
- **Curva** a dente di sega (#88): vittorie a caso 86,5 · 74,5 · 73,5 · 66,5 · 70 · 73,5 · 67 · 73 · 58,5 · 27,5%, media 67,05% (obiettivo ~66%, un po' più dura dello stage 31, 68,05%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver.
- **Finestre di novità** (#157): `MECHANICS` in `src/core/curveReport.ts` conta ora anche `film`, così il debutto della pellicola al 301 vale come novità della finestra 301–320 (senza, il test «nessuna finestra di 20 livelli senza novità» fallirebbe appena la finestra si completa).
- `e2e/stage-31.spec.ts` aggiornato: la mappa dell'universo 4 mostra ora anche lo stage 32 (bloccato) e il boss 320.
- Test: unit in `tests/stage32.test.ts` (chiavi IT/EN, universo e stage, livelli 311–320, tela, pellicole e marrone, nastro e slot, curva, media, boss); e2e `e2e/stage-32.spec.ts`: la mappa mostra lo stage 32 dopo il 310 con solo il 311 giocabile, il 311 si gioca fino alla vittoria a 360×640 e 412×915, il boss 320 si gioca fino alla vittoria.

### Universo 4 "Mare e cielo" e stage 31 "Spiaggia": livelli 301–310, debutto della pellicola colorata (#236, #102)

- **Nasce l'universo 4 "Mare e cielo"** (IT/EN, tela fino a 14×14): si apre completando il livello 300, l'ultimo dell'universo 3, e la mappa e l'album lo mostrano come gli altri. Per ora ha solo lo stage 31 (completo): gli altri arrivano con #102.
- **Dieci figure in pixel art originale** sulla spiaggia (`scripts/stages/stage-31.ts`): secchiello, castello di sabbia, ombrellone, pallone, infradito, barca a vela, palma, torre del bagnino, tramonto e il boss, la spiaggia (14×13). Foglio di anteprima in `docs/levels/stage-31.png`; nomi IT/EN.
- **Il 301 è il debutto della pellicola** (#98): molto facile (vittorie a caso 100%), due pellicole in mezzo al secchiello (gialla su un pixel rosso, blu su un pixel giallo); la card compare una volta, verificata a 360×640 e 412×915. Dal 302 ogni livello ha pellicole (3 nel castello e nell'ombrellone, 4 in pallone e infradito, 7 in barca e torre, 5 nella palma, 6 nel tramonto, 7 nel boss) accanto al marrone e ai secondari già noti, nessun'altra meccanica.
- **Nastro 2, slot 2** (3 solo al 301): mai sopra la fine dell'universo 3. Dal 302 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 71,5 · 72 · 68 · 72,5 · 67,5 · 71 · 71 · 58,5 · 28,5%, media 68,05% (obiettivo ~68%, più facile della fine dell'universo 3, 55,8%); il boss è il più duro dello stage e sopra il pavimento dell'universo (22%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sull'universo 4, sullo stage e sullo sblocco dopo il 300 (`tests/stage31.test.ts`); e2e `e2e/stage-31.spec.ts`: la mappa si apre sull'universo 4 dopo il 300, il 301 mostra la card della pellicola a due formati di telefono e si gioca fino alla vittoria, il 302 si gioca con le pellicole senza card. `tests/film.test.ts`: il 301 è il primo livello con pellicole.

### Meccanica: corsie cieche, galleria sul nastro (#99, epic #87)

- **Regola** (`src/core/level.ts`, condivisa da `sim.ts`, solver e `levelWinRate` tramite `levelLanes`): le corsie in `tunnels` sono **vuote** (`buildLanes(w, h, tunnels)`): un secchiello che le attraversa non spara, e i pixel davanti vanno colpiti dagli altri lati. La lunghezza del nastro non cambia e non c'è stato nuovo: la chiave di memo del solver è invariata.
- **Formato livello**: campo `tunnels` (indici di corsia in ordine di `buildLanes`). `parseLevel`/`parseTunnels` rifiutano indici non interi o fuori nastro, doppi, **non contigui** (la galleria è un tratto solo, non scavalca l'angolo d'ingresso), la galleria su **tutto** il nastro, un pixel senza nessuna corsia fuori dalla galleria (e dalle pietre) e una chiave raggiungibile solo dalla galleria, con errori chiari.
- **Generatore**: `special: { tunnel: n }` (`placeTunnel`) sceglie col seed un tratto contiguo di `n` corsie che lascia raggiungibili pixel e chiavi; è un campo del livello, non dell'overlay, e senza `tunnel` non consuma il generatore: **nessun livello esistente cambia** (`gen:levels --check` invariato, `levels.json` senza `tunnels`). `curve.ts` conta `tunnel` fra le meccaniche.
- **Grafica** (`src/core/tunnel.ts`, `drawTunnel` in `src/game/ui.ts`, solo token di `theme.ts`, nessun asset): tetto opaco di pietra grigia con contorno d'inchiostro, cresta chiara, un traversino per ogni corsia cieca e un imbocco scuro a ciascuna estremità, quindi leggibile anche senza colore. Sta dentro l'anello del nastro (mai su tela, slot, colonne o testi), segue gli angoli, e sta sopra i secchielli (profondità 5,5): entrano da un imbocco e riemergono dall'altro. Statica: non c'è movimento da ridurre.
- **Suggerimento una tantum** (`onboarding.ts`, card `tunnel`) e pagina "regola sbloccata" in "Come si gioca" con la stessa illustrazione (`tipArt.ts`); testi IT + EN in `i18n.ts`.
- **Livello di debutto d'esempio** `e2e/fixtures/tunnel-debut.json` (generato da `tunnel-debut.ts`: cuore 8×8, galleria su 6 corsie che gira un angolo, fascia "molto facile"), servito dalla build e2e `--mode tunnel-debut`, come farà il livello 341 del ticket #102. Nessun livello di stage nuovo.
- Test: unit in `tests/tunnel.test.ts` (corsie vuote, errori e casi limite di `parseTunnels`/`parseLevel`, sim = `runLoop`, solver con galleria risolvibile e irrisolvibile, `levelWinRate`, generatore deterministico e livelli esistenti intatti, onboarding, chiavi IT/EN, geometria del tetto a 360×640 e 412×915); e2e `e2e/tunnel.spec.ts` (card al debutto, galleria che non copre nulla, partita fino alla vittoria, pagina "Come si gioca", IT, card non ripetuta). Screenshot in `docs/test-evidence/99-corsie-cieche/`.

### Meccanica: pellicola colorata (#98, epic #87)

- **Regola** (`src/core/rules.ts`, condivisa da `sim.ts`, solver, `levelWinRate`, anticipazioni e suggerimenti): un pixel sotto una pellicola di un primario accetta solo un colpo **di quel** primario, che toglie la pellicola e consuma una munizione senza dipingere (`HitResult.tore`, `HitEvent.tore`); poi si dipinge normalmente. La pellicola blocca la corsia come ogni pixel non finito. Lo stato `film[]` sta nel `Board` e nella chiave di memo del solver; `paintNeeds(targets, ice, film)` conta il colpo in più sul colore **della pellicola** (non del pixel).
- **Formato livello**: nell'`overlay` `r`/`y`/`b` = pellicola di quel primario (`Level.film`). `parseLevel` rifiuta la pellicola su marrone, su un pixel che contiene già quel colore e su una cella vuota, con errori chiari. Un'unica lettera per cella: la pellicola non può convivere con ghiaccio, lucchetto, chiave o pixel nascosto.
- **Generatore**: `special: { film: n }` piazza le pellicole per ultime dallo stesso shuffle (colore scelto col seed fra quelli che il pixel non ha), così **nessun livello esistente cambia** (`gen:levels --check` verde, `levels.json` invariato). `curve.ts` conta `film` fra le meccaniche del livello.
- **Grafica** (`src/core/film.ts`, `drawFilm` in `src/game/ui.ts`, solo token di `theme.ts`, nessun asset): velo traslucido del colore, bordo tratteggiato d'inchiostro e dischetto bianco con la forma del primario (● rosso, ▲ giallo, ■ blu), quindi leggibile anche senza colore; animazione di strappo (`peelFrame`, 380 ms, solo dissolvenza con movimento ridotto).
- **Suggerimento una tantum** (`onboarding.ts`, card `film`) e pagina "regola sbloccata" in "Come si gioca", con la stessa illustrazione (`tipArt.ts`); testi IT + EN in `i18n.ts`.
- **Livello di debutto d'esempio** `e2e/fixtures/film-debut.json` (generato da `film-debut.ts`: cuore 8×8, due pellicole, fascia "molto facile"), servito dalla build e2e `--mode film-debut` come farà il livello 301 del ticket #102. Nessun livello di stage nuovo.
- Test: unit in `tests/film.test.ts` (regole, errori di `parseLevel`, solver con film risolvibile/irrisolvibile e chiave di memo, `runLoop` = simulazione, `levelWinRate`, generatore deterministico e livelli esistenti intatti, onboarding, chiavi IT/EN, geometria e contrasto, blocchi); e2e `e2e/film.spec.ts` (card al debutto, pellicole strappate fino alla vittoria, pagina "Come si gioca", IT, card non ripetuta; 360×640 e 412×915). Screenshot in `docs/test-evidence/98-pellicola/`.

### Playtest agent dell'universo 3, turno T22 (#68, #101, #225, epic #66)

- **Report del turno T22** in `docs/reports/2026-11-21-playtest-agent-universo-3-t22.md` (2 agent con `seenCards`, S29 e S30): 20 livelli vinti al 1° tentativo, 0 bug. **La card "Perché è tornato" arriva a inizio del primo livello utile** (281 e 291), non più dopo il primo ritorno come in T20: #225 verificato sul punto principale. Nuove ipotesi sui testi nel report, senza ticket.
- Schede in `docs/playtest/sessioni/T22/` (solo JSON, senza screenshot).

### Testi e layout dal playtest T21: "max 1 secchiello", banner sul titolo, pannello finale (#229, epic #66)

- **Singolare nei testi con un conteggio** (`src/core/i18n.ts`): `translate` usa la variante `<chiave>.one` quando `n` o `moves` vale esattamente 1 (stessa lingua, mai un ripiego in inglese). Nuove voci IT + EN: `change.belt.fact.one` ("Nastro: max 1 secchiello" / "Belt: max 1 bucket", livelli 290 e 300), `tip.belt.body.one` (card "Nastro pieno") e `win.summary.one` ("completato in 1 mossa" / "painted in 1 move"). Gli altri conteggi restano al plurale.
- **Il banner "Quadro più grande" (e gli altri banner di novità) non copre più il nome del livello** (296 e 299, 360×640): si appende sotto la riga del sottotitolo, a 8 px, invece di partire a y=88.
- **Pannello di vittoria**: la riga `win.summary` ("… completato in 21 mosse") va a capo su due righe nei telefoni stretti e si sovrapponeva al messaggio di fine stage (livello 300). `winPanelLayout` ora riserva due righe a ciascuno dei due testi (pannello più alto di 52 px senza ricompensa, 46 con); tutte le posizioni sotto sono slittate di conseguenza.
- Test: unit (`tests/i18n.test.ts`: singolare e plurale IT/EN, 0/2/12, conteggio come testo, chiavi senza `.one`, parità `.one` tra le lingue; `tests/winPanel.test.ts`: due righe per testo senza sovrapposizioni); e2e `e2e/text-layout-229.spec.ts` (livelli 290, 296, 299, 300 e pannelli di fine stage 10 e 300, 360×640 e 412×915, IT/EN: nessun testo sovrapposto, `checkOnScreen`); screenshot prima/dopo in `docs/test-evidence/229-testi-layout/` (il "prima" del plurale è nei test unit: gli screenshot "prima" dei banner 290/300 non sono stati tenuti perché già col testo corretto).

### Playtest: salvataggio con tutte le card già viste, per misurare #225 (#230, epic #66)

- **Campo `seenCards` nella config del turno** (o del singolo agent, che prevale; `false` lo spegne): `true` parte con tutte le card delle meccaniche già viste tranne "Perché è tornato" e "Corsia bloccata", una lista indica le card da lasciare. Senza il campo il salvataggio è quello di sempre (turni esistenti riproducibili). Il livello 1 mantiene l'onboarding. Errori chiari su card inesistenti o forma sbagliata.
- Test: unit in `tests/playtest.test.ts` (salvataggio generato, card ancora da vedere, default invariato, config non valida); lo smoke e2e del harness (`e2e/playtest-harness.spec.ts`) copre anche un agent con l'opzione. Docs: `scripts/playtest/README.md`, `docs/playtest/protocollo-agent.md` §8.

### Playtest agent dell'universo 3, turno T21 (#68, #101, epic #66)

- **Report del turno T21** in `docs/reports/2026-11-20-playtest-agent-universo-3-t21.md` (4 agent sulla build con #225: 281–290 ×2, 241–246, 291–300): 34 sessioni·livello vinte, tutte al 1° tentativo, boss 290 senza muro, 0 bug del gioco (due segnalazioni dell'agent riprodotte e scartate: tocco fuori dal pulsante). Il turno non basta per misurare #225 (le card vecchie restano da vedere nei salvataggi dei playtest e ritardano la coda). Schede in `docs/playtest/sessioni/T21/`.

### Card "Perché è tornato" e "Corsia bloccata" anticipate, suggerimenti degli ingorghi più chiari (#225, epic #66)

- **Le due card arrivano all'inizio del primo livello in cui il caso può succedere**, non dopo il primo ingorgo (T20: 3 agent su 3 vedevano "Perché è tornato" solo dopo averlo subito, ai livelli 246, 287 e 298). `levelCases` (`src/core/leftover.ts`) prevede su ogni secchiello della tela intatta se può tornare con vernice avanzata o restare senza tiri; `tipsAnticipated` (`src/core/onboarding.ts`) le mette dopo le card delle meccaniche nuove, una per livello, e solo dopo la card degli slot (il livello 2 la mostra al primo ritorno e resta a una sola card). Le card già viste restano viste: nessuna migrazione dei salvataggi.
- **Suggerimenti `escape.*` più chiari** (IT + EN, sempre su una riga): "Lancia prima uno senza ↩: si svuota", "Tutti tornerebbero: …" al posto di "Nessun lancio sicuro"; la card "Perché è tornato" dice anche che senza ↩ il secchiello si svuota.
- **Salvataggi dei playtest** (`scripts/playtest/saves.ts`): le due card nuove restano non viste per i livelli del pacchetto pianificato, come le altre.
- **Pietre che bloccano un tiro (punto 3 del ticket)**: non fatto, serve una decisione di design (nessun nuovo asset) ed era solo un'ipotesi; resta una nota nella PR.
- Test: unit (`tests/onboarding.test.ts`, `tests/leftover.test.ts`: prima occorrenza, ordine, casi limite, salvataggi vecchi; `tests/playtest.test.ts` aggiornato; i18n già coperto dal confronto delle chiavi IT/EN); e2e `e2e/anticipa-card-225.spec.ts`; screenshot 360×640 e 412×915 in `docs/test-evidence/225-anticipa-card/`.

### Playtest agent dell'universo 3 (#68, #101, epic #66)

- **Report del turno T20** in `docs/reports/2026-11-19-playtest-agent-universo-3.md` (3 agent, livelli 241–250, 281–289, 291–300): 29 livelli vinti, 28 al 1° tentativo, 0 bug; confermata da 3 agent su 3 la card "Perché è tornato" troppo tardiva (ticket #225), il resto sono ipotesi. Le tre schede JSON sono in `docs/playtest/sessioni/T20/` (senza screenshot).

### Stage 30 "Luna park": livelli 291–300, ultimo stage dell'universo 3 (#208, #101)

- **Dieci figure in pixel art originale** sul luna park (`scripts/stages/stage-30.ts`): zucchero filato, autoscontro, mela caramellata, palloncini e freccette, tazze rotanti, casa degli spettri, montagne russe, tiro a segno, nave dei pirati e il boss, la ruota panoramica (14×14, 136 pixel: la figura più grande dello stage). Foglio di anteprima in `docs/levels/stage-30.png`; nomi IT/EN.
- **Tutte le meccaniche insieme**: dal 292 ogni livello ha ghiaccio, pixel nascosti, chiavi e lucchetti, pietre e secchielli coperti, con il marrone in ogni disegno; la combinazione completa ice+hidden+brown+stone+lock+covered è comparsa al 282 (stage 29) e riempie anche la finestra di novità 281–300, quindi qui non c'è un debutto e nessun livello è molto facile. Il respiro (291) resta su brown+stone+lock+covered. ≥ 30% di pixel secondari o marroni dal 292.
- **Boss finale con nastro 1 e 3 slot** (300): come il terminal, mai sopra la fine dell'universo 2 (slot ≤ 3, nastro ≤ 2); gli altri livelli restano a nastro 2 e slot 2.
- **Curva** a dente di sega (#88): vittorie a caso 83,5 · 63 · 60 · 53,5 · 61 · 62,5 · 52 · 56 · 40 · 26,5%, media 55,8% (obiettivo di fine universo ~56%; stage 29: 58,7%), boss più duro 26,5% (≥ 25%). Ogni livello è dimostrato risolvibile dal solver.
- **Report della curva dell'universo 3** in `docs/reports/2026-11-19-curva-universo-3.md` (livelli 201–300; rigenerati `curva-difficolta.json` e `.png`): primo stage 74%, ultimo 56%, boss più duro 25%, nessun avviso nuovo; con la proposta (non eseguita) del playtest agent sull'universo 3.
- Test: unit sullo stage (`tests/stage30.test.ts`: nomi IT/EN, 291–300, tela ≤ 14×14, boss la figura più grande, chiavi, lucchetti, pietre e coperti, combinazione completa e finestra di novità, ≥ 30% secondari, nastro 1 solo sul boss, curva, media); e2e `e2e/stage-30.spec.ts`: la mappa dell'universo 3 mostra lo stage 30 dopo il 290, il 291 e il 292 si giocano fino alla vittoria.

### Stage 29 "Aeroporto": livelli 281–290 (#207, #101)

- **Dieci figure in pixel art originale** sull'aeroporto (`scripts/stages/stage-29.ts`): bagaglio a mano, carta d'imbarco, manica a vento, torre di controllo, elicottero, turbina, aereo a elica, hangar, jumbo jet e il boss, il terminal (14×13). Foglio di anteprima in `docs/levels/stage-29.png`; nomi IT/EN.
- **Tutte le meccaniche insieme**: dal 282 ogni livello ha ghiaccio, pixel nascosti, chiavi e lucchetti, pietre e secchielli coperti, con il marrone nel disegno (tranne l'aereo a elica); è la combinazione nuova ice+hidden+brown+stone+lock+covered, mai vista prima. Il respiro (281) resta su brown+stone+lock+covered. Nessun debutto, quindi nessun livello molto facile. ≥ 30% di pixel secondari o marroni dal 282.
- **Primo boss con nastro 1** (290, mai insieme a slot 1): con nastro 1 e slot 2 il terminal si vinceva a caso circa 0%, quindi ha 3 slot, come il boss dello stage 20 (mai sopra la fine dell'universo 2). Gli altri livelli restano a nastro 2 e slot 2.
- **Curva** a dente di sega (#88): vittorie a caso 80,5 · 67 · 64 · 54 · 63,5 · 65,5 · 60 · 58 · 45,5 · 28,5%, media 58,7% (stage 28: 59,4%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage29.test.ts`: nomi IT/EN, 281–290, tela ≤ 14×14, chiavi, lucchetti, pietre e coperti, combinazione completa dal 282 e finestra di novità, ≥ 30% secondari, nastro 1 solo sul boss, curva, media); e2e `e2e/stage-29.spec.ts`: la mappa dell'universo 3 mostra lo stage 29 dopo il 280, il 281 e il 282 si giocano fino alla vittoria.

### Stage 28 "Monumenti": livelli 271–280 (#206, #101)

- **Dieci figure in pixel art originale** sui monumenti (`scripts/stages/stage-28.ts`): piramide di Giza, obelisco, torre pendente, moai, Stonehenge, Big Ben, Statua della Libertà, Torre Eiffel, Taj Mahal e il boss, il Colosseo (14×11). Foglio di anteprima in `docs/levels/stage-28.png`; nomi IT/EN.
- **Lucchetto, pietra e marrone insieme**: ogni livello ha chiavi, lucchetti, pietre accanto alla figura e marrone nel disegno; niente ghiaccio né pixel nascosti. Stonehenge (275) aggiunge i secchielli coperti: la combinazione nuova che la finestra di novità 261–280 (#157) richiede, perché brown+stone+lock esiste già dal 221. Nessun debutto, quindi nessun livello molto facile. ≥ 30% di pixel secondari o marroni dal 272.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88): vittorie a caso 80,5 · 65,5 · 65 · 57 · 62,5 · 66,5 · 56 · 62,5 · 54 · 25%, media 59,4% (stage 27: 60,8%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage28.test.ts`: nomi IT/EN, 271–280, tela ≤ 14×14, chiavi, lucchetti e pietre, marrone, secchielli coperti solo al 275 e finestra di novità, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-28.spec.ts`: la mappa dell'universo 3 mostra lo stage 28 dopo il 270, il 271 e il 272 si giocano fino alla vittoria.

### Stage 27 "Circo": livelli 261–270 (#205, #101)

- **Dieci figure in pixel art originale** sul circo (`scripts/stages/stage-27.ts`): palloncino, cappello da clown, popcorn, biglietto, cannone, cilindro magico, trapezio, leone, clown e il boss, il tendone (13×14). Foglio di anteprima in `docs/levels/stage-27.png`; nomi IT/EN.
- **Lucchetto e secchiello coperto insieme**: ogni livello ha secchielli coperti (30–40%), chiavi e lucchetti, accanto ai secondari; nessun'altra meccanica (niente ghiaccio, pixel nascosti o pietre). Nessun debutto, quindi nessun livello molto facile. ≥ 30% di pixel secondari o marroni dal 262.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88): vittorie a caso 92 · 64 · 63 · 54 · 70 · 70 · 53 · 62 · 56 · 25,5%, media 60,8% (stage 26: 63,4%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage27.test.ts`: nomi IT/EN, 261–270, tela ≤ 14×14, secchielli coperti, chiavi e lucchetti, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-27.spec.ts`: la mappa dell'universo 3 mostra lo stage 27 dopo il 260, il 261 e il 262 si giocano fino alla vittoria.

### Difficoltà di ogni livello e stage, calcolata in core (#72, epic #70)

- **Una sola definizione** in `src/core/difficulty.ts` (pura, niente Phaser/DOM): tabella `DIFFICULTY` con `version` 1 e le soglie congelate del research #71 (Facile ≥ 85%, Normale ≥ 65% e < 85%, Difficile < 65% sul win rate casuale); `levelDifficulty(winRate, level)` → `{ band, boss, veryEasy }` (il boss è un flag, non una fascia; `veryEasy` = `CURVE.veryEasy`, interno); `stageDifficulty(levels)` = media dei win rate dei 10 livelli, `undefined` se lo stage non è completo. Nessuna seconda formula: nastro e slot pesano già nel win rate (#75).
- **Persistenza in un file affiancato** `src/levels/difficulty.json` (versione della tabella + per livello `specHash`, `winRate`, fascia), non in `levels.json`: le PR degli stage non vanno in conflitto. `npm run gen:levels` misura il win rate solo dei livelli il cui spec è cambiato (incrementale) e ricalcola le fasce; un livello nuovo riceve l'etichetta senza toccare gli altri. `--check` fallisce se il file manca, ha un'altra versione della tabella, una fascia diversa da quella ricalcolata o non copre esattamente i livelli di `levels.json`; in tal caso stampa la tabella dei livelli che cambiano fascia. **I win rate dei livelli esistenti non cambiano** (`levels.json` identico).
- **CI**: errore se la fascia calcolata contraddice quella dichiarata in `curve.difficulty: { band, why }` nella spec (accanto a `easyBoss`) o se manca il motivo; solo informative: livelli entro 3 punti da una soglia (67 oggi), fasce `winRate` di spec che attraversano una soglia (91) e stage il cui boss ha più nastro o slot dei livelli 2–9 (stage 20).
- **Report**: `scripts/difficulty-report.ts` stampa per stage quanti livelli Facile/Normale/Difficile, la fascia del boss e il valore dello stage, e aggiunge `band` a `docs/reports/curva-difficolta.json`, tutto dalla stessa funzione.
- Test (`tests/difficulty.test.ts`, soglia di coverage 100% per `difficulty.ts` in `vitest.config.ts`): boundary esatti 0,85 / 0,65, un livello più duro aggiunto non cambia le etichette dei vecchi, monotonia di nastro e slot sul win rate misurato, una leva sola cambia la fascia, stage incompleto, versione nel file salvato, win rate salvato = `levelWinRate`, determinismo. Fuori ambito: UI (#73).

### Stage 26 "Sport": livelli 251–260 (#204, #101)

- **Dieci figure in pixel art originale** sullo sport (`scripts/stages/stage-26.ts`): pallone da calcio, pallone da basket, racchetta, trofeo, scarpa da corsa, occhialini da nuoto, porta, nuotatore, medaglia e il boss, lo stadio (14×13). Foglio di anteprima in `docs/levels/stage-26.png`; nomi IT/EN.
- **Secchielli coperti e marrone insieme**, con chiavi e lucchetti: ogni livello ha secchielli coperti (30–40%), chiavi, lucchetti e pixel marroni, accanto ai secondari; nessun'altra meccanica (niente ghiaccio, pixel nascosti o pietre). Nessun debutto, quindi nessun livello molto facile. ≥ 30% di pixel secondari o marroni dal 252.
- **`covered` tra le meccaniche del report della curva** (`MECHANICS` in `src/core/curveReport.ts`): con 260 livelli la finestra 241–260 è completa e il test "una novità ogni 20 livelli" (#157) la segnalava vuota; il debutto del secchiello coperto (241) ora conta come novità.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88): vittorie a caso 85 · 69 · 72 · 57 · 70 · 70 · 58 · 69 · 59 · 27%, media 63,4% (stage 25: 65,3%); il boss è il più duro dello stage, più duro del 250 (28%) e sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage26.test.ts`: nomi IT/EN, 251–260, tela ≤ 14×14, secchielli coperti, chiavi, lucchetti e marrone, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-26.spec.ts`: la mappa dell'universo 3 mostra lo stage 26 dopo il 250, il 251 e il 252 si giocano fino alla vittoria.

### Stage 25 "Musica": livelli 241–250, debutto del secchiello coperto (#203, #101)

- **Dieci figure in pixel art originale** sulla musica (`scripts/stages/stage-25.ts`): nota, chitarra, tamburo, violino, tasti del pianoforte, tromba, cuffie, disco in vinile, microfono e il boss, il concerto con il suo palco (14×13). Foglio di anteprima in `docs/levels/stage-25.png`; nomi IT/EN.
- **Debutto del secchiello coperto** (#97): la nota (241) è molto facile (≥ 95% a caso), ha qualche secchiello coperto e nessun lucchetto, e mostra la scheda "Secchielli coperti". Dal 242 ogni livello ha secchielli coperti (30–40% dei secchielli), chiavi e lucchetti, accanto ai secondari e al marrone già noti; niente ghiaccio, pixel nascosti o pietre. Il secchiello coperto non cambia la misura casuale (il dato tiene il colore): la parte coperta si misura col playtest. Dal 242 ≥ 30% di pixel secondari o marroni.
- **Regola 1 della curva**: `covered` conta tra le meccaniche che la regola 1 riconosce come debutto (`src/core/curve.ts`).
- **Nastro 2, slot 2** (3 slot solo al debutto): mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 74 · 76 · 58 · 67 · 69 · 59 · 66 · 57 · 28%, media 65,3% (stage 24: 66,4%); il boss è il più duro dello stage, più duro del 240 (31%) e sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage25.test.ts`: nomi IT/EN, 241–250, tela ≤ 14×14, secchielli coperti dal 241 con la scheda, chiavi e lucchetti dal 242, nessun'altra meccanica, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-25.spec.ts`: la mappa dell'universo 3 mostra lo stage 25 dopo il 240, il 241 spiega i secchielli coperti e si gioca fino alla vittoria, il 242 con chiave e lucchetti pure.

### Report della curva di difficoltà aggiornato ai 240 livelli (#215)

- **`docs/reports/curva-difficolta.{json,png}` rigenerati** (240 livelli, universi 1–3, stage 24 compreso): prima fermi ai 200 livelli di #173. Sui livelli già presenti cambiano solo 141, 164, 175 e 195, tutti per le pietre che bloccano la vernice (#147, PR #189).
- **Test di allineamento** `tests/difficultyReport.test.ts`: fallisce solo se il report ha livelli che non esistono più in `levels.json`; per i livelli mancanti emette solo un warning con il comando di rigenerazione (nessun blocco per le PR degli stage; logica pura in `src/core/reportAlignment.ts`). Il report resta uno script manuale, non un passo della CI.

### Stage 24 "Festa": livelli 231–240, lucchetto e chiave con ghiaccio e nascosti (#202, #101)

- **Dieci figure in pixel art originale** sulla festa (`scripts/stages/stage-24.ts`): palloncini, cappellino, pacco regalo, torta di compleanno, lanterna di carta, coppa di gelato, festoni, piñata, giostra e il boss, la festa con le sue bandierine (14×12). Foglio di anteprima in `docs/levels/stage-24.png`; nomi IT/EN.
- **Lucchetto e chiave si combinano con ghiaccio e pixel nascosti** (nessun debutto, niente pietre): ogni livello ha chiavi, lucchetti, pixel ghiacciati e nascosti (1 chiave e 2 lucchetti; 2 e 3 nei festoni e nella giostra; 2 e 4 nel boss), accanto ai secondari e al marrone già noti. Dal 232 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88), senza livelli molto facili: vittorie a caso 87 · 72 · 72 · 64 · 73 · 72 · 64 · 70 · 61 · 31%, media 66,4% (stage 23: 68,9%); il boss è il più duro dello stage e più duro del 230 (36%), sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage24.test.ts`: nomi IT/EN, 231–240, tela ≤ 14×14, chiavi/lucchetti/ghiaccio/nascosti ovunque, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-24.spec.ts`: la mappa dell'universo 3 mostra lo stage 24 dopo il 230 e il 231 si gioca fino alla vittoria.

### Spiegare in gioco cosa comporta ogni aumento di difficoltà (#77)

- **Una striscia sotto il titolo dice cosa è cambiato e cosa comporta** quando un livello fa un passo avanti: nastro con meno capienza ("Nastro: max 3 secchielli"), meno slot, tela più grande, più colonne, secchielli più piccoli, boss. Icona (forma, non colore), il fatto in grassetto e una riga su cosa comporta; non copre il nastro, gli slot né le colonne (a 360×640 sta sopra il nastro) e si chiude con un tocco o al primo lancio. Direzione A di `docs/design/77-novita-difficolta.md`, scelta su tre.
- **Una volta sola per novità**, salvata tra i suggerimenti (`chg.<tipo>`; nastro e slot per valore a cui scendono): i salvataggi vecchi funzionano senza migrazione. Nastro e slot che calano insieme sono **una sola** striscia; al massimo una per livello. Con tutto il gioco sono 9 strisce.
- **Già coperto prima, non toccato**: ghiaccio, nascosti, pietra, marrone, lucchetto, coperti, slot al ritorno, nastro pieno e "+N" hanno già la loro scheda (#177) e la pagina in "Come si gioca" (#183). Nuova pagina "Quando si fa più duro" che elenca le novità incontrate.
- Calcolo puro in `src/core/levelChanges.ts` (soglie in `CHANGE_RULES`, testi `change.*` in IT/EN, nessun numero nel codice di gioco); `npm run changes:levels` e `scripts/difficulty-report.ts` elencano i cambi di ogni livello. Cosa comporta ogni cambio: `docs/strategia-progetto.md`.
- Test: unit (`tests/levelChanges.test.ts`: nessun cambio, uno, più cambi, primo livello, inizio stage, id salvati, testi; `tests/howto.test.ts`); e2e `e2e/novita-77.spec.ts` a 360×640 e 412×915: la striscia compare al livello giusto, una volta, non copre la partita (`checkOnScreen`), si chiude con un tocco e al primo lancio.

### Stage 23 "Mercato": livelli 221–230, lucchetto e chiave con la pietra (#201, #101)

- **Dieci figure in pixel art originale** sul mercato (`scripts/stages/stage-23.ts`): fetta di anguria, cesto della spesa, tendone, bilancia, sgombro, formaggio, borsellino, fiori, carretto e il boss, il mercato con le sue bancarelle (14×12). Foglio di anteprima in `docs/levels/stage-23.png`; nomi IT/EN.
- **Lucchetto e chiave si combinano con la pietra** (nessun debutto): ogni livello ha chiavi, lucchetti e pietre sulle caselle vuote accanto alla figura (1 chiave e 2 lucchetti; 2 e 3 nel borsellino e nel carretto; 2 e 4 nel boss), accanto ai secondari e al marrone già noti; nessun'altra meccanica. Dal 222 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88), senza livelli molto facili: vittorie a caso 78 · 76 · 76 · 71 · 78 · 76 · 68 · 74 · 59 · 36%, media 69,2% (stage 22: 68,8%); il boss è il più duro dello stage, sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- **Test più robusti**: `e2e/stage-21.spec.ts` e `e2e/stage-22.spec.ts` non elencano più tutti gli stage e i nodi della mappa dell'universo 3 (controllano le prime intestazioni e i nodi del proprio stage), quindi non si rompono a ogni stage nuovo.
- Test: unit sullo stage (`tests/stage23.test.ts`: nomi IT/EN, 221–230, tela ≤ 14×14, chiavi, lucchetti e pietre ovunque, ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-23.spec.ts`: la mappa dell'universo 3 mostra lo stage 23 dopo il 220 e il 221 si gioca fino alla vittoria.

### Stage 22 "Porto": livelli 211–220, lucchetto e chiave con il marrone (#200, #101)

- **Dieci figure in pixel art originale** sul porto (`scripts/stages/stage-22.ts`): ancora, salvagente, peschereccio, cassa del carico, gru del porto, botte, molo, nave da carico, rimorchiatore e il boss, il porto con faro e veliero (14×14). Foglio di anteprima in `docs/levels/stage-22.png`; nomi IT/EN.
- **Lucchetto e chiave si combinano con il marrone** (nessun debutto): ogni livello ha chiavi e lucchetti (1 chiave e 2 lucchetti; 2 e 3 nel molo e nel rimorchiatore; 2 e 4 nel boss) accanto a scafi, casse e botti marroni e ai secondari già noti, nessun'altra meccanica. Dal 212 ≥ 30% di pixel secondari o marroni.
- **Nastro 2, slot 2**: mai sopra la fine dell'universo 2.
- **Curva** a dente di sega (#88), un po' più dura della Stazione e senza livelli molto facili: vittorie a caso 83 · 77 · 75 · 70 · 78 · 70 · 67 · 71 · 60 · 37%, media 68,5% (stage 21: 74,4%); il boss è il più duro dello stage, sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (`tests/stage22.test.ts`: nomi IT/EN, 211–220, tela ≤ 14×14, chiavi e lucchetti ovunque, marrone e ≥ 30% secondari, nastro e slot, curva, media); e2e `e2e/stage-22.spec.ts`: la mappa dell'universo 3 aggiunge lo stage 22 dopo il 210 e il 211 si gioca fino alla vittoria.

### Universo 3 "Viaggio" e stage 21 "Stazione": livelli 201–210, debutto di lucchetto e chiave (#199, #101)

- **Nasce l'universo 3 "Viaggio"** (IT/EN, tema blu, tela fino a 14×14): si apre completando il livello 200, l'ultimo dell'universo 2, e la mappa e l'album lo mostrano come gli altri. Per ora ha solo lo stage 21 (completo): gli altri arrivano con #101.
- **Dieci figure in pixel art originale** sulla stazione (`scripts/stages/stage-21.ts`): biglietto, valigia, orologio della stazione, semaforo, panchina del binario, edicola, locomotiva, lanterna di stazione, galleria e il boss, la stazione centrale (14×14). Foglio di anteprima in `docs/levels/stage-21.png`; nomi IT/EN.
- **Il 201 è il debutto di lucchetto e chiave** (#96): molto facile (vittorie a caso 100%), una chiave sul bordo e due lucchetti in mezzo al biglietto; il suggerimento compare una volta. Dal 202 ogni livello ha chiavi e lucchetti (1 chiave e 2 lucchetti; 2 e 3 nella locomotiva e nella galleria; 2 e 4 nel boss) accanto al marrone e ai secondari già noti, nessun'altra meccanica.
- **Nastro 2, slot 2** (3 solo al 201): mai sopra la fine dell'universo 2. Dal 202 ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 100 · 80 · 81 · 78 · 78 · 77 · 72 · 76 · 63 · 41%, media 74,4% (più facile della fine dell'universo 2, 61,4%); il boss è il più duro dello stage, sopra il pavimento dell'universo (25%). Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sull'universo 3, sullo stage e sullo sblocco dopo il 200 (`tests/stage21.test.ts`); e2e `e2e/stage-21.spec.ts`: la mappa si apre sull'universo 3 dopo il 200 e il 201 si gioca fino alla vittoria con la scheda del lucchetto. Il fixture `covered-debut` (`vite.config.ts`) non aggiunge più un universo di troppo ora che lo stage 21 esiste.

### Fine stage: il nuovo stile si vede e si usa subito (#153)

- **Il pannello vittoria di fine stage mostra lo stile sbloccato** su tre barattoli (rosso, giallo, blu) in una scheda col bordo oro, con **Usalo subito** che lo mette sui secchielli (il bottone diventa "✓ In uso"); il bottone Album e il rimando "Tocca Album per vedere tutti gli stili" restano. Prima il pannello annunciava lo stile senza mostrarlo né applicarlo (playtest agent, F9: "non ho visto nessun cambio"). Direzione A di `docs/design/153-ricompensa-stage.md`, scelta su tre.
- Il pannello si allunga (760 → 940) solo quando c'è un premio, e il quadro si rimpicciolisce; sta nello schermo a 360×640 e 412×915 in IT e EN.
- Uno stile si applica solo se è stato guadagnato (`useSkin`, usato anche dall'album).
- Test: unit su `stageReward`, `useSkin` e il layout del pannello (`src/core/winPanel.ts`); e2e `e2e/reward-153.spec.ts`: anteprima, "Usalo subito" applica lo stile (salvato e visibile al livello 11), il bottone Album porta alla pagina dello stage, nessuna scheda su un livello che non chiude uno stage.

### Pixel "?": la rivelazione si vede (#152)

- **La copertura si gira come una carta** (direzione A "Tessera girata", `docs/design/152-rivelazione.md`): il "?" si stringe e sparisce, la faccia si apre piena del colore scoperto con un bordo d'inchiostro, poi sfuma nel pixel da dipingere (700 ms, con il suono della rivelazione). Prima il pixel diventava di colpo un pixel vuoto e un lampo bianco di 300 ms si perdeva nello schizzo del colpo (playtest agent, F8: "non l'ho mai visto diventare un colore"). Il pixel resta coperto finché la goccia non arriva sul vicino.
- **Movimento ridotto**: niente rotazione; colore pieno e bordo restano fermi per 1,2 s, poi un taglio netto.
- Test: unit sui fotogrammi (`src/core/reveal.ts`); e2e `e2e/reveal-152.spec.ts` sul livello 51, con e senza `prefers-reduced-motion`.

### Universo 1: la pietra debutta nei livelli 81–100 (#157, epic #87)

- **Novità nella finestra 81–100**, l'unica del gioco che ne era priva: la **pietra** (già nel gioco dal 141) debutta al livello 81, la stella, con due pietre disegnate a mano tra i pixel di una riga (un colpo si ferma per forza); il suggerimento compare una volta. La riprendono 85 (ufo) e 88 (alieno) con pietre messe dal generatore. Ghiaccio e nascosti restano come prima: il 81 è la combinazione nuova ghiaccio + nascosti + pietra.
- **Il 141 non è più il debutto**: la papaia (slot 3 → 2, vittorie a caso 100% → 91%) è ora un normale primo livello dell'universo 2, fuori dalla regola "molto facile solo se debutto". Id, nomi e numero dei livelli non cambiano, quindi i progressi restano validi; cambiano solo 81, 85, 88 e 141.
- **Curva** non peggiorata: stage 9 da 63,9% a 64,5% (l'85 passa da 57,5% a 62%, l'88 da 62,5% a 60,5%), stage 10 invariato (65%), stage 15 da 73% a 72%. Il controllo "una novità ogni 20 livelli" passa su tutto il gioco (finestre vuote dal 21: nessuna).
- Test: la pietra debutta al 81 (primo livello con pietre, suggerimento, pietre tra due pixel di una riga, solo 81/85/88 prima del 101), nessuna finestra di 20 livelli senza novità sul gioco vero; l'e2e del debutto passa dal 141 all'81 (`e2e/stone-debut.spec.ts`). `preview:levels` accetta `CHROMIUM_PATH` come `difficulty-report`.

### Stage 20 "Vulcano": livelli 191–200, fine dell'universo 2 (#130)

- **Dieci figure in pixel art originale** sul vulcano (`scripts/stages/stage-20.ts`): goccia di lava, ossidiana, geyser, salamandra pezzata, roccia lavica, cristalli di zolfo, fenice, sorgente termale, colata di lava e il boss, l'eruzione (14×14). Foglio di anteprima in `docs/levels/stage-20.png`; nomi IT/EN.
- **Tutte le meccaniche dell'universo** in ogni livello, nessuna novità: marrone, pietra, ghiaccio e nascosti; nastro 2 e slot 2 in tutto lo stage. Roccia viola con venature marroni, lava in rosso e arancio; dalla seconda figura in poi ≥ 51% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 82 · 64,5 · 69 · 61,5 · 67,5 · 64 · 56 · 65 · 51 · 33,5%, media 61,4% (sotto l'inverno, 64,7%, e la notte nel bosco, 62,8%; sul ~62% di fine universo); nessun livello molto facile, il boss è il più duro dello stage e dell'universo 2. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva, boss più duro dell'universo); e2e: il livello 191 si gioca fino alla vittoria.

### Stage 19 "Notte nel bosco": livelli 181–190 (#129)

- **Dieci figure in pixel art originale** sulla notte nel bosco (`scripts/stages/stage-19.ts`): lucciola, pipistrello, falena, procione, fuoco da campo, tenda, lupo che ulula, ghiro, gufo reale e il boss, la casa sull'albero (14×14). Foglio di anteprima in `docs/levels/stage-19.png`; nomi IT/EN.
- **Combinazione nuova: marrone + pietra + nascosti** in ogni livello, senza ghiaccio; nastro 2 e slot 2 in tutto lo stage. Creature in viola e marrone, luna e luci in giallo; dalla seconda figura in poi ≥ 60% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 78 · 70 · 69 · 60 · 67 · 71 · 60 · 66 · 52 · 36%, media 62,8% (sotto l'inverno, 64,7%, verso il ~62% di fine universo); nessun livello molto facile (la combinazione non è un debutto), il boss è il più duro. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva); e2e: il livello 181 si gioca fino alla vittoria.

### Stage 17 "Autunno": livelli 161–170 (#127)

- **Dieci figure in pixel art originale** sull'autunno (`scripts/stages/stage-17.ts`): foglia d'acero, castagna, pigna, pettirosso, cachi, ombrello, picchio, stivali da pioggia, tasso e il boss, il fienile (14×14). Foglio di anteprima in `docs/levels/stage-17.png`; nomi IT/EN.
- **Combinazione nuova: marrone + pietra** in ogni livello, senza ghiaccio né nascosti; nastro 2 e slot 2 in tutto lo stage. Dalla seconda figura in poi ≥ 50% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 83 · 71 · 73 · 64 · 73 · 73 · 63 · 72 · 56 · 38%, media 66%; nessun livello molto facile (la combinazione non è un debutto), il boss è il più duro. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva); e2e: il livello 161 si gioca fino alla vittoria.
### Stage 18 "Inverno": livelli 171–180 (#128)

- **Dieci figure in pixel art originale** sull'inverno (`scripts/stages/stage-18.ts`): abete, muffole, cioccolata calda, pupazzo di neve, ciuffolotto, slitta, renna, lanterna, volpe nella neve e il boss, la baita innevata (14×14). Foglio di anteprima in `docs/levels/stage-18.png`; nomi IT/EN.
- **Marrone + pietra + ghiaccio** in ogni livello, nessuna novità; nastro 2 e slot 2 in tutto lo stage. Legno e pellicce marroni, la neve in lilla; dalla seconda figura in poi ≥ 50% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): vittorie a caso 86 · 67 · 66 · 62 · 67 · 67 · 63 · 70 · 57 · 43%, media 64,7% (sotto il fiume, 69,4%, verso il ~62% di fine universo); nessun livello molto facile, il boss è il più duro. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva); e2e: il livello 171 si gioca fino alla vittoria.

### Stage 16 "Fiume": livelli 151–160 (#126)

- **Dieci figure in pixel art originale** sul fiume (`scripts/stages/stage-16.ts`): ninfea, trota, canoa, airone, libellula, anatra, martin pescatore, tife, lontra e il boss, il mulino ad acqua (14×14). Foglio di anteprima in `docs/levels/stage-16.png`; nomi IT/EN.
- **Pietra + ghiaccio** in ogni livello, niente marrone; nastro 2 e slot 2 in tutto lo stage. Dalla seconda figura in poi ≥ 40% di pixel secondari.
- **Curva** a dente di sega (#88): vittorie a caso 84 · 72 · 77 · 68 · 73 · 77 · 68 · 73 · 62 · 40%, media 69%; nessun livello molto facile, il boss è il più duro. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva); e2e: il livello 151 si gioca fino alla vittoria.

### Stage 15 "Giungla": livelli 141–150 (#125)

- **Dieci figure in pixel art originale** sulla giungla (`scripts/stages/stage-15.ts`): papaia, tucano, raganella, ara, orchidea, camaleonte, farfalla morpho, mango, pitone e il boss, il tempio perduto (14×14). Foglio di anteprima in `docs/levels/stage-15.png`; nomi IT/EN.
- **Debutto della pietra** (#95) al livello 141: la papaia è molto facile e ha due pietre disegnate a mano tra la polpa, dove un colpo si ferma per forza; il suggerimento compare una volta. Dal 142 le pietre stanno nei buchi e sui bordi delle figure. Nessun'altra meccanica nello stage; nastro 2 e slot 2 dopo il debutto.
- **Curva** (#88): vittorie a caso 100 · 79 · 74 · 70 · 75 · 75 · 69 · 78 · 61 · 48%, media 72,9%; solo il debutto è molto facile, il boss è il livello più duro. Dalla seconda figura ≥ 30% di pixel secondari. Ogni livello è dimostrato risolvibile dal solver.
- La build e2e `more-levels` non sostituisce più il 141 con un livello finto (tolta `e2e/fixtures/stone-debut.json`): il suggerimento della pietra si verifica sul 141 vero.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva) e sul debutto; e2e: il 141 mostra il suggerimento una volta, un colpo si ferma sulla pietra, il livello si vince.

### Stage 14 "Deserto": livelli 131–140 (#124)

- **Dieci figure in pixel art originale** sul deserto (`scripts/stages/stage-14.ts`): saguaro, dune, oasi, scorpione, fennec, serpente a sonagli, clessidra, piramide, avvoltoio e il boss, il cammello (14×14). Foglio di anteprima in `docs/levels/stage-14.png`; nomi IT/EN.
- **Marrone, ghiaccio e nascosti insieme** in ogni livello; nastro 2 e slot 2 in tutto lo stage. Dalla seconda figura in poi ≥ 30% di pixel secondari o marroni.
- **Curva** a dente di sega (#88): respiro 87%, base 80%, gradini 72,5%, difficile 66%, boss 50%; media dello stage 75% di vittorie a caso, nessun livello molto facile. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (nomi, tela, meccaniche, quota di secondari, regole della curva); e2e: il livello 131 si gioca fino alla vittoria.

### Stage 13 "Prato": livelli 121–130 (#123)

- **Dieci figure nuove in pixel art originale** sul tema del prato, terzo stage dell'universo 2 (Natura): margherita, tarassaco, alveare, cavalletta, cestino da picnic, aquilone, carriola, spaventapasseri, gallo e, come boss, il mulino a vento (14×14). Nomi in italiano e inglese.
- **Meccaniche**: marrone e pixel nascosti, nessuna novità. Nastro 2 come in tutto l'universo, slot 2 o 3.
- **Curva** (#88): dente di sega con margherita di respiro (92% di vittorie a caso), base 81%, scalini al 70% e 74%, gallo difficile al 64%, mulino boss al 56%; media dello stage 75,5%, nessun livello molto facile. Figure con il 67–95% di pixel secondari o marroni.
- Test: e2e che gioca il livello 121 fino alla vittoria; chiavi i18n e regole della curva coperte dai test esistenti su tutti i livelli.

### Stage 12 "Montagna": livelli 111–120 (#122)

- **Dieci figure nuove in pixel art**, disegnate a mano sul tema: scarpone, cima innevata, baita, marmotta, stella alpina, zaino, stambecco, funivia, aquila e, come boss, la vetta (14×14, la tela più grande dello stage). Nomi IT/EN.
- **Marrone + ghiaccio** in ogni livello: roccia, legno e pelo in marrone, il ghiaccio sui pixel primari. Nessuna meccanica nuova, quindi nessun livello molto facile: il respiro (111) si vince a caso nell'88% dei casi. Dopo il respiro ogni figura ha almeno il 30% di pixel misti o marroni. Nastro 2 e slot 2, mai sopra la fine dell'universo 1.
- **Curva** (#88, dente di sega dello stage): vittorie a caso 88 · 79 · 80 · 68 · 81 · 83 · 73 · 81 · 61 · 53%, media 75%; il boss è il livello più duro. Ogni livello è dimostrato risolvibile dal solver.
- Test: unit sullo stage (id e boss, nomi IT/EN, meccaniche, tela/nastro/slot, regole della curva); e2e: la vetta (120) si gioca fino alla vittoria.

### Stage 11 "Bosco": livelli 101–110 (#121)

- **Stage 11 completo**, primo dell'universo 2 (Natura): dopo la ghianda (101) arrivano porcino, abete, riccio, scoiattolo, nido, castoro, baita, cervo e la quercia (110, boss 14×14). Pixel art originale disegnata a mano, con il marrone nelle figure (tronchi, aculei, nidi, corna); unica meccanica dello stage il marrone.
- **Curva** (#88): dente di sega con il 109 difficile e il boss il più duro; solo il 101 è molto facile. Vittorie casuali 98 · 82 · 88 · 75 · 80 · 83 · 73 · 83 · 72 · 58%, media 79% (fine dell'universo 1: 65%, inizio: 97%). Nastro 2 e slot 2–3, mai sopra la fine dell'universo 1. Livelli 1–101 identici.
- Nomi IT/EN di tutti i livelli; foglio di anteprima `docs/levels/stage-11.png`.
- Test: unit sullo stage (completo, nomi, sola meccanica marrone, ≥ 30% di pixel da mescolare, nastro e slot, dente di sega, media tra fine e inizio dell'universo 1); e2e: la quercia (110) si gioca fino alla vittoria e resta salvata.

### Meccanica: pixel marrone (#94)

- **Marrone = rosso + giallo + blu**: un pixel marrone (codice `K` nelle immagini) è completo dopo tre colpi, uno per primario, in qualsiasi ordine; finché non arrivano tutti e tre blocca la sua corsia come gli altri pixel non finiti. Le munizioni e il solver contano il colpo in più; il generatore può piazzare pixel marroni in modo deterministico (`special.brown`).
- **Grafica**: marrone gouache `#8B5A3C`; un pixel marrone a metà mostra tre spicchi fissi (rosso in alto a sinistra, giallo in alto a destra, blu in basso) separati da divisori, così ciò che manca si legge dalla posizione e non solo dal colore.
- **Spiegazione**: suggerimento una tantum al primo livello con il marrone e quarta pagina di "Come si gioca" ("Rosso + giallo + blu = marrone"), in italiano e inglese. Per le regole della curva (#88) il marrone conta come pixel misto ed è una meccanica a sé, quindi il suo livello di debutto può essere molto facile.
- **Livello di debutto 101, "Ghianda"**: primo livello dello stage 11 (Bosco) e dell'universo 2 (Natura), che si apre finendo il livello 100. Lo stage e l'universo sono ancora in costruzione (#100); il 101 è molto facile (98% di vittorie a caso) e dimostrato risolvibile. Livelli 1–100 identici.
- Test: unit su regole (tre colpi in ordine qualsiasi, colore ripetuto rifiutato, corsia bloccata, rivelazione dei nascosti), formato e munizioni, solver e simulazione con le stesse regole, generatore deterministico, suggerimento, curva e spicchi; e2e: il suggerimento compare al 101 una volta sola e il livello si vince, quarta pagina di "Come si gioca".

### Meccanica: pietra (#95)

- **Pietra**: una cella fissa senza pixel in cui la vernice si ferma, senza passare oltre. I pixel dietro si dipingono da un altro lato del nastro; la pietra non conta per la vittoria. Debutto previsto al livello 141 (universo 2), con i contenuti di #100.
- **Formato livello**: codice `s` nell'`overlay`, solo su una cella vuota. `parseLevel` rifiuta, prima del solver e con un messaggio chiaro, una pietra su un pixel e un pixel murato su tutti e quattro i lati. La regola sta in `src/core/rules.ts` (`findTarget`), condivisa da gioco, `solve` e `levelWinRate`.
- **Generatore**: `special: { stone: N }` piazza N pietre in modo deterministico sulle celle vuote che toccano la figura (buchi o bordo), mai murando un pixel; le pietre si estraggono dopo ghiaccio e nascosti, quindi i livelli esistenti restano identici.
- **Grafica disegnata in codice**: blocco grigio smussato con puntini, riconoscibile senza colore a 14 px; un colpo fermato da una pietra fa uno schizzo grigio senza colore. Token `stone` e `stoneDark` in `src/game/theme.ts`.
- **Spiegazione**: suggerimento una tantum al primo livello con pietre e quarta pagina in "Come si gioca" (IT/EN).
- Test: unit su formato, raggiungibilità, regole, simulazione, solver, generatore deterministico, suggerimento e curva; e2e sul livello di debutto (141) nella build con più livelli: il suggerimento compare, un colpo si ferma sulla pietra, il livello si vince.

### Meccanica: secchiello coperto (#97)

- **Secchiello coperto**: un secchiello dietro il primo della sua colonna può essere coperto: mostra "?" sul colore del coperchio (token `hidden`, lo stesso dei pixel nascosti) e la sua vernice resta un segreto finché non arriva in cima. Lì si gira (animazione di 420 ms e un piccolo suono) e mostra il colore; da lì in poi resta scoperto. Le munizioni restano visibili.
- **Regole invariate**: il colore resta nel dato (`covered?: boolean` sullo `ShooterSpec`), quindi simulazione, `solve` e `levelWinRate` giocano il livello come prima; la regola di visibilità `colorShown` sta in `src/core/rules.ts`. `parseLevel` rifiuta un `covered` che non sia booleano e un primo secchiello coperto (non nasconderebbe niente).
- **Generatore**: `special.covered` è la quota di secchielli coperti (es. 0,25), scelti con il seme del livello e mai il primo di una colonna. I livelli esistenti non cambiano.
- **Suggerimento una tantum** al primo livello con secchielli coperti e **quarta scheda** in "Come si gioca" ("Sorpresa"), IT/EN.
- Il debutto vero (livello 241) arriva con l'universo 3 (#101). Il livello di debutto è già pronto come spec (`e2e/fixtures/covered-debut.ts`, fascia "molto facile") e lo serve la build e2e `--mode covered-debut`. La difficoltà è solo umana: va confermata col playtest (#66) prima di rilasciare l'universo 3.
- Test: unit su formato, regola, generatore deterministico (quota, mai il primo di colonna, errori), solver e probe invariati, suggerimento; e2e sul livello di debutto (suggerimento, "?" nelle colonne, colore scoperto in cima, vittoria) e su tutte e quattro le schede di "Come si gioca".

### Murale dell'universo e skin per universo (#92)

- **Murale**: ogni universo ha un grande quadro diviso in 100 tessere, disegnato in codice con i colori del gioco (Atelier: ruota dei colori; Natura, Viaggio, Mare e cielo, Cosmo per i prossimi). La tessera N si colora completando il livello N dell'universo; la prima è già dipinta quando l'universo si apre. Prende il posto dei segnaposto nella card del selettore, nell'album e nella festa di fine universo (le tessere si aggiungono una alla volta).
- **Album per universo**: una pagina per universo con il murale, l'avanzamento "Murale x/100", un pulsante per ogni stage (✓ se completo) e lo stile dell'universo da vincere; frecce ‹ › per passare da un universo all'altro (anche quelli chiusi, vuoti e col lucchetto). Si apre dal pulsante "Album" del selettore o con ◀ dalla pagina di uno stage, che ora sfoglia solo gli stage del suo universo.
- **Skin per universo**: gli universi 2–5 hanno uno stile nuovo ciascuno (fiori, francobolli, bolle, orbite), sbloccato finendo l'universo e mostrato nella festa; ogni stage completato del suo universo sblocca una variante di colore (solo cambio di palette, 10 per universo). L'universo 1 tiene i suoi 10 stili per stage. I colori sono token nuovi in `src/game/theme.ts` (`gold`, `SKIN_COLORS`, `MURAL_PAINT`).
- **Salvataggi compatibili**: gli stili già guadagnati restano validi; uno stile non guadagnato in un salvataggio torna a "classico". Livelli identici.
- Test: unit su murale (tessere = livelli completati dell'universo + tessera regalo, universo chiuso vuoto, tessere dei livelli che non esistono ancora), skin e varianti secondo i progressi, salvataggi con skin non guadagnate; e2e a 360×640 e 412×915 sulla build con 205 livelli (completare un livello colora la sua tessera nel selettore e nell'album, album per universo, variante sbloccata dal primo stage dell'universo 2, stile dell'universo nella festa), con il controllo "niente fuori schermo" sulle schermate nuove.

## 0.5.0 — universi: selettore, mappa per universo e festa di fine universo (29 ottobre 2026)

Il gioco ora è organizzato in **universi** da 100 livelli: oggi c'è l'universo 1 (Atelier), con i 100 livelli di sempre, e tutto è pronto per i prossimi. La mappa mostra un universo alla volta, con il suo avanzamento x/100; un selettore elenca gli universi, anche quelli ancora chiusi, e finire l'ultimo livello di un universo apre una festa. **I progressi restano validi** e i livelli non cambiano.

### Selettore degli universi, mappa per universo e festa di fine universo (#91)

- **Selettore degli universi**: si apre dalla barra sotto il titolo della mappa. Una card per universo con nome, colore, avanzamento x/100 e il primo quadro come anteprima. Un universo chiuso resta visibile (lucchetto, sagoma del quadro, "Completa il livello N per aprire"); toccarlo lo scuote e spiega cosa manca, senza aprirlo.
- **Mappa per universo**: solo i livelli dell'universo scelto (al massimo 100 nodi); si apre sull'universo del livello corrente. "Altri livelli in arrivo" solo sull'ultimo universo in costruzione.
- **Barre di avanzamento**: universo x/100 nella barra del titolo della mappa e nel pannello di vittoria, con "+1" alla prima vittoria; stage x/10 nelle fasce come prima.
- **Festa di fine universo**: vincendo l'ultimo livello di un universo, il pulsante porta alla festa: i quadri dell'universo si compongono in un mosaico, poi l'universo successivo si apre con "Vai all'universo N+1" (o "Un nuovo universo è in arrivo"). Una volta sola; si rivede dall'album dell'ultimo stage. Murale vero e skin nuova arrivano con #92.
- La tabella degli universi passa in `scripts/universes.ts`; `npm run gen:levels` la scrive in `src/levels/universes.json` (verificata da `--check`). Livelli identici.
- Test: unit sul selettore (card, layout, universo della mappa, universo appena completato); e2e a 360×640 e 412×915 su una build con 205 livelli (universo chiuso non selezionabile, festa una sola volta e rivista dall'album, mappa dell'universo 2 dal 101); il selettore è nel controllo "niente fuori schermo" su tutti i formati.

### Universi da 100 livelli e sblocco a fine universo (#90)

- **Universi nel core**: `src/core/universes.ts` (puro) con la tabella `UNIVERSES` (nome, colore del tema, tela massima) e le regole: un universo è una serie di 10 stage; l'universo N+1 si apre solo completando l'ultimo livello dell'universo N. Funzioni: `universeOf`, `universeLevels`, `lastLevelOf`, `isUniverseUnlocked`, `canOpenLevel`.
- **Il core rifiuta i livelli chiusi**: la scena di gioco apre un livello solo se `canOpenLevel` lo permette, e i salvataggi modificati a mano perdono i completati e lo sblocco oltre gli universi aperti. Chi ha finito i 100 livelli di oggi troverà aperto il livello 101 quando arriverà l'universo 2.
- **Validazione** in `npm run gen:levels`: ogni stage in un universo della tabella, solo l'ultimo universo incompleto, figure entro la tela del loro universo (14×14 fino all'universo 4, 16×16 al massimo).
- Testi IT/EN: `universe.atelier`, `universe.locked` ("Completa il livello {n} per aprire"). Oggi c'è un solo universo: in gioco non cambia nulla, livelli identici.
- Test: 1, 2 e 5 universi, universo incompleto, id non multipli di 100, salvataggio di 100 livelli su un gioco da 200, salvataggi manomessi, tela 17×17 rifiutata; e2e su una build con 205 livelli (`--mode more-levels`, ora con un universo 2 completo): un salvataggio manomesso non apre il 101 senza il 100.
- Regola "come si aggiunge un universo" in `docs/strategia-progetto.md`.

## 0.4.0 — curva di difficoltà ricalibrata e contenuti scalabili (28 ottobre 2026)

Sempre 100 livelli in 10 stage, con la difficoltà rifatta: misurata con le regole vere del gioco, controllata da regole automatiche, e "molto facile" solo nei primi livelli. Molti livelli cambiano (inventari dei secchielli, nastro, slot e 29 figure ridisegnate), ma id e nomi restano gli stessi: **i progressi restano validi**. In più: capienza del nastro visibile, progressi al sicuro tra un aggiornamento e l'altro, layout adattivo a ogni schermo e un gioco pronto a ricevere nuovi stage.

### Universo 1: "molto facile" solo nei primi livelli (#89)

- **Livelli molto facili da 55 a 17** (≥ 95% di vittorie per il giocatore casuale): restano solo l'introduzione (1–8) e il primo livello di ogni stage. Le regole della curva (#88) passano senza errori: `scripts/stages/curve-known.ts` è vuoto.
- **Curva per stage** (media vittorie casuali): 97, 89, 88, 85, 79, 76, 74, 68, 64, 65%. Stage 1: 9–10 con 2 slot. Stage 2: nastro 3 e slot 2 dopo il respiro. Il faro (boss 50) ora è il più duro del suo stage e lo stage 8 è più duro del 7.
- **29 figure ridisegnate** (cornice di un altro colore o più colori secondari), stessi soggetti e nomi: frutti dello stage 2, ape, lumaca, cane, foglia, carota, granchio, barca, faro, lampione, ponte, fontana, caramella, pizza, autobus, camion, treno, elicottero, scooter, sottomarino, luna, razzo.
- 45 livelli cambiano, 55 identici; **id, nomi e numero dei livelli invariati, i progressi restano validi**.
- Test: al massimo 17 livelli molto facili, solo intro e primi di stage; nessuna fascia oltre l'introduzione che arrivi al 95%. Report prima/dopo: `docs/reports/2026-10-05-curva-universo-1.md`.

### Contenuti scalabili: niente più limiti fissi di 10 stage / 100 livelli (#74)

- **Uno stage nuovo è un file nuovo**: `scripts/stages/index.ts` trova da solo i `stage-NN.ts`; chiave del nome e colore della fascia stanno nel file dello stage, non più in una tabella di 10 voci in `src/core/stages.ts`.
- `npm run gen:levels` scrive anche `src/levels/stages.json` (chiave, colore, completo o no), letto da mappa e album; `--check` verifica anche questo file. I livelli **non cambiano** (`levels.json` identico).
- "Altri livelli in arrivo" compare quando l'ultimo stage non è completo, non più con un conto su 100. L'album sfoglia tutti gli stage che esistono; uno stage senza skin non mostra il premio, e completarlo non promette uno stile nuovo.
- Solo l'ultimo stage può essere incompleto: così gli id dei livelli non cambiano mai e i **salvataggi restano validi** dopo un aggiornamento; chi aveva finito il gioco trova aperto il primo livello nuovo.
- Test: 1, 10, 11 e 12 stage, stage da 5 livelli, totali non multipli di 10, salvataggio di 100 livelli su un gioco da 110; e2e su una build con 115 livelli (`--mode more-levels`): salvataggio finito che apre il primo livello nuovo, stage 11 completato, album dello stage in costruzione. Gli e2e che usavano il livello 100 usano l'ultimo livello.
- Regola "come si aggiunge uno stage" in `docs/strategia-progetto.md`.

### Regole automatiche della curva di difficoltà (#88)

- **Curva controllata da regole**, non a occhio: `src/core/curve.ts` (puro, soglie in una sola tabella) verifica che "molto facile" (≥ 95% a caso) resti nei livelli 1–8, nei primi livelli di stage dell'universo 1 e ai debutti di una meccanica; il dente di sega dentro lo stage (respiro, base, gradini, livello duro, boss il più duro salvo eccezioni dichiarate); la fine di ogni universo più dura dell'inizio; l'inizio di un universo tra la fine e l'inizio del precedente; gli obiettivi provvisori di fine universo; nastro 1 o slot 1 solo sui boss dall'universo 3, mai insieme. Pochi colori secondari e livelli duri troppo lunghi sono avvisi.
- `npm run gen:levels` stampa errori e avvisi e fallisce su un errore nuovo; `scripts/difficulty-report.ts` mostra la curva per universo. Funziona con N universi e stage incompleti.
- I livelli **non cambiano**. Gli errori già presenti nell'universo 1 (troppi livelli molto facili, dente di sega irregolare) sono elencati in `scripts/stages/curve-known.ts` e li corregge #89.

### Difficoltà con nastro e slot, curva ricalibrata (#75)

- **Misura nuova**: la difficoltà di un livello (`levelWinRate`) si misura con 200 partite giocate tick per tick con le regole vere del gioco: un giocatore casuale lancia appena il nastro ha posto. Capienza del nastro e slot d'attesa ora pesano insieme; prima si simulava un secchiello alla volta (come un nastro da 1).
- **Curva nuova**: nastro e slot scendono a gradini per stage — stage 3–4 nastro 3 (boss 2), stage 5–7 nastro 3 e poi 2 verso il boss, stage 8–10 nastro 2; slot mai sotto 2. Con la misura nuova la media di vittorie casuali scende da 94% (piatta negli stage 3–10) a 94% → 69% (stage 3 → 10), con livelli di respiro a inizio stage.
- **Livelli rigenerati dagli stage 3 in poi**: stesse immagini, stessi id e nomi, quindi **i progressi restano validi**; cambiano però gli **inventari dei secchielli** (colori, colpi e ordine nelle colonne), la capienza del nastro e in diversi livelli gli slot. Stage 1–2 identici.
- Test: misura deterministica, nastro più piccolo o meno slot mai più facili, ogni livello nella fascia della sua spec, curva che sale a gruppi di stage, nastro che non torna a crescere. Report prima/dopo: `docs/reports/2026-10-02-curva-nastro-slot.md`.
- Limite: il giocatore casuale non è una persona; la difficoltà percepita va confermata con i playtest (#66, #42).

### Capienza del nastro visibile (#76)

- **Indicatore del nastro** sulla riga "Attesa", a sinistra: "NASTRO 1/2" più un segnaposto per posto (pieno/vuoto: forma e numero, non solo colore), più scuro quando il nastro è pieno. L'occupazione (`beltLoad`, `beltFull`) viene da `src/core/sim.ts`.
- **Tocco rifiutato non più silenzioso**: se il nastro è pieno, la colonna o lo slot toccato fa una breve scossa, l'indicatore si evidenzia e c'è un suono sobrio sintetizzato.
- **Suggerimento una tantum "Nastro pieno"** la prima volta che il limite blocca un tocco (ogni livello ha un limite), con la capienza del livello; salvato con gli altri suggerimenti. Testi IT/EN.
- Test: unit su occupazione del nastro e suggerimento; e2e a 360×640 sul livello 71 (nastro da 2): tocco rifiutato senza lancio, suggerimento mostrato e ricordato, indicatore che non tocca l'etichetta "Attesa".

### Progressi al sicuro e layout adattivo

- **Progressi al sicuro (#64)**: le build debug dell'APK hanno ora una firma fissa e un `versionCode` crescente, quindi un nuovo APK si installa **sopra** il precedente senza perdere i dati (il primo con la nuova firma richiede una sola disinstallazione). Regole di backup Android esplicite. In Impostazioni → *Backup e azzeramento*: codice di salvataggio da copiare e incollare (con controllo di integrità, conferma se è più vecchio dei progressi attuali) e *Azzera i progressi* con conferma, l'unico modo in cui i dati si cancellano (lingua e audio restano).
- **Layout adattivo (#62)**: l'altezza del gioco segue lo schermo (1280–1900); nel livello i comandi (slot e colonne) stanno ancorati al bordo basso, vicino al pollice, e la tela cresce e si centra nello spazio libero; Come si gioca e Album ancorano pulsanti e testi in basso; area di tocco degli slot proporzionale alla scala reale (≥ 44 px anche a 280 px di larghezza); il ridimensionamento della finestra ricalcola la scena corrente senza perdere partita, pagina o scroll. Tablet e finestre larghe: gioco verticale centrato con bande laterali.
- **Schermo intero su Android**: il gioco si misura sull'area davvero libera (finestra meno barra di stato/navigazione e notch, via `--safe-area-inset-*` o `env()`), e si ricalcola quando le barre cambiano; altezza massima 1700 (oltre, bande laterali invece di un layout allungato); "Come si gioca" meno stirato. Nelle Impostazioni una riga piccola mostra le misure della finestra per la diagnosi.
- Test (#57): matrice di 10 formati di schermo in e2e (nessun elemento fuori schermo, comandi nella metà bassa, bersagli ≥ 44 px, screenshot come artefatti), unit test della funzione di layout per ogni altezza, test e2e del backup/reset.

### Test su logica, PWA e APK (#63)

- Logica spostata dalle scene a `src/core` e coperta da unit test: tocco sulla mappa (`mapTapTarget`), tasti di scroll, pagine e swipe di Come si gioca (`howto.ts`), azzeramento (`resetProgress`), decisione di ridimensionamento (`relayoutAction`).
- Test e2e del service worker/PWA: installazione, precache, apertura offline con i progressi intatti, modifiche fatte offline.
- Smoke test dell'APK su emulatore Android in CI: avvio fino alla mappa, canvas dentro l'area libera, firma uguale alla chiave debug committata, aggiornamento sopra la stessa versione con progressi conservati.
- Tolta la riga di diagnosi dalle Impostazioni.

### Prestazioni e QA (epic #44)

- **Mappa più fluida su APK** (#60, #46): nodi e fasce in pochi `Graphics`, etichette create solo quando entrano nello schermo e nascoste fuori, un solo hit-test sul tocco al posto di ~110 zone interattive.
- **Gioco**: i testi dei secchielli si aggiornano solo se cambiano (#45); i pixel si ridisegnano una volta per frame (#48); la soluzione si calcola solo quando serve (#48).
- Avvio: Phaser in un chunk separato (#47).
- Salvataggi: `unlocked` riconciliato con i livelli completati e limitato a 1–100, id fuori range e array enormi scartati, stile non sbloccato ignorato (#53, #54).
- Mappa: scroll con rotella e tastiera (#51); zone di tocco dei pulsanti ≥ 88 unità (#49); testi piccoli e contrasto migliorati (#50).
- Test: attese e2e legate ai tick di simulazione (#55), config Playwright/CI con report, trace e retry (#56), nuovi test (italiano, rotella, secchielli in parallelo, secondo ingorgo) e soglie di coverage alzate (#58).
- Rifiniture (#52): stella del boss 100 non più coperta dalla barra, invito a ruotare il telefono in orizzontale (web/PWA), guida del livello 1 con testo sotto il titolo e mano sotto la colonna, Come si gioca centrato, icona audio spento = nota sbiadita e più distante da ⟲, "Stage" → "Mondo" in italiano.
- Come si gioca: scorri tra le pagine con swipe, frecce o toccando i puntini; ogni apertura riparte dalla prima pagina (Phaser conservava i dati dell'ultima apertura).
- Release: un tag senza `-rc` crea una release normale, e una già esistente viene aggiornata (#59).

## 0.3.0 — 100 livelli in 10 stage (1 ottobre 2026)

### Novità di gioco
- **100 livelli** (prima 15), in **10 stage tematici da 10**: Atelier, Frutta, Animali, Giardino e fiori, Mare, Città ed edifici, Cibo e dolci, Veicoli, Spazio, Fantasia. 85 immagini nuove in pixel art originale; i 15 quadri esistenti sono stati ridistribuiti negli stage del loro tema.
- **Livello boss** (★) ogni 10: il 10° di ogni stage è più grande e difficile; il 100 è il drago.
- **Pixel ghiacciati** (dallo stage 4): servono due colpi del loro colore.
- **Pixel nascosti** (dallo stage 6): "?" che blocca la corsia finché un vicino non è completo.
- **Nastro corto** nello stage 8: al massimo 2 secchielli insieme.
- **Mappa a stage** scorrevole, con intestazione e avanzamento per stage; si apre sul livello a cui sei arrivato.
- **Album degli stage**: i quadri dipinti di ogni stage, silhouette per quelli mancanti. Completando uno stage si sblocca uno **stile per i secchielli** (10 stili: pois, righe, macchie, foglie, onde, scacchi, codette, strisce da corsa, stelle, oro).
- Suggerimenti illustrati per ghiaccio e pixel nascosti, in inglese e italiano.

### Sotto il cofano
- Livelli organizzati per stage (`scripts/stages`), generazione incrementale e verificata in CI, fogli di anteprima della pixel art (`docs/levels`).
- Regole di colpo condivise tra simulazione e solver; ogni livello rilasciato ha una soluzione verificata nella simulazione.
- Difficoltà calibrata per posizione nello stage, con un minimo di 6 secchielli dallo stage 3 (niente livelli con pochi secchielli giganti).
- **Correzione**: il solver poteva indicare lo slot d'attesa sbagliato in una soluzione con rilanci; ora gli slot sono gestiti per posizione come nel gioco.

### Attenzione
- L'ordine dei livelli è cambiato rispetto alla 0.2: i progressi salvati nelle versioni di prova si riferiscono ai vecchi livelli. Se la mappa sembra strana, reinstalla l'app o cancella i dati del sito.

## 0.2.0 — Lingue e tutorial
- Inglese di default, italiano dalle Impostazioni (⚙).
- Livello 1 guidato, suggerimenti una tantum (mixing, corsia bloccata, slot), schermata "Come si gioca".

## 0.1.0 — MVP
- Meccanica base: secchielli di colori primari sul nastro, mixing sulla tela, slot d'attesa, ingorgo con +1 slot.
- 15 livelli verificati dal solver, mappa, salvataggio, PWA e APK Android di debug.
