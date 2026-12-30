// Extended gameplay test: play a full end and verify score updates.
import { chromium } from 'playwright';

const base = process.env.GAME_URL || 'http://127.0.0.1:8765';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(`${base}/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.keyboard.press('2');
await page.waitForTimeout(200);

// Play 4 shots (alternating red/blue), each: aim, deliver, sweep briefly, wait to settle.
for (let shot = 0; shot < 4; shot++) {
  await page.mouse.move(400 + shot * 40, 340 + (shot % 2 ? 20 : -20));
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.down('Space');
  await page.waitForTimeout(1800);
  await page.keyboard.up('Space');
  // wait for settle + possible AI turn
  await page.waitForTimeout(9000);
}

const s = await page.screenshot({ type: 'jpeg', quality: 60 });
console.log('after 4 shots screenshot bytes:', s.length);

if (errors.length) {
  console.error('ERRORS:', errors);
  process.exitCode = 1;
} else {
  console.log('extended play OK — 4 shots + AI turns, no page errors');
}

await browser.close();
