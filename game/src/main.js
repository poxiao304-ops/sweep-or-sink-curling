// SWEEP OR SINK — game loop, turn order, AI skips, replays, challenges, ?shot= frames.

import { AI_LEVELS, CHALLENGE_COUNT, PHYS, SHEET, STONE_COUNT_PER_END, STONE_RADIUS, TEAMS, THEME } from './config.js';
import { deliverStone, makeStone, makeSweepState, predictPath, stepPhysics, stepSweep } from './physics.js';
import { applyEndResult, countingStones, makeMatch, scoreEnd, situation } from './scoring.js';
import { aiSweepDecision, planAiShot } from './ai.js';
import { makeRecorder, recordFrame, sealRecorder, sweepHeatPoints, trajectoryOf, bestShots } from './replay.js';
import {
  drawArena,
  drawHitEffect,
  drawHouseGlyph,
  drawReplayOverlay,
  drawSheetMarks,
  drawSweepTrail,
  drawStone,
  drawTitleLockup,
  drawTrajectory,
  makeView,
} from './render.js';
import { drawControlDeck, drawRivalCard, drawScoreboard, drawStatusLine, drawTopBar } from './ui.js';
import { attachInput, consumePress } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = attachInput(canvas);

const shotParam = new URLSearchParams(location.search).get('shot') || '';

const G = {
  mode: 'title',
  aiLevel: 'club',
  rivalName: 'Nova Kell',
  rivalQuip: '“Sweep when the ice argues.”',
  match: null,
  stones: [],
  stonesThrown: { red: 0, blue: 0 },
  turnTeam: 'red',
  liveStone: null,
  sweep: makeSweepState(),
  aim: { angle: 0, weight: 0.5, curl: 1, preview: [] },
  recorders: [],
  recorder: null,
  replay: { show: false, index: 0, t: 0, speed: 1, returnTo: 'aiming' },
  hits: [],
  slowMo: 0,
  banner: '',
  bannerUntil: 0,
  challenge: null,
  shotFrozen: false,
  seed: 1,
};

function seededRand() {
  G.seed = (G.seed * 1664525 + 1013904223) >>> 0;
  return G.seed / 4294967296;
}

function resetStones() {
  G.stones = [];
  G.stonesThrown = { red: 0, blue: 0 };
  G.liveStone = null;
  G.sweep = makeSweepState();
  G.hits = [];
}

function addStone(team, x, y, number, live) {
  const s = makeStone(team, x, y, number);
  if (live) {
    s.live = true;
  }
  G.stones.push(s);
  return s;
}

function startMatch(level, firstHammer, totalEnds) {
  G.aiLevel = level;
  G.challenge = null;
  G.match = makeMatch(totalEnds || 10, firstHammer || 'blue');
  G.turnTeam = G.match.hammer === 'red' ? 'blue' : 'red';
  resetStones();
  G.recorders = [];
  G.mode = 'aiming';
  input.clearPressed();
  G.aim.weight = 0.5;
  G.aim.curl = 0;
  G.banner = `END 1 · HAMMER · ${TEAMS[G.match.hammer].name}`;
  G.bannerUntil = performance.now() + 2600;
}

function currentTeamThrows() {
  return G.turnTeam;
}

function afterShotSettled() {
  const shot = G.recorder;
  if (shot) {
    const stone = G.liveStone;
    sealRecorder(shot, {
      team: shot.meta?.team || G.turnTeam,
      name: shot.meta?.name || 'draw',
      number: stone ? stone.number : 1,
      outcome: stone && countingStones([stone]).length ? 'count' : 'rest',
    });
    G.recorders.push(shot);
  }
  G.recorder = null;
  G.liveStone = null;
  G.sweep = makeSweepState();

  if (G.challenge) {
    evaluateChallenge();
    return;
  }

  const totalThrown = G.stonesThrown.red + G.stonesThrown.blue;
  if (totalThrown >= STONE_COUNT_PER_END * 2) {
    const result = scoreEnd(G.stones);
    applyEndResult(G.match, result);
    G.banner = result.blank
      ? 'BLANK END · HAMMER STAYS'
      : `${TEAMS[result.team].name} SCORES ${result.points}`;
    G.bannerUntil = performance.now() + 2800;
    if (G.match.done) {
      G.mode = 'game_over';
      return;
    }
    G.stones = [];
    G.stonesThrown = { red: 0, blue: 0 };
    G.turnTeam = G.match.hammer === 'red' ? 'blue' : 'red';
    G.mode = 'aiming';
    input.clearPressed();
    return;
  }
  G.turnTeam = G.turnTeam === 'red' ? 'blue' : 'red';
  G.mode = 'aiming';
  input.clearPressed();
}

function launchStoneFor(team, angle, weight, curl, callName) {
  G.stonesThrown[team] += 1;
  const number = G.stonesThrown[team];
  const stone = addStone(team, SHEET.hackX + 0.55, 0, number, true);
  deliverStone(stone, angle, weight, curl);
  G.liveStone = stone;
  G.recorder = makeRecorder();
  G.recorder.meta = { team, name: callName || 'draw', number };
  G.mode = 'sliding';
}

function beginAiTurn() {
  const team = G.turnTeam;
  const plan = planAiShot(G.stones, team, G.aiLevel, G.seed + G.stonesThrown[team] * 31);
  launchStoneFor(team, plan.angle, plan.weight, plan.curl, plan.name);
  G.aiPlan = plan;
}

function updateAiming(view) {
  const angle = Math.atan2(
    (input.aimY - view.toY(0)) / view.sy,
    (input.aimX - view.toX(SHEET.hackX)) / view.sx
  );
  G.aim.angle = Math.min(0.32, Math.max(-0.32, angle * 0.55));
  G.aim.weight = input.weight;
  G.aim.curl = input.curl;
  G.aim.preview = predictPath(null, G.aim.angle, G.aim.weight, G.aim.curl, false);

  if (consumePress(input, ' ') || consumePress(input, 'Enter')) {
    launchStoneFor('red', G.aim.angle, G.aim.weight, G.aim.curl, 'draw');
  }
}

function updateSliding(dt, view) {
  const sweeping = input.sweepKey || input.down;
  const steerY = ((input.aimY - view.toY(0)) / view.sheetH) * 2;
  stepSweep(G.sweep, G.stones, sweeping, sweeping ? 0.95 : 0, steerY, dt);
  if (G.liveStone) G.liveStone.swept += sweeping ? dt : 0;

  const events = stepPhysics(G.stones, G.sweep, dt);
  for (const ev of events) {
    if (ev.type === 'hit') {
      G.hits.push({ x: ev.x, y: ev.y, strength: ev.strength, until: performance.now() + 420 });
      if (ev.strength > 1.1) G.slowMo = 0.35;
    }
    if (G.recorder) G.recorder.events.push(ev);
  }
  if (G.recorder) recordFrame(G.recorder, G.stones, G.sweep, performance.now());

  const anyLive = G.stones.some((s) => s.live);
  if (!anyLive) {
    afterShotSettled();
  }
}

function updateAiSliding(dt, view) {
  const live = G.liveStone;
  if (!live) {
    afterShotSettled();
    return;
  }
  const decision = aiSweepDecision(AI_LEVELS[G.aiLevel] || AI_LEVELS.club, live, 0);
  stepSweep(G.sweep, G.stones, decision.active, decision.strength, decision.steerY, dt);
  if (decision.active) live.swept += dt;
  const events = stepPhysics(G.stones, G.sweep, dt);
  for (const ev of events) {
    if (ev.type === 'hit') G.hits.push({ x: ev.x, y: ev.y, strength: ev.strength, until: performance.now() + 420 });
    if (G.recorder) G.recorder.events.push(ev);
  }
  if (G.recorder) recordFrame(G.recorder, G.stones, G.sweep, performance.now());
  const anyLive = G.stones.some((s) => s.live);
  if (!anyLive) afterShotSettled();
}

function drawFrame(view) {
  drawArena(ctx, view);
  drawSheetMarks(ctx, view);

  if (G.mode === 'replay' && G.recorders[G.replay.index]) {
    const rec = G.recorders[G.replay.index];
    const team = rec.meta?.team || 'red';
    const number = rec.meta?.number || 1;
    drawReplayOverlay(ctx, view, trajectoryOf(rec, team, number), sweepHeatPoints(rec));
  } else {
    drawSweepTrail(ctx, view, G.sweep.strokes);
  }

  if (G.mode === 'aiming' && G.turnTeam === 'red') {
    const lvl = AI_LEVELS[G.aiLevel] || AI_LEVELS.club;
    drawTrajectory(ctx, view, G.aim.preview, lvl.previewLen);
  }
  if (G.mode === 'aiming' && G.turnTeam === 'blue') {
    const plan = G.aiPlan;
    if (plan) {
      const pts = predictPath(null, plan.angle, plan.weight, plan.curl, false);
      const lvl = AI_LEVELS[G.aiLevel] || AI_LEVELS.club;
      drawTrajectory(ctx, view, pts, lvl.previewLen);
    }
  }

  for (const s of G.stones) {
    if (!s.inPlay) continue;
    drawStone(ctx, view, s, s === G.liveStone);
  }

  drawHouseGlyph(ctx, view.padX + view.sheetW - 82, view.padTop + view.sheetH - 82, 62, G.stones.filter((s) => s.inPlay));
  ctx.save();
  ctx.font = '700 9px ui-sans-serif, system-ui';
  ctx.fillStyle = 'rgba(232,238,245,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('HOUSE ZOOM', view.padX + view.sheetW - 82, view.padTop + view.sheetH - 14);
  ctx.restore();

  for (const h of G.hits) {
    if (h.until > performance.now()) drawHitEffect(ctx, view, h.x, h.y, h.strength);
  }

  if (G.match) {
    drawTopBar(ctx, view, G.match, G, 'SWEEP OR SINK');
    drawScoreboard(ctx, view, G.match);
    drawRivalCard(ctx, view, G);
    drawStatusLine(ctx, view, G.match, G.stones, G);
  }

  const isReplay = G.mode === 'replay';
  drawControlDeck(ctx, view, {
    weight: G.aim.weight,
    sweepStrength: G.sweep.intensity || 0,
    sweepHeat: G.sweep.heat,
    curl: G.aim.curl,
    tip: isReplay
      ? 'Replay · Space to skip · R to jump to the best shot'
      : G.mode === 'aiming'
        ? 'Mouse aims · wheel weight · Q/E curl · Space delivers · hold to sweep · 1/2/3 rival level'
        : 'Hold Space or Left Mouse to sweep · steer with the mouse',
    buttons: isReplay
      ? [{ label: 'SKIP (Space)', primary: true }]
      : G.mode === 'aiming'
        ? [
            { label: 'DELIVER (Space)', primary: true },
            { label: `${(AI_LEVELS[G.aiLevel] || AI_LEVELS.club).label} AI` },
          ]
        : [{ label: 'SWEEP (Hold)', primary: true }],
  });

  if (performance.now() < G.bannerUntil && G.banner) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,16,30,0.82)';
    ctx.fillRect(0, 86, view.w, 30);
    ctx.fillStyle = THEME.gold;
    ctx.font = '800 15px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(G.banner, view.w / 2, 101);
    ctx.restore();
  }

  if (G.mode === 'game_over') drawGameOver(view);
  if (G.mode === 'title') drawTitle(view);
  if (G.mode === 'challenge_result') drawChallengeResult(view);
}

function drawTitle(view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  drawTitleLockup(ctx, view, '10 ENDS · 3 AI RIVALS · LIVE SWEEP PHYSICS · REPLAY EVERY SHOT');
  const opts = ['ROOKIE', 'CLUB', 'OLYMPIC'];
  opts.forEach((o, i) => {
    const x = view.w / 2 - 250 + i * 175;
    const y = view.h / 2 + 40;
    ctx.fillStyle = i === 1 ? THEME.bad : THEME.panel2;
    ctx.fillRect(x, y, 160, 44);
    ctx.strokeStyle = THEME.panelEdge;
    ctx.strokeRect(x, y, 160, 44);
    ctx.fillStyle = '#fff';
    ctx.font = '700 14px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(o, x + 80, y + 27);
  });
  ctx.fillStyle = THEME.dim;
  ctx.font = '500 12px ui-sans-serif, system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('1 / 2 / 3 pick a rival level · Enter starts · C opens a challenge', view.w / 2, view.h / 2 + 120);
  ctx.restore();
}

function drawGameOver(view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,0.66)';
  ctx.fillRect(0, 0, view.w, view.h);
  const winner = G.match.score.red === G.match.score.blue
    ? 'DRAW'
    : G.match.score.red > G.match.score.blue
      ? `${TEAMS.red.name} WINS`
      : `${TEAMS.blue.name} WINS`;
  ctx.textAlign = 'center';
  ctx.fillStyle = THEME.gold;
  ctx.font = '800 40px ui-sans-serif, system-ui';
  ctx.fillText(winner, view.w / 2, view.h / 2 - 20);
  ctx.fillStyle = THEME.text;
  ctx.font = '700 22px ui-sans-serif, system-ui';
  ctx.fillText(`${G.match.score.red} – ${G.match.score.blue}`, view.w / 2, view.h / 2 + 24);
  ctx.fillStyle = THEME.dim;
  ctx.font = '500 13px ui-sans-serif, system-ui';
  ctx.fillText('Enter to rematch · C for challenge mode', view.w / 2, view.h / 2 + 64);
  ctx.restore();
}

function drawChallengeResult(view) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = G.challenge.solved ? THEME.good : THEME.bad;
  ctx.font = '800 36px ui-sans-serif, system-ui';
  ctx.fillText(G.challenge.solved ? 'PUZZLE SOLVED' : 'NOT QUITE', view.w / 2, view.h / 2 - 10);
  ctx.fillStyle = THEME.text;
  ctx.font = '600 15px ui-sans-serif, system-ui';
  ctx.fillText(G.challenge.goalText, view.w / 2, view.h / 2 + 28);
  ctx.fillStyle = THEME.dim;
  ctx.font = '500 12px ui-sans-serif, system-ui';
  ctx.fillText('Enter for the next puzzle · M for the menu', view.w / 2, view.h / 2 + 60);
  ctx.restore();
}

// ---- challenge mode: 12 one-shot endgame puzzles ----

const CHALLENGES = [
  { goal: 'count', goalText: 'Count one with the hammer', stones: [['blue', 35.2, 0.35], ['red', 36.1, -0.5]] },
  { goal: 'count2', goalText: 'Score two', stones: [['blue', 34.9, 0.1], ['blue', 35.6, -0.42], ['red', 36.4, 0.2]] },
  { goal: 'takeout', goalText: 'Remove the shot stone', stones: [['blue', 34.75, 0.28], ['red', 37.2, -0.6]] },
  { goal: 'double', goalText: 'Double takeout', stones: [['blue', 35.1, 0.18], ['blue', 35.55, -0.18], ['red', 37.8, 0.3]] },
  { goal: 'draw', goalText: 'Draw the button', stones: [['blue', 37.6, 1.2], ['red', 30.4, -1.5]] },
  { goal: 'guard', goalText: 'Guard the shot stone', stones: [['red', 35.0, 0.12], ['blue', 38.2, -0.4]] },
  { goal: 'freeze', goalText: 'Freeze to the red stone', stones: [['red', 34.95, -0.22], ['blue', 36.8, 0.9]] },
  { goal: 'count', goalText: 'Sit one in the four-foot', stones: [['blue', 36.3, 0.4], ['blue', 36.7, -0.7]] },
  { goal: 'takeout', goalText: 'Run the guard and count', stones: [['blue', 33.2, 0.32], ['blue', 35.0, 0.16], ['red', 38.5, -0.5]] },
  { goal: 'count2', goalText: 'Steal two', stones: [['blue', 34.6, -0.12], ['red', 35.9, 0.2], ['red', 36.25, -0.35]] },
  { goal: 'draw', goalText: 'Soft weight, full eight-foot', stones: [['red', 33.9, 0.1], ['blue', 37.9, -0.2]] },
  { goal: 'double', goalText: 'Hit and roll for two', stones: [['blue', 35.25, 0.14], ['blue', 35.8, -0.28], ['red', 38.0, 0.1]] },
];

function startChallenge(index) {
  const def = CHALLENGES[index % CHALLENGE_COUNT];
  G.match = makeMatch(1, 'red');
  G.match.currentEnd = 1;
  G.stones = [];
  G.stonesThrown = { red: 0, blue: 0 };
  def.stones.forEach(([team, x, y], i) => {
    const s = addStone(team, x, y, i + 1, false);
    s.inPlay = true;
  });
  G.challenge = {
    index,
    goal: def.goal,
    goalText: def.goalText,
    solved: false,
  };
  G.turnTeam = 'red';
  G.mode = 'aiming';
  input.clearPressed();
  G.aim.weight = 0.5;
  G.banner = `CHALLENGE ${index + 1}/${CHALLENGE_COUNT} · ${def.goalText}`;
  G.bannerUntil = performance.now() + 3200;
}

function evaluateChallenge() {
  if (!G.challenge) return;
  const reds = countingStones(G.stones).filter((s) => s.team === 'red');
  let solved = false;
  if (G.challenge.goal === 'count' || G.challenge.goal === 'draw' || G.challenge.goal === 'guard' || G.challenge.goal === 'freeze') {
    solved = reds.length >= 1;
  } else if (G.challenge.goal === 'count2') {
    solved = reds.length >= 2;
  } else if (G.challenge.goal === 'takeout' || G.challenge.goal === 'double') {
    const bluesLeft = G.stones.filter((s) => s.inPlay && s.team === 'blue' && countingStones([s]).length).length;
    solved = reds.length >= 1 && bluesLeft <= (G.challenge.goal === 'double' ? 0 : 1);
  }
  G.challenge.solved = solved;
  G.mode = 'challenge_result';
}

// ---- deterministic cover states (?shot=) ----

function buildShot1() {
  G.match = makeMatch(10, 'blue');
  G.match.currentEnd = 7;
  G.match.score = { red: 5, blue: 4 };
  G.match.ends = [
    { end: 1, team: 'red', points: 2, hammer: 'blue' },
    { end: 2, team: 'blue', points: 1, hammer: 'red' },
    { end: 3, team: 'red', points: 1, hammer: 'blue' },
    { end: 4, team: 'blue', points: 2, hammer: 'red' },
    { end: 5, team: 'red', points: 1, hammer: 'blue' },
    { end: 6, team: 'blue', points: 1, hammer: 'red' },
  ];
  G.turnTeam = 'red';
  G.stonesThrown = { red: 4, blue: 4 };
  G.stones = [];
  const layout = [
    ['red', 34.75, 0.12, 1],
    ['red', 35.35, -0.48, 2],
    ['red', 36.25, 0.55, 3],
    ['red', 33.6, -0.9, 4],
    ['blue', 34.95, -0.16, 1],
    ['blue', 35.75, 0.28, 2],
    ['blue', 36.9, -0.35, 3],
    ['blue', 32.9, 0.42, 4],
  ];
  for (const [team, x, y, n] of layout) addStone(team, x, y, n, false);
  G.sweep = makeSweepState();
  for (let i = 0; i <= 52; i++) {
    const t = i / 52;
    const x = 23.4 + t * 9.2;
    const y = -0.62 + t * 0.62 + Math.sin(t * 3.1) * 0.05;
    G.sweep.strokes.push({ x, y, heat: 70 + Math.sin(t * 4) * 14, w: 0.34 + t * 0.12 });
    G.sweep.strokes.push({ x: x + 0.08, y: y + 0.16, heat: 52 + t * 18, w: 0.22 });
    G.sweep.strokes.push({ x: x - 0.05, y: y - 0.2, heat: 58 + t * 12, w: 0.2 });
  }
  G.aim.angle = 0.012;
  G.aim.weight = 0.72;
  G.aim.curl = 1;
  const preview = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const x = 0.55 + t * 34.4;
    const y = Math.sin(t * Math.PI * 0.92) * 0.72 - t * 0.28;
    preview.push({ x, y });
  }
  G.aim.preview = preview;
  G.sweep.heat = 64;
  G.sweep.intensity = 0.7;
  G.mode = 'aiming';
  G.shotFrozen = true;
  G.banner = 'END 7 · HAMMER · GLACIER · EMBER TO THROW';
  G.bannerUntil = Infinity;
}

function buildShot2() {
  G.match = makeMatch(10, 'red');
  G.match.currentEnd = 5;
  G.match.score = { red: 3, blue: 3 };
  G.match.ends = [
    { end: 1, team: 'blue', points: 2, hammer: 'red' },
    { end: 2, team: 'red', points: 1, hammer: 'blue' },
    { end: 3, team: 'blue', points: 1, hammer: 'red' },
    { end: 4, team: 'red', points: 2, hammer: 'blue' },
  ];
  G.stonesThrown = { red: 3, blue: 3 };
  G.stones = [];
  const layout = [
    ['red', 34.75, 0.05, 1],
    ['red', 35.6, -0.5, 2],
    ['red', 36.4, 0.42, 3],
    ['blue', 35.1, 0.22, 1],
    ['blue', 36.0, -0.28, 2],
    ['blue', 33.2, 0.35, 3],
  ];
  for (const [team, x, y, n] of layout) addStone(team, x, y, n, false);
  const rec = makeRecorder();
  rec.meta = { team: 'red', name: 'draw', number: 4, outcome: 'count' };
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const x = 20.5 + t * 14.6;
    const y = -0.7 + t * 0.78 + Math.sin(t * 2.8) * 0.06;
    pts.push({ x, y, t: t * 2600 });
    rec.frames.push({ t: t * 2600, stones: [{ team: 'red', number: 4, x, y, live: t < 1, inPlay: true }] });
  }
  for (let i = 1; i < pts.length; i += 2) {
    rec.sweep.push({ t: pts[i].t, x: pts[i].x, y: pts[i].y, heat: 40 + i * 1.1, w: 0.3 });
  }
  sealRecorder(rec, { team: 'red', name: 'draw', number: 4, outcome: 'count' });
  G.recorders = [rec];
  G.replay.index = 0;
  G.mode = 'replay';
  G.shotFrozen = true;
  G.banner = 'REPLAY · END 5 · SWEEP HEATMAP';
  G.bannerUntil = Infinity;
}

function buildShot3() {
  G.match = makeMatch(1, 'red');
  G.stones = [];
  G.stonesThrown = { red: 0, blue: 0 };
  const layout = [
    ['blue', 34.85, 0.32, 1],
    ['blue', 35.95, -0.18, 2],
    ['red', 38.2, 0.55, 1],
  ];
  for (const [team, x, y, n] of layout) addStone(team, x, y, n, false);
  G.challenge = {
    index: 3,
    goal: 'double',
    goalText: 'Double takeout — clear both blue stones and count',
    solved: false,
  };
  G.turnTeam = 'red';
  G.aim.angle = 0.005;
  G.aim.weight = 0.88;
  G.aim.curl = -1;
  const chalPreview = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44;
    const x = 0.55 + t * 35.2;
    const y = -Math.sin(t * Math.PI * 0.85) * 0.4 + t * 0.16;
    chalPreview.push({ x, y });
  }
  G.aim.preview = chalPreview;
  G.mode = 'aiming';
  G.shotFrozen = true;
  G.banner = 'CHALLENGE 4/12 · DOUBLE TAKEOUT';
  G.bannerUntil = Infinity;
}

function applyShotState() {
  if (shotParam === '1') buildShot1();
  else if (shotParam === '2') buildShot2();
  else if (shotParam === '3') buildShot3();
  else G.mode = 'title';
}

// ---- main loop ----

let lastFrameTime = 0;
let aiPause = 0;

function frame(now) {
  const view = makeView(canvas.width, canvas.height);
  const rawDt = lastFrameTime ? (now - lastFrameTime) / 1000 : 1 / 60;
  lastFrameTime = now;
  const dt = Math.min(rawDt, 1 / 30) * PHYS.timeScale;

  if (!G.shotFrozen) {
    if (G.mode === 'title') {
      if (consumePress(input, '1')) startMatch('rookie', 'blue', 10);
      if (consumePress(input, '2')) startMatch('club', 'blue', 10);
      if (consumePress(input, '3')) startMatch('olympic', 'blue', 10);
      if (consumePress(input, '4')) startMatch('club', 'blue', 4);
      if (consumePress(input, 'Enter')) startMatch('club', 'blue', 10);
      if (consumePress(input, 'c')) startChallenge(0);
    } else if (G.mode === 'aiming') {
      if (G.turnTeam === 'red' && !G.challenge) {
        updateAiming(view);
      } else if (G.turnTeam === 'red' && G.challenge) {
        updateAiming(view);
      } else {
        aiPause -= rawDt;
        if (aiPause <= 0) {
          beginAiTurn();
          aiPause = 0.8;
        }
      }
      if (consumePress(input, 'r') && G.recorders.length) {
        G.replay.returnTo = G.mode;
        G.replay.index = G.recorders.length - 1;
        G.replay.t = 0;
        G.mode = 'replay';
        input.clearPressed();
      }
    } else if (G.mode === 'sliding') {
      if (G.liveStone?.team === 'red') updateSliding(dt, view);
      else updateAiSliding(dt, view);
      if (consumePress(input, 'r')) {
        // ignore replay during slide — eat the press so it cannot leak
      }
    } else if (G.mode === 'replay') {
      if (consumePress(input, ' ') || consumePress(input, 'Enter') || consumePress(input, 'r')) {
        G.mode = G.replay.returnTo || 'aiming';
        input.clearPressed();
      }
    } else if (G.mode === 'game_over' || G.mode === 'challenge_result') {
      if (consumePress(input, 'r') && G.recorders.length) {
        G.replay.returnTo = G.mode;
        G.replay.index = G.recorders.length - 1;
        G.replay.t = 0;
        G.mode = 'replay';
        input.clearPressed();
      } else if (consumePress(input, 'Enter')) {
        if (G.challenge && G.mode === 'challenge_result') {
          startChallenge(G.challenge.index + 1);
        } else {
          G.challenge = null;
          startMatch(G.aiLevel, 'blue', G.match?.totalEnds || 10);
        }
      }
      if (consumePress(input, 'c')) {
        G.challenge = null;
        startChallenge(0);
      }
      if (consumePress(input, 'm')) {
        G.challenge = null;
        G.mode = 'title';
      }
    }
    if (consumePress(input, 'Escape') && G.mode !== 'title') {
      G.mode = 'title';
      input.clearPressed();
    }
  }

  drawFrame(view);
  requestAnimationFrame(frame);
}

function fitCanvas() {
  canvas.width = 1280;
  canvas.height = 720;
}

fitCanvas();
applyShotState();
requestAnimationFrame(frame);
