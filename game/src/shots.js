// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (jump the fences, bales, ovens and low knives, slide under
// the washing lines and high knives, chase the lowest corn when that is safe),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_BALE, KIND_FENCE, KIND_LINE, KIND_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in pixels, the autopilot reacts: the play scene's pilot
 * jumps in good time (the jump's arc clears every obstacle only when it
 * starts inside a narrow window, so it reacts at 170 px) and keeps all its
 * hearts; the end scene's reacts far too late, so it is caught out once the
 * hazards speed up, as a hurried player is.
 */
const REACT_PLAY = 170;
const REACT_END = 62;
/** A slide lasts 0.55 s, so it must start closer than a jump does. */
const SLIDE_FRACTION = 0.7;

function hazardsAhead(state) {
  const found = [];
  for (const item of state.obstacles) {
    if (!item.active || item.x + item.width < PLAYER.x) continue;
    found.push({ kind: item.kind, x: item.x, width: item.width, top: item.y });
  }
  for (const knife of state.knives) {
    if (!knife.active || knife.x + knife.width < PLAYER.x) continue;
    const low = knife.y > FIELD.groundY - 60;
    found.push({ kind: low ? 'knifeLow' : 'knifeHigh', x: knife.x, width: knife.width, top: knife.y });
  }
  found.sort((a, b) => a.x - b.x);
  return found;
}

function lowestCorn(state) {
  let corn = null;
  for (const item of state.corns) {
    if (item.active && (corn === null || item.y > corn.y)) corn = item;
  }
  return corn;
}

/**
 * One autopilot decision: whether to jump and whether to slide this step.
 * `react` is the distance ahead it starts jumping at; sliding starts closer.
 * It only chases corn when no hazard is anywhere near ahead, so a corn jump
 * never carries it into a fence.
 */
export function autopilot(state, react) {
  const player = state.player;
  const ahead = hazardsAhead(state);
  const nearest = ahead.length > 0 ? ahead[0] : null;
  const gap = nearest === null ? Infinity : nearest.x - PLAYER.x;
  // A slide lasts 0.55 s, so it must start closer than a jump does.
  const slideReact = Math.max(48, react * SLIDE_FRACTION);
  let jump = false;
  let slide = false;
  // A fence behind a line still has to be jumped, and jumping clears a line
  // too: any jumpable hazard in range beats sliding for a line further off.
  const jumpable = ahead.find(
    (h) =>
      (h.kind === KIND_FENCE || h.kind === KIND_BALE || h.kind === KIND_OVEN || h.kind === 'knifeLow') &&
      h.x - PLAYER.x < react,
  );
  // A line (or high knife) already on top of the turkey must be slid under:
  // jumping now would rise straight through it. Only once it has passed is
  // jumping for the next hazard safe.
  const overhead = ahead.find(
    (h) =>
      (h.kind === KIND_LINE || h.kind === 'knifeHigh') &&
      h.x - PLAYER.x < PLAYER.width &&
      h.x + h.width > PLAYER.x,
  );
  if (overhead) {
    slide = player.grounded;
  } else if (jumpable) {
    jump = player.grounded;
  } else if (nearest !== null && (nearest.kind === KIND_LINE || nearest.kind === 'knifeHigh') && gap < slideReact) {
    slide = player.grounded;
  }
  if (!jump && !slide && player.grounded) {
    // Only chase corn when the road ahead is clear for a whole jump's airtime
    // plus a reaction window: jumping for corn and landing on a fence that
    // was just out of sight is the classic way to lose a heart.
    if (nearest === null || gap > react + 480) {
      const corn = lowestCorn(state);
      if (corn !== null && corn.y < FIELD.groundY - 90) {
        const dx = corn.x - (PLAYER.x + PLAYER.width / 2);
        if (dx > -20 && dx < 150) jump = true;
      }
    }
  }
  return { jump, slide };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const react = name === 'end' ? REACT_END : REACT_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const decision = autopilot(world.state, react);
    if (world.step(STEP, decision.jump, decision.slide, false) & EVENT_OVER) break;
  }
  const over = world.state.hearts === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
