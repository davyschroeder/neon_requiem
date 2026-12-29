# Neon Requiem — Claude / ChatGPT handoff

Updated: 2026-12-29 (ChatGPT).

## Ownership and workflow

- Claude is the primary maintainer of the original project and its live production version. Davy approves changes and deployment.
- Repository: `davyschroeder/neon_requiem`; production source: `main`; live site: https://neon-requiem.davyschroeder.nl/ (Cloudflare Worker `neon-requiem`).
- Before starting each task, inspect the newest `main` and this file. ChatGPT works exclusively on a separately named `chatgpt/<topic>` branch; Claude should continue its own workflow. Never force-push, overwrite Claude's commits, merge to main, or deploy production without Davy's explicit approval.
- If main advances, compare it and carry only the intended changes onto a fresh branch or rebase safely. Do not copy an old monolithic index.html over a newer version.
- Show a working preview and screenshots to Davy **before** pushing any new game version. A documentation-only branch is not a game release.

## Current baseline

- `main` commit `36f5686c426f479293ca62507cb25c5f7f8ab59b` (v4.3.0, Steam library artwork and Big Picture guide).
- `index.html`: single-file procedural Canvas 2D game, 960 × 540 logical coordinates; 25 playable areas, story, item system, puzzles, NPC animations, cutscenes, keyboard/mouse/touch/gamepad, saves, audio and adaptive lighting.
- `recordings.js`, `sound/`, `tools/cues.json`: recorded cast; preserve exact dialogue and take keys unless intentionally re-voicing.
- `tools/portable.cjs` produces the offline single HTML edition; preserve compatibility, including asset handling.
- Existing CI is `.github/workflows/game.yml`: voices, browser and gamepad tests.

## ChatGPT work in progress — Cinematic visual overhaul

Branch: `chatgpt/visual-overhaul`. This branch initially contains only this handoff. The game update itself is being previewed privately and has NOT been pushed, merged or deployed.

Visual direction: film-noir New Rotterdam with an original painted title panorama, redesigned title menu/HUD/dialogue, richer facade geometry/materials, layered weather, atmospheric color/light effects and reflective wet pavement. Keep the existing logic, exact hotspot positions, save compatibility and voice pack stable. Retain the original visuals as an option.

The proposed implementation keeps the original single-file architecture: clearly marked presentation-only CSS/JS, selected rendering hook additions, and compressed embedded art. No external image service or new dependency is required to play it. The standalone preview may omit downloaded cast banks; production must retain the existing `recordings.js` loader and voice-bank workflow.

## Review checklist

1. Reconcile against latest main; no overwriting newer Claude changes.
2. Run `node test/voices.cjs`, `node test/browser.cjs`, `node test/gamepad.cjs` with their documented dependencies.
3. Smoke-test all 25 locations, title, intro and dialogue, menus, inventory, saves and visual toggle; verify landscape mobile layout and performance.
4. Davy reviews the preview and explicitly approves the game push. Only then push on the ChatGPT branch and coordinate integration with Claude. Cloudflare production requires separate approval.
5. Update this document with exact commit SHA, tested changes, remaining limitations and next steps before handoff.
