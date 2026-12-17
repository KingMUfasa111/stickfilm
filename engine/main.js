// Entry point: loads fonts + film.json, exposes deterministic window.__film for preview and export.
import { createRenderer, W, H } from './renderer.js';
import { Film } from './timeline.js';
import { AudioSync } from './audio.js';
import { mulberry32 } from './util.js';

// Engine code never calls Math.random; seed it anyway so any library use stays deterministic.
Math.random = mulberry32(0x5717c4);

const params = new URLSearchParams(location.search);
const slug = params.get('film') || 'ashtray';
const mode = params.get('mode') || 'preview';

async function loadFonts() {
  for (const [w, f] of [[800, 'poppins-latin-800-normal.woff2'], [700, 'poppins-latin-700-normal.woff2']]) {
    const ff = new FontFace('Poppins', `url(fonts/${f})`, { weight: String(w) });
    document.fonts.add(await ff.load());
  }
  await document.fonts.ready;
}

async function boot() {
  await loadFonts();
  const data = await (await fetch(`films/${slug}/film.json`)).json();
  if (typeof data.timing === 'string') { // words + visemes straight from the TTS timing file
    const tm = await (await fetch(`films/${slug}/${data.timing}`)).json();
    data.words = tm.words; data.visemes = tm.visemes; data.duration = data.duration || tm.duration + (data.tail ?? 0.1);
  }
  const canvas = document.getElementById('c');
  const renderer = createRenderer(canvas);
  const film = new Film(renderer, data); window.__filmObj = film;
  window.__film = {
    fps: film.fps, frameCount: film.frameCount, duration: film.duration,
    renderFrame: (i) => film.renderFrame(i),
    sfx: () => film.sfxEvents(),
    shots: () => film.shots.map((s) => ({ id: s.id, t0: s.t0, t1: s.t1, set: s.set, lighting: s.lighting, transitionIn: s.transitionIn, beat: s.beat })),
    setSSAO: (v) => { film.post.useSSAO = v; },
    gl: () => renderer.getContext(),
  };
  if (mode === 'preview') setupPreview(film, data);
  window.__ready = true;
}

function setupPreview(film, data) {
  const ui = document.getElementById('ui'); ui.style.display = 'flex';
  const scrub = document.getElementById('scrub'), lab = document.getElementById('lab'), play = document.getElementById('play'), ov = document.getElementById('ov'), shotName = document.getElementById('shot');
  scrub.max = film.frameCount - 1;
  const audio = new AudioSync([`films/${slug}/audio/mix.wav`, `films/${slug}/audio/vo.wav`]);
  let frame = 0, playing = false;
  const draw = (f) => { const info = film.renderFrame(f); lab.textContent = `${f} / ${film.frameCount - 1}  (${(f / film.fps).toFixed(2)}s)`; shotName.textContent = info.shot; scrub.value = f; };
  scrub.oninput = () => { frame = +scrub.value; audio.seek(frame / film.fps); draw(frame); };
  play.onclick = () => { playing = !playing; play.textContent = playing ? 'Pause' : 'Play'; if (playing) audio.play(frame / film.fps); else audio.pause(); };
  ov.onchange = () => { shotName.style.display = ov.checked ? 'block' : 'none'; };
  const loop = () => { if (playing) { frame = Math.min(film.frameCount - 1, Math.floor(audio.time() * film.fps)); draw(frame); if (frame >= film.frameCount - 1) { playing = false; audio.pause(); play.textContent = 'Play'; } } requestAnimationFrame(loop); };
  draw(0); loop();
}

boot().catch((e) => { console.error(e); window.__error = String(e && e.stack || e); });
window.__debugScene = () => window.__filmObj;
