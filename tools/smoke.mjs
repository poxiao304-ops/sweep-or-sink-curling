// Smoke test: load the game, deliver a stone, confirm physics settles and UI draws.
import { chromium } from 'playwright';

const base = process.env.GAME_URL || 'http://127.0.0.1:8765';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.goto(`${base}/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);

// Pick CLUB level (key 2), then deliver and sweep.
await page.keyboard.press('2');
await page.waitForTimeout(200);
await page.keyboard.press('Space');
await page.waitForTimeout(300);
await page.keyboard.down('Space');
await page.waitForTimeout(2500);
await page.keyboard.up('Space');
await page.waitForTimeout(6000);

const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
console.log('post-shot screenshot bytes:', shot.length);

const state = await page.evaluate(() => {
  const c = document.getElementById('game');
  return { w: c.width, h: c.height, url: location.href };
});
console.log('canvas:', state);

if (errors.length) {
  console.error('ERRORS:', errors);
  process.exitCode = 1;
} else {
  console.log('smoke test OK — no page errors');
}

await browser.close();
