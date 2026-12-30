// SWEEP OR SINK — ice physics: friction, curl, sweeping with heat, momentum collisions.

import { PHYS, STONE_RADIUS, SHEET } from './config.js';

/** A stone in flight or at rest. */
export function makeStone(team, x, y, number) {
  return {
    team,
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    live: false,
    inPlay: true,
    swept: 0,
  };
}

/** Fresh sweep brush trail sample bank for one delivery. */
export function makeSweepState() {
  return { heat: 0, strokes: [], intensity: 0 };
}

/**
 * One physics tick for every live stone. dt is seconds.
 * sweep is {active, strength, steerY} from the player or AI brush crew.
 */
export function stepPhysics(stones, sweep, dt) {
  const events = [];
  for (const s of stones) {
    if (!s.live) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < PHYS.stopSpeed) {
      s.live = false;
      s.vx = 0;
      s.vy = 0;
      events.push({ type: 'stop', stone: s });
      continue;
    }

    let friction = PHYS.baseFriction;
    if (sweep.active && sweep.strength > 0 && speed > PHYS.stopSpeed) {
      const drop = PHYS.sweepFrictionDrop * sweep.strength;
      friction *= 1 - drop;
      const over = Math.max(0, sweep.heat - PHYS.meltThreshold) / (PHYS.heatMax - PHYS.meltThreshold);
      friction *= 1 + PHYS.overheatRise * over;
      const dirX = s.vx / speed;
      const dirY = s.vy / speed;
      const sideX = -dirY;
      const sideY = dirX;
      const steer = PHYS.sweepLateral * sweep.strength * (sweep.steerY || 0);
      s.vx += sideX * steer * dt * 60;
      s.vy += sideY * steer * dt * 60;
    }

    const decel = friction * PHYS.gravity;
    const next = speed - decel * dt;
    if (next <= PHYS.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      s.live = false;
      events.push({ type: 'stop', stone: s });
      continue;
    }
    const ratio = next / speed;
    s.vx *= ratio;
    s.vy *= ratio;

    const curlFactor = PHYS.curlStrength * (1 + PHYS.curlRamp * (1 - next / PHYS.maxReleaseSpeed));
    const curlSign = s.spin || 0;
    s.vx += -s.vy * curlSign * curlFactor * dt;
    s.vy += s.vx * curlSign * curlFactor * dt;

    s.x += s.vx * dt;
    s.y += s.vy * dt;

    const half = SHEET.halfWidth - STONE_RADIUS;
    if (s.y > half || s.y < -half) {
      s.inPlay = false;
      s.live = false;
      s.vx = 0;
      s.vy = 0;
      events.push({ type: 'out', stone: s });
    }
    if (s.x < -2 || s.x > SHEET.backX + 2.2) {
      s.inPlay = false;
      s.live = false;
      s.vx = 0;
      s.vy = 0;
      events.push({ type: 'out', stone: s });
    }
  }

  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.inPlay || !b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist <= 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velN = rvx * nx + rvy * ny;
      if (velN > 0) continue;
      const impulse = -(1 + PHYS.restitution) * velN * 0.5;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;

      if (Math.abs(velN) > 0.35) {
        events.push({ type: 'hit', a, b, strength: Math.abs(velN), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
      a.live = Math.hypot(a.vx, a.vy) > PHYS.stopSpeed;
      b.live = Math.hypot(b.vx, b.vy) > PHYS.stopSpeed;
    }
  }
  return events;
}

/**
 * Advance the sweep brush: gains heat while active, cools while idle,
 * and records glowing brush strokes along the live stone path.
 */
export function stepSweep(sweep, stones, active, strength, steerY, dt) {
  sweep.active = !!active && strength > 0;
  sweep.strength = active ? strength : 0;
  sweep.steerY = steerY || 0;
  if (sweep.active) {
    sweep.heat = Math.min(PHYS.heatMax, sweep.heat + PHYS.heatGain * strength * dt * 60);
    sweep.intensity = strength;
    const live = stones.find((s) => s.live);
    if (live) {
      const last = sweep.strokes[sweep.strokes.length - 1];
      if (!last || Math.hypot(live.x - last.x, live.y - last.y) > 0.12) {
        sweep.strokes.push({ x: live.x, y: live.y, heat: sweep.heat, w: 0.28 + 0.32 * strength });
        if (sweep.strokes.length > 260) sweep.strokes.shift();
      }
    }
  } else {
    sweep.heat = Math.max(0, sweep.heat - PHYS.heatCool * dt * 60);
    sweep.intensity = 0;
  }
  return sweep;
}

/** Release speed from a 0..1 weight dial. */
export function releaseSpeed(weight) {
  const t = Math.min(1, Math.max(0, weight));
  return PHYS.minReleaseSpeed + (PHYS.maxReleaseSpeed - PHYS.minReleaseSpeed) * t * t * 0.72 + t * 0.55;
}

/** Launch a stone from the hack toward an angle with weight and curl sign. */
export function deliverStone(stone, angle, weight, curl) {
  const speed = releaseSpeed(weight);
  stone.x = SHEET.hackX + 0.55;
  stone.y = 0;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.live = true;
  stone.inPlay = true;
  stone.swept = 0;
  return speed;
}

/** Rough stand-in for where a stone will stop, used for the dashed aim preview. */
export function predictPath(stone, angle, weight, curl, sweepHint, steps = 720) {
  const pts = [];
  const ghost = { x: SHEET.hackX + 0.55, y: 0, vx: 0, vy: 0, spin: curl, live: true, inPlay: true };
  const speed = releaseSpeed(weight);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  const sweep = { active: !!sweepHint, strength: sweepHint ? 0.7 : 0, steerY: 0, heat: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) {
    pts.push({ x: ghost.x, y: ghost.y });
    if (!ghost.live) break;
    const batch = stepPhysics([ghost], sweep, dt);
    if (batch.some((e) => e.type === 'stop' || e.type === 'out')) break;
  }
  return pts;
}
