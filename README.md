# Jade Stroboscope

Jade Stroboscope is a single-screen browser game set in a moonlit imperial terrace garden. Use a two-node stroboscope to flash and freeze rotating gears when their safe boarding gaps align.

## Levels

### Level 1 — Imperial Terrace

- Learn the timing of the two independently rotating gears.
- Flash when a gear is inside its safe-angle window.
- A successfully frozen gear stays still for 2.5 seconds. The stroboscope recharges in 1.2 seconds.
- Freeze both gears to complete the level and unlock Level 2. There are no active counterweight hazards in this level.

### Level 2 — The Final Trial

- Freeze both gears before the counterweight pressure reaches 100%.
- Counterweights move along bounded tracks. Each track-end impact damages its counterweight and adds pressure; three damage marks on one counterweight cause failure.
- Pressure rises during play, increases gear speed, narrows safe-angle windows, and thickens the drifting fog.
- Freeze both gears to win. Retry the level or return to the main menu after a result.

## Controls

| Input | Action |
| --- | --- |
| **Space** | Activate the stroboscope flash during play |
| **P** or **Escape** | Pause or resume |
| **Enter** | Start or continue from the current menu or result screen |
| On-screen buttons | Start/select a level, pause, resume, restart, replay, or return to the menu |

Space is prevented from scrolling the page while the game is active. The pause overlay also provides Resume, Restart Level, and Main Menu options.

## Technologies

- HTML5 and the Canvas 2D API
- CSS3
- Vanilla JavaScript

The project has no external libraries or build step. The canvas uses a fixed internal resolution of **1000 × 600** and scales responsively without changing its aspect ratio.

## Run locally

Open `index.html` in a modern browser. The page loads `style.css` and `game.js` directly; no package installation or server is required.

## Testing checklist

The following checks were performed in the integrated browser, alongside the JavaScript syntax and Git whitespace checks:

- [x] Main menu, Level 1 introduction, ready state, gameplay, completion, replay, and Level 2 unlock.
- [x] Independent clockwise/counterclockwise gear rotation and safe-angle checks at, outside, and across the angle wrap.
- [x] Space flash activation, cooldown, safe-gap gear freeze, and gear resumption after the freeze duration.
- [x] Level 2 pressure/fog progression, bounded counterweight movement, impact damage, pressure failure, damage failure, victory, and retry reset.
- [x] Pause button, P/Escape pause and resume, restart, menu navigation, and frozen timers/object movement while paused.
- [x] Responsive sizing and no horizontal overflow at 360px, 768px, and desktop width; canvas backing resolution remains 1000 × 600.
- [x] One requestAnimationFrame loop and one-time event registration; HUD status labels are reused rather than allocated each frame.
- [x] `node --check .\game.js`, `git diff --check`, and browser checks with no JavaScript page errors.

There is no automated test suite in this project; the gameplay checklist above was exercised manually in-browser.
