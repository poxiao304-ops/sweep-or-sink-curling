// SWEEP OR SINK: Curling — build hand-in entrypoint (Node 22, erasable TypeScript)
//
// What this program does, in order:
//   1. Resolve the output directory the scorer hands us (/output, or MAKEFUN_OUTPUT_DIR locally).
//   2. Copy the playable game/ tree and the screenshots/ tree into it.
//   3. Build dossier.json with the kit library (vendor/makefun-game.ts) and write it beside them.
//
// Run: node main.ts        (outside the grader, export MAKEFUN_OUTPUT_DIR to a folder you own)

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

/** Caps the bounty scorer binds the dossier to (kit.json dossier_*). */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/** Directory the scorer reads our hand-in from; MAKEFUN_OUTPUT_DIR stands in for /output locally. */
function resolveOutputDir(): string {
  const raw = process.env.MAKEFUN_OUTPUT_DIR;
  const dir = raw && raw.length > 0 ? resolve(raw) : resolve('/output');
  return dir;
}

/** True when a path exists and is a directory. */
function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Copy one deliverable tree (game/ or screenshots/) from the repository into the output directory. */
function copyTree(repoRoot: string, outputDir: string, name: string): void {
  const from = join(repoRoot, name);
  if (!isDirectory(from)) {
    throw new Error(`hand-in: ${name}/ is missing from the repository root (${from})`);
  }
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

/** Hand the game in: copy the two trees, then write the dossier the scorer re-derives. */
function handIn(): void {
  const repoRoot = resolve(import.meta.dirname ?? '.');
  const outputDir = resolveOutputDir();
  mkdirSync(outputDir, { recursive: true });

  copyTree(repoRoot, outputDir, 'game');
  copyTree(repoRoot, outputDir, 'screenshots');

  const dossierBytes = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);

  const gameIndex = join(outputDir, 'game', 'index.html');
  if (!existsSync(gameIndex)) {
    throw new Error('hand-in: game/index.html did not reach the output directory');
  }
  console.log(`hand-in: wrote dossier.json (${dossierBytes.length} bytes) under ${outputDir}`);
}

handIn();
