// SWEEP OR SINK — scoring: house distances, hammer handover, 10-end match ledger.

import { SHEET, STONE_RADIUS, STONE_COUNT_PER_END } from './config.js';

/** Distance from the tee for any stone still in the ring area. */
export function distanceToTee(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

/** Stones that count, sorted: nearest first, out-of-play stones excluded. */
export function countingStones(stones) {
  return stones
    .filter((s) => s.inPlay && distanceToTee(s) <= SHEET.houseRings[0].r + STONE_RADIUS)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
}

/** Score an end. Returns { team, points, blank } from the stones' final rests. */
export function scoreEnd(stones) {
  const inHouse = countingStones(stones);
  if (inHouse.length === 0) return { team: null, points: 0, blank: true };
  const winner = inHouse[0].team;
  let points = 0;
  for (const s of inHouse) {
    if (s.team === winner) points += 1;
    else break;
  }
  return { team: winner, points, blank: false };
}

/**
 * Match ledger for 10 ends. Hammer starts with `firstHammer` and moves
 * to the team that just conceded (a scored end steals it; a blank keeps it).
 */
export function makeMatch(totalEnds, firstHammer) {
  return {
    totalEnds,
    ends: [],
    currentEnd: 1,
    hammer: firstHammer,
    score: { red: 0, blue: 0 },
    done: false,
  };
}

/** Close the current end, apply points and the hammer handover. */
export function applyEndResult(match, result) {
  if (result.blank) {
    match.ends.push({ end: match.currentEnd, team: null, points: 0, hammer: match.hammer });
  } else {
    match.score[result.team] += result.points;
    match.ends.push({ end: match.currentEnd, team: result.team, points: result.points, hammer: match.hammer });
    match.hammer = result.team === 'red' ? 'blue' : 'red';
  }
  match.currentEnd += 1;
  if (match.currentEnd > match.totalEnds) match.done = true;
  return match;
}

/** Compact scoreboard rows: one column per end plus the running total. */
export function buildScoreboard(match) {
  const rows = [];
  for (const team of ['red', 'blue']) {
    const cells = [];
    for (let i = 1; i <= match.totalEnds; i++) {
      const e = match.ends.find((r) => r.end === i);
      if (!e) cells.push(null);
      else if (e.blank) cells.push(0);
      else if (e.team === team) cells.push(e.points);
      else cells.push(0);
    }
    rows.push({ team, cells, total: match.score[team] });
  }
  return rows;
}

/** Stones remaining to throw for each side this end. */
export function stonesRemaining(stonesThrown, team) {
  return STONE_COUNT_PER_END - stonesThrown[team];
}

/** Who is counting right now and by how much (the situation bar). */
export function situation(stones) {
  const list = countingStones(stones);
  if (list.length === 0) return { team: null, margin: 0 };
  const lead = list[0].team;
  let margin = 0;
  for (const s of list) {
    if (s.team === lead) margin += 1;
    else break;
  }
  return { team: lead, margin };
}
