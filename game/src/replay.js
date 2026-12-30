// SWEEP OR SINK — shot replay: trajectory tape and sweep heat blooms.

/** One-shot recorder. Feed it frames while the stone slides. */
export function makeRecorder() {
  return { frames: [], sweep: [], events: [], meta: null };
}

/** Push one physics frame (positions of every stone) plus brush sample. */
export function recordFrame(recorder, stones, sweep, t) {
  const snap = stones.map((s) => ({
    team: s.team,
    number: s.number,
    x: s.x,
    y: s.y,
    live: s.live,
    inPlay: s.inPlay,
  }));
  recorder.frames.push({ t, stones: snap });
  if (sweep && sweep.active && sweep.strokes.length) {
    const last = sweep.strokes[sweep.strokes.length - 1];
    if (!recorder.sweep.length || recorder.sweep[recorder.sweep.length - 1].t !== t) {
      recorder.sweep.push({ t, x: last.x, y: last.y, heat: last.heat, w: last.w });
    }
  }
}

/** Tag the shot with its call, team and outcome once it settles. */
export function sealRecorder(recorder, meta) {
  recorder.meta = {
    team: meta.team,
    name: meta.name || 'draw',
    number: meta.number || 1,
    outcome: meta.outcome || 'rest',
    swept: recorder.sweep.length > 0,
  };
  return recorder;
}

/** Heat bloom points for the replay overlay, clamped for painting. */
export function sweepHeatPoints(recorder) {
  return recorder.sweep.map((p) => ({
    x: p.x,
    y: p.y,
    heat: Math.min(1, (p.heat || 0) / 100),
    w: p.w || 0.3,
  }));
}

/** Trajectory polyline of one stone (by team+number) across the replay. */
export function trajectoryOf(recorder, team, number) {
  const pts = [];
  for (const f of recorder.frames) {
    const s = f.stones.find((st) => st.team === team && st.number === number);
    if (s && s.inPlay) pts.push({ x: s.x, y: s.y, t: f.t });
  }
  return pts;
}

/**
 * Highlight reel: rank finished shots by drama (sweep heat + collisions + final count).
 * Returns recorder indices, best first.
 */
export function bestShots(recorders) {
  return recorders
    .map((r, i) => {
      const heat = r.sweep.reduce((acc, p) => acc + (p.heat || 0), 0) / 120;
      const events = r.events.length * 1.4;
      const scored = r.meta && r.meta.outcome === 'count' ? 3 : 0;
      return { i, score: heat + events + scored };
    })
    .sort((a, b) => b.score - a.score);
}
