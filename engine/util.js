// Deterministic helpers: seeded PRNG, value noise, easing, colour.
// Nothing in the engine may call Math.random() or Date.now().
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFor(key) { return mulberry32(hashStr(String(key))); }

// 1D smooth value noise in [-1,1], deterministic per seed.
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const h = (n) => { const r = mulberry32((n * 374761393 + seed * 668265263) >>> 0); return r() * 2 - 1; };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}
export function fbm1(x, seed = 0) { return noise1(x, seed) * 0.6 + noise1(x * 2.1, seed + 7) * 0.3 + noise1(x * 4.3, seed + 13) * 0.1; }

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const ease = {
  linear: (t) => t,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: (t) => Math.sin(t * Math.PI / 2),
  inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outExpo: (t) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  inOutExpo: (t) => t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  outBack: (t, s = 1.70158) => { const c3 = s + 1; return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); },
  outBounce: (x) => { const n1 = 7.5625, d1 = 2.75; if (x < 1 / d1) return n1 * x * x; if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75; if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375; return n1 * (x -= 2.625 / d1) * x + 0.984375; },
};

export function col(hex) { return new THREE.Color(hex); }
export function hexToRgb(hex) { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
export function shadeHex(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

// Keyframe lookup: list of {at, ...}; returns [prev, cur, tSinceCur].
export function keyAt(list, t) {
  if (!list || !list.length) return [null, null, 0];
  let cur = null, prev = null;
  for (const k of list) { if (k.at <= t + 1e-6) { prev = cur; cur = k; } else break; }
  if (!cur) return [null, list[0], 0];
  return [prev, cur, t - cur.at];
}
// Piecewise path interpolation for {at, pos} keys with easing between keys.
export function pathAt(keys, t, easeFn = ease.inOutSine) {
  if (!keys || !keys.length) return null;
  if (t <= keys[0].at) return keys[0].pos.slice();
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b.at) {
      const u = clamp((t - a.at) / Math.max(1e-6, b.at - a.at));
      const e = b.ease ? (ease[b.ease] || easeFn) : easeFn;
      return lerp3(a.pos, b.pos, e(u));
    }
  }
  return keys[keys.length - 1].pos.slice();
}
