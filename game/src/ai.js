// SWEEP OR SINK — rival skips: shot calls and brush crews for three strengths.

import { AI_LEVELS, SHEET, STONE_RADIUS } from './config.js';
import { distanceToTee } from './scoring.js';
import { releaseSpeed } from './physics.js';

/** Deterministic pseudo-random from a seed, so AI shots are stable per state. */
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Classify what the skip sees: the shot call name. */
function callShot(stones, team, level, rand) {
  const mine = stones.filter((s) => s.inPlay && s.team === team);
  const theirs = stones.filter((s) => s.inPlay && s.team !== team);
  const myCount = mine.filter((s) => distanceToTee(s) <= 1.83 + STONE_RADIUS);
  const theirCount = theirs.filter((s) => distanceToTee(s) <= 1.83 + STONE_RADIUS).sort((a, b) => distanceToTee(a) - distanceToTee(b));

  const tactic = level.tactic;
  if (theirCount.length > 0 && rand() < tactic * 0.72) {
    return { name: 'takeout', target: theirCount[0] };
  }
  if (myCount.length === 0 && theirs.length > 0 && rand() < tactic * 0.5) {
    return { name: 'guard', target: theirs[0] };
  }
  if (myCount.length > 0 && rand() < tactic * 0.4) {
    return { name: 'freeze', target: myCount[0] };
  }
  return { name: 'draw', target: null };
}

/** Turn a shot call into delivery angle, weight and curl for the AI stone. */
function planDelivery(call, team, level, seed) {
  const rand = seeded(seed);
  const angleNoise = level.aimNoise * (rand() - 0.5);
  const weightNoise = level.weightNoise * (rand() - 0.5);

  let angle = 0;
  let weight = 0.52;
  const curl = rand() < 0.5 ? -1 : 1;

  if (call.name === 'takeout' && call.target) {
    const dy = call.target.y * 0.92;
    angle = Math.atan2(dy, SHEET.teeX - SHEET.hackX) + angleNoise;
    weight = 0.92 + weightNoise;
  } else if (call.name === 'guard' && call.target) {
    angle = Math.atan2(call.target.y * 0.55, SHEET.hogX + 3) + angleNoise;
    weight = 0.48 + weightNoise;
  } else if (call.name === 'freeze' && call.target) {
    angle = Math.atan2(call.target.y, call.target.x - SHEET.hackX) + angleNoise * 0.6;
    weight = 0.58 + weightNoise * 0.5;
  } else {
    const spread = (rand() - 0.5) * 1.4;
    angle = Math.atan2(spread, SHEET.teeX - SHEET.hackX) + angleNoise;
    weight = 0.65 + weightNoise;
  }
  return { angle, weight, curl, name: call.name };
}

/** AI brush crew: should we sweep, and how hard, for this stone's line. */
export function aiSweepDecision(level, stone, remaining) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const toTee = SHEET.teeX - stone.x;
  const projected = toTee / Math.max(0.2, speed);
  if (projected < 0.2) return { active: false, strength: 0, steerY: 0 };
  const drawNeed = Math.max(0, (3.2 - speed) / 3.2);
  const skill = level.sweepSkill;
  if (drawNeed > 0.12 && skill > 0.25) {
    return { active: true, strength: Math.min(1, drawNeed * skill * 1.4), steerY: stone.y * -0.35 };
  }
  return { active: false, strength: 0, steerY: 0 };
}

/** Full AI turn plan: which shot, how to throw it. */
export function planAiShot(stones, team, levelId, seed) {
  const level = AI_LEVELS[levelId] || AI_LEVELS.club;
  const rand = seeded(seed * 2654435761 + (team === 'red' ? 17 : 91));
  const call = callShot(stones, team, level, rand);
  const plan = planDelivery(call, team, level, seed);
  return { ...plan, level: level.id, team };
}
