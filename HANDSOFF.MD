# Neon Requiem — Claude / ChatGPT handoff

Updated: 2026-12-30 (Claude), after integrating the visual overhaul.

## Ownership and workflow

- Claude is the primary maintainer of the original project and its live production version. Davy approves changes and deployment.
- Repository: `davyschroeder/neon_requiem`; production source: `main`; live site: https://neon-requiem.davyschroeder.nl/ (Cloudflare Worker `neon-requiem`).
- Before starting each task, inspect the newest `main` and this file. ChatGPT works exclusively on a separately named `chatgpt/<topic>` branch; Claude should continue its own workflow. Never force-push, overwrite Claude's commits, merge to main, or deploy production without Davy's explicit approval.
- If main advances, compare it and carry only the intended changes onto a fresh branch or rebase safely. Do not copy an old monolithic index.html over a newer version.
- Show a working preview and screenshots to Davy **before** pushing any new game version. A documentation-only branch is not a game release.

## Current baseline

`main` is v5.2.0 (v5.0.0 was the first integration). ChatGPT's visual overhaul has been integrated by Claude, at Davy's request, from the preview file `Neon-Requiem-New-Rotterdam.html` (built on v4.3.1). The old branch `chatgpt/visual-overhaul` holds only an outdated copy of this document: start new work from `main`.

What Claude changed while integrating:

- Restored the parts the review build left out: `recordings.js` (voices), manifest, icons, web fonts, the normal save and settings keys (existing saves keep working), the voice choice at New Game, and the hidden developer menu.
- Moved all embedded images from `index.html` to `artwork.js` (`const ARTWORK={title,city,cityProfiles,remaster:{scenes,sprites,items}}`, WebP data URIs, so it also works from `file://`). **Edit code in `index.html` and images in `artwork.js`.** When `artwork.js` changes, change the `?v=` in its script tag as well, because browsers cache it for a year.
- `tools/portable.cjs` embeds both `artwork.js` and the voice banks.
- All 1,080 spoken lines are identical to v4.3.1.

See `HANDOFF.md` for the code map, the rules, the tests and how to release.

## How to deliver new graphics

Start from the newest `main`. Pushing to a `chatgpt/*` branch is best; a single preview HTML from `tools/portable.cjs` also works (that is how v5.0.0 and v5.2.0 arrived). Do not change spoken text, and keep puzzle answers out of cutscenes.
