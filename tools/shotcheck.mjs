// Render the middle frame of every shot (or given shot ids) and tile them into one sheet for review.
// node tools/shotcheck.mjs <film> <out.png> [shotId,...]
import { chromium } from './browser.mjs';
import { serve } from './serve.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [film, out, only] = process.argv.slice(2);
const tmp = out + '.d'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
const { port, close } = await serve(path.resolve('.'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${port}/preview.html?film=${film}&mode=export`);
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
const err = await page.evaluate(() => window.__error); if (err) { console.log(err); process.exit(1); }
const shots = await page.evaluate(() => window.__film.shots());
const fps = await page.evaluate(() => window.__film.fps);
const sel = shots.filter((s) => !only || only.split(',').includes(s.id));
let k = 0;
for (const s of sel) {
  const f = Math.round(((s.t0 + s.t1) / 2) * fps);
  await page.evaluate((f) => window.__film.renderFrame(f), f);
  const p = `${tmp}/${String(k++).padStart(3, '0')}.png`;
  await page.locator('#c').screenshot({ path: p });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', p, '-vf', `scale=360:640,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='${s.id} ${s.t0.toFixed(2)}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6`, p + '.s.png']);
  console.log(s.id, f, (s.t1 - s.t0).toFixed(2));
}
const cols = Math.min(6, sel.length);
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-pattern_type', 'glob', '-i', `${tmp}/*.s.png`, '-vf', `tile=${cols}x${Math.ceil(sel.length / cols)}:color=black`, out]);
await browser.close(); close();
