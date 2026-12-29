# Neon Requiem in Steam (Big Picture / Steam Deck)

The game runs in a browser window without bars (kiosk/app mode). You add it to Steam as a non-Steam game and give it this artwork.

## 1. Add it to Steam

**Windows (Chrome or Edge)**
1. In Steam, choose *Games → Add a Non-Steam Game to My Library…* → *Browse…*.
2. Pick `C:\Program Files\Google\Chrome\Application\chrome.exe`, or `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`.
3. Right-click the new entry → *Properties*.
   - Name: `Neon Requiem`
   - Launch options: `--kiosk --autoplay-policy=no-user-gesture-required --app=https://neon-requiem.invict.workers.dev --user-data-dir=%LOCALAPPDATA%\NeonRequiem`

**Steam Deck / SteamOS / Linux (Chrome from Discover)**
1. In Desktop Mode, open Steam and choose *Add a Non-Steam Game* → *Google Chrome*.
2. Open *Properties* on the new entry.
   - Name: `Neon Requiem`
   - Launch options: `--kiosk --autoplay-policy=no-user-gesture-required --app=https://neon-requiem.invict.workers.dev --user-data-dir=$HOME/.var/app/com.google.Chrome/neon-requiem`
   - Keep any `run com.google.Chrome` part Steam already put in the target. Add the options after it.
3. Steam Deck also needs browser access to its built-in controller. Run this once in Konsole:
   `flatpak --user override --filesystem=/run/udev:ro com.google.Chrome`

With its own `--user-data-dir`, the game keeps its saves and downloaded voices apart from your normal browser.

**Offline:** for `--app=`, use `file:///…/neon-requiem-portable.html` (the edition with the voices built in) instead of the web address.

## 2. Artwork

In the library, right-click the game → *Manage → Set custom artwork* (or in Big Picture: game → ⚙ → *Customise*).

| Steam slot | File |
|---|---|
| Portrait capsule (grid) | `capsule_portrait_600x900.png` |
| Landscape capsule / wide grid | `capsule_landscape_920x430.png` |
| Hero (background banner) | `hero.png` (3840 × 1240) |
| Logo (transparent, placed over the hero) | `logo.png` |
| Icon (Properties → icon) | `icon.png` |

## 3. Playing

The controller works straight away:

| Button | Action |
|---|---|
| Left stick | Cursor |
| A | Use / talk |
| X | Look |
| Y | Inventory |
| B | Back |
| Start | Menu |
| LB / RB | Jump between hotspots |

On Steam Deck, choose the *Gamepad* controller layout, not "Web browser". The `--autoplay-policy` option lets the music and voices start without a click. Press Alt+F4, or Steam → *Exit game*, to quit.
