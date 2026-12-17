// Render selected frames of a film to PNG for checking: node tools/still.mjs <film> <out-dir> <frame,frame,...>
import { chromium } from './browser.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { serve } from './serve.mjs';
const [film, outDir, framesArg] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const { port, close } = await serve(path.resolve('.'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/preview.html?film=${film}&mode=export`);
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
const err = await page.evaluate(() => window.__error); if (err) { console.log(err); process.exit(1); }
const frames = framesArg.split(',').map(Number);
for (const f of frames) {
  const t0 = Date.now();
  const info = await page.evaluate((f) => window.__film.renderFrame(f), f);
  const t1 = Date.now();
  await page.locator('#c').screenshot({ path: `${outDir}/f${String(f).padStart(4, '0')}.png` });
  console.log(`frame ${f} shot=${info.shot} render ${t1 - t0}ms shot ${Date.now() - t1}ms`);
}
await browser.close(); close();
