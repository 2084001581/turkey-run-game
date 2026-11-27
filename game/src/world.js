// The game's rules and state, with no drawing and no browser in it: the
// turkey's run, the farmer closing in behind, the obstacles, the corn, the
// thrown knives, the three stages, the score and the win/lose conditions.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react (sounds, announcements) without the world knowing
// about screens or audio. Nothing here allocates after createWorld returns.

import {
  CORN,
  FARMER,
  FIELD,
  GOAL_METERS,
  HEARTS,
  KNIFE,
  OBSTACLE,
  PLAYER,
  PX_PER_METER,
  SPEED,
  STAGES,
} from './config.js';

export const EVENT_CORN = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_STAGE = 32;
export const EVENT_KNIFE = 64;
export const EVENT_LAND = 128;

export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_LINE = 'line';
export const KIND_OVEN = 'oven';

const POOL_OBSTACLES = 24;
const POOL_CORN = 32;
const POOL_KNIVES = 12;
const POOL_PARTICLES = 96;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    grounded: true,
    sliding: false,
    slideTimer: 0,
    invulnerable: 0,
    runPhase: 0,
  };

  const obstacles = [];
  for (let i = 0; i < POOL_OBSTACLES; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false });
  }
  const corns = [];
  for (let i = 0; i < POOL_CORN; i += 1) {
    corns.push({ active: false, golden: false, x: 0, y: 0, size: 0 });
  }
  const knives = [];
  for (let i = 0; i < POOL_KNIVES; i += 1) {
    knives.push({ active: false, x: 0, y: 0, width: 0, height: 0, speed: 0, spin: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff', gravity: 0 });
  }

  const state = {
    player,
    obstacles,
    corns,
    knives,
    particles,
    scroll: 0,
    distance: 0,
    score: 0,
    bonus: 0,
    hearts: HEARTS,
    stage: 0,
    speed: SPEED.base,
    farmerGap: FARMER.baseGap + FARMER.perHeart * HEARTS,
    stumbleTimer: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    elapsed: 0,
    dustTimer: 0,
    nextObstacleAt: 900,
    nextCornAt: 620,
    knifeTimer: KNIFE.minInterval + 2,
    over: false,
    won: false,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.grounded = true;
    player.sliding = false;
    player.slideTimer = 0;
    player.invulnerable = 0;
    player.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of corns) item.active = false;
    for (const item of knives) item.active = false;
    for (const item of particles) item.active = false;
    state.scroll = 0;
    state.distance = 0;
    state.score = 0;
    state.bonus = 0;
    state.hearts = HEARTS;
    state.stage = 0;
    state.speed = SPEED.base;
    state.farmerGap = FARMER.baseGap + FARMER.perHeart * HEARTS;
    state.stumbleTimer = 0;
    state.shake = 0;
    state.banner = STAGES[0].name;
    state.bannerTimer = 2.2;
    state.elapsed = 0;
    state.dustTimer = 0;
    state.nextObstacleAt = 900;
    state.nextCornAt = 620;
    state.knifeTimer = KNIFE.minInterval + 2;
    state.over = false;
    state.won = false;
  }

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, count, colors, speed, gravity, size) {
    for (let n = 0; n < count; n += 1) {
      const p = free(particles);
      if (!p) return;
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - speed * 0.4;
      p.maxLife = 0.5 + random() * 0.5;
      p.life = p.maxLife;
      p.size = size * (0.6 + random() * 0.8);
      p.color = colors[Math.floor(random() * colors.length)];
      p.gravity = gravity;
    }
  }

  function obstacleBox(kind) {
    if (kind === KIND_BALE) return { width: OBSTACLE.bale.width, height: OBSTACLE.bale.height };
    if (kind === KIND_LINE) return { width: OBSTACLE.line.width, height: OBSTACLE.line.height };
    if (kind === KIND_OVEN) return { width: OBSTACLE.oven.width, height: OBSTACLE.oven.height };
    return { width: OBSTACLE.fence.width, height: OBSTACLE.fence.height };
  }

  function spawnObstacle(kind, x) {
    const item = free(obstacles);
    if (!item) return;
    const box = obstacleBox(kind);
    item.active = true;
    item.kind = kind;
    item.width = box.width;
    item.height = box.height;
    item.x = x;
    // Fences, bales and ovens stand on the ground; a washing line hangs in the air.
    item.y = kind === KIND_LINE ? FIELD.groundY - OBSTACLE.line.hangY : FIELD.groundY - box.height;
    item.passed = false;
  }

  function pickKind() {
    const roll = random();
    const stage = state.stage;
    if (stage === 0) return roll < 0.55 ? KIND_FENCE : KIND_BALE;
    if (stage === 1) {
      if (roll < 0.34) return KIND_FENCE;
      if (roll < 0.62) return KIND_BALE;
      return KIND_LINE;
    }
    if (roll < 0.26) return KIND_FENCE;
    if (roll < 0.48) return KIND_BALE;
    if (roll < 0.72) return KIND_LINE;
    return KIND_OVEN;
  }

  function spawnPattern() {
    const startX = FIELD.width + 80;
    const stage = state.stage;
    const roll = random();
    spawnObstacle(pickKind(), startX);
    // How far past the first hazard this pattern reaches, so the next
    // pattern is spaced from the pattern's last hazard, never its first:
    // spacing from the first would let a line and the next fence overlap.
    let extent = 0;
    // Later stages sometimes stack a second hazard close behind the first:
    // always a washing line, so the rhythm is jump-then-slide — a second
    // jumpable hazard that close could not be cleared after landing.
    if (stage >= 1 && roll < 0.3) {
      extent = 250 + random() * 100;
      spawnObstacle(KIND_LINE, startX + extent);
    }
    if (stage >= 2 && roll < 0.12) {
      extent = Math.max(extent, 560 + random() * 80);
      spawnObstacle(pickKind(), startX + extent);
    }
    return extent;
  }

  function spawnCornGroup() {
    const golden = random() < CORN.goldenChance;
    const count = CORN.groupMin + Math.floor(random() * (CORN.groupMax - CORN.groupMin + 1));
    const arc = random() < 0.6;
    const startX = FIELD.width + 120;
    for (let i = 0; i < count; i += 1) {
      const cob = free(corns);
      if (!cob) return;
      cob.active = true;
      cob.golden = golden && i === Math.floor(count / 2);
      cob.size = CORN.size;
      cob.x = startX + i * 52;
      // An arc rides the jump's path; a row sits on the ground.
      cob.y = arc
        ? FIELD.groundY - 150 + Math.abs(i - (count - 1) / 2) * 34
        : FIELD.groundY - CORN.size - 6;
    }
  }

  function throwKnife() {
    const knife = free(knives);
    if (!knife) return false;
    const high = random() < 0.45;
    knife.active = true;
    knife.width = KNIFE.width;
    knife.height = KNIFE.height;
    knife.x = 30;
    knife.y = FIELD.groundY - (high ? KNIFE.highY : KNIFE.lowY);
    knife.speed = state.speed + KNIFE.extraSpeed;
    knife.spin = 0;
    return true;
  }

  function playerBox() {
    const height = player.sliding ? PLAYER.slideHeight : PLAYER.height;
    return { x: PLAYER.x, y: player.y + (PLAYER.height - height), width: PLAYER.width, height };
  }

  function stumble(events) {
    state.hearts -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.stumbleTimer = 0.6;
    state.shake = 12;
    state.farmerGap = Math.max(30, state.farmerGap - FARMER.stumbleCloses);
    burst(PLAYER.x + PLAYER.width / 2, player.y + 20, 10, ['#a0522d', '#d2691e', '#e8a33c', '#fdf6e3'], 260, 900, 5);
    events |= EVENT_HIT;
    if (state.hearts <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `jump` is a one-shot press for this step only; `sliding`
   * is held. With `harmless` set (the title screen's backdrop) the world
   * scrolls but nothing spawns to hit and nothing scores.
   */
  function step(dt, jump, sliding, harmless) {
    let events = 0;
    state.elapsed += dt;

    // The stage follows the distance; a new stage brings a banner and a sound.
    let stage = 0;
    for (let i = 0; i < STAGES.length; i += 1) {
      if (state.distance >= STAGES[i].from) stage = i;
    }
    if (stage !== state.stage) {
      state.stage = stage;
      state.banner = STAGES[stage].name;
      state.bannerTimer = 2.2;
      events |= EVENT_STAGE;
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.stumbleTimer > 0) state.stumbleTimer -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Scroll speed grows with stage and distance, and dips after a stumble.
    const target = Math.min(
      SPEED.max,
      SPEED.base + SPEED.perStage * state.stage + SPEED.perMeter * state.distance,
    );
    state.speed = state.stumbleTimer > 0 ? target * 0.55 : target;
    state.scroll += state.speed * dt;
    state.distance = state.scroll / PX_PER_METER;

    // The farmer recovers ground while the turkey runs clean, never past his
    // station for the hearts left; a stumble yanks him closer at once.
    const cap = FARMER.baseGap + FARMER.perHeart * state.hearts;
    state.farmerGap = Math.min(cap, state.farmerGap + FARMER.recoverPerSecond * dt);

    // --- the turkey ---
    // A jump cancels a slide: a player who slid a moment too long can still
    // get airborne for the fence coming right behind the line.
    if (jump && player.grounded) {
      player.vy = PLAYER.jumpVelocity;
      player.grounded = false;
      player.sliding = false;
      player.slideTimer = 0;
    }
    if (sliding && player.grounded) {
      player.sliding = true;
      player.slideTimer = PLAYER.slideTime;
    } else if (sliding && !player.grounded) {
      // Slamming down out of the air: a fast landing to duck a high knife.
      player.vy = Math.max(player.vy, 760);
    }
    if (player.slideTimer > 0) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0) player.sliding = false;
    } else {
      player.sliding = false;
    }
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    const groundTop = FIELD.groundY - PLAYER.height;
    if (player.y >= groundTop) {
      if (!player.grounded && player.vy > 500) events |= EVENT_LAND;
      player.y = groundTop;
      player.vy = 0;
      player.grounded = true;
    }
    if (player.grounded) player.runPhase += state.speed * dt * 0.05;

    // Dust puffs at the turkey's feet while it runs.
    state.dustTimer -= dt;
    if (player.grounded && state.dustTimer <= 0) {
      state.dustTimer = 0.14;
      const p = free(particles);
      if (p) {
        p.active = true;
        p.x = PLAYER.x + 8;
        p.y = FIELD.groundY - 4;
        p.vx = -40 - random() * 40;
        p.vy = -20 - random() * 30;
        p.maxLife = 0.4;
        p.life = p.maxLife;
        p.size = 4;
        p.color = '#c9b18a';
        p.gravity = -40;
      }
    }

    // --- spawns ---
    if (!harmless) {
      if (state.scroll >= state.nextObstacleAt) {
        const extent = spawnPattern();
        // Keep at least ~0.95 s between patterns whatever the speed: at high
        // speed a fixed pixel gap would arrive before the previous jump ends,
        // and the turkey would land on the next hazard.
        const timeGap = 0.95 + random() * 0.45;
        state.nextObstacleAt = state.scroll + extent + state.speed * timeGap;
      }
      if (state.scroll >= state.nextCornAt) {
        spawnCornGroup();
        state.nextCornAt = state.scroll + CORN.minGap + random() * (CORN.maxGap - CORN.minGap);
      }
      if (state.stage >= 1) {
        state.knifeTimer -= dt;
        if (state.knifeTimer <= 0) {
          // The farmer waits for a long clear stretch: a knife takes 0.6 s to
          // reach the turkey and jumping it commits the turkey for 0.83 s in
          // the air, so an obstacle arriving inside that window would be
          // unsurvivable. No jumpable obstacle within 1000 px ahead, ever.
          const laneClear = !state.obstacles.some(
            (item) => item.active && item.x > PLAYER.x - 40 && item.x < PLAYER.x + 1000,
          );
          if (laneClear && throwKnife()) events |= EVENT_KNIFE;
          state.knifeTimer = KNIFE.minInterval + random() * (KNIFE.maxInterval - KNIFE.minInterval);
        }
      }
    }

    // --- move everything left with the scroll ---
    const move = state.speed * dt;
    for (const item of obstacles) {
      if (!item.active) continue;
      item.x -= move;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < PLAYER.x) {
        item.passed = true;
        if (!harmless) state.bonus += 5;
      }
    }
    for (const cob of corns) {
      if (!cob.active) continue;
      cob.x -= move;
      if (cob.x + cob.size < -40) cob.active = false;
    }
    for (const knife of knives) {
      if (!knife.active) continue;
      knife.x += (knife.speed - state.speed) * dt;
      knife.spin += dt * 14;
      if (knife.x > FIELD.width + 60) knife.active = false;
    }
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // --- collisions ---
    if (!harmless) {
      const box = playerBox();
      for (const item of obstacles) {
        if (!item.active) continue;
        if (overlaps(item, box)) {
          item.active = false;
          if (player.invulnerable === 0) events = stumble(events);
          if (events & EVENT_OVER) break;
        }
      }
      if (!(events & EVENT_OVER)) {
        for (const cob of corns) {
          if (!cob.active) continue;
          if (overlaps({ x: cob.x, y: cob.y, width: cob.size, height: cob.size }, box)) {
            cob.active = false;
            state.bonus += cob.golden ? CORN.goldenPoints : CORN.points;
            if (cob.golden) {
              state.farmerGap = Math.min(cap, state.farmerGap + 34);
              events |= EVENT_GOLDEN;
            } else {
              events |= EVENT_CORN;
            }
            burst(cob.x + cob.size / 2, cob.y + cob.size / 2, 6, ['#f2c94c', '#fff3c4'], 120, -60, 4);
          }
        }
      }
      if (!(events & EVENT_OVER)) {
        for (const knife of knives) {
          if (!knife.active) continue;
          if (overlaps(knife, box)) {
            knife.active = false;
            if (player.invulnerable === 0) events = stumble(events);
            if (events & EVENT_OVER) break;
          }
        }
      }
    }

    state.score = harmless ? 0 : Math.floor(state.distance) + state.bonus;
    if (!harmless && !state.over && state.distance >= GOAL_METERS) {
      state.won = true;
      events |= EVENT_WIN;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
