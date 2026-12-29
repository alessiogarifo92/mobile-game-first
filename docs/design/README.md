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
| Latta dei secchielli (galleria, #308, #309) | `#E9EBEE` · parete interna `#B9BDC5` · fondo vuoto `#8D929C` · ombra sul tavolo `#8F7F63` · coperto `#756A55`, parete `#8E8574`, riflesso `#BAB5AA` |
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
| Raggi | 2 celle · 12 etichette e tela · 14 colonne della coda · 24 pannelli (unità logiche, `THEME.radius`) · pill per i pulsanti |
| Firma | macchia di vernice irregolare a ogni colpo; secchielli come barattoli tondi visti dall'alto, con munizioni scritte sull'etichetta (vedi "Tins") |

## Accessibilità (da tenere fin dall'MVP)
- Ogni primario ha anche un simbolo sul secchiello (R = ●, Y = ▲, B = ■) per i daltonici; i pixel mostrano i simboli dei colori che mancano (dettagli in "Cells" qui sotto); il giallo tiene un triangolo anche da finito, così non si confonde con l'arancione.
- Target touch ≥ 44 px.

## Gallery restyle (epic #307)
Direction approved by the user on the [Gallery mockup](https://claude.ai/artifact/Ajua7LbxjMchAyTNTZcAam): the board becomes a canvas in a gallery, the buckets become paint tins, and the look is sharper and calmer. It refines "Gouache Studio", it does not replace it. The mockup rules look and layout; its texts and numbers are only illustrative, so a screen shows only data and actions the game already has.

| Play | Map | Win | Jam |
|---|---|---|---|
| ![Play](gallery/01-play.png) | ![Map](gallery/02-map.png) | ![Win](gallery/03-win.png) | ![Jam](gallery/04-jam.png) |

The steps are separate tickets. #308 lays the base: tokens, fonts, sharp drawing and cells; #309 the tins; #310 the play screen; #311 the win and jam screens; #312 the map; #313 the motion.

**Map (#312).** One room (stage) per screen, no scrolling: ten places on the wall, today's level on the lit easel, painted levels in frames, the others as canvases turned to the wall with their number (grey frame locked, ink frame open, gold frame boss, diamond hard). Doors, a sideways swipe, the wheel and the arrow keys change room inside the universe; the plan button opens the museum plan, with the five universes and their rooms. The table says what today's picture needs, or what the room is. Paintings never move: the only motion is the first-launch pointer, which bobs three times and rests. Approved mockups with the states the canvas does not show: [`312-map-navigation/`](312-map-navigation/); geometry in `src/core/gallery.ts`, drawing in `src/game/gallery.ts`. New tokens: `wallShadow`, `canvasBack`, `wood`, `tableEdge`, `tableCss`.

### Cells
Drawn by `drawCell` (`src/game/ui.ts`); which signs, where and how large is decided in `src/core/cellSigns.ts`.

| Cell | Look |
|---|---|
| Not painted | light tint of its final colour (`TINT`) plus one sign for each colour it needs |
| Half painted | the paint already there in its half (or brown wedge), and the sign of each colour still missing |
| Finished | plain colour, no sign. Yellow is the exception: it keeps one light triangle (`#FFE49F`), so it never looks like orange |
| Win screen | no signs at all: it is the finished picture |

Tints: red `#FAD6D4`, yellow `#FFEEC2`, blue `#D6E4F9`, orange `#FED29F`, green `#B9DFD1`, purple `#D6C3ED`, brown `#D5C2B4`.

### Tins
Buckets are round paint tins seen from above, drawn by `drawTin` (`src/game/tin.ts`); sizes, ring and label come from `src/core/tin.ts`. Every state on one sheet: [states](309-tins/states.png), every unlockable style: [styles](309-tins/styles.png). Render them again with `node scripts/design/309-render.mjs`.

| Part or state | Look |
|---|---|
| Rim | steel, or the unlocked bucket style. A style draws on the rim only, never on the ring or the label |
| Ring | the paint left, as a share of the tin's first load; it shortens clockwise from the top, and the last shot is still a visible dot |
| Label | white, dark number, small sign of the colour (●, ▲, ■). Tins under 96 units (queue, slots, belt) put the sign above the number, so both stay readable |
| Empty part of the ring | near-black steel `#2F323B` (`steelDark`), so the paint left stands off it: blue 3.7:1, red 3.1:1, yellow 7.3:1. The lighter grey of #309 reached 1.1, 1.3 and 1.8 |
| Empty | the whole ring in that dark steel and "0", for a moment before the tin goes |
| Will come back | white drop, ink edge, with the paint that comes back. White, so it is never read as paint in the tin |
| Covered | brown lid ring and "?"; the colour does not show anywhere |
| Queued | smaller, never faded |
| Suggested | gold ring inside an ink ring |
| Does not fit | one red ring, only at a jam: beside the slots, always in full above the panel, and next to the panel's title |
| Slots | round wells. Last free slot at risk: red ring with a dashed drop. Whole row at risk: one red outline around the row |

There are no locked buckets in the game, so the mockup's padlock has no tin state.

### Play screen
Geometry in `computeLayout` (`src/core/layout.ts`), still parts in `src/game/playArt.ts`, icons in `src/game/icons.ts`. The picture hangs on the wall under a lamp; the work table is anchored to the bottom edge, near the thumb.

| Part | Look |
|---|---|
| Header | four round buttons with drawn icons, 44 px on a 360 px phone: back, colour guide, sound, restart |
| Frame | ink with a gold mat. The tins ride on it, half over the frame and half outside, and never cover a pixel. Gold chevrons tell the way round |
| Tray | paper tray with a dashed well per waiting slot. Beside it, in words: how many wait and how many are on the belt. The belt count turns to paper on ink when the belt refuses a tap |
| Messages | paper text on an ink strip: level hint, guide, way out of a jam |
| Tabs | one paper tab per bucket that is not shown |
| Hand | paper hand with an ink outline, drawn in code. It touches the bucket to tap from the gap beside the column, so it hides neither the number nor the next bucket |

| Screen | Name | Rows of buckets | Messages |
|---|---|---|---|
| Tall (1420 units or more: 360x800, 412x915) | card under the picture | front and two queued | in place of the card |
| Short (360x640, 412x800) | in the header | front and one queued | strip just above the table |

The short layout was approved on its own mockup: [short screens](310-play/short.png) (`node scripts/design/310-render.mjs`). The distance at which two buckets board the belt is a rule of the game, so it does not follow the new sizes (`boardGap`).

### Win and jam screens (#311)
Geometry in `src/core/winScreen.ts` and `src/core/jamScreen.ts`, drawing in `src/game/endScreens.ts` and `src/game/endArt.ts`, timings in `THEME.motion` (see "Motion").

| Screen | Look |
|---|---|
| Win | no popup: the finished painting stays large under the lamp on the empty wall. Below it a paper card with its name, the room's progress strip, then "Next painting" and "Back to the room" |
| Jam | the painting, the full tray and the tin that does not fit all stay in view. A red label under the painting (`alertLabel` #D92B39, white text at 4.5:1 or more) counts the missing cells. The panel rises from the bottom, below the tray, says why the game is stuck and holds the ways out |

| State | What changes |
|---|---|
| Room finished | a gold-rimmed card shows the new bucket pattern on three tins, with "Use it now"; the second button opens the album |
| Universe finished | the main button leads to the party |
| Last level played again | one button, back to the room |
| Three defeats in a row | the hint button joins the panel; on a hard level a line of comfort sits beside the title |
| Three missing cells or fewer | the red label adds "so close!" |
| Extra slot used | the reason says so and "Start over" becomes the main button |
| Short phone | one row of buttons in the jam panel; with the hint, "Start over" shrinks to its icon |

The states the Gallery mockup does not show were approved on their own mockups in [`311-end/`](311-end/) (`node scripts/design/311-render.mjs`), with one change of wording: the card says "Room complete!", the word the map uses, not "Stage complete!".

Their motion is in the table below. The buttons take taps after `PANEL_ARM_MS` (450 ms), so on the win screen they work while the name card is still settling.

### Motion (#313)
Every time and curve is in `THEME.motion` (`src/game/theme.ts`); the maths is pure and unit-tested (`src/core/motion.ts`, `src/core/tinMotion.ts`).

| What moves | How | Time | Curve |
|---|---|---|---|
| Tin pressed | shrinks to 96% | 120 ms | soft out |
| Table to frame, and back to the tray | slides, no bounce, over the other tins, with its number | 220 ms | soft in-out |
| Lap of the frame | constant pace | 85 ms a cell | linear |
| Paint on the cell | the blot spreads and stops, then fades in 150 ms | 110 ms | soft out |
| Paint ring | gets shorter; the number changes at once | 120 ms | soft out |
| Covered tin | the lid turns over | 280 ms | soft in-out |
| Last free slot | the red border pulses twice, then stays lit | 2 x 300 ms | soft in-out |
| Jam panel | rises from the bottom, never over the painting | 260 ms | drawer |
| Win | the lamp, then the name card | 400 ms, then 240 ms | soft out |

Curves: soft out `(0.23, 1, 0.32, 1)`, soft in-out `(0.77, 0, 0.175, 1)`, drawer `(0.32, 0.72, 0, 1)`.

- Never moving: the painting, the frame, the numbers, finished cells, idle tins in the queue, the paintings on the map.
- Nothing loops for ever: the guide's hand and the first-launch pointer play three times, the dashes that lead to a key walk for 3 s, then they rest where they are.
- Reduced motion: only the lap of the frame and fades of 150 ms remain. Tins are at once in their new place and paint is at once on its cell.
- Motion never delays the game: the rules run on their own clock, so a tin can shoot while it still slides, and the drop leaves from the tin.

### Sharing the game (#324)
Approved mockups: options B and C of [Share mockups](https://claude.ai/artifact/NMZkNr8K9cpKC8f5e37ep1), Mix & Splash section. Screenshots of the build in [`docs/test-evidence/324-share/`](../test-evidence/324-share/).

| Where | What |
|---|---|
| Under the settings panel | a paper row with an ink outline, "Share Mix & Splash" / "QR code or link"; it opens the QR code full screen on ink |
| In the room after a win | the paper card "Painting hung!" with the QR code and "Share"; it opens a sheet from the bottom, on `bg` |

- **The card covers nothing**: `roomLayout(height, true)` gives it a band between the doors and the table and shrinks the wall. It has a cross, which the mockup did not show; the sheet has one too, in place of the mockup's grabber, because it is not dragged.
- **When the card shows** (`src/core/sharePrompt.ts`): after 3 new paintings, then after 10 more each time. Never again once the game was shared or its link copied from anywhere, the card was closed twice, or it was shown 5 times. Another room or a restart of the game puts it away.
- **The QR code** is made on the device and is always `ink` on white, with its 4 light modules around, on every background.
- **Motion**: the sheet rises like the jam panel (260 ms, drawer); the full view, and everything with reduced motion, fades in 150 ms.

| Package | Used for | Licence | Cost |
|---|---|---|---|
| `@capacitor/share` | Android's share sheet (the WebView has none) | MIT | free, no service behind it |
| `qrcode-generator` | the QR code | MIT | free, no network |

### Sharp drawing
The canvas has as many pixels as the phone really shows, up to 1440 across (`canvasSize` in `src/core/screen.ts`). Scenes keep working in the same 720-wide units: `openView` zooms the camera, and no scene deals with real pixels.

### Fonts: licence and cost
| Font | Used for | Licence | Cost |
|---|---|---|---|
| Fredoka 600 (Latin) | titles, numbers, buttons | SIL OFL 1.1 | free, no recurring cost |
| Nunito 700 (Latin) | everything else | SIL OFL 1.1 | free, no recurring cost |

`market-analyst` verdict (Dec 2026): **adopt both**. The OFL allows commercial use and embedding in an app. It asks for two things: ship the licence text with the fonts (`public/licenses/`, which ends up in the site and in the APK) and never sell the fonts on their own. The files (about 33 KB together) are copied unmodified from `@fontsource/fredoka` and `@fontsource/nunito` 5.3.1 and are served by the game itself: no font service, no request to third parties, no lock-in. If a font does not load within 3 seconds the game starts with the system font.
