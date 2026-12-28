---
name: Sultan Chronicles
description: A 17th-century court around a painted atlas
colors:
  gilt: "#c99a4b"
  gilt-bright: "#e6bd6c"
  gilt-deep: "#70481c"
  gilt-button: "#dcb05c"
  well: "#140b0d"
  lacquer: "#211416"
  raised: "#2f1d1f"
  control: "#3b2527"
  control-hover: "#523536"
  line: "#49302f"
  ivory: "#f4ead3"
  ivory-dim: "#d3c2a5"
  ivory-faint: "#b39f82"
  paper: "#eee3c9"
  ink: "#2c1812"
  ink-dim: "#573d2c"
  rubric: "#8f2418"
  good: "#a5cf83"
  bad: "#f59a80"
  info: "#9dbdf0"
  danger: "#8c2a1c"
typography:
  display:
    fontFamily: "Aref Ruqaa, Georgia, serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.05
  headline:
    fontFamily: "Aref Ruqaa, Georgia, serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "Aref Ruqaa, Georgia, serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Fira Sans, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "tnum, lnum"
  label:
    fontFamily: "Fira Sans, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.2
rounded:
  control: "2px"
spacing:
  gap: "5px"
  edge: "10px"
  panel: "12px"
  title: "18px"
components:
  button:
    backgroundColor: "{colors.control}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.control}"
    padding: "3px 10px"
  button-primary:
    backgroundColor: "{colors.gilt-button}"
    textColor: "#2a1508"
    padding: "4px 20px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#ffe3d9"
    rounded: "{rounded.control}"
    padding: "3px 10px"
  panel:
    backgroundColor: "{colors.lacquer}"
    textColor: "{colors.ivory}"
    padding: "12px"
  panel-paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "12px"
---

# Design System: Sultan Chronicles

## Overview

**Creative North Star: "The Sultan's Court"**

Victoria 3's richness and order, set in a 1600s court: brass fittings, painted models, standards, pointed arches and written decrees around a map that fills the screen. It must be easier to read and follow than that game, so every picture has a word next to it or one hover away.

There are two grounds. Dark leather is for commanding. Paper is for anything written: decrees and dialogs, the ledger and the chronicle. The realm and province names are jokes; the setting is played straight.

**Key Characteristics:**
- The map comes first: compact pieces at the edges, as in Victoria 3
- Warm dark lacquer and ivory paper; never a green or grey ground
- Every realm's colour appears as tilework behind its headings
- Brass, icons and flags are rendered 3D models, lit from the top left
- Clean sans figures; the lettered face is for names and headings only

## Colors

Madder-dark lacquer, ivory, gilt, and red ink on paper.

### Primary
- **Gilt** (#c99a4b): frames, rules, fringes and ornament.
- **Bright Gilt** (#e6bd6c): the selected item, focus rings, speed marks. On paper this role is **Rubric** (#8f2418), as scribes wrote headings in red.
- **Deep Gilt** (#70481c): the paused clock.

### Neutral
- **Well**, **Lacquer** (#211416), **Raised**, **Control**, **Control Hover**: five steps from tooltip ground to pressed control.
- **Ivory** (#f4ead3), **Dim Ivory**, **Faint Ivory**: values, supporting text, captions.
- **Paper** (#eee3c9) with **Ink** (#2c1812) and **Dim Ink** (#573d2c).

### State
- **Good**, **Bad**, **Info**: gains, losses and refusals, neutral pacts. Each has a darker ink on paper.
- **Danger** (#8c2a1c): urgent alerts and the button that confirms something irreversible.

### Realm colours
`--realm` is set with `realmStyle()` on anything that belongs to a realm and is mixed into a dark ground under the tilework. The colours live in `src/data/world-data.ts`.

### Named Rules
**The Two Materials Rule.** Commanding happens on lacquer, reading happens on paper. `data-paper` on a panel swaps every colour name to its ink version; components need no second style.

**The Realm Band Rule.** A tiled band in a realm's colour says whose thing this is. Never colour a band for decoration.

**The Red Fill Rule.** An order that opens a confirmation is a normal control with a red label. Only the confirming button and urgent alerts are filled red.

## Typography

**Display Font:** Aref Ruqaa (with Georgia)
**Body Font:** Fira Sans (with Helvetica Neue, Arial)

**Character:** A pen-written upright drawn to sit beside Ruqaa script, against a plain sans for everything read quickly or pressed.

### Hierarchy
- **Display** (700, 30px): the game's title. The dossier name uses 21px.
- **Headline** (700, 15 to 20px): realm, province, war and army names, panel and dialog titles.
- **Title** (700, 16px): section headings, over a gilt rule with a diamond.
- **Body** (400, 14px, 1.4): text and tables. Dialog text and top bar figures are 15px.
- **Label** (400, 13px): captions, dates, legends. The smallest size.

### Named Rules
**The Steady Figures Rule.** Numbers are always Fira Sans, tabular and lining, so a ticking value does not move its neighbours.

## Layout

The map fills the window. Pieces sit at its edges: a 60px plate top left with the player's flag and five figures, an 86px plate top right with the date and the speed dial, a column of 46px round buttons on the left, lists top right (wars, armies, construction) and bottom right (latest events), and a dock at the bottom middle with the four maps as 66px named buttons.

The rail opens one panel at a time (352px; the ledger 624px). The province or army card (296px) sits bottom left beside the open panel. Panels are as tall as their content.

The interface scales with CSS `zoom` on `.sc-root` (`scale.ts`). Automatic never goes below 100%, so text stays readable. Container queries on `root` make room on small windows; under 1190px the dock shrinks to its four buttons.

### Named Rules
**The Small Frame, Readable Text Rule.** Save space with padding, icons and fewer words, never with type below 13px.

## Elevation & Depth

Everything is lit from the top left. Rendered pieces carry their own dark contour and soft shadow (`tools/interface-art/finish.py`); CSS controls match them with a light top edge, a gradient that darkens downwards and a short shadow.

### Shadow Vocabulary
- **Standard** (`filter: drop-shadow(0 3px 4px rgb(0 0 0 / 0.45))`): a standard hanging over an edge.
- **Selection** (`box-shadow: inset 0 0 0 1px #e6bd6c`): the selected row.

## Shapes

Rendered with Blender from `tools/interface-art` into `src/interface/art/` (and `public/ui/` for the flags):
- **Frame** (`frame.webp`): brass moulding with jewelled corners, on every panel.
- **Corner plates** (`plaque-left.webp`, `plaque-right.webp`), **speed dial** (`dial.webp`, `needle.webp`) and **dock** (`dock.webp`).
- **Medallions** (`medal.webp`, `medal-large.webp`): round buttons. The open one is filled with the player's colour and glows.
- **Pointed arch** (`arch.webp`): build orders. **Name plate** (`nameplate.webp`): panel titles. **Gold bar** (`primary.webp`): the primary button.
- **Icons** (`icons.webp`, order in `icons.json`): one model per thing. `Icon` uses the model when there is one and a line glyph for plain controls.

Star-and-cross tilework (`ornament/tilework.svg`) fills realm-coloured bands.

Small banners are 3:2 rectangles. Long standards end in a pointed arch and carry the charge in a lobed medallion (`banner.tsx`).

A player can make their own ruler (`creator.tsx`): realm, then name and title, then banner. Designs are plain SVG in `src/game/heraldry.ts`, which also decides the colours on offer: a realm colour has to differ clearly from every living rival's, and an emblem from what lies behind it. `src/game/flags.ts` lays a finished design over `public/ui/flag-cloth.webp`, a render of the same cloth in grey, so it folds and shades like the eight rendered flags.

## Components

### Buttons
- **Default:** Control ground, gilt edge, 2px corners, 28px minimum height, 34px in dialogs.
- **Primary:** gilt cartouche with dark text. One per screen.
- **Caution / Danger:** caution is a default button with a red label; danger is filled red and lives in confirmations.
- **Unavailable:** no fill, faint text, still focusable, and it says why (`reason`).

### Order row
An icon on an eight-point star, the order, and one line that states the cost, the outcome or the refusal.

### Build arch
Recruit, Develop, Fortify and Settle, each in a pointed arch with cost and days.

### Panels
Double frame, tiled realm band, title in a cartouche. Slides 24px from the left in 200ms.

### Decree (dialog)
Paper, a tiled band with the standard hanging over its edge, both sides' standards for a war, and the sender's wax seal.

### Navigation
Rail medallions for the six screens; their names and shortcut letters slide out while the pointer is on the rail, and for the first seconds of a game. The dock holds the four maps with their names always visible, a compass that returns to the capital, and a spyglass that hides the lists on the right.

### Speed dial
Five numbered segments, a needle on the chosen speed, and a hub that stops and starts time. Segments light up red to the chosen speed and dim while paused.

### On the map
`realm-names.ts` letters each Sultan's name across their land; it fades out on the way in. Then city tags take over: a ribbon in the holder's colour behind a hanging pennant, with a brass badge for a capital (crown), stronghold (tower) or port (anchor); the player's own ribbons are edged in bright gold. Armies carry a two-tailed standard above their heads with a lacquer plate for the head count. Both are drawn in `map-art.ts`. These are Babylon objects, so their colours are written in `map-labels.ts` a second time.

The land follows the calendar (`seasons.ts`): fresh green, dry gold, rust, snow. Grass, leaves and soil change in the ground itself, the wash above the realm colours only hints at it, and armies never change colour. Ships, carts and birds (`map-traffic.ts`) are scenery, always smaller than armies; routes come from `tools/atlas/routes.py`.

The scene is authored flat. At the start `relief.ts` lays land, tints, roads and borders over the height map, and `mountains.ts` swaps the scene's cones for eroded peaks at the same places. Anything new that stands on the map needs `landHeight(x, z)`. After moving mountains, hills or towns in the editor, run `python3 tools/terrain/relief.py`, then `tools/atlas/countryside.py`, then `tools/terrain/landscape.py`; each reads what the one before it wrote. Relief is shaded over the realm colours, so it must stay soft enough to tell realms apart. `public/map/rock.webp` was generated with gpt-image-2 and made to tile.

The sea (`waves.ts`, `atmosphere.ts`) is a real wave simulation, worked out once when the game starts as a 64-picture loop and then only looked up. Close up the surface rises and falls, except in shelter near the shore; anything that floats must add `swell.lift(x, z)` to its height. The simulation is adapted from David Li's MIT-licensed "waves", and its notice in `public/licenses.txt` must ship with the game.

Graphics settings (`graphics.ts`): every quality level must keep the same colours; only edges, waves and drawing size change.

## Do's and Don'ts

### Do:
- **Do** give every figure a tooltip that says where it comes from.
- **Do** show a refusal on the order itself, before the player clicks.
- **Do** put new written content on paper and new commands on lacquer.
- **Do** check new screens at 1024x768, 1200x750, 1440x900 and 1920x1080, with a panel and a province card open.

### Don't:
- **Don't** use a green, teal or grey ground for the interface. The user rejected it for this setting.
- **Don't** go back to flat boxes and line icons for things of the world; model them in `tools/interface-art/icons.py`.
- **Don't** set text below 13px, or run tilework directly behind small text without a solid ground.
- **Don't** import React or CSS into `strategy-game.ts`; Babylon Editor compiles it. The two sides meet in `ui-state.ts`.

The ground is photographic, not painted (`ground.ts`): grass, steppe, sand, woodland floor, marsh, soil and rock from `public/map/tiles.webp`, placed by `public/map/ground.webp` and by slope. The sheet was generated with gpt-image-2 (`tools/terrain/art`), and `tools/terrain/tiles.py` makes it seamless. Close up, a realm's colour is only a band along its borders (`realm-band.ts`); from high up it fills the realm. Other map modes always fill. Forests, copses, shrubs, long grass, boulders and crags come from `scenery.ts`. The sun stands in the south-east in the morning and in the south-west from noon on (`atmosphere.ts`), and ridges throw long shadows while it is low; at top speed it stands still.
