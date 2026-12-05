# Jade Stroboscope

Jade Stroboscope is a single-screen browser game set in a moonlit imperial terrace garden. Read the gears' safe gaps, then activate a jade-tablet stroboscope at the right moment to freeze each gear and complete the trial.

## Gameplay

Use the stroboscope flash during a gear's safe boarding gap. A successful flash freezes that gear temporarily; missed timing and the flash cooldown mean you must watch the rotation and choose your moment carefully. Freeze all required gears to complete the level.

### Level 1 — Imperial Terrace

Learn the timing of two independently rotating gears in the ancient garden. Freeze both gears to complete the trial and unlock Level 2.

### Level 2 — The Final Trial

Freeze both gears while managing rising pressure, faster gear movement, narrower safe windows, and reduced visibility from thicker fog. Moving counterweights add pressure when they strike the ends of their tracks; excessive pressure or counterweight damage can end the trial.

## Features

- Canvas-rendered garden environment, layered fog, lighting, particles, and jade-and-gold visual effects.
- Two levels with distinct objectives and escalating Level 2 hazards.
- Gear safe-gap indicators, freeze feedback, gameplay HUD, progress display, and short event notifications.
- Cinematic level introductions, pause, restart, victory, and failure screens.
- Keyboard-accessible menus, controls, tutorial, and game status announcements.
- Procedural audio with music, mute, and volume controls.
- Persistent game statistics and unlockable achievements.
- Responsive layout and reduced-motion support.

## Controls

| Input | Action |
| --- | --- |
| **Space** | Activate the stroboscope flash during gameplay |
| **P** or **Escape** | Pause or resume gameplay |
| **Enter** | Start or continue from supported menus, introductions, and result screens |
| **Left / Right Arrow** | Move between tutorial steps |
| **Tab / Shift+Tab** | Move through interactive controls |
| **Enter / Space** | Activate a focused button |
| **Mouse** | Use on-screen menu, pause, and audio controls |

Gameplay keys are directed to the playfield while it is focused, keeping menu navigation separate from play.

## Technologies

- HTML5
- CSS3
- Vanilla JavaScript
- Canvas 2D API

No external libraries, package installation, or build step are required. The canvas keeps a **1000 × 600** internal resolution and scales responsively without changing its aspect ratio.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Game page, canvas, accessible controls, and screen content |
| `style.css` | Visual theme, responsive layout, focus treatment, and motion preferences |
| `game.js` | Rendering, game states, gameplay, audio, statistics, and achievements |
| `README.md` | Project documentation |

## Run locally

1. Download or clone this repository.
2. Open `index.html` in a current desktop or mobile browser.
3. Select **Start Level 1** or open the tutorial from the main menu.

The page loads `style.css` and `game.js` directly. If your browser restricts local files, serve the project root using any simple static HTTP server and open the resulting local URL.

## Statistics and achievements

Statistics track games started, successful level completions, and best completion times. Achievement progress and unlocks are stored separately from statistics. Both use browser `localStorage` and remain available in the same browser profile after reload. Clearing statistics does not clear achievements or audio preferences. Browser storage must be available for records to persist.

Achievements are earned through gameplay:

- **First Spark** — successfully freeze your first gear.
- **Steady Hands** — successfully freeze two distinct gears.
- **Level 1 Guardian** — complete Level 1.
- **Level 2 Champion** — complete Level 2.
- **Perfect Alignment** — freeze every required gear in one level.
- **Journey Complete** — complete both levels.

Level 2 unlocks after a recorded Level 1 completion and remains unlocked across reloads.

## Screenshots

Screenshots are not included yet. Add captures of the main menu, Level 1 gameplay, Level 2, and the achievements screen here when available.

## Future improvements

- Add a curated set of in-game screenshots and a short gameplay preview.
- Expand automated gameplay and browser accessibility testing.
- Add optional difficulty and remappable controls.
- Continue refining mobile touch support and visual settings.

## Author and repository

- **Author:** [angusakthis-cpu](https://github.com/angusakthis-cpu)
- **Repository:** [angusakthis-cpu/jade-stroboscope-game](https://github.com/angusakthis-cpu/jade-stroboscope-game)
