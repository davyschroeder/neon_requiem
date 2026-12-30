# Neon Requiem

A cyberpunk point & click adventure set in New Rotterdam, 2097. *The dikes held. Nothing else did.*
The game is `index.html`, with its images in `artwork.js` and its voices in `sound/`. The score is generated in the browser.
Since v5.0.0 it has painted artwork for every scene, character and item (`artwork.js`; Options → Complete artwork switches back to the original drawing). Since v4.3.0 it plays with a controller. Since v4.2.0 every character speaks: the whole script (1,092 lines, 36 voices including the cutscene narrator) is voiced with pre-generated AI speech.

**Play:** open `index.html` from any static host (GitHub Pages, Cloudflare Pages, Netlify), or open `neon-requiem-portable.html` (release download) straight from disk.

## Voices

Voice playback works the same way as in [The Alibi Engine](https://github.com/davyschroeder/The-Alibi-Engine):

* **Recorded cast (default offer).** Before the first spoken line, the game asks once: *Download voices*, *Device voices* or *Text only*. Nothing is downloaded until the player agrees. The download is split into content-hashed banks in `sound/` (`cast-<sha256>.bin`, about 690 KB each). They are hash-checked in secure contexts and kept in the browser's Cache Storage, so they download once. An interrupted download resumes where it stopped.
* **Device voices.** The browser's `speechSynthesis` is used, with a voice per character picked by gender and accent hints. Online system voices are opt-in.
* **Text only.** Silent, exactly like v4.1.

**During play.** Subtitles always stay on. Skipping a line cancels its audio. **R** replays the current line. Mouths move with the speech level, and music and effects duck under dialogue. The optional *Auto-advance* setting moves to the next line after one finishes, but it never skips past choices. Speech is never part of the save.

**Settings.** Everything is under **Menu → Options → Voices**: switch mode, voice volume, auto-advance, a *Listen* button for every cast member, and *Remove downloaded voices* (your saved game stays).

### How the pack is built

| File | What it holds |
|---|---|
| `tools/extract.cjs` | Parses `index.html` and lists every spoken line. This covers `[WHO, text]` pairs, `say`/`choose` calls, hotspot quips, look texts (read by Mara), item descriptions, PIXEL hints and cutscene captions/title cards (Narrator). |
| `tools/cast.json` | One Kokoro voice per speaker, with speed, pitch shift (semitones) and an optional ffmpeg colour filter: a light chorus for PIXEL's implant voice, a radio band for doors/lifts/reception, a hall for adverts. |
| `tools/cues.json` | `[takeId, speaker, exact line, previewFlag]`. The take id is `sha1(speaker + "\|" + line)` truncated to 12 hex characters. |
| `tools/generate.py` | Renders each cue with **Kokoro-82M v1.0** (Apache-2.0, via `kokoro-onnx`). It trims silence, shifts pitch and colours with ffmpeg/rubberband, loudness-matches to about −19 LUFS, and writes mono 24 kHz MP3 at 48 kbps with an ID3 header. It is resumable. |
| `tools/voicepack.cjs` | `cues` writes the cue sheet. `build <clips>` packs the takes into banks and writes `recordings.js`, an FNV-1a `takeKey(speaker, line)` → `[bank, offset, length]` index plus previews and device-voice roles. `extract <dir>` unpacks the banks again, so you can fix one take without a TTS install. |
| `tools/portable.cjs` | Writes a single offline HTML file with the banks embedded. |

To re-voice a line after a text edit:

```sh
node tools/extract.cjs index.html /tmp/lines.json
node tools/voicepack.cjs cues /tmp/lines.json tools/cast.json
python3 tools/generate.py tools/cues.json takes/   # only renders missing takes
node tools/voicepack.cjs build takes/
```

Lines without a take simply play silently, with the subtitle as usual. `test/voices.cjs` fails if any spoken line in `index.html` has no take.

## Tests

`.github/workflows/game.yml` runs on every push:

* `test/voices.cjs` checks bank sizes and hashes and that every cue is indexed and lies inside its bank. It also checks that every game line has a take.
* `test/gamepad.cjs` plays with a simulated controller: title menu, intro skip, hotspot jump, look, cursor, inventory, menu, choices and the mouse taking over again.
* `test/browser.cjs` runs in Chrome:
  * the consent panel, then the download, after which the line replays
  * Mara's and Okafor's mouths moving with their own lines only
  * skip, R replay and the cast list
  * text-only silence
  * the portable edition from `file://`

## Steam Big Picture / Steam Deck

`steam/` has library artwork (portrait and landscape capsule, hero, transparent logo, icon) and step-by-step launch options to run the game as a non-Steam game in kiosk mode. See [steam/README.md](steam/README.md).

## Controls

Click: talk/use/look · Right-click or shift-click: examine · **I** inventory · **Esc** menu (save, load, options, PIXEL hint) · **F** fullscreen · **Space/Enter** advance dialogue · **R** replay spoken line · click next shot of a cutscene, Esc or SKIP ends it.

**Controller** (Xbox, PlayStation, Switch Pro; Chrome, Edge, Firefox): left stick moves a cursor that snaps to hotspots · **A** use/talk/next line · **X** look · **Y** inventory · **B** back / put item away · **Start** menu · **Select** replay line · **LB/RB** or **D-pad** jump between hotspots, menu buttons and choices · right stick scrolls. Moving the mouse or touching the screen hands control back. Browsers only unlock sound after one click, tap or key press (in Steam, the launch options in `steam/README.md` take care of that).

## Credits

* Game, art code and score: Neon Requiem.
* Voices: [Kokoro-82M](https://github.com/hexgrad/kokoro) by hexgrad (Apache-2.0), ONNX build by [thewh1teagle/kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx).
* The voices are AI-generated and do not imitate real people.
