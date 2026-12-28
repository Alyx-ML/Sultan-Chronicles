---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/interface/interface.tsx"]
---

Mode: Operate. Scope: the whole in-game interface (title screen, HUD, panels, dialogs, map labels) of the desktop browser game. Audience and job: see PRODUCT.md; run a realm for hours, read state at a glance, give orders without hunting. All existing functions and shortcuts stay.

## Direction contract

THESIS: A grand-strategy command frame around the painted atlas, played straight. It refuses the previous centred list and floating box panels.

OWN-WORLD: (replaced 28 December 2026 after the user found the slate version "a little basic" and its green wrong for 1600s Sultans) A 17th-century court. Dark madder lacquer with double gilt frames and lobed corners; star-and-cross tilework in each realm's colour; hanging standards, pointed arches, title cartouches; ivory paper with red and brown ink for decrees, ledger and chronicle. Aref Ruqaa for names and headings, Fira Sans for everything read or pressed.

SCALE: (28 December 2026) The user found the menus "far too big" and pointed to Victoria 3: small pieces at the edges with the map in the middle, but easier to read and follow than that game. Text never goes below 13px.

RICHNESS: (28 December 2026) The user said the flat compact version was "still nothing like what I asked for" and asked to bring it closer to their Victoria 3 screenshot while keeping it easy to read and follow. Rendered brass, colour icons, speed dial, bottom dock, city tags and land names answer that.

STORY: The player always knows who they are, what they have, what is wrong and what they can do next; every number explains itself on hover, and every proposal shows its answer before it is sent.

FIRST VIEWPORT: Title: the living map in the middle, Sultans listed left, the chosen Sultan's dossier right with the "Play as" button. In game: full-width resource bar with an overhanging banner left and the date and speed block right; icon rail down the left opening 440px panels; outliner right; province or army card bottom left; chronicle feed and map modes bottom right.

FORM: Genre standard, taken by the user in plain words. seed: none (pinned) "fully replace the UI to be more like Hearts of Iron/Victoria 3 with clean fonts and visuals fitting of what we have here"

Signature interaction: choosing a Sultan flies the map to their land and turns the frame to their colour and banner. Motion: 160-220 ms panel slides, nothing else moves.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
