# HANDOFF — Neon Requiem

For whoever picks up the next round of work. The visual overhaul (v5.0.0) is integrated. Read this file before changing `index.html`.

## Current state

| | |
|---|---|
| Version | `v5.2.3` (`const VERSION` in `index.html`; also shown on the title screen) |
| Game | `index.html` (HTML + CSS + JS, no build step) plus `artwork.js` (all images as WebP data URIs, 18.7 MB). No other assets except optional Google Fonts. Canvas 2D at **960×540**, scaled to the window. Procedural Web Audio score. |
| Voices | 1,092 pre-generated lines, 36 voices (Kokoro-82M v1.0), in `sound/cast-*.bin`, indexed by `recordings.js`. See README → Voices. |
| Controller | `PAD` module (standard gamepads), virtual cursor driving the same click handlers as the mouse. |
| Live | Cloudflare Worker `neon-requiem` → https://neon-requiem.invict.workers.dev. It serves the files of **one pinned GitHub commit** (see *Releasing*). Also a claude.ai artifact copy. |
| Steam | `steam/`: library artwork plus kiosk launch options for Big Picture / Steam Deck. |
| Tests | `.github/workflows/game.yml` runs `test/voices.cjs`, `test/browser.cjs`, `test/gamepad.cjs`, `test/scenes.cjs`. |

## Map of `index.html`

Search for these section banners (`/* ===`):

| Section | What's there | Graphics relevance |
|---|---|---|
| AUDIO ENGINE | Synth score, sfx, `Audio.duck/speak/decode` used by voices | none |
| GAME STATE | `S` (scene, hero position, flags, inventory), `W=960 H=540`, `cv`, `let cx` (the current 2D context, swapped when drawing into offscreen canvases) | high |
| DRAWING HELPERS / TEXT SYSTEM | `shade()`, gradients, in-scene text (signs) | high |
| DYNAMIC LIGHTING | Light sources per scene, `OPT.lighting` toggle | high |
| MEGACITY | Layered skyline, smog, airships, used by title and outdoor scenes | high |
| MARA / CHARACTER MODEL | `drawPerson(x,y,h,o,st)` → `drawPersonRaw`. Direction-aware (`o.yaw`), walk cycle, `STYLES` per character | high, but see rules |
| IDLE LIFE | Small idle routines per NPC | medium |
| FURNITURE KIT (v4.0) | Rounded, soft-shaded props (sofa, chairs, tables, lamps…) | high |
| CUTSCENES | `CUT.*` frames `{dur, draw, caption}`; `titleCard(p,[...])` | medium, see rules |
| SCENES / ARCHITECTURE HELPERS / EXPANSION | `SCENES[id] = {name, draw, hotspots, floor, spawn, entries, music}`, 25 scenes | high |
| ENGINE | `dialog`, `say`, `choose`, `next`, `walkTo`, `hit()` hotspot test, click handlers | low |
| VOICES | `VOICE` module | none (see rules) |
| IN-WORLD COMPUTERS | Kestrel OS / datapad overlays (DOM + CSS, not canvas) | medium |
| EXTRA HOTSPOTS (v4.1) | `extra(scene,[...])` props you can look at | low |
| TITLE, LOOP, SAVE | Main loop, `restore()`, `startGame()`, title screen | low |
| GAMEPAD | `PAD` module | none |
| CHATGPT CINEMATIC OVERHAUL | `CINE`: skyline, sky, rain, materials, title art | high |
| CHATGPT COMPLETE GRAPHICAL OVERHAUL | `REMASTER`: scene plates, painted cast and their animation rigs, item icons, dialogue portraits, film shots. It wraps the original scene `draw` functions; **Options → Complete artwork** switches back to the original drawing | high |

The developer menu (backtick key `` ` `` after unlocking, or the *Developer* button on the title) jumps to any scene. From the console: `restore({scene:'club',inv:[],flags:{}})`.

## Rules: what must not break

1. **Do not change any spoken text while doing graphics.** Every line is keyed by `speaker + "|" + exact text`; a changed comma means that line loses its voice. This covers:
   - dialogue
   - `look` texts and `ITEMDESC`
   - hotspot quips (`M_`, `P_`)
   - PIXEL hints
   - cutscene `caption`s and `titleCard` strings

   `test/voices.cjs` fails when a line has no take. If text must change, re-voice it (README → *To re-voice a line*). Otherwise leave the text alone and the test will tell you.
2. **Hotspots are tied to the art.** Each hotspot has `x,y,w,h` (or `area()`) and an optional stand point `at`. If you move or resize a drawn object, move its hotspot with it. Keep the `floor` bounds (`y1/y2`, `x1/x2`) where Mara can walk.
3. **Keep the mouth hook.** `drawPersonRaw` reads `o.mouth` (0…1) to open the mouth while a character speaks. `drawMara` and `npcDraw` set it from `VOICE.mouth(id)`. If you redraw faces, keep an opening driven by `o.mouth`. Sizes vary per frame, so test it with `say('MARA', recordings.previews.MARA)` after choosing *Download voices*.
4. **Keep the character style ids** (`STYLES.mara`, `okafor`, `sable`, `master`, `holo`, …). Voices map speakers to these ids for mouth movement.
5. **Stay self-contained.** No new external image or font requests; the game must work offline and from the portable build. Draw with Canvas 2D (or embed small data-URI images if you really must). If you need sprites, put them in the file and keep `tools/portable.cjs` working.
6. **Performance.** It runs at 60 fps on a Steam Deck and phones. Cache static layers in offscreen canvases (see how `cx` is swapped), and avoid per-frame `filter`/`shadowBlur` on large areas.
7. **Keep the DOM ids** used by the engine, `PAD` and the tests. These are:
   - `stage`, `label`, `chrome`, `btnInv`, `btnMenu`, `invPanel`
   - `title`, `btnNew`, `btnLoad`
   - `dlgWrap`, `dlg`, `choices`
   - `modal`, `os`, `pause`, `pauseBox`
   - the `.item` class for inventory items.

## Checking your work

```sh
npm install --prefix /tmp/t acorn@8 acorn-walk@8 playwright-core@1.58.2
export NODE_PATH=/tmp/t/node_modules
node test/voices.cjs                         # text unchanged / every line voiced
GAME_SHOTS=shots node test/scenes.cjs        # every scene renders; JPEG per scene in shots/
node test/gamepad.cjs                        # controller flow (title, hotspots, menu)
node test/browser.cjs                        # voices: consent, playback, mouths, portable
```

`test/scenes.cjs` writes `scene-<id>.jpg` for all 25 scenes plus the title. Run it before and after a change for a quick visual diff. On GitHub, the workflow uploads these images as the `playtest` artifact. Without Google Chrome, set `CHROME=/path/to/chrome`.

A local server is needed for voices, because `file://` blocks fetch: run `python3 -m http.server` in the repo and open `http://localhost:8000`.

## Releasing

1. Bump `const VERSION='vX.Y.Z · build YYYY-MM-DD'` in `index.html`.
2. Run the tests above and push to `main`. The workflow must be green.
3. **Cloudflare:** the Worker `neon-requiem` serves the files of a pinned commit, `const SHA='…'` in its code.
   - Either: update that SHA to the new commit in the Cloudflare dashboard (Worker → Edit code) and deploy.
   - Or: upload the web folder (index.html, artwork.js, recordings.js, sound/, manifest, icons) as static assets.
4. Optional: build the portable edition with `node tools/portable.cjs` and the web zip, from the same files.

## History (short)

- **v5.2.3:** questions of Mara that sounded like statements re-voiced with a rising ending; directions per take in `tools/direction.json` (see `directed()` in `generate.py`).
- **v5.2.2:** Okafor re-voiced: a mix of two Kokoro voices at near-normal speed (`"voice": "bm_fable:0.6+am_onyx:0.4"` in `cast.json`) instead of a slowed, pitch-shifted one, which sounded robotic. `voicepack.cjs build` keeps lines in the bank they were in, so only the re-recorded banks change. Mara no longer reaches for people (`PERSON_SPOTS`), lowers her arm and turns her face into view while a dialogue is open (`restHero`), and her lips open wider. Cats are solid and sorted by depth (`floorCat`); two moved out of the walking route.
- **v5.2.1:** the corridor window shows the building opposite, as Mara's line says; it always rains at least lightly (`WX_LIGHT`), with more and longer drops outdoors and behind windows.
- **v5.2.0 (ChatGPT, integrated by Claude):** eight dedicated prologue paintings (`ARTWORK.remaster.prologue`, no rooms or clues in view), four expression portraits for Mara (`maraExpression` picks one from the line text) and a portrait and sprite of her own for Ines (`ARTWORK.remaster.portraits`), a residential high-rise view outside the apartment (also baked into the `apt` plate, so nothing old shows behind the ivy and blinds).
- **v5.1.1:** the intro no longer shows puzzle answers (the note names D-F-A-G and the hymn board). Keep it that way when changing cutscenes.
- **v5.1.0:** intro extended from 3 to 15 shots (about two minutes, 12 new narrator lines). Frames and captions are in `CUT.intro`, painted shots in `filmRules` (camera helper `pan`), captions wrap to two lines and move below the picture on upright phones. A click goes to the next shot, SKIP/Esc ends a cutscene. New voice lines are appended to the end of `tools/cues.json`, so earlier banks keep their names and players only fetch the new ones.
- **v5.0.1:** upright-phone layout (`PORTRAIT` module and the `html.portrait` CSS block: menu, dialogue, inventory, panels, puzzles and computers move out of the stage into `#below`; `test/portrait.cjs`); the apartment window now looks out on a row of canal houses instead of the skyline.
- **v5.0.0:** ChatGPT's visual overhaul: painted title and 25 scene plates, painted and animated cast, item icons, portraits, new menus; images in `artwork.js`.
- **v4.0:** scalable HUD and inventory, furniture kit, case file in Notes.
- **v4.0.1:** corridor floor fix.
- **v4.1.0:** 119 extra hotspots with commentary.
- **v4.2.0:** fully voiced cast, voice settings and download, mouths, ducking.
- **v4.3.0:** controller support, Steam artwork.
- **v4.3.1:** all voices regenerated 10% slower; voice cache renamed to `neonrequiem-voices-v2`, so players fetch the new takes.

## Ideas for the graphics round

These are open; the user (Davy) decides.

- **Characters:** they are flat vector figures. Add more shading, hair strands, cloth folds and per-character silhouettes, but keep yaw/walk/mouth.
- **Scenes:** add depth layers, parallax on outdoor scenes, wet-street reflections, steam and neon flicker.
- **Interface:** polish the title logo, inventory item icons (`ITEMS[id].draw`) and the OS overlays.
- **Steam artwork:** `steam/` assets are built from in-game renders (title skyline plus a large `drawMara`). They are worth redoing when the art improves, at the same sizes: 600×900, 920×430, 3840×1240 hero, transparent logo.
