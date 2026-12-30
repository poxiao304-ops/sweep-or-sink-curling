// Capture deterministic ?shot= frames through system Chrome for the dossier.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const shots = [
  { param: '1', name: '1-cover.jpg', quality: 82 },
  { param: '2', name: '2-sweep-replay.jpg', quality: 80 },
  { param: '3', name: '3-challenge.jpg', quality: 80 },
];

const base = process.env.GAME_URL || 'http://127.0.0.1:8765';

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--hide-scrollbars', '--force-device-scale-factor=1'],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

for (const s of shots) {
  const url = `${base}/index.html?shot=${s.param}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(650);
  const path = resolve(outDir, s.name);
  await page.screenshot({ path, type: 'jpeg', quality: s.quality });
  console.log('wrote', path);
}

await browser.close();
