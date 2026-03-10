// ─── arena ─────────────────────────────────────────────────────────────────
export const ARENA = {
    halfLength: 82,   // z-axis half-extent  (total length 164)
    halfWidth:  56,   // x-axis half-extent  (total width  112)
    height:     44,   // y-axis  floor=0, ceiling=44
};

// ─── goals ─────────────────────────────────────────────────────────────────
export const GOAL = {
    halfWidth: 16,    // half mouth width
    height:    18,    // mouth height
    depth:      6,    // depth of the net box
};

// ─── player ────────────────────────────────────────────────────────────────
export const PLAYER = {
    radius:       1.0,   // collision sphere radius
    height:       2.0,   // standing height
    eyeHeight:    1.7,   // camera y-offset from floor
    centerOffset: 0.7,   // eyeHeight - height/2  (used for collision center)
    moveSpeed:    24,    // units/s normal
    boostMult:    2.2,   // multiplier while boosting
    dashForce:    22,    // forward impulse on aerial flip
    jumpForce:    18,    // upward impulse on jump
    gravity:     -32,   // downward accel (units/s²)
    boostMax:    100,
    boostDrain:   55,   // per second while active
    boostRegen:   16,   // per second when idle
    airControl:   0.55, // movement damping in air
    fovNormal:    85,   // degrees
    fovBoost:    100,   // degrees while boosting
};

// ─── ball ──────────────────────────────────────────────────────────────────
export const BALL = {
    radius:       1.8,
    drag:        0.993,  // velocity multiplier per tick  (60 fps base)
    restitution:  0.62,
    gravity:    -26,    // units/s²
    maxSpeed:    90,
};

// ─── boost pads (3-D floor positions) ──────────────────────────────────────
export const BOOST_PADS = [
    // large corner pads
    { x: -42, z: -66, r: 3.5, large: true,  amount: 100, respawn: 10 },
    { x:  42, z: -66, r: 3.5, large: true,  amount: 100, respawn: 10 },
    { x: -42, z:  66, r: 3.5, large: true,  amount: 100, respawn: 10 },
    { x:  42, z:  66, r: 3.5, large: true,  amount: 100, respawn: 10 },
    // small pads
    { x:   0, z:   0, r: 2.0, large: false, amount: 25,  respawn: 4  },
    { x: -28, z: -28, r: 2.0, large: false, amount: 25,  respawn: 4  },
    { x:  28, z: -28, r: 2.0, large: false, amount: 25,  respawn: 4  },
    { x: -28, z:  28, r: 2.0, large: false, amount: 25,  respawn: 4  },
    { x:  28, z:  28, r: 2.0, large: false, amount: 25,  respawn: 4  },
];

// ─── game ──────────────────────────────────────────────────────────────────
export const GAME_DURATION = 300;  // seconds (5 min)

// ─── colour palette (hex integers for Three.js) ────────────────────────────
export const COL = {
    bg:          0x07090f,
    floor:       0x1b3a21,
    floorAlt:    0x163018,
    wall:        0x0e2135,
    ceiling:     0x0a1422,
    goalBlue:    0x1a5080,
    goalOrange:  0x803010,
    padLarge:    0xffe033,
    padSmall:    0x88dd44,
    blue:        0x3aafe0,
    blueGlow:    0x60d4ff,
    orange:      0xe07030,
    orangeGlow:  0xff9944,
};

