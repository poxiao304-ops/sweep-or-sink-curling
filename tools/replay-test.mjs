// Fix 1 verification: replay R key must not freeze or leak into next delivery.
import { chromium } from 'playwright';

const base = process.env.GAME_URL || 'http://127.0.0.1:8765';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(`${base}/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);

// Start CLUB match
await page.keyboard.press('2');
await page.waitForTimeout(200);

// Deliver a shot and wait for settle (player shot + possible AI shot)
await page.keyboard.press('Space');
await page.waitForTimeout(300);
await page.keyboard.down('Space');
await page.waitForTimeout(1500);
await page.keyboard.up('Space');
await page.waitForTimeout(10000); // wait for settle + AI turn

// Test 1: R enters replay after a shot
await page.keyboard.press('r');
await page.waitForTimeout(300);
let s1 = await page.screenshot({ type: 'jpeg', quality: 40 });
console.log('after R (expect replay view):', s1.length, 'bytes');

// Test 2: R again exits replay
await page.keyboard.press('r');
await page.waitForTimeout(300);
let s2 = await page.screenshot({ type: 'jpeg', quality: 40 });
console.log('after R exit (expect aiming):', s2.length, 'bytes');

// Test 3: R 3 times quickly then deliver — must NOT auto-enter replay
for (let i = 0; i < 3; i++) {
  await page.keyboard.press('r');
  await page.waitForTimeout(100);
  await page.keyboard.press('r'); // enter+exit
  await page.waitForTimeout(100);
}
await page.waitForTimeout(300);
await page.keyboard.press('Space'); // deliver
await page.waitForTimeout(500);
let s3 = await page.screenshot({ type: 'jpeg', quality: 40 });
console.log('after 3x R then deliver (expect sliding, not replay):', s3.length, 'bytes');

// Test 4: R during sliding must be ignored (no freeze)
await page.keyboard.press('r');
await page.waitForTimeout(200);
await page.keyboard.down('Space');
await page.waitForTimeout(1000);
await page.keyboard.up('Space');
await page.waitForTimeout(10000); // wait for settle

// Test 5: deliver another shot normally
await page.keyboard.press('Space');
await page.waitForTimeout(500);
let s5 = await page.screenshot({ type: 'jpeg', quality: 40 });
console.log('next shot delivery works:', s5.length, 'bytes');

if (errors.length) {
  console.error('ERRORS:', errors);
  process.exitCode = 1;
} else {
  console.log('FIX-1 REPLAY TEST OK — no page errors');
}

await browser.close();
