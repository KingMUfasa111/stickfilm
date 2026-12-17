// Runtime-painted textures: base fill + brush mottling + pattern + grime + ink accents.
// Every texture is generated in code from a seeded PRNG, so the set is 1 of 1 and deterministic.
import * as THREE from 'three';
import { rngFor, clamp } from '../util.js';

const cache = new Map();
export const INK = '#231a17';

function jitterColor(hex, r, amt = 0.06) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  hsl.h = (hsl.h + (r() - 0.5) * amt * 0.4 + 1) % 1;
  hsl.s = clamp(hsl.s + (r() - 0.5) * amt);
  hsl.l = clamp(hsl.l + (r() - 0.5) * amt * 1.6);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}
function rgba(c, a) { return `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${a})`; }

export function brush(ctx, W, H, base, r, count = 900, amt = 0.07, size = [0.02, 0.09]) {
  for (let i = 0; i < count; i++) {
    const c = jitterColor(base, r, amt);
    ctx.fillStyle = rgba(c, 0.02 + r() * 0.06);
    const x = r() * W, y = r() * H, rw = (size[0] + r() * (size[1] - size[0])) * W, rh = rw * (0.25 + r() * 0.5);
    ctx.beginPath(); ctx.ellipse(x, y, rw, rh, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
}
export function grime(ctx, W, H, r, amount = 0.5, bottomBias = true) {
  const n = (300 * amount) | 0;
  for (let i = 0; i < n; i++) {
    const edge = r();
    let x, y;
    if (edge < 0.5 && bottomBias) { x = r() * W; y = H - Math.pow(r(), 2.2) * H * 0.35; }
    else if (edge < 0.75) { x = Math.pow(r(), 2.5) * W * 0.2 * (r() < 0.5 ? 1 : -1); x = x < 0 ? W + x : x; y = r() * H; }
    else { x = r() * W; y = Math.pow(r(), 3) * H * 0.15; }
    ctx.fillStyle = `rgba(30,20,25,${0.015 + r() * 0.035})`;
    const rw = (0.02 + r() * 0.07) * W;
    ctx.beginPath(); ctx.ellipse(x, y, rw, rw * (0.3 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2); ctx.fill();
  }
}
export function inkLine(ctx, pts, r, width = 2, alpha = 0.6, wobble = 1.5) {
  ctx.strokeStyle = `rgba(35,26,23,${alpha})`; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { const x = p[0] + (r() - 0.5) * wobble, y = p[1] + (r() - 0.5) * wobble; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke();
}
export function crack(ctx, x, y, len, r, w = 2) {
  const pts = [[x, y]]; let a = r() * Math.PI * 2;
  for (let i = 0; i < 8; i++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * len / 8; y += Math.sin(a) * len / 8; pts.push([x, y]); }
  inkLine(ctx, pts, r, w, 0.55, 1);
  if (r() < 0.6) { const k = 2 + ((r() * 4) | 0); crack(ctx, pts[k][0], pts[k][1], len * 0.45, r, w * 0.7); }
}

const painters = {
  plain(ctx, W, H, o, r) {
    ctx.fillStyle = o.color; ctx.fillRect(0, 0, W, H);
    brush(ctx, W, H, o.color, r, o.dabs ?? 900, o.var ?? 0.07);
    if (o.grime !== 0) grime(ctx, W, H, r, o.grime ?? 0.4);
  },
  panel(ctx, W, H, o, r) { // metal / plastic wall panels with seams and rivets
    painters.plain(ctx, W, H, { ...o, grime: 0.25 }, r);
    const nx = o.nx ?? 2, ny = o.ny ?? 2;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      const x = i * W / nx, y = j * H / ny;
      if (i < nx) inkLine(ctx, [[x + 3, y], [x + W / nx - 3, y]], r, 3, 0.35, 1.2);
      if (j < ny) inkLine(ctx, [[x, y + 3], [x, y + H / ny - 3]], r, 3, 0.35, 1.2);
    }
    if (o.rivets) {
      ctx.fillStyle = 'rgba(35,26,23,0.35)';
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const [u, v] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) {
        ctx.beginPath(); ctx.arc((i + u) * W / nx, (j + v) * H / ny, W * 0.006, 0, 7); ctx.fill();
      }
    }
  },
  checker(ctx, W, H, o, r) {
    const n = o.n ?? 8;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = (i + j) % 2 ? o.a : o.b; ctx.fillStyle = c; ctx.fillRect(i * W / n, j * H / n, W / n, H / n);
    }
    brush(ctx, W, H, '#888888', r, 700, 0.05);
    for (let i = 0; i <= n; i++) { inkLine(ctx, [[0, i * H / n], [W, i * H / n]], r, 1.5, 0.15); inkLine(ctx, [[i * W / n, 0], [i * W / n, H]], r, 1.5, 0.15); }
  },
  carpet(ctx, W, H, o, r) {
    painters.plain(ctx, W, H, { color: o.color, dabs: 1400, var: 0.1, grime: 0.3 }, r);
    // small repeating motif (diamond pattern), painterly
    const n = o.n ?? 10; ctx.globalAlpha = 0.35;
    for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) {
      const x = (i + (j % 2) * 0.5) * W / n, y = j * H / (n * 2);
      ctx.fillStyle = o.accent; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 2500; i++) { ctx.fillStyle = `rgba(0,0,0,${r() * 0.06})`; ctx.fillRect(r() * W, r() * H, 2, 2); }
  },
  fabric(ctx, W, H, o, r) { // seat fabric: base + subtle stripes / speckle
    painters.plain(ctx, W, H, { color: o.color, dabs: 900, var: 0.08, grime: 0.25 }, r);
    ctx.globalAlpha = 0.18; ctx.fillStyle = o.accent;
    const n = o.stripes ?? 0;
    for (let i = 0; i < n; i++) ctx.fillRect((i + 0.35) * W / n, 0, W / n * 0.18, H);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3000; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.05})`; ctx.fillRect(r() * W, r() * H, 1.5, 1.5); }
  },
  tiles(ctx, W, H, o, r) {
    painters.plain(ctx, W, H, { color: o.color, grime: 0.3 }, r);
    const nx = o.nx ?? 4, ny = o.ny ?? 4;
    for (let i = 0; i <= ny; i++) inkLine(ctx, [[0, i * H / ny], [W, i * H / ny]], r, 3, 0.18, 2);
    for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const x = (i + (o.stagger && j % 2 ? 0.5 : 0)) * W / nx; inkLine(ctx, [[x, j * H / ny], [x, (j + 1) * H / ny]], r, 3, 0.18, 2); }
  },
  wood(ctx, W, H, o, r) {
    painters.plain(ctx, W, H, { color: o.color, grime: 0.2 }, r);
    for (let i = 0; i < 40; i++) { const y = r() * H; inkLine(ctx, Array.from({ length: 12 }, (_, k) => [k * W / 11, y + Math.sin(k + i) * 4]), r, 1.2, 0.12, 2); }
  },
  sky(ctx, W, H, o, r) { // vertical gradient sky with painted cloud wisps
    const g = ctx.createLinearGradient(0, 0, 0, H);
    o.stops.forEach(([p, c]) => g.addColorStop(p, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    brush(ctx, W, H, o.stops[1][1], r, 400, 0.05, [0.05, 0.2]);
    if (o.stars) for (let i = 0; i < o.stars; i++) { const a = r(); ctx.fillStyle = `rgba(255,255,255,${0.3 + a * 0.7})`; const s = a > 0.97 ? 2.5 : 1.2; ctx.fillRect(r() * W, r() * H * 0.7, s, s); }
    if (o.clouds) for (let i = 0; i < o.clouds; i++) {
      const y = H * (0.45 + r() * 0.5), x = r() * W, w = W * (0.1 + r() * 0.3);
      for (let k = 0; k < 14; k++) { ctx.fillStyle = `rgba(${o.cloudRGB || '255,255,255'},${0.05 + r() * 0.08})`; ctx.beginPath(); ctx.ellipse(x + (r() - 0.5) * w, y + (r() - 0.5) * w * 0.15, w * (0.2 + r() * 0.3), w * 0.06, 0, 0, 7); ctx.fill(); }
    }
  },
  cloudPuff(ctx, W, H, o, r) { // soft painted cloud ball texture (for sprites)
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * W * 0.28;
      const x = W / 2 + Math.cos(a) * d, y = H / 2 + Math.sin(a) * d * 0.7, rad = W * (0.1 + r() * 0.14);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const shade = y > H / 2 ? o.shadow : o.light;
      g.addColorStop(0, `rgba(${shade},0.22)`); g.addColorStop(1, `rgba(${shade},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  },
  ocean(ctx, W, H, o, r) {
    painters.plain(ctx, W, H, { color: o.color, dabs: 1500, var: 0.12, grime: 0 }, r);
    for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.12})`; const x = r() * W, y = r() * H; ctx.fillRect(x, y, 4 + r() * 14, 1.5); }
  },
  soil(ctx, W, H, o, r) { // cross-section strata with pebbles and ink contours
    const bands = o.bands; let y = 0;
    bands.forEach(([c, h], bi) => {
      const y0 = y, y1 = y + h * H; ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(0, y0);
      for (let x = 0; x <= W; x += W / 16) ctx.lineTo(x, y1 + Math.sin(x * 0.01 + bi) * 6);
      ctx.lineTo(W, y0); ctx.fill();
      brush(ctx, W, H, c, r, 120, 0.08);
      inkLine(ctx, Array.from({ length: 17 }, (_, k) => [k * W / 16, y1 + Math.sin(k * W / 16 * 0.01 + bi) * 6]), r, 3, 0.7, 2);
      y = y1;
    });
  },
};

export function paintedTexture(kind, opts = {}, size = 1024) {
  const key = kind + JSON.stringify(opts) + size;
  if (cache.has(key)) return cache.get(key);
  const W = opts.w || size, H = opts.h || size;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const r = rngFor(key);
  painters[kind](ctx, W, H, opts, r);
  if (opts.cracks) for (let i = 0; i < opts.cracks; i++) crack(ctx, r() * W, r() * H, W * (0.08 + r() * 0.15), r);
  if (opts.draw) opts.draw(ctx, W, H, r);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

const matCache = new Map();
// Painted MeshStandardMaterial. repeat: [u,v]; bump uses the same painted map for subtle relief.
export function painted(kind, opts = {}, mat = {}) {
  const key = kind + JSON.stringify(opts) + JSON.stringify(mat);
  if (matCache.has(key)) return matCache.get(key);
  const size = opts.size || 1024;
  const base = paintedTexture(kind, opts, size);
  const map = base.clone(); map.needsUpdate = true;
  if (mat.repeat) map.repeat.set(mat.repeat[0], mat.repeat[1]);
  const m = new THREE.MeshStandardMaterial({
    map, roughness: mat.roughness ?? 0.75, metalness: mat.metalness ?? 0.05,
    bumpMap: mat.bump === false ? null : map, bumpScale: mat.bumpScale ?? 0.6,
    emissive: mat.emissive ? new THREE.Color(mat.emissive) : new THREE.Color(0),
    emissiveIntensity: mat.emissiveIntensity ?? 1, emissiveMap: mat.emissive ? map : null,
    transparent: !!mat.transparent, opacity: mat.opacity ?? 1, side: mat.side ?? THREE.FrontSide,
  });
  matCache.set(key, m);
  return m;
}
// Plain painted colour (small props): shared 256px mottled texture tinted by colour.
export function paint(color, mat = {}) {
  return painted('plain', { color, size: 256, dabs: 260, grime: mat.grime ?? 0.25 }, mat);
}
// Canvas sign / screen texture helper. draw(ctx,W,H) paints it.
export function canvasTex(key, W, H, draw) {
  const k = 'cv:' + key;
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  draw(cv.getContext('2d'), W, H, rngFor(k));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = cv;
  cache.set(k, t); return t;
}

// ---------- Selective inverted-hull ink outline (hero props only) ----------
export const outlineRegistry = new Set();
export function inkOutline(mesh, thickness = 0.012, opacity = 0.85) {
  const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, transparent: opacity < 1, opacity });
  mat.userData.thick = { value: thickness };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uThick = mat.userData.thick;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThick;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uThick;');
  };
  const o = new THREE.Mesh(mesh.geometry, mat);
  o.userData.isOutline = true; o.userData.baseThick = thickness;
  o.castShadow = false; o.receiveShadow = false; o.renderOrder = -1;
  mesh.add(o);
  outlineRegistry.add(o);
  return o;
}
// Ink "boil": outlines jitter about ±1 px every 3 frames (house touch).
export function boilOutlines(frame) {
  const step = Math.floor(frame / 3);
  for (const o of outlineRegistry) {
    const h = Math.sin(step * 12.9898 + o.id * 78.233) * 43758.5453;
    const j = (h - Math.floor(h)) * 2 - 1;
    o.material.userData.thick.value = o.userData.baseThick * (1 + 0.22 * j);
  }
}
