// Deterministic export: headless Chromium renders every frame via window.__film.renderFrame(i),
// raw RGBA is read back with gl.readPixels and piped straight into ffmpeg (H.264 High, yuv420p, CRF 16, 30 fps).
// Frames are split into contiguous chunks across parallel browsers, then concatenated without re-encoding.
//   node tools/export.mjs <film> [--workers 3] [--from 0] [--to N] [--out out/video.mp4] [--check]
import { chromium } from './browser.mjs';
import { serve } from './serve.mjs';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

const args = process.argv.slice(2); const film = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const WORKERS = +opt('workers', 3), OUT = opt('out', `out/video.mp4`);
const W = 1080, H = 1920;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const tmp = path.join(path.dirname(OUT), '.chunks'); fs.mkdirSync(tmp, { recursive: true });
const { port, close } = await serve(path.resolve('.'));
const URL = `http://127.0.0.1:${port}/preview.html?film=${film}&mode=export`;

async function openPage() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.__error); if (err) throw new Error(err);
  await page.evaluate(([W, H]) => {
    window.__grab = (f) => {
      window.__film.renderFrame(f);
      const gl = window.__film.gl(); const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let s = ''; const CH = 0x8000; for (let i = 0; i < px.length; i += CH) s += String.fromCharCode.apply(null, px.subarray(i, i + CH));
      return btoa(s);
    };
  }, [W, H]);
  return { browser, page };
}
const grab = async (page, f) => Buffer.from(await page.evaluate((f) => window.__grab(f), f), 'base64');

// metadata for the mixer / contact sheet
const meta = await openPage();
const info = await meta.page.evaluate(() => ({ fps: window.__film.fps, frameCount: window.__film.frameCount, duration: window.__film.duration, shots: window.__film.shots(), sfx: window.__film.sfx() }));
fs.writeFileSync(path.join(path.dirname(OUT), 'film_meta.json'), JSON.stringify(info, null, 1));
const from = +opt('from', 0), to = Math.min(+opt('to', info.frameCount), info.frameCount);
console.log(`film ${film}: ${info.frameCount} frames @ ${info.fps} fps (${info.duration.toFixed(2)} s), rendering ${from}..${to - 1} on ${WORKERS} workers`);

if (args.includes('--check')) { // determinism: same frame, different render history → identical pixels
  const f = Math.floor((from + to) / 2);
  const a = crypto.createHash('sha1').update(await grab(meta.page, f)).digest('hex');
  await grab(meta.page, from); await grab(meta.page, to - 1);
  const b = crypto.createHash('sha1').update(await grab(meta.page, f)).digest('hex');
  const other = await openPage();
  const c = crypto.createHash('sha1').update(await grab(other.page, f)).digest('hex');
  await other.browser.close();
  console.log(`determinism frame ${f}: ${a} / ${b} (after other frames) / ${c} (fresh browser) → ${a === b && b === c ? 'IDENTICAL' : 'MISMATCH'}`);
}
await meta.browser.close();

const n = to - from, per = Math.ceil(n / WORKERS);
const t0 = Date.now(); let done = 0;
async function worker(k) {
  const a = from + k * per, b = Math.min(to, a + per); if (a >= b) return null;
  const { browser, page } = await openPage();
  const file = path.join(tmp, `chunk${k}.mp4`);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(info.fps), '-i', '-',
    '-vf', 'vflip', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'medium', '-r', String(info.fps), file], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = a; f < b; f++) {
    const buf = await grab(page, f);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    done++;
    if (done % 30 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${n} frames  ${el.toFixed(0)} s elapsed, ~${(el / done * (n - done) / 60).toFixed(1)} min left`); }
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  await browser.close();
  return file;
}
const files = (await Promise.all(Array.from({ length: WORKERS }, (_, k) => worker(k)))).filter(Boolean);
fs.writeFileSync(path.join(tmp, 'list.txt'), files.map((f) => `file '${path.resolve(f)}'`).join('\n'));
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', OUT]);
console.log(`wrote ${OUT} in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
close();
