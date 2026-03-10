# HARRO – Hyper Soccer

A fast-paced, physics-driven browser soccer game inspired by **Rocket League** and **Nock**.
Hit the ball into the opponent's goal using boost, dashes, and hyper movement — no downloads required.

## How to Play

Open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari).

### Game Modes
| Mode | Description |
|------|-------------|
| **2 Players – Local** | Both players share the same keyboard |
| **VS AI – Medium** | Single-player against a medium-difficulty AI |
| **VS AI – Hard** | Single-player against an aggressive hard AI |

### Controls

| Action | Player 1 (Blue) | Player 2 (Orange) |
|--------|----------------|-------------------|
| Move | `W A S D` | `↑ ← ↓ →` |
| **Boost** | `Shift` | `Ctrl` |
| **Dash** | `Space` | `Enter` |

### Mechanics
- **Boost** – Drains your fuel bar for a massive speed burst. Pick up glowing pads to refuel.
- **Dash** – A 2-second-cooldown instant burst in any direction; sends the ball flying if you hit it while dashing.
- **Ball physics** – The ball carries momentum; the harder and faster you hit it, the further it flies.
- **Boost pads** – Four large pads in the corners (full refuel) and five small pads across the field (+25 fuel).

### Scoring
- First team to score in the opponent's goal earns a point.
- Match lasts **5 minutes**; if tied at the end, the game goes to **sudden-death overtime**.

## Project Structure
```
index.html          – Entry point / HUD overlays
style.css           – Dark neon theme
js/
  vec2.js           – 2D vector math
  constants.js      – Tuning constants (speeds, sizes, colours)
  input.js          – Keyboard input handler
  particles.js      – Boost flames, dash burst, goal explosion
  ball.js           – Ball entity + wall physics
  player.js         – Player entity (movement, boost, dash)
  ai.js             – Rule-based AI opponent
  game.js           – Main game loop, states, collision, rendering
```