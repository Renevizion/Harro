// ─── canvas / viewport ───────────────────────────────────────────────────────
export const CANVAS_W = 1400;
export const CANVAS_H = 800;

// ─── playing field ────────────────────────────────────────────────────────────
export const FIELD = {
    x: 100,
    y: 75,
    w: 1200,
    h: 650,
    cornerR: 80,          // rounding radius for corner arcs
};

// ─── goals ────────────────────────────────────────────────────────────────────
export const GOAL = {
    depth: 55,            // how far the net sticks out from the wall
    height: 200,          // mouth height
    wallThickness: 8,
};

// ─── player ───────────────────────────────────────────────────────────────────
export const PLAYER = {
    radius: 28,
    mass:   80,
    maxSpeed:    380,     // px / s  (normal)
    boostSpeed:  730,     // px / s  (while boosting)
    accel:       700,     // px / s²
    friction:    0.86,    // per-frame velocity multiplier (no input)
    boostFriction: 0.95,  // per-frame when boosting
    boostCapacity: 100,
    boostDrain:   45,     // units / s while active
    boostRegen:   14,     // units / s when idle
    dashImpulse:  960,    // px / s added during dash
    dashDuration: 0.14,   // s
    dashCooldown: 2.2,    // s
    restitution:  0.45,   // player–ball restitution
};

// ─── ball ─────────────────────────────────────────────────────────────────────
export const BALL = {
    radius: 20,
    mass:   40,
    maxSpeed: 1450,
    drag:  0.9875,        // velocity multiplier each tick
    restitution: 0.80,
    wallRestitution: 0.72,
};

// ─── boost pads ───────────────────────────────────────────────────────────────
// Positions are absolute canvas coordinates.
export const BOOST_PADS = [
    // large (4 corner pads)
    { x: 240,  y: 170,  r: 30, large: true,  amount: 100, respawn: 10 },
    { x: 1160, y: 170,  r: 30, large: true,  amount: 100, respawn: 10 },
    { x: 240,  y: 630,  r: 30, large: true,  amount: 100, respawn: 10 },
    { x: 1160, y: 630,  r: 30, large: true,  amount: 100, respawn: 10 },
    // small
    { x: 700,  y: 400,  r: 18, large: false, amount: 25,  respawn: 4  },
    { x: 490,  y: 280,  r: 18, large: false, amount: 25,  respawn: 4  },
    { x: 910,  y: 280,  r: 18, large: false, amount: 25,  respawn: 4  },
    { x: 490,  y: 520,  r: 18, large: false, amount: 25,  respawn: 4  },
    { x: 910,  y: 520,  r: 18, large: false, amount: 25,  respawn: 4  },
];

// ─── game ─────────────────────────────────────────────────────────────────────
export const GAME_DURATION = 5 * 60;   // seconds

// ─── palette ──────────────────────────────────────────────────────────────────
export const COL = {
    bg:           '#07090f',
    field:        '#112a18',
    fieldDark:    '#0d2014',
    fieldLine:    'rgba(255,255,255,0.25)',
    fieldLineBright: 'rgba(255,255,255,0.5)',

    blue:         '#3aafe0',
    blueGlow:     '#60d4ff',
    blueDark:     '#1a6090',

    orange:       '#e07030',
    orangeGlow:   '#ff9944',
    orangeDark:   '#904010',

    ball:         '#f5f5f5',
    ballGlow:     'rgba(255,255,255,0.7)',

    padLarge:     '#ffe033',
    padSmall:     '#88dd44',

    goalBlue:   'rgba(50, 140, 220, 0.35)',
    goalOrange: 'rgba(220, 110, 30,  0.35)',

    hudBg:  'rgba(0,0,0,0.55)',
    hudText:'#ffffff',
};
