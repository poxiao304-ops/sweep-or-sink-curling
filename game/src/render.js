// SWEEP OR SINK — canvas painting: arena, sheet, stones, brush glow, aim tape.

import { SHEET, STONE_RADIUS, THEME, TEAMS } from './config.js';
import { distanceToTee } from './scoring.js';

/** World meters to screen pixels. Y is stretched so the house reads from above. */
export function makeView(w, h) {
  const padX = 58;
  const padTop = 128;
  const padBottom = 118;
  const sheetW = w - padX * 2;
  const sheetH = h - padTop - padBottom;
  const sx = sheetW / SHEET.length;
  const sy = sx * 2.6;
  return {
    w,
    h,
    padX,
    padTop,
    sheetW,
    sheetH,
    sx,
    sy,
    toX: (x) => padX + x * sx,
    toY: (y) => padTop + sheetH / 2 + y * sy,
    stoneR: Math.max(10, STONE_RADIUS * (sx + sy) * 0.52),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Paint the rink shell: dark arena, wooden boards, then the ice slab. */
export function drawArena(ctx, view) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, THEME.arena);
  g.addColorStop(1, THEME.arena2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);

  const bx = view.padX - 18;
  const by = view.padTop - 14;
  const bw = view.sheetW + 36;
  const bh = view.sheetH + 28;
  const wood = ctx.createLinearGradient(bx, by, bx, by + bh);
  wood.addColorStop(0, THEME.woodLight);
  wood.addColorStop(0.5, THEME.wood);
  wood.addColorStop(1, THEME.woodDark);
  ctx.fillStyle = wood;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();

  const ice = ctx.createLinearGradient(0, by, 0, by + bh);
  ice.addColorStop(0, THEME.ice);
  ice.addColorStop(0.5, '#eef7fc');
  ice.addColorStop(1, THEME.iceShade);
  ctx.fillStyle = ice;
  roundRect(ctx, bx + 8, by + 8, bw - 16, bh - 16, 6);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  roundRect(ctx, bx + 8, by + 8, bw - 16, bh - 16, 6);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 46; i++) {
    const y = by + 12 + ((i * 37) % (bh - 24));
    ctx.strokeStyle = i % 2 ? '#9fc4d8' : '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 10, y);
    ctx.lineTo(bx + bw - 10, y + ((i % 3) - 1) * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 220; i++) {
    const x = bx + 12 + ((i * 137) % (bw - 24));
    const y = by + 12 + ((i * 89) % (bh - 24));
    const s = 1 + (i % 3) * 0.7;
    ctx.fillStyle = i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#b3d4e8' : '#e8f4fb';
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 26; i++) {
    const x = bx + 30 + ((i * 211) % (bw - 60));
    const y = by + 20 + ((i * 157) % (bh - 40));
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (i % 3), 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}

/** Rings, hog/tee/back lines and the hack mark. */
export function drawSheetMarks(ctx, view) {
  const cx = view.toX(SHEET.teeX);
  const cy = view.toY(0);
  const ringScale = (view.sx + view.sy) / 2;

  for (const ring of SHEET.houseRings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r * ringScale, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(10,30,50,0.18)';
    ctx.stroke();
  }

  const lineH = view.sheetH * 0.98;
  const lineY = view.padTop + (view.sheetH - lineH) / 2;

  const hog = view.toX(SHEET.hogX);
  ctx.fillStyle = THEME.hogLine;
  ctx.fillRect(hog - 2, lineY, 4, lineH);

  const tee = view.toX(SHEET.teeX);
  ctx.fillStyle = THEME.teeLine;
  ctx.fillRect(tee - 1.5, lineY, 3, lineH);

  const back = view.toX(SHEET.backX);
  ctx.fillStyle = '#455a64';
  ctx.fillRect(back - 1.5, lineY, 3, lineH);

  const hx = view.toX(SHEET.hackX);
  const hr = view.stoneR * 1.1;
  ctx.fillStyle = '#1a237e';
  ctx.fillRect(hx - hr * 1.6, cy - hr * 0.7, hr * 3.2, hr * 1.4);
  ctx.beginPath();
  ctx.arc(hx, cy, hr * 0.75, 0, Math.PI * 2);
  ctx.fillStyle = '#3949ab';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#7986cb';
  ctx.stroke();

  ctx.font = `600 ${Math.max(9, view.sx * 0.5)}px ui-sans-serif, system-ui`;
  ctx.fillStyle = 'rgba(20,50,70,0.55)';
  ctx.textAlign = 'center';
  ctx.fillText('HOG', hog, lineY + 12);
  ctx.fillText('TEE', tee, lineY + 12);
  ctx.fillText('BACK', back, lineY + 12);
  ctx.fillText('HACK', hx, lineY + 12);
}

/** Glowing brush trail on the ice: warm bloom, hot core, melted streaks. */
export function drawSweepTrail(ctx, view, strokes) {
  if (!strokes || !strokes.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < strokes.length; i++) {
    const a = strokes[i - 1];
    const b = strokes[i];
    const x1 = view.toX(a.x);
    const y1 = view.toY(a.y);
    const x2 = view.toX(b.x);
    const y2 = view.toY(b.y);
    const heat = Math.min(1, ((a.heat || 0) + (b.heat || 0)) / 200);
    const w = (a.w || 0.3) * view.sy * 0.62;
    const flicker = 0.82 + 0.18 * Math.sin(i * 1.7);
    for (let pass = 0; pass < 4; pass++) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      if (pass === 0) {
        ctx.lineWidth = w * 3.1;
        ctx.strokeStyle = `rgba(255,152,0,${(0.05 + heat * 0.06) * flicker})`;
      } else if (pass === 1) {
        ctx.lineWidth = w * 1.6;
        ctx.strokeStyle = `rgba(255,111,0,${(0.1 + heat * 0.12) * flicker})`;
      } else if (pass === 2) {
        ctx.lineWidth = w * 0.72;
        ctx.strokeStyle = `rgba(255,183,77,${(0.18 + heat * 0.2) * flicker})`;
      } else {
        ctx.lineWidth = w * 0.26;
        ctx.strokeStyle = `rgba(255,245,157,${(0.3 + heat * 0.32) * flicker})`;
      }
      ctx.stroke();
    }
    if (i % 3 === 0) {
      const sx = (x1 + x2) / 2;
      const sy = (y1 + y2) / 2;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(i * 2.3) * 5, sy + Math.cos(i * 1.9) * 4, 1.3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,224,${0.35 + heat * 0.35})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

/** One curling stone: disc, bevel, handle and team number. */
export function drawStone(ctx, view, stone, highlight) {
  const x = view.toX(stone.x);
  const y = view.toY(stone.y);
  const r = view.stoneR;
  const team = TEAMS[stone.team];

  if (highlight) {
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,213,79,0.35)';
    ctx.fill();
  }

  const grd = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, team.color);
  grd.addColorStop(0.72, team.color);
  grd.addColorStop(1, team.rim);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x - r * 0.22, y - r * 0.26, r * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = team.rim;
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.font = `700 ${Math.max(8, r * 0.78)}px ui-sans-serif, system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(stone.number), x, y + 0.5);
}

/** Dashed aim tape from hack through the predicted curl path. */
export function drawTrajectory(ctx, view, pts, previewLen = 1) {
  if (!pts || pts.length < 2) return;
  const n = Math.max(2, Math.floor(pts.length * Math.min(1, previewLen)));
  ctx.save();
  ctx.setLineDash([10, 7]);
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = 'rgba(38,198,218,0.98)';
  ctx.shadowColor = 'rgba(38,198,218,0.7)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = view.toX(pts[i].x);
    const y = view.toY(pts[i].y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  const tip = pts[Math.min(n - 1, pts.length - 1)];
  ctx.beginPath();
  ctx.arc(view.toX(tip.x), view.toY(tip.y), 6, 0, Math.PI * 2);
  ctx.fillStyle = '#4dd0e1';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.toX(tip.x), view.toY(tip.y), 11, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(77,208,225,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** Replay overlay: pastel path plus heat bloom where the brush worked. */
export function drawReplayOverlay(ctx, view, trajectory, heatPoints) {
  if (heatPoints && heatPoints.length) {
    for (const p of heatPoints) {
      const x = view.toX(p.x);
      const y = view.toY(p.y);
      const r = (p.w || 0.3) * view.sy * 1.6;
      const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(6, r));
      g.addColorStop(0, `rgba(255,87,34,${0.3 + p.heat * 0.35})`);
      g.addColorStop(0.45, `rgba(255,143,0,${0.16 + p.heat * 0.18})`);
      g.addColorStop(1, 'rgba(255,193,7,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(6, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (trajectory && trajectory.length > 1) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(255,235,59,0.95)';
    ctx.shadowColor = 'rgba(255,193,7,0.8)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    trajectory.forEach((p, i) => {
      const x = view.toX(p.x);
      const y = view.toY(p.y);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
    const tip = trajectory[trajectory.length - 1];
    ctx.beginPath();
    ctx.arc(view.toX(tip.x), view.toY(tip.y), 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffee58';
    ctx.fill();
  }
}

/** Impact star + slow-motion halo on a big hit. */
export function drawHitEffect(ctx, view, x, y, strength) {
  const px = view.toX(x);
  const py = view.toY(y);
  const t = Math.min(1, strength / 3);
  const r = 10 + t * 26;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = '#fff59d';
  ctx.lineWidth = 2 + t * 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * r * 0.35, py + Math.sin(a) * r * 0.35);
    ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(px, py, r * 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffee58';
  ctx.stroke();
  ctx.restore();
}

/** The cover banner: title lockup painted over the sheet. */
export function drawTitleLockup(ctx, view, subtitle) {
  const cx = view.w / 2;
  const y = 54;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '800 44px ui-sans-serif, system-ui';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(5,12,24,0.72)';
  ctx.strokeText('SWEEP OR SINK', cx, y);
  const grad = ctx.createLinearGradient(cx - 200, y - 20, cx + 200, y + 20);
  grad.addColorStop(0, '#ffca28');
  grad.addColorStop(0.5, '#ff7043');
  grad.addColorStop(1, '#ff5252');
  ctx.fillStyle = grad;
  ctx.fillText('SWEEP OR SINK', cx, y);

  if (subtitle) {
    ctx.font = '600 15px ui-sans-serif, system-ui';
    ctx.fillStyle = 'rgba(232,238,245,0.92)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.fillText(subtitle, cx, y + 32);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

/** Leader strip under the house: who is counting. */
export function drawSituationBar(ctx, view, text, color) {
  const x = view.padX;
  const y = view.padTop + view.sheetH + 16;
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,32,0.82)';
  roundRect(ctx, x, y, view.sheetW, 30, 8);
  ctx.fill();
  ctx.fillStyle = color || THEME.text;
  ctx.font = '700 13px ui-sans-serif, system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 14, y + 15);
  ctx.restore();
}

/** Concentric house mini-map used in replay and challenge cards. */
export function drawHouseGlyph(ctx, x, y, r, stones) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1b2e';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = THEME.gold;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = '#1565c0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.61, 0, Math.PI * 2);
  ctx.fillStyle = '#f5f7fa';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.31, 0, Math.PI * 2);
  ctx.fillStyle = '#c62828';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = '#f5f7fa';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  if (stones) {
    for (const s of stones) {
      const dx = (s.x - SHEET.teeX) / 1.83;
      const dy = s.y / 1.83;
      const px = x + dx * r * 0.88;
      const py = y + dy * r * 0.88;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.115, 0, Math.PI * 2);
      ctx.fillStyle = s.team === 'red' ? '#e53935' : '#1e88e5';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.stroke();
    }
  }
  ctx.restore();
}

export { distanceToTee, roundRect };
