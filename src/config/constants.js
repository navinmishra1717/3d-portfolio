// Global tuning for the world, the player and rendering.
// Everything that shapes the "feel" of the castle lives here so it can be tuned in one place.

export const WORLD = {
  CHUNK_HEIGHT: 72, // height of one procedurally generated stratum (m)
  PERIOD_CHUNKS: 6, // distinct strata before the castle repeats
  SHAFT_HALF: 18, // inner facade plane: distance from the shaft axis (m)
  CLEAR_HALF: 9.5, // horizontal limit for the falling player (m)
  CHUNKS_ABOVE: 1,
  CHUNKS_BELOW: 2,
};
WORLD.PERIOD = WORLD.CHUNK_HEIGHT * WORLD.PERIOD_CHUNKS;
// The camera is wrapped back up by one period once it falls below this depth.
// Rooms sit in mid-chunk so a wrap never happens near one.
WORLD.WRAP_Y = -(WORLD.PERIOD_CHUNKS + 0.5) * WORLD.CHUNK_HEIGHT;

export const PLAYER = {
  EYE_HEIGHT: 1.62,
  RADIUS: 0.32,
  WALK_SPEED: 3.0,
  RUN_SPEED: 5.2,
  GROUND_ACCEL: 9,
  AIR_SPEED: 7.5,
  AIR_ACCEL: 2.6,
  TERMINAL: 11,
  TERMINAL_DIVE: 21,
  TERMINAL_BRAKE: 3.2,
  TERMINAL_NEAR_ROOM: 4.5,
  TERMINAL_REDUCED: 7.5,
  FALL_RESPONSE: 1.1,
  PITCH_LIMIT: 1.45,
  BASE_FOV: 70,
};

export const PALETTE = {
  void: '#07040a',
  fog: '#2a120c',
  ember: '#ff7a2f',
  amber: '#ffb35c',
  lantern: '#ffa44a',
  crimson: '#b3261e',
  lacquer: '#8a1c13',
  violet: '#6d4bd8',
  paper: '#f4e2c2',
  wood: '#5a2c1a',
};

export const QUALITY = {
  high: {
    dpr: [1, 1.75],
    poolLights: 6,
    shadows: true,
    dust: 2600,
    embers: 380,
    secondRing: true,
    facadeDensity: 1,
    postfx: 'full',
  },
  low: {
    dpr: [1, 1.25],
    poolLights: 3,
    shadows: false,
    dust: 900,
    embers: 140,
    secondRing: false,
    facadeDensity: 0.6,
    postfx: 'lite',
  },
};
