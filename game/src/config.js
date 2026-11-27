// Every tuning number and colour for Turkey Run in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
//
// The game: a turkey auto-runs right through the farm to the forest gate
// (GOAL_METERS away). The farmer chases from behind; every stumble costs a
// heart and lets him close in. Three stumbles and the turkey is caught.
// Reach the gate and the turkey escapes. Jump fences, hay bales, low knives
// and the hot oven grate; slide under washing lines and high knives.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Pixels of scroll that count as one metre of escape distance. */
export const PX_PER_METER = 45;

/** Escape distance: reach the forest gate and you win. */
export const GOAL_METERS = 800;

export const PLAYER = {
  x: 220,
  width: 64,
  height: 58,
  slideHeight: 30,
  jumpVelocity: -1000,
  gravity: 2400,
  slideTime: 0.55,
  invulnerable: 1.4,
};

export const HEARTS = 3;

/** Scroll speed in px/s: base, per stage, and how much distance adds. */
export const SPEED = { base: 340, perStage: 34, perMeter: 0.12, max: 560 };

/** How the farmer closes in (px behind the turkey) per heart left. */
export const FARMER = {
  baseGap: 120,
  perHeart: 62,
  recoverPerSecond: 5,
  maxGap: 320,
  stumbleCloses: 46,
};

/** Obstacles: the gap between patterns is time-based (see world.js), so the
 * numbers here are only each kind's size. */
export const OBSTACLE = {
  fence: { width: 26, height: 74 },
  bale: { width: 96, height: 56 },
  line: { width: 60, height: 52, hangY: 96 },
  oven: { width: 130, height: 64 },
};

/** Carving knives the farmer throws (stage 2 onwards). */
export const KNIFE = {
  width: 48,
  height: 14,
  extraSpeed: 320,
  lowY: 30,
  highY: 118,
  minInterval: 3.4,
  maxInterval: 6.2,
};

export const CORN = {
  size: 26,
  points: 10,
  goldenPoints: 50,
  goldenChance: 0.12,
  groupMin: 3,
  groupMax: 5,
  minGap: 760,
  maxGap: 1300,
};

/** Distance in metres where each stage begins. */
export const STAGES = [
  { name: 'Farmyard', from: 0 },
  { name: 'The Barn', from: 260 },
  { name: 'The Kitchen', from: 520 },
];

export const PALETTE = {
  backdrop: '#171310',
  skyDay: ['#f7c873', '#f2a35e'],
  skyDusk: ['#e07856', '#7a4a6e'],
  skyNight: ['#1d2440', '#0e1226'],
  sun: '#fff3c4',
  moon: '#f4ead2',
  hillFar: '#8a6b4f',
  hillNear: '#6b4f38',
  ground: '#7a5230',
  groundTop: '#9c7a45',
  grass: '#7d9b4a',
  fence: '#5d4126',
  tree: '#4a6b2f',
  treeDark: '#33501f',
  barn: '#a03d2d',
  barnRoof: '#6e2a1e',
  house: '#8a6a4a',
  windowLit: '#ffd97a',
  ovenGlow: '#ff7a2a',
  pumpkin: '#e8722a',
  cornCob: '#f2c94c',
  cornHusk: '#5d8a3c',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a3b', '#b4552a'],
  turkeyHead: '#e8e0d0',
  turkeyBeak: '#e8912a',
  turkeyWattle: '#e5534b',
  turkeyLeg: '#e8912a',
  farmerShirt: '#4a6fa5',
  farmerPants: '#3a3f4a',
  farmerHat: '#d9b36a',
  farmerSkin: '#e8b98a',
  knife: '#d7dce4',
  knifeHandle: '#5a3a22',
  panel: 'rgba(24, 18, 12, 0.88)',
  text: '#fdf6e3',
  muted: '#d8c9a8',
  accent: '#f2c94c',
  danger: '#ff5a4b',
  heart: '#ff5a6e',
  heartEmpty: '#5a4636',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
export const MUTE_KEY = 'turkey-run.muted';
