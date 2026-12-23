# Design UI/UX — decisione

Canvas con le 3 direzioni (stesse schermate: Gioco, Mappa livelli, Vittoria): [`directions.html`](directions.html) (aprire nel browser).

## Direzione scelta: A — "Gouache Studio"
Scelta delegata a Claude dall'utente (1 ott 2026). Motivo: il tema "pittura" rinforza la meccanica di mixing sottrattivo, si distingue dai cloni flat/candy (direzione C) ed evita l'ambiguità additiva del neon (direzione B); su fondo chiaro i 6 colori restano leggibili nei video brevi.

Unica fonte di verità in codice: `src/game/theme.ts`.

| Token | Valore |
|---|---|
| Sfondo | `#FFF6E9` (carta calda) |
| Tela | `#FFFDF8` · pixel vuoto `#F1E7D8` |
| Nastro | `#D9CBB4` |
| Parete (galleria, #308) | `#EFE3D0` |
| Latta dei secchielli (galleria, #308) | `#E9EBEE` |
| Inchiostro / accento | `#2B2D42` · testo secondario `#66637A` |
| Rosso R | `#E63946` |
| Giallo Y | `#FFB703` |
| Blu B | `#3A86FF` |
| Arancione O (R+Y) | `#FB8500` |
| Verde G (Y+B) | `#43AA8B` |
| Viola P (R+B) | `#8E5BD9` |
| Marrone K (R+Y+B, #94) | `#8B5A3C` · pixel a metà: tre spicchi fissi (rosso in alto a sinistra, giallo in alto a destra, blu in basso) con divisori, così ciò che manca si legge dalla posizione e non solo dal colore |
| Fango (errore, post-MVP) | `#7A5C45` |
| Oro (premi) | `#FFD166` |
| Pietra (#95) | `#A3A6AD` · ombra e puntini `#5F626B`, luce bianca: blocco smussato con texture, riconoscibile senza colore; il colpo fermato fa uno schizzo grigio |
| Skin degli universi 2–5 | coppie colore/accento da token esistenti: `SKIN_COLORS` in `theme.ts` (oro+inchiostro per lo stile dell'universo, 10 varianti per gli stage) |
| Murale | 6 colori di vernice + bianco + inchiostro (`MURAL_PAINT`); tessere vuote in pixel vuoto `#F1E7D8` |
| Tipografia | Titoli, numeri e pulsanti: Fredoka 600 · tutto il resto: Nunito 700 — nel pacchetto dal #308 (`src/game/fonts/`), quindi anche offline e nell'APK |
| Scala tipografica | 12 / 14 / 18 / 24 / 32 px |
| Spaziatura | 4 / 8 / 12 / 16 / 24 px |
| Raggi | 2 celle · 12 etichette e tela · 14 secchielli · 24 pannelli (unità logiche, `THEME.radius`) · pill per i pulsanti |
| Firma | macchia di vernice irregolare a ogni colpo; secchielli a forma di barattolo con munizioni scritte sopra |

## Accessibilità (da tenere fin dall'MVP)
- Ogni primario ha anche un simbolo sul secchiello (R = ●, Y = ▲, B = ■) per i daltonici; i pixel mostrano i simboli dei colori che mancano (dettagli in "Cells" qui sotto); il giallo tiene un triangolo anche da finito, così non si confonde con l'arancione.
- Target touch ≥ 44 px.

## Gallery restyle (epic #307)
Direction approved by the user on the [Gallery mockup](https://claude.ai/artifact/Ajua7LbxjMchAyTNTZcAam): the board becomes a canvas in a gallery, the buckets become paint tins, and the look is sharper and calmer. It refines "Gouache Studio", it does not replace it. The mockup rules look and layout; its texts and numbers are only illustrative, so a screen shows only data and actions the game already has.

| Play | Map | Win | Jam |
|---|---|---|---|
| ![Play](gallery/01-play.png) | ![Map](gallery/02-map.png) | ![Win](gallery/03-win.png) | ![Jam](gallery/04-jam.png) |

The steps are separate tickets. #308 lays the base: tokens, fonts, sharp drawing and cells. The wall and tin colours are tokens already, and the screens that use them come with the next tickets.

### Cells
Drawn by `drawCell` (`src/game/ui.ts`); which signs, where and how large is decided in `src/core/cellSigns.ts`.

| Cell | Look |
|---|---|
| Not painted | light tint of its final colour (`TINT`) plus one sign for each colour it needs |
| Half painted | the paint already there in its half (or brown wedge), and the sign of each colour still missing |
| Finished | plain colour, no sign. Yellow is the exception: it keeps one light triangle (`#FFE49F`), so it never looks like orange |
| Win screen | no signs at all: it is the finished picture |

Tints: red `#FAD6D4`, yellow `#FFEEC2`, blue `#D6E4F9`, orange `#FED29F`, green `#B9DFD1`, purple `#D6C3ED`, brown `#D5C2B4`.

### Sharp drawing
The canvas has as many pixels as the phone really shows, up to 1440 across (`canvasSize` in `src/core/screen.ts`). Scenes keep working in the same 720-wide units: `openView` zooms the camera, and no scene deals with real pixels.

### Fonts: licence and cost
| Font | Used for | Licence | Cost |
|---|---|---|---|
| Fredoka 600 (Latin) | titles, numbers, buttons | SIL OFL 1.1 | free, no recurring cost |
| Nunito 700 (Latin) | everything else | SIL OFL 1.1 | free, no recurring cost |

`market-analyst` verdict (Dec 2026): **adopt both**. The OFL allows commercial use and embedding in an app. It asks for two things: ship the licence text with the fonts (`public/licenses/`, which ends up in the site and in the APK) and never sell the fonts on their own. The files (about 33 KB together) are copied unmodified from `@fontsource/fredoka` and `@fontsource/nunito` 5.3.1 and are served by the game itself: no font service, no request to third parties, no lock-in. If a font does not load within 3 seconds the game starts with the system font.
