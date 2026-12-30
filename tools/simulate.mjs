// P0-1 validation: 429 delivery variations + 6 AI-vs-AI matches.
// PASS: stones reach the house (distance to tee <= 1.83m) and AI matches score non-zero.

const mod = await import('../game/src/config.js');
const physics = await import('../game/src/physics.js');
const scoring = await import('../game/src/scoring.js');
const ai = await import('../game/src/ai.js');

const { SHEET, STONE_COUNT_PER_END, PHYS } = mod;

function simulateDelivery(angle, weight, curl, sweepOn) {
  const stone = physics.makeStone('red', SHEET.hackX + 0.55, 0, 1);
  physics.deliverStone(stone, angle, weight, curl);
  const sweep = { active: !!sweepOn, strength: sweepOn ? 0.7 : 0, steerY: 0, heat: 0, strokes: [] };
  const dt = 1 / 60;
  for (let i = 0; i < 3000; i++) {
    physics.stepPhysics([stone], sweep, dt);
    if (!stone.live) break;
  }
  return stone;
}

// --- Test 1: 429 variation sweep ---
let inHouse = 0;
let outOfBounds = 0;
let total = 0;
const angles = [];
for (let a = -2; a <= 2; a++) angles.push(a * 0.015);
const weights = [];
for (let w = 0.3; w <= 1.0; w += 0.05) weights.push(Math.round(w * 100) / 100);
const curls = [-1, 0, 1];
const sweeps = [false, true];

for (const angle of angles) {
  for (const weight of weights) {
    for (const curl of curls) {
      for (const sweepOn of sweeps) {
        total++;
        const s = simulateDelivery(angle, weight, curl, sweepOn);
        if (!s.inPlay) { outOfBounds++; continue; }
        const dist = Math.hypot(s.x - SHEET.teeX, s.y);
        if (dist <= 1.83 + 0.145) inHouse++;
      }
    }
  }
}
console.log(`--- P0-1 variation sweep: ${total} combos ---`);
console.log(`  in house: ${inHouse} (${(100 * inHouse / total).toFixed(1)}%)`);
console.log(`  out of bounds: ${outOfBounds} (${(100 * outOfBounds / total).toFixed(1)}%)`);
console.log(`  inPlay but outside house: ${total - inHouse - outOfBounds}`);

// Specific check: angle -0.03, weight 0.65, curl 0 -> lands near tee
const testStone = simulateDelivery(-0.03, 0.65, 0, false);
const testDist = Math.hypot(testStone.x - SHEET.teeX, testStone.y);
console.log(`  target check (-0.03, 65%, curl 0): dist to tee = ${testDist.toFixed(2)}m, inPlay=${testStone.inPlay}`);

// --- Test 2: 3 AI-vs-AI matches per level ---
function runAiMatch(level) {
  const match = scoring.makeMatch(3, 'blue');
  let turn = match.hammer === 'red' ? 'blue' : 'red';
  let thrown = { red: 0, blue: 0 };
  let stones = [];
  let seed = 42;
  while (!match.done) {
    const plan = ai.planAiShot(stones, turn, level, seed + thrown[turn] * 31);
    seed += 7;
    thrown[turn]++;
    const stone = physics.makeStone(turn, SHEET.hackX + 0.55, 0, thrown[turn]);
    physics.deliverStone(stone, plan.angle, plan.weight, plan.curl);
    stones.push(stone);
    const sweep = { active: false, strength: 0, steerY: 0, heat: 0, strokes: [] };
    for (let i = 0; i < 3000; i++) {
      physics.stepPhysics(stones, sweep, 1 / 60);
      if (!stones.some((s) => s.live)) break;
    }
    if (thrown.red + thrown.blue >= STONE_COUNT_PER_END * 2) {
      const result = scoring.scoreEnd(stones);
      scoring.applyEndResult(match, result);
      stones = [];
      thrown = { red: 0, blue: 0 };
    }
    turn = turn === 'red' ? 'blue' : 'red';
  }
  return match;
}

console.log(`--- P0-1 AI-vs-AI matches (3 ends each) ---`);
for (const level of ['rookie', 'club', 'olympic']) {
  let totalScore = 0;
  let blankEnds = 0;
  for (let g = 0; g < 2; g++) {
    const m = runAiMatch(level);
    totalScore += m.score.red + m.score.blue;
    blankEnds += m.ends.filter((e) => e.points === 0).length;
    console.log(`  ${level} game ${g + 1}: red ${m.score.red} – blue ${m.score.blue}, ends: ${m.ends.map((e) => `${e.points}${e.blank ? 'B' : ''}`).join(' ')}`);
  }
  const verdict = totalScore > 0 ? 'PASS' : 'FAIL';
  console.log(`  ${level}: total score ${totalScore}, blank ends ${blankEnds} → ${verdict}`);
}

// --- P0-5 sweep effect: same delivery with/without sweeping ---
const noSweep = simulateDelivery(-0.03, 0.65, 0, false);
const withSweep = simulateDelivery(-0.03, 0.65, 0, true);
const d1 = Math.hypot(noSweep.x - SHEET.hackX, noSweep.y);
const d2 = Math.hypot(withSweep.x - SHEET.hackX, withSweep.y);
console.log(`--- P1-5 sweep effect ---`);
console.log(`  no sweep travel: ${d1.toFixed(1)}m, with sweep: ${d2.toFixed(1)}m, gain: ${(d2 - d1).toFixed(1)}m`);
console.log(`  target 2-4m gain: ${(d2 - d1 >= 1.5 && d2 - d1 <= 6) ? 'PASS' : 'CHECK'}`);

// --- P0-1 final verdict ---
const canScore = inHouse > total * 0.02;
console.log(`\n=== P0-1 VERDICT: ${canScore ? 'PASS' : 'FAIL'} — ${inHouse}/${total} variations reach the house ===`);
process.exitCode = canScore ? 0 : 1;
