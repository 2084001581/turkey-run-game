// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Autumn
// farm scenery in three stages (farmyard, barn, kitchen), a running turkey
// with a farmer on its tail, and a HUD of score, distance and hearts.

import {
  CORN,
  FIELD,
  FONT,
  GOAL_METERS,
  HEARTS,
  KNIFE,
  OBSTACLE,
  PALETTE,
  PLAYER,
  PX_PER_METER,
  STAGES,
} from './config.js';
import { KIND_BALE, KIND_FENCE, KIND_LINE, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const BAR = { width: 420, height: 14 };

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

/** A deterministic 0..1 hash of an integer, for placing scenery. */
function hash(n) {
  const x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const toGoLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function skyColors(state) {
    const skies = [PALETTE.skyDay, PALETTE.skyDusk, PALETTE.skyNight];
    const stage = state.stage;
    const from = STAGES[stage].from;
    const to = stage + 1 < STAGES.length ? STAGES[stage + 1].from : GOAL_METERS;
    const t = Math.min(1, Math.max(0, (state.distance - from) / Math.max(1, to - from)));
    const next = Math.min(skyColors.length - 1, stage + 1);
    return [lerpColor(skies[stage][0], skies[next][0], t), lerpColor(skies[stage][1], skies[next][1], t)];
  }

  function drawSky(state) {
    const [top, bottom] = skyColors(state);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Sun by day, moon by night, sliding across as the run goes on.
    const sunX = 180 + state.distance * 0.9;
    const sunY = 120 - Math.sin(Math.min(1, state.distance / GOAL_METERS) * Math.PI) * 30;
    if (state.stage < 2) {
      context.fillStyle = PALETTE.sun;
      context.beginPath();
      context.arc(((sunX % 1500) + 1500) % 1500 - 110, sunY, 42, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = PALETTE.moon;
      context.beginPath();
      context.arc(1050, 110, 34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = skyColors(state)[0];
      context.beginPath();
      context.arc(1064, 102, 30, 0, Math.PI * 2);
      context.fill();
    }

    // Drifting clouds.
    context.fillStyle = 'rgba(255, 246, 227, 0.85)';
    for (let i = 0; i < 5; i += 1) {
      const base = i * 340 + hash(i * 7 + 3) * 160;
      const x = (((base - state.scroll * 0.12) % 1600) + 1600) % 1600 - 160;
      const y = 60 + hash(i * 13 + 1) * 130;
      context.beginPath();
      context.ellipse(x, y, 62, 18, 0, 0, Math.PI * 2);
      context.ellipse(x + 40, y + 6, 44, 14, 0, 0, Math.PI * 2);
      context.ellipse(x - 42, y + 8, 38, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const y = FIELD.groundY - 130 - Math.sin((x + state.scroll * 0.25) * 0.004) * 46 - Math.sin((x + state.scroll * 0.25) * 0.0013) * 40;
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const y = FIELD.groundY - 52 - Math.sin((x + state.scroll * 0.5) * 0.006 + 2) * 30;
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawBuildings(state) {
    // A barn in stage 1, a farmhouse with lit windows in stage 2, far behind.
    const stage = state.stage;
    if (stage === 0) return;
    const period = 2600;
    const offset = ((state.scroll * 0.5) % period + period) % period;
    const bx = 900 - offset;
    if (bx < -420 || bx > FIELD.width + 100) return;
    if (stage === 1) {
      context.fillStyle = PALETTE.barn;
      context.fillRect(bx, FIELD.groundY - 190, 300, 190);
      context.fillStyle = PALETTE.barnRoof;
      context.beginPath();
      context.moveTo(bx - 16, FIELD.groundY - 190);
      context.lineTo(bx + 150, FIELD.groundY - 280);
      context.lineTo(bx + 316, FIELD.groundY - 190);
      context.closePath();
      context.fill();
      context.fillStyle = '#3a2a1c';
      context.fillRect(bx + 110, FIELD.groundY - 120, 80, 120);
      context.fillStyle = PALETTE.windowLit;
      context.fillRect(bx + 36, FIELD.groundY - 160, 34, 34);
      context.fillRect(bx + 230, FIELD.groundY - 160, 34, 34);
    } else {
      context.fillStyle = PALETTE.house;
      context.fillRect(bx, FIELD.groundY - 170, 340, 170);
      context.fillStyle = '#4a3423';
      context.beginPath();
      context.moveTo(bx - 14, FIELD.groundY - 170);
      context.lineTo(bx + 170, FIELD.groundY - 250);
      context.lineTo(bx + 354, FIELD.groundY - 170);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.windowLit;
      for (let w = 0; w < 3; w += 1) context.fillRect(bx + 34 + w * 104, FIELD.groundY - 130, 44, 52);
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.arc(bx + 290, FIELD.groundY - 250, 10, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY - 4, FIELD.width, 6);
    // Pebbles and tufts scrolling with the world.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    const spacing = 130;
    const base = Math.floor(state.scroll / spacing);
    for (let k = -1; k < 12; k += 1) {
      const idx = base + k;
      const x = idx * spacing - state.scroll;
      const y = FIELD.groundY + 24 + hash(idx * 3) * 60;
      context.beginPath();
      context.ellipse(x, y, 8 + hash(idx) * 10, 3, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawDecor(state) {
    // Pumpkins, corn stalks and fence posts placed by world index.
    const spacing = 260;
    const base = Math.floor(state.scroll / spacing);
    for (let k = -1; k < 7; k += 1) {
      const idx = base + k;
      const x = idx * spacing - state.scroll;
      const roll = hash(idx * 11 + 5);
      if (roll < 0.3) {
        // Pumpkin.
        context.fillStyle = PALETTE.pumpkin;
        context.beginPath();
        context.ellipse(x, FIELD.groundY - 12, 22, 15, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#7a4a12';
        context.fillRect(x - 2, FIELD.groundY - 32, 5, 8);
      } else if (roll < 0.55) {
        // Corn stalk.
        context.strokeStyle = PALETTE.tree;
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(x, FIELD.groundY);
        context.lineTo(x + 4, FIELD.groundY - 64);
        context.stroke();
        context.fillStyle = PALETTE.cornCob;
        context.beginPath();
        context.ellipse(x + 8, FIELD.groundY - 46, 7, 14, 0.4, 0, Math.PI * 2);
        context.fill();
      } else if (roll < 0.72) {
        // Fence post with a rail.
        context.fillStyle = PALETTE.fence;
        context.fillRect(x - 4, FIELD.groundY - 52, 8, 52);
        context.fillRect(x - 4, FIELD.groundY - 46, 130, 6);
        context.fillRect(x + 122, FIELD.groundY - 52, 8, 52);
      }
    }
  }

  function drawGate(state) {
    const gateX = GOAL_METERS * PX_PER_METER - state.scroll;
    if (gateX < -260 || gateX > FIELD.width + 120) return;
    context.fillStyle = '#3c5a2a';
    context.fillRect(gateX - 16, FIELD.groundY - 210, 26, 210);
    context.fillRect(gateX + 150, FIELD.groundY - 210, 26, 210);
    context.fillStyle = '#2c4420';
    context.fillRect(gateX - 30, FIELD.groundY - 226, 220, 24);
    context.fillStyle = PALETTE.accent;
    text('FOREST GATE', gateX + 80, FIELD.groundY - 238, 26, PALETTE.accent, 'center');
    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.arc(gateX - 3, FIELD.groundY - 200, 7, 0, Math.PI * 2);
    context.arc(gateX + 163, FIELD.groundY - 200, 7, 0, Math.PI * 2);
    context.fill();
  }

  function drawKnife(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(item.spin);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-item.width / 2, -item.height / 2, 14, item.height);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-item.width / 2 + 14, -item.height / 2);
    context.lineTo(item.width / 2 - 8, -item.height / 2);
    context.lineTo(item.width / 2, 0);
    context.lineTo(item.width / 2 - 8, item.height / 2);
    context.lineTo(-item.width / 2 + 14, item.height / 2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCorn(cob, time) {
    const cx = cob.x + cob.size / 2;
    const cy = cob.y + cob.size / 2;
    if (cob.golden) {
      context.fillStyle = `rgba(242, 201, 76, ${0.25 + 0.2 * Math.sin(time * 5)})`;
      context.beginPath();
      context.arc(cx, cy, cob.size, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.ellipse(cx - cob.size * 0.32, cy + 4, 6, 12, -0.5, 0, Math.PI * 2);
    context.ellipse(cx + cob.size * 0.32, cy + 4, 6, 12, 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = cob.golden ? '#ffd94d' : PALETTE.cornCob;
    context.beginPath();
    context.ellipse(cx, cy, cob.size * 0.3, cob.size * 0.48, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(120, 80, 20, 0.5)';
    context.lineWidth = 1;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 4, cy - cob.size * 0.4);
      context.lineTo(cx + i * 4, cy + cob.size * 0.4);
      context.stroke();
    }
  }

  function drawObstacle(item, time) {
    if (item.kind === KIND_FENCE) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(item.x - 3, item.y, 8, item.height);
      context.fillRect(item.x + item.width - 5, item.y, 8, item.height);
      context.fillRect(item.x - 6, item.y + 10, item.width + 12, 8);
      context.fillRect(item.x - 6, item.y + 38, item.width + 12, 8);
    } else if (item.kind === KIND_BALE) {
      context.fillStyle = '#c9a24a';
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 2, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#8a6b2a';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 2 - 8, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height / 2, item.height / 4, 0, Math.PI * 2);
      context.stroke();
    } else if (item.kind === KIND_LINE) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(item.x, item.y - 14, 6, OBSTACLE.line.hangY + 14);
      context.fillRect(item.x + item.width - 6, item.y - 14, 6, OBSTACLE.line.hangY + 14);
      context.strokeStyle = '#e8e0d0';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(item.x, item.y + 2);
      context.quadraticCurveTo(item.x + item.width / 2, item.y + 12, item.x + item.width, item.y + 2);
      context.stroke();
      // A shirt pegged to the line, flapping.
      const flap = Math.sin(time * 6 + item.x * 0.05) * 4;
      context.fillStyle = '#d96a6a';
      context.beginPath();
      context.moveTo(item.x + item.width / 2 - 16, item.y + 6);
      context.lineTo(item.x + item.width / 2 + 16, item.y + 6);
      context.lineTo(item.x + item.width / 2 + 12 + flap, item.y + item.height + 6);
      context.lineTo(item.x + item.width / 2 - 12 + flap, item.y + item.height + 6);
      context.closePath();
      context.fill();
    } else if (item.kind === KIND_OVEN) {
      const glow = 0.5 + 0.3 * Math.sin(time * 7);
      context.fillStyle = `rgba(255, 122, 42, ${glow * 0.35})`;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width * 0.7, item.height, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3a3a40';
      context.fillRect(item.x, item.y, item.width, item.height);
      context.fillStyle = '#232328';
      context.fillRect(item.x, item.y, item.width, 12);
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height * 0.62, 20, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffcf5e';
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height * 0.62, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3a3a40';
      context.fillRect(item.x + item.width / 2 - 8, item.y - 26, 16, 26);
    }
  }

  function drawFarmer(state) {
    const gap = state.farmerGap;
    const fx = PLAYER.x - gap;
    const feetY = FIELD.groundY;
    const scale = 1 + Math.max(0, (220 - gap) / 220) * 0.22;
    const phase = state.player.runPhase * 1.15;
    const legSwing = Math.sin(phase) * 12;
    context.save();
    context.translate(fx + 30, feetY);
    context.scale(scale, scale);
    context.translate(-30, 0);
    // Legs pumping.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(30, -46);
    context.lineTo(30 + legSwing, 0);
    context.moveTo(30, -46);
    context.lineTo(30 - legSwing, -2);
    context.stroke();
    // Body: shirt and overalls.
    context.fillStyle = PALETTE.farmerShirt;
    context.beginPath();
    context.ellipse(34, -66, 20, 24, 0.1, 0, Math.PI * 2);
    context.fill();
    // Head and hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(44, -102, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(26, -114, 38, 6);
    context.beginPath();
    context.arc(44, -114, 13, Math.PI, 0);
    context.fill();
    // Angry brows and open, shouting mouth.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(38, -108);
    context.lineTo(46, -105);
    context.moveTo(52, -105);
    context.lineTo(56, -108);
    context.stroke();
    context.fillStyle = '#7a2a1a';
    context.beginPath();
    context.ellipse(50, -94, 4, 3, 0, 0, Math.PI * 2);
    context.fill();
    // Pitchfork, raised and ready.
    context.strokeStyle = '#8a6b3a';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(16, -30);
    context.lineTo(6, -118);
    context.stroke();
    context.strokeStyle = '#c9ced6';
    context.lineWidth = 3;
    for (let p = -1; p <= 1; p += 1) {
      context.beginPath();
      context.moveTo(6 + p * 7, -118);
      context.lineTo(6 + p * 7, -134);
      context.stroke();
    }
    context.restore();
    // He is right on your tail: shout it.
    if (gap < 90) {
      text('!', fx + 34, FIELD.groundY - 150, 44, PALETTE.danger, 'center');
    }
  }

  function drawTurkey(state) {
    const player = state.player;
    const cx = PLAYER.x + PLAYER.width / 2;
    const feetY = player.y + PLAYER.height;
    // A ground shadow, shrinking and fading as the turkey rises, so a jump
    // reads as a jump and not as floating.
    const heightAbove = Math.max(0, FIELD.groundY - feetY);
    const shadowScale = Math.max(0.35, 1 - heightAbove / 260);
    context.fillStyle = `rgba(0,0,0,${0.28 * shadowScale})`;
    context.beginPath();
    context.ellipse(cx, FIELD.groundY + 8, 30 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    context.fill();
    // Blink while invulnerable after a hit.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const sliding = player.sliding;
    const airborne = !player.grounded;
    const phase = player.runPhase;
    const bob = player.grounded && !sliding ? Math.abs(Math.sin(phase)) * 3 : 0;

    context.save();
    context.translate(cx, feetY - bob);
    if (sliding) {
      // Low and stretched, beak first.
      context.fillStyle = PALETTE.turkeyBody;
      context.beginPath();
      context.ellipse(4, -15, 36, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.turkeyHead;
      context.beginPath();
      context.arc(38, -18, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.turkeyBeak;
      context.beginPath();
      context.moveTo(47, -20);
      context.lineTo(58, -16);
      context.lineTo(47, -13);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.turkeyWattle;
      context.fillRect(44, -12, 5, 8);
      context.strokeStyle = PALETTE.turkeyLeg;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-6, -6);
      context.lineTo(-22, 0);
      context.moveTo(8, -6);
      context.lineTo(22, 0);
      context.stroke();
      context.restore();
      return;
    }

    // Tail fan, fanned behind.
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI * (0.12 + i * 0.19);
      const len = 44 - Math.abs(i - 2) * 5;
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.ellipse(-26 + Math.cos(angle) * len * 0.5, -34 + Math.sin(angle) * len * 0.5, 12, len / 2, angle + Math.PI / 2, 0, Math.PI * 2);
      context.fill();
    }
    // Legs: running cycle, tucked in the air.
    const swing = airborne ? 0 : Math.sin(phase) * 12;
    const lift = airborne ? -8 : 0;
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-6, -12);
    context.lineTo(-6 + swing, lift);
    context.moveTo(8, -12);
    context.lineTo(8 - swing, lift);
    context.stroke();
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -28, 30, 26, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-4, -22, 20, 16, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, raised when jumping.
    const wingAngle = airborne ? -0.7 : Math.sin(phase) * 0.08;
    context.save();
    context.translate(-2, -28);
    context.rotate(wingAngle);
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(0, 0, 16, 9, -0.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(20, -52, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(29, -55);
    context.lineTo(42, -51);
    context.lineTo(29, -47);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(26, -42, 4, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1d1d22';
    context.beginPath();
    context.arc(23, -54, 2.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + size * 0.9);
    context.bezierCurveTo(x - size, y + size * 0.2, x - size * 0.5, y - size * 0.6, x, y - size * 0.1);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.6, x + size, y + size * 0.2, x, y + size * 0.9);
    context.fill();
  }

  function drawHud(state, best, time) {
    // A soft shadow keeps the HUD readable against the pale sky.
    context.shadowColor = 'rgba(0,0,0,0.55)';
    context.shadowBlur = 5;
    context.shadowOffsetY = 2;
    text(scoreLabel(state.score), 24, 16, 30, PALETTE.text, 'left', 'top');
    text(bestLabel(best), 24, 52, 18, PALETTE.muted, 'left', 'top');
    // Distance bar: how far to the forest gate.
    const barX = (FIELD.width - BAR.width) / 2;
    const progress = Math.min(1, state.distance / GOAL_METERS);
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(barX - 4, 14, BAR.width + 8, BAR.height + 8);
    context.fillStyle = '#3a2f24';
    context.fillRect(barX, 18, BAR.width, BAR.height);
    context.fillStyle = PALETTE.accent;
    context.fillRect(barX, 18, BAR.width * progress, BAR.height);
    // The turkey's marker rides the bar; the gate waits at the end.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.arc(barX + BAR.width * progress, 25, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.tree;
    context.beginPath();
    context.moveTo(barX + BAR.width + 16, 12);
    context.lineTo(barX + BAR.width + 26, 30);
    context.lineTo(barX + BAR.width + 6, 30);
    context.closePath();
    context.fill();
    context.fillStyle = '#5d4126';
    context.fillRect(barX + BAR.width + 13, 30, 6, 6);
    text(toGoLabel(`${Math.max(0, GOAL_METERS - Math.floor(state.distance))}m to the gate`), FIELD.width / 2, 42, 18, PALETTE.muted, 'center', 'top');
    // Hearts and stage.
    const firstHeart = FIELD.width - 24 - HEARTS * 34;
    for (let i = 0; i < HEARTS; i += 1) {
      drawHeart(firstHeart + i * 34 + 12, 30, 13, i < state.hearts);
    }
    text(STAGES[state.stage].name, FIELD.width - 24, 56, 18, PALETTE.muted, 'right', 'top');
    // Mute hint.
    text('M sound', FIELD.width - 24, FIELD.height - 28, 14, 'rgba(216, 201, 168, 0.6)', 'right', 'top');
    // Early control hint.
    if (state.elapsed < 6 && state.distance < 90) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 4);
      context.globalAlpha = pulse;
      text('SPACE jump  ·  ↓ slide  ·  P pause', FIELD.width / 2, FIELD.height - 52, 22, PALETTE.text, 'center', 'top');
      context.globalAlpha = 1;
    }
    context.shadowColor = 'transparent';
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || !state.banner) return;
    const alpha = Math.min(1, state.bannerTimer);
    context.globalAlpha = alpha;
    text(state.stage === 0 ? 'THE FARMYARD' : state.banner.toUpperCase(), FIELD.width / 2, 150, 54, PALETTE.text, 'center');
    if (state.stage > 0) {
      text(state.stage === 1 ? 'The farmer is gaining on you…' : 'The kitchen — and the oven — are close!', FIELD.width / 2, 196, 22, PALETTE.muted, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = 'rgba(242, 201, 76, 0.5)';
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 48, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.accent, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — and you are the main course.',
    'Outrun the farmer 800 m to the forest gate.',
    'Jump fences, bales, knives and the hot oven.',
    'Slide under washing lines. Catch corn for points.',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits for no turkey…'];
  const OVER_LINES = ['', ''];
  const WIN_LINES = ['You made it to the forest gate!', '', ''];

  /** Paint one frame: scenery, actors, HUD, then a panel for the screen. */
  function draw(state, screen, best, fx) {
    const time = state.elapsed;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state);
    drawHills(state);
    drawBuildings(state);
    drawGround(state);
    drawDecor(state);
    drawGate(state);
    drawFarmer(state);
    for (const item of state.obstacles) {
      if (item.active) drawObstacle(item, time);
    }
    for (const cob of state.corns) {
      if (cob.active) drawCorn(cob, time);
    }
    for (const knife of state.knives) {
      if (knife.active) drawKnife(knife);
    }
    drawParticles(state);
    drawTurkey(state);

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('TURKEY RUN', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best, time);
    drawBanner(state);
    if (fx && fx.spotted > 0) {
      context.globalAlpha = Math.min(1, fx.spotted);
      text('SPOTTED! KNIFE!', FIELD.width / 2, 110, 30, PALETTE.danger, 'center');
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('CAUGHT!', OVER_LINES, 'Press Space or click to run again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[1] = finalLabel(state.score);
      WIN_LINES[2] = bestLabel(best);
      drawPanel('ESCAPED!', WIN_LINES, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
