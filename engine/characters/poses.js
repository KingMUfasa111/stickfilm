// Pose library. Everything is in head-diameter units (H = 1).
// Body space: origin at body centre, y up. Feet are in ground space (origin between feet, y = 0 ground).
// A pose returns arm Béziers (ctrl, end) in body space, feet + knee bend, and body/head offsets.

const TAU = Math.PI * 2;
function base(P) {
  const { rootL, rootR } = P;
  return {
    aL: { c: [rootL[0] - 0.14, rootL[1] - 0.36], e: [rootL[0] - 0.16, rootL[1] - 0.74] },
    aR: { c: [rootR[0] + 0.14, rootR[1] - 0.36], e: [rootR[0] + 0.16, rootR[1] - 0.74] },
    fL: [-0.2, 0], fR: [0.2, 0], kL: [-0.03, 0], kR: [0.03, 0],
    by: 0, bx: 0, tilt: 0, htilt: 0, hx: 0, hy: 0, sq: 1, armsBehind: 0,
  };
}
const mirrorPt = (p) => [-p[0], p[1]];
function mirror(o) {
  const m = { ...o };
  m.aL = { c: mirrorPt(o.aR.c), e: mirrorPt(o.aR.e) }; m.aR = { c: mirrorPt(o.aL.c), e: mirrorPt(o.aL.e) };
  m.fL = mirrorPt(o.fR); m.fR = mirrorPt(o.fL); m.kL = mirrorPt(o.kR); m.kR = mirrorPt(o.kL);
  m.bx = -o.bx; m.tilt = -o.tilt; m.htilt = -o.htilt; m.hx = -o.hx;
  return m;
}
const rel = (r, dx, dy) => [r[0] + dx, r[1] + dy];

// Each pose is defined for the RIGHT side (screen right); opts.side === 'L' mirrors it.
const POSES = {
  stand: (P) => base(P),
  'hand-on-hip': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.42, -0.1), e: rel(P.rootR, 0.0, -0.42) }; return o; },
  'hands-on-hips': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.42, -0.1), e: rel(P.rootR, 0.0, -0.42) }; o.aL = { c: rel(P.rootL, -0.42, -0.1), e: rel(P.rootL, 0.0, -0.42) }; return o; },
  'arms-crossed': (P) => { const o = base(P); o.aL = { c: rel(P.rootL, -0.05, -0.38), e: rel(P.rootL, 0.62, -0.2) }; o.aR = { c: rel(P.rootR, 0.05, -0.3), e: rel(P.rootR, -0.6, -0.1) }; o.sq = 1.01; return o; },
  point: (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.36, 0.08), e: rel(P.rootR, 0.76, 0.18) }; o.tilt = -0.04; o.htilt = -0.05; return o; },
  'point-up': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.3, 0.35), e: rel(P.rootR, 0.32, 0.8) }; o.htilt = 0.06; return o; },
  shrug: (P) => { const o = base(P); o.aL = { c: rel(P.rootL, -0.38, -0.25), e: rel(P.rootL, -0.48, 0.12) }; o.aR = { c: rel(P.rootR, 0.38, -0.25), e: rel(P.rootR, 0.48, 0.12) }; o.sq = 0.97; o.htilt = 0.12; o.hy = -0.03; return o; },
  wave: (P, t) => { const o = base(P); const s = Math.sin(t * TAU * 2.6) * 0.16; o.aR = { c: rel(P.rootR, 0.42, 0.22), e: rel(P.rootR, 0.34 + s, 0.72) }; o.htilt = -0.05; return o; },
  facepalm: (P) => { const o = base(P); const h = P.headC; o.aR = { c: rel(P.rootR, 0.38, 0.05), e: [h[0] + 0.12, h[1] - 0.02] }; o.htilt = 0.18; o.hy = -0.06; o.sq = 0.97; return o; },
  'lean-on-object': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.4, -0.05), e: rel(P.rootR, 0.66, -0.38) }; o.tilt = -0.12; o.bx = 0.06; o.fL = [-0.32, 0]; o.fR = [0.05, 0]; return o; },
  sit: (P) => { const o = base(P); o.by = -(P.legLen - 0.42); o.fL = [-0.26, 0]; o.fR = [0.26, 0]; o.kL = [-0.2, 0.18]; o.kR = [0.2, 0.18]; o.aL = { c: rel(P.rootL, -0.18, -0.3), e: rel(P.rootL, 0.05, -0.58) }; o.aR = { c: rel(P.rootR, 0.18, -0.3), e: rel(P.rootR, -0.05, -0.58) }; return o; },
  'sit-on-edge': (P, t) => { const o = POSES.sit(P); const sw = Math.sin(t * TAU * 0.7) * 0.06; o.by = -(P.legLen - 0.75); o.fL = [-0.18 + sw, 0.05]; o.fR = [0.2 - sw, 0.08]; o.kL = [-0.1, 0.05]; o.kR = [0.1, 0.05]; return o; },
  crawl: (P, t) => { const o = base(P); const ph = Math.sin(t * TAU * 1.6); o.by = -(P.legLen - 0.25); o.tilt = -1.2; o.bx = 0.3; o.fL = [-0.65 + ph * 0.1, 0.02]; o.fR = [-0.45 - ph * 0.1, 0.02]; o.kL = [-0.1, 0.15]; o.kR = [0.05, 0.18]; o.aR = { c: rel(P.rootR, 0.25, -0.3), e: rel(P.rootR, 0.45 + ph * 0.08, -0.7) }; o.aL = { c: rel(P.rootL, 0.4, -0.3), e: rel(P.rootL, 0.7 - ph * 0.08, -0.72) }; o.hx = 0.22; o.hy = -0.2; o.htilt = -0.3; return o; },
  dig: (P, t) => { const o = base(P); const k = (Math.floor(t * 2.4) % 2); o.aR = k ? { c: rel(P.rootR, 0.3, -0.25), e: rel(P.rootR, 0.25, -0.6) } : { c: rel(P.rootR, 0.38, 0.0), e: rel(P.rootR, 0.4, -0.2) }; o.aL = { c: rel(P.rootL, 0.2, -0.3), e: rel(P.rootL, 0.6, -0.45 + k * 0.2) }; o.tilt = k ? -0.15 : 0.05; o.sq = k ? 0.95 : 1.03; return o; },
  'carry-bag': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.22, -0.4), e: rel(P.rootR, 0.24, -0.78) }; o.tilt = 0.06; o.aL = { c: rel(P.rootL, -0.3, -0.25), e: rel(P.rootL, -0.38, -0.55) }; return o; },
  'hold-phone': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.25, -0.38), e: rel(P.rootR, -0.08, -0.05) }; o.htilt = -0.08; o.hy = -0.03; return o; },
  'hold-up': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.3, -0.32), e: rel(P.rootR, 0.12, 0.08) }; return o; }, // hand raised in front (handset / prop)
  'hold-front': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.28, -0.4), e: rel(P.rootR, 0.25, -0.3) }; return o; },
  drink: (P, t) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.3, -0.3), e: [P.headC[0] + 0.18, P.headC[1] - 0.25] }; o.htilt = 0.1; return o; },
  smoke: (P, t) => { // hand to mouth and back
    const o = base(P); const k = (Math.sin(t * TAU * 0.45) + 1) / 2; const up = k > 0.5;
    o.aR = up ? { c: rel(P.rootR, 0.32, -0.25), e: [P.headC[0] + 0.12, P.headC[1] - 0.22] } : { c: rel(P.rootR, 0.3, -0.35), e: rel(P.rootR, 0.18, -0.2) };
    o.aL = { c: rel(P.rootL, -0.05, -0.38), e: rel(P.rootL, 0.5, -0.38) }; o.htilt = up ? 0.08 : -0.02; return o;
  },
  'sleep-float': (P, t) => { const o = base(P); o.tilt = 0.25 + Math.sin(t * 1.3) * 0.05; o.aL = { c: rel(P.rootL, -0.4, 0.05), e: rel(P.rootL, -0.6, 0.2) }; o.aR = { c: rel(P.rootR, 0.4, -0.1), e: rel(P.rootR, 0.55, -0.1) }; o.fL = [-0.35, 0.25]; o.fR = [0.25, 0.1]; return o; },
  sleep: (P, t) => { const o = POSES.sit(P); o.tilt = 0.1; o.htilt = 0.28; o.hx = 0.08; o.hy = -0.08; o.sq = 0.98 + Math.sin(t * TAU * 0.25) * 0.015; return o; },
  'jump-out-of-hole': (P) => { const o = base(P); o.aL = { c: rel(P.rootL, -0.4, 0.2), e: rel(P.rootL, -0.5, 0.65) }; o.aR = { c: rel(P.rootR, 0.4, 0.2), e: rel(P.rootR, 0.5, 0.65) }; o.fL = [-0.3, 0.3]; o.fR = [0.3, 0.3]; o.sq = 1.12; return o; },
  'dive-into-hole': (P, t) => { const o = base(P); const f = Math.sin(t * TAU * 4) * 0.2; o.tilt = Math.PI * 0.9; o.fL = [-0.3 + f, 2.4]; o.fR = [0.3 - f, 2.5]; o.aL = { c: rel(P.rootL, -0.2, 0.3), e: rel(P.rootL, -0.1, 0.7) }; o.aR = { c: rel(P.rootR, 0.2, 0.3), e: rel(P.rootR, 0.1, 0.7) }; return o; },
  'shout-with-fist-up': (P, t) => { const o = base(P); const s = Math.abs(Math.sin(t * TAU * 2.2)) * 0.1; o.aR = { c: rel(P.rootR, 0.38, 0.25), e: rel(P.rootR, 0.25, 0.68 + s) }; o.aL = { c: rel(P.rootL, -0.38, -0.05), e: rel(P.rootL, -0.1, -0.4) }; o.tilt = 0.06; o.htilt = -0.08; o.sq = 1.04; return o; },
  knock: (P, t) => { const o = base(P); const k = Math.floor(t * 7) % 2; o.aR = { c: rel(P.rootR, 0.35, -0.05), e: rel(P.rootR, 0.62 + k * 0.12, 0.12) }; o.aL = { c: rel(P.rootL, -0.38, -0.05), e: rel(P.rootL, -0.1, -0.4) }; o.tilt = -0.08 - k * 0.04; o.sq = 1 - k * 0.03; return o; },
  'peek-from-behind': (P) => { const o = base(P); o.tilt = -0.35; o.bx = 0.25; o.hx = 0.1; o.aR = { c: rel(P.rootR, 0.2, 0.2), e: rel(P.rootR, 0.35, 0.3) }; o.fL = [-0.1, 0]; o.fR = [0.25, 0]; return o; },
  sneak: (P, t) => { // tip-toe with raised claw hands
    const o = base(P); const ph = t * TAU * 1.1; const s = Math.sin(ph);
    o.tilt = -0.12; o.bx = 0.05; o.by = 0.03 + Math.abs(s) * 0.06;
    o.fL = [-0.2 + s * 0.18, Math.max(0, s) * 0.18]; o.fR = [0.2 - s * 0.18, Math.max(0, -s) * 0.18];
    o.kL = [0.12, 0.1]; o.kR = [0.15, 0.1];
    o.aL = { c: rel(P.rootL, -0.2, -0.05), e: rel(P.rootL, 0.15, 0.12) }; o.aR = { c: rel(P.rootR, 0.35, -0.05), e: rel(P.rootR, 0.4, 0.15) };
    return o;
  },
  walk: (P, t, opts) => { // 12-frame bouncy cycle (2.5 cycles/s at 30 fps)
    const o = base(P); const ph = (t * 30 / 12) * TAU; const s = Math.sin(ph);
    o.by = Math.abs(Math.cos(ph)) * 0.04 - 0.02; // 4% H bob
    o.fL = [-0.16 + s * 0.22, Math.max(0, -Math.cos(ph)) * 0.1 * (s > 0 ? 1 : 0.3)];
    o.fR = [0.16 - s * 0.22, Math.max(0, Math.cos(ph)) * 0.1 * (s < 0 ? 1 : 0.3)];
    o.kL = [s * 0.08, 0.05]; o.kR = [-s * 0.08, 0.05];
    o.aL = { c: rel(P.rootL, -0.14 - s * 0.12, -0.36), e: rel(P.rootL, -0.16 - s * 0.28, -0.7) };
    o.aR = { c: rel(P.rootR, 0.14 - s * 0.12, -0.36), e: rel(P.rootR, 0.16 - s * 0.28, -0.7) };
    o.tilt = s * 0.03; return o;
  },
  float: (P, t) => { const o = base(P); const s = Math.sin(t * 1.4), c = Math.cos(t * 1.1); o.aL = { c: rel(P.rootL, -0.35, -0.1 + s * 0.08), e: rel(P.rootL, -0.55, 0.05 + s * 0.12) }; o.aR = { c: rel(P.rootR, 0.35, -0.12 - s * 0.08), e: rel(P.rootR, 0.52, 0.0 - s * 0.12) }; o.fL = [-0.3, 0.12 + c * 0.06]; o.fR = [0.25, 0.04 - c * 0.06]; o.tilt = s * 0.08; return o; },
  'talk-gesture': (P, t) => { const o = base(P); const s = Math.sin(t * TAU * 1.7); o.aR = { c: rel(P.rootR, 0.36, -0.2), e: rel(P.rootR, 0.4 + s * 0.06, -0.05 + s * 0.08) }; return o; },
  laugh: (P, t) => { const o = base(P); const s = Math.abs(Math.sin(t * TAU * 3.5)); o.aL = { c: rel(P.rootL, -0.05, -0.38), e: rel(P.rootL, 0.45, -0.42) }; o.aR = { c: rel(P.rootR, 0.38, -0.1), e: rel(P.rootR, 0.42, 0.2) }; o.htilt = -0.15; o.sq = 0.97 + s * 0.05; o.tilt = 0.05; return o; },
  'hand-on-chest': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.25, -0.35), e: rel(P.rootR, -0.32, -0.12) }; o.sq = 0.96; o.htilt = 0.08; return o; },
  alarmed: (P) => { const o = base(P); o.aL = { c: rel(P.rootL, -0.42, 0.0), e: rel(P.rootL, -0.38, 0.45) }; o.aR = { c: rel(P.rootR, 0.42, 0.0), e: rel(P.rootR, 0.38, 0.45) }; o.sq = 1.1; o.hy = 0.05; return o; },
  'hide-behind-back': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.18, -0.35), e: rel(P.rootR, -0.2, -0.45) }; o.aL = { c: rel(P.rootL, -0.18, -0.35), e: rel(P.rootL, 0.2, -0.45) }; o.armsBehind = 1; o.sq = 0.97; o.htilt = 0.06; return o; },
  'push-flap': (P) => { const o = base(P); o.aR = { c: rel(P.rootR, 0.4, -0.3), e: rel(P.rootR, 0.7, -0.5) }; o.tilt = -0.1; o.bx = 0.04; o.htilt = -0.1; return o; },
  'hands-up': (P) => { const o = base(P); o.aL = { c: rel(P.rootL, -0.45, 0.1), e: rel(P.rootL, -0.35, 0.6) }; o.aR = { c: rel(P.rootR, 0.45, 0.1), e: rel(P.rootR, 0.35, 0.6) }; o.sq = 1.04; return o; },
};

export function poseFor(name, P, t, opts = {}) {
  const fn = POSES[name] || POSES.stand;
  const o = fn(P, t, opts);
  return opts.side === 'L' ? mirror(o) : o;
}
export const poseNames = Object.keys(POSES);

function lp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
export function blendPose(a, b, k) {
  if (!a) return b;
  const o = {};
  for (const key of Object.keys(b)) {
    const va = a[key], vb = b[key];
    if (typeof vb === 'number') o[key] = va + (vb - va) * k;
    else if (Array.isArray(vb)) o[key] = lp(va, vb, k);
    else o[key] = { c: lp(va.c, vb.c, k), e: lp(va.e, vb.e, k) };
  }
  return o;
}
