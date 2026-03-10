# HARRO – 3D Hyper Soccer

A **3D first-person** physics soccer game inspired by **Rocket League** and **Nock**.
Boost, jump, flip, and slam the ball into the goal — all in first-person from inside a 3D arena.
Built with **Three.js WebGL** — Three.js is vendored in `lib/` so the game works offline with zero dependencies or build steps.

## How to Play

Open `index.html` in Chrome, Firefox, Edge, or Safari. No build step or internet required — Three.js is vendored in `lib/`.

### Game Modes

| Mode | Description |
|------|-------------|
| **VS AI – Medium** | Play against a rule-based AI opponent |
| **VS AI – Hard** | Harder AI with ball prediction and faster reactions |
| **Practice Mode** | No AI — free-kick the ball around the arena |

### Controls

| Action | Key |
|--------|-----|
| **Move** | `W A S D` |
| **Look** | Mouse (requires pointer lock — click canvas) |
| **Jump** | `Space` (while on ground) |
| **Aerial Flip** | `Space` (while in air — one per jump) |
| **Boost** | `Shift` (drains fuel bar) |
| **Unlock mouse** | `Esc` |

### Tips

- **Run into the ball** to kick it — the faster you're moving, the harder it flies.
- **Aerial flip** (`Space` in air) launches you forward and can spike the ball powerfully.
- **Boost pads** glow on the floor — large corner pads (+100), small pads (+25).
- **Blue goal** (your goal) is at the start; the **Orange goal** (AI's goal) is at the far end.
- Match lasts **5 minutes**; tied score goes to sudden-death overtime.

## Architecture

```
index.html           – Entry point, Three.js importmap, HUD overlays
style.css            – Dark neon theme, crosshair, FPS-style HUD
js/
  constants.js       – 3D arena / player / ball tuning constants
  input.js           – Keyboard state + Pointer Lock mouse-look
  ball.js            – 3D ball: gravity, drag, bouncing, goal detection
  player.js          – First-person controller: WASD + jump + boost + aerial flip
  ai.js              – Rule-based AI bot with visible capsule mesh
  arena.js           – Three.js arena geometry, goals, lighting
  game.js            – Renderer, game loop, collision, scoring, HUD
  vec2.js            – (legacy 2D math library, unused)
```

## Physics summary

- **Gravity**: −32 units/s² for player, −26 units/s² for ball
- **Jump**: 18 units/s upward impulse; one aerial flip per jump
- **Boost**: 2.2× speed multiplier; dynamic FOV widening for speed sense
- **Ball collision**: impulse-based sphere–sphere; approach speed determines kick power
- **Wall bouncing**: restitution 0.62; floor rolling friction applied on each bounce
