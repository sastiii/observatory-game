# Nocturne Meridian — Observatory Eclipse Puzzle

A 2D stealth-puzzle HTML5 Canvas game built with vanilla JavaScript ES modules and Web Audio—with zero external libraries or build steps.

Balance eclipse shadows across an observatory terrace to bend a bimetallic strip into the **65–75** target band, latch the golden beacon circuit, and reach the beacon before the **90-second** timer expires—all without drawing the patrolling sentry or crossing the sweeping dome scanner.

---

## Core Mechanics

- **Eclipse Shadow Zones**: Slide the lunar umbra and penumbra across the observatory floor:
  - **Sunlight**: Heats the bimetallic strip rapidly (`+12 / sec`).
  - **Penumbra**: Heats the strip gradually (`+4.5 / sec`).
  - **Umbra**: Cools the strip (`-10 / sec`).
- **Bimetallic Strip & Circuit Latch**: As temperature shifts (`0–100`), the bimetallic strip visibly bends via spring-damped animation. Keep the strip inside the **65–75** green target window for `0.6s` (or press **`F`** / click the latch contact node) to lock the circuit, trigger glowing telemetry traces, and energize the Golden Beacon.
- **Acoustic Noise & Patrolling Sentry**: Using **Heat (`H`)**, **Cool (`C`)**, or **Shadow Control** raises the **Noise Meter (`0–100`)**. Staying quiet lets noise decay over time. High noise or sentry proximity triggers audio-visual alerts; hitting **100 noise**, entering the **Sentry's perimeter**, crossing the **Scanner Beam**, or letting the **90-second timer** hit `0` ends the run.
- **Two Escalating Sectors & Scoring**:
  - **Sector I — Outer Aperture**: Introduces the courtyard circuit, sweeping dome scanner, and eastern sentry patrol.
  - **Sector II — Zenith Meridian**: Inverted thermal balance (starts hot at `88°`), repositioned strip & beacon, tighter sentry patrol, and a `1.25×` acoustic multiplier.
  - Score rewards completion speed (`time bonus`) and low peak noise (`stealth bonus`), and your **Best Score** persists in `localStorage`.

---

## Key Features

- Custom eclipse observatory dome backdrop with animated starfield, solar corona flares, masonry deck geometry, and feathered radial Sunlight → Penumbra → Umbra lighting transitions.
- Responsive 16:9 viewport scaling with HiDPI rendering, focus management, and chamfered-octagon balcony collision clamping.
- Procedural Web Audio synthesizer (`js/audio.js`) for heating/cooling pulses, circuit lock/latch alerts, sentry warnings, victory chimes, and game-over cues, plus persistent **Mute (`M`)** state.
- Built-in **Tutorial (`T`)**, **Pause (`P`)** modal with auto-pause on tab/window blur, **Sector Cleared** summary, **Final Victory**, and **Game Over** reason breakdown.
- Browser-runnable unit test suite (`tests.html`) validating core state machine, lighting zone classification, thermal target bands, particle lifecycle, boundary clamping, and UI hit-testing.

---

## Controls

| Action | Keyboard | Mouse / HUD |
| --- | --- | --- |
| Move Player Probe | `WASD` / Arrow Keys | Click anywhere on the balcony deck (in Move mode) |
| Heat Strip (move shadow off strip) | `H` | Hold or click **Heat (H)** HUD button |
| Cool Strip (draw umbra onto strip) | `C` | Hold or click **Cool (C)** HUD button |
| Toggle / Hold Shadow Control | `Tab` / `E` (toggle), `Shift` (hold) | Click bottom mode pill, then click/arrow to slide shadow |
| Manual Circuit Latch | `F` | Click the circuit latch node near the strip |
| Pause / Resume | `P` | Click top-right **Pause (P)** / **Resume (P)** button |
| Mute / Unmute Audio | `M` | Click top-right **Sound (M)** / **Muted (M)** button |
| Open / Close Tutorial | `T` (on Main Menu) | Click **Tutorial (T)** card button |
| Restart Current Sector | `R` | Click **Restart (R)** button |
| Confirm / Advance Screen | `Enter` / `Space` | Click primary action button |
| Return to Main Menu | `Esc` | Click **Esc: Menu** button |

---

## Project Structure

```text
observatory-game/
├── index.html          # Main 16:9 game viewport
├── style.css           # Responsive dome framing & canvas styling
├── tests.html          # Browser unit test runner page
├── README.md           # Project documentation
└── js/
    ├── main.js         # Game loop, level configs, input handling, scoring, FSM wiring
    ├── observatory.js  # Procedural Canvas rendering, shadow zones, strip, particles, HUD
    ├── state.js        # Finite State Machine (MENU, PLAYING, LEVEL_COMPLETE, CAUGHT, VICTORY)
    ├── audio.js        # Web Audio SFX synthesizer and persistent mute state
    └── tests.js        # Automated browser unit tests
```

---

## Running Locally

Because the game uses native ES modules (`<script type="module">`), serve the project directory over a local HTTP server rather than opening `index.html` via `file://`:

### Option 1 — Python
```bash
python -m http.server 8765
```

### Option 2 — Node.js
```bash
npx serve -l 8765 .
```

### Option 3 — VS Code Live Server
Right-click `index.html` and select **Open with Live Server**.

Then open your browser (tested in Chrome/Chromium) to:
- **Game**: `http://127.0.0.1:8765/`
- **Unit Tests**: `http://127.0.0.1:8765/tests.html`
