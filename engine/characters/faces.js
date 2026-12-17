// Face expression system: brows + eyes + mouth + extras drawn into a crisp canvas
// texture that covers the head. Expressions are instant swaps (cached per combination).
import * as THREE from 'three';

const INK = '#231a17';
const cache = new Map();
const S = 1024; // texture size

// Named faces = eyes + brows combos (mouth is chosen separately).
export const FACES = {
  neutral: { eyes: 'dot', brows: 'flat' },
  smug: { eyes: 'smug', brows: 'one-up' },
  happy: { eyes: 'happy', brows: 'raised' },
  shock: { eyes: 'wide', brows: 'raised' },
  angry: { eyes: 'dot', brows: 'angry' },
  worried: { eyes: 'dot', brows: 'worried' },
  suspicious: { eyes: 'side', brows: 'one-up' },
  sleep: { eyes: 'sleep', brows: 'flat' },
  squint: { eyes: 'squint', brows: 'angry' },
  relieved: { eyes: 'sleep', brows: 'worried' },
  sly: { eyes: 'smug', brows: 'angry' },
  blank: { eyes: 'dot', brows: 'none' },
  panic: { eyes: 'wide', brows: 'worried' },
  back: { eyes: 'none', brows: 'none' }, // back of the head (seen from behind)
};

function line(ctx, pts, w) {
  ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
}
function quad(ctx, a, c, b, w) {
  ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...c, ...b); ctx.stroke();
}

// Coordinates: canvas spans the head's bounding box; (0,0) = head centre, unit = head width.
export function faceTexture(spec) {
  const key = JSON.stringify(spec);
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.translate(S / 2, S / 2); ctx.scale(S, -S); // y up, unit = head width
  ctx.scale(1, -1); ctx.scale(1, -1); // keep (canvas y down handled below)
  ctx.setTransform(S, 0, 0, S, S / 2, S / 2); // unit = head width, y DOWN in this space
  const f = FACES[spec.face] || FACES.neutral;
  const eyes = spec.eyes || f.eyes, brows = spec.brows || f.brows, mouth = spec.mouth || 'line';
  const lx = (spec.look || 0) * 0.07, ly = (spec.lookY || 0) * 0.04; // features shift for 3/4 look
  const ex = 0.145, ey = -0.02 + ly; // eye centres at (±ex, ey)
  const W = 0.026; // ink width for features
  const extras = new Set(spec.extras || []);

  // --- extras behind features
  if (extras.has('blush')) { ctx.fillStyle = 'rgba(239,120,140,0.45)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(lx + s * 0.24, ey + 0.13, 0.07, 0.035, 0, 0, 7); ctx.fill(); } }
  if (extras.has('stubble')) { ctx.fillStyle = 'rgba(35,26,23,0.35)'; for (let i = 0; i < 70; i++) { const a = (i * 2.399) % 6.283, r = 0.18 + (i % 7) * 0.012; const x = lx + Math.cos(a) * r * 1.2, y = 0.2 + Math.abs(Math.sin(a)) * 0.13; if (y > 0.12) { ctx.beginPath(); ctx.arc(x, y, 0.006, 0, 7); ctx.fill(); } } }

  // --- eyes
  for (const s of [-1, 1]) {
    const x = lx + s * ex, y = ey;
    switch (eyes) {
      case 'dot': ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, y, 0.036, 0.05, 0, 0, 7); ctx.fill(); break;
      case 'smug': ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x, y + 0.012, 0.038, 0.036, 0, 0, Math.PI); ctx.fill(); line(ctx, [[x - 0.07, y + 0.0], [x + 0.07, y + 0.0]], W * 1.1); break;
      case 'wide':
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 0.085, 0, 7); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = W * 0.9; ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + lx * 0.5, y, 0.028, 0, 7); ctx.fill(); break;
      case 'happy': quad(ctx, [x - 0.06, y + 0.02], [x, y - 0.07], [x + 0.06, y + 0.02], W * 1.1); break;
      case 'sleep': quad(ctx, [x - 0.06, y - 0.005], [x, y + 0.05], [x + 0.06, y - 0.005], W); break;
      case 'squint': line(ctx, s < 0 ? [[x - 0.05, y - 0.04], [x + 0.04, y], [x - 0.05, y + 0.04]] : [[x + 0.05, y - 0.04], [x - 0.04, y], [x + 0.05, y + 0.04]], W); break;
      case 'side': ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x + 0.035 * (spec.look >= 0 ? 1 : -1), y + 0.01, 0.034, 0.036, 0, 0, 7); ctx.fill(); line(ctx, [[x - 0.07, y - 0.02], [x + 0.07, y - 0.02]], W); break;
    }
  }
  // --- brows
  for (const s of [-1, 1]) {
    const x = lx + s * ex, y = ey - 0.12;
    const BW = W * 1.25;
    switch (brows) {
      case 'flat': line(ctx, [[x - 0.06, y], [x + 0.06, y]], BW); break;
      case 'raised': quad(ctx, [x - 0.065, y - 0.01], [x, y - 0.06], [x + 0.065, y - 0.01], BW); break;
      case 'angry': line(ctx, [[x - s * 0.07, y - 0.035], [x + s * 0.06, y + 0.03]], BW * 1.15); break;
      case 'worried': line(ctx, [[x - s * 0.06, y + 0.02], [x + s * 0.07, y - 0.04]], BW); break;
      case 'one-up': line(ctx, s > 0 ? [[x - 0.06, y - 0.05], [x + 0.06, y - 0.065]] : [[x - 0.06, y + 0.01], [x + 0.06, y + 0.01]], BW); break;
      case 'none': break;
    }
  }
  // --- mouth
  const mx = lx * 1.1, my = 0.2 + ly * 0.6;
  const fillMouth = (path, tongue = true) => {
    ctx.fillStyle = '#4a1c1c'; path(); ctx.fill();
    if (tongue) { ctx.save(); path(); ctx.clip(); ctx.fillStyle = '#e0505a'; ctx.beginPath(); ctx.ellipse(mx, my + 0.08, 0.07, 0.045, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = INK; ctx.lineWidth = W; path(); ctx.stroke();
  };
  switch (mouth) {
    case 'line': line(ctx, [[mx - 0.06, my], [mx + 0.06, my]], W); break;
    case 'smile': quad(ctx, [mx - 0.08, my - 0.01], [mx, my + 0.06], [mx + 0.08, my - 0.01], W); break;
    case 'smirk': quad(ctx, [mx - 0.07, my + 0.012], [mx + 0.02, my + 0.03], [mx + 0.08, my - 0.04], W); break;
    case 'frown': quad(ctx, [mx - 0.07, my + 0.03], [mx, my - 0.03], [mx + 0.07, my + 0.03], W); break;
    case 'o': ctx.fillStyle = '#4a1c1c'; ctx.beginPath(); ctx.ellipse(mx, my + 0.01, 0.035, 0.045, 0, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = W * 0.9; ctx.stroke(); break;
    case 'open-shout': fillMouth(() => { ctx.beginPath(); ctx.moveTo(mx - 0.11, my - 0.04); ctx.quadraticCurveTo(mx, my - 0.06, mx + 0.11, my - 0.04); ctx.quadraticCurveTo(mx + 0.1, my + 0.16, mx, my + 0.16); ctx.quadraticCurveTo(mx - 0.1, my + 0.16, mx - 0.11, my - 0.04); ctx.closePath(); }); break;
    case 'open': case 'talk-a': fillMouth(() => { ctx.beginPath(); ctx.moveTo(mx - 0.08, my - 0.02); ctx.quadraticCurveTo(mx, my - 0.03, mx + 0.08, my - 0.02); ctx.quadraticCurveTo(mx, my + 0.12, mx - 0.08, my - 0.02); ctx.closePath(); }); break;
    case 'talk-e': fillMouth(() => { ctx.beginPath(); ctx.ellipse(mx, my + 0.01, 0.075, 0.035, 0, 0, 7); }, false); break;
    case 'talk-o': fillMouth(() => { ctx.beginPath(); ctx.ellipse(mx, my + 0.02, 0.045, 0.06, 0, 0, 7); }); break;
    case 'talk-closed': line(ctx, [[mx - 0.05, my + 0.01], [mx + 0.05, my + 0.01]], W); break;
    case 'grin-teeth': case 'grimace': {
      const down = mouth === 'grimace';
      ctx.save();
      ctx.beginPath();
      if (down) { ctx.moveTo(mx - 0.12, my + 0.05); ctx.lineTo(mx - 0.09, my - 0.03); ctx.lineTo(mx + 0.09, my - 0.03); ctx.lineTo(mx + 0.12, my + 0.05); ctx.lineTo(mx + 0.09, my + 0.07); ctx.lineTo(mx - 0.09, my + 0.07); }
      else { ctx.moveTo(mx - 0.12, my - 0.03); ctx.lineTo(mx + 0.12, my - 0.03); ctx.quadraticCurveTo(mx + 0.1, my + 0.1, mx, my + 0.1); ctx.quadraticCurveTo(mx - 0.1, my + 0.1, mx - 0.12, my - 0.03); }
      ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip();
      ctx.strokeStyle = INK; ctx.lineWidth = W * 0.6;
      for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(mx + i * 0.028, my - 0.05); ctx.lineTo(mx + i * 0.028, my + 0.12); ctx.stroke(); }
      if (down) { ctx.beginPath(); ctx.moveTo(mx - 0.13, my + 0.02); ctx.lineTo(mx + 0.13, my + 0.02); ctx.stroke(); }
      ctx.restore();
      ctx.beginPath();
      if (down) { ctx.moveTo(mx - 0.12, my + 0.05); ctx.lineTo(mx - 0.09, my - 0.03); ctx.lineTo(mx + 0.09, my - 0.03); ctx.lineTo(mx + 0.12, my + 0.05); ctx.lineTo(mx + 0.09, my + 0.07); ctx.lineTo(mx - 0.09, my + 0.07); }
      else { ctx.moveTo(mx - 0.12, my - 0.03); ctx.lineTo(mx + 0.12, my - 0.03); ctx.quadraticCurveTo(mx + 0.1, my + 0.1, mx, my + 0.1); ctx.quadraticCurveTo(mx - 0.1, my + 0.1, mx - 0.12, my - 0.03); }
      ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
      break;
    }
  }
  // --- extras on top
  if (extras.has('mustache')) {
    ctx.fillStyle = spec.mustacheColor || '#6a5a52';
    ctx.beginPath(); ctx.moveTo(mx, my - 0.06);
    ctx.quadraticCurveTo(mx + 0.09, my - 0.1, mx + 0.15, my - 0.02); ctx.quadraticCurveTo(mx + 0.08, my - 0.03, mx, my - 0.025);
    ctx.quadraticCurveTo(mx - 0.08, my - 0.03, mx - 0.15, my - 0.02); ctx.quadraticCurveTo(mx - 0.09, my - 0.1, mx, my - 0.06);
    ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = W * 0.8; ctx.stroke();
  }
  if (extras.has('sunglasses')) {
    for (const s of [-1, 1]) {
      const x = lx + s * ex, y = ey;
      const g = ctx.createLinearGradient(0, y - 0.06, 0, y + 0.06);
      g.addColorStop(0, '#ffb15c'); g.addColorStop(0.45, '#f06a3c'); g.addColorStop(0.55, '#4a62c8'); g.addColorStop(1, '#1d2560');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - 0.085, y - 0.055, 0.17, 0.11, 0.03); ctx.fill();
      ctx.strokeStyle = '#151010'; ctx.lineWidth = W; ctx.stroke();
      line(ctx, [[x - 0.05, y + 0.03], [x - 0.01, y - 0.03]], W * 0.4);
    }
    line(ctx, [[lx - ex + 0.085, ey - 0.02], [lx + ex - 0.085, ey - 0.02]], W);
  }
  if (extras.has('stress-lines')) { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) line(ctx, [[s * (0.36 + k * 0.012), -0.3 + k * 0.06], [s * (0.43 + k * 0.012), -0.33 + k * 0.06]], W * 0.7); }
  if (extras.has('sweat-drop')) {
    const t = spec.sweatT || 0; const x = lx + 0.29, y = -0.16 + t * 0.12;
    ctx.fillStyle = '#9fd6ff'; ctx.beginPath(); ctx.moveTo(x, y - 0.075); ctx.quadraticCurveTo(x + 0.05, y, x, y + 0.04); ctx.quadraticCurveTo(x - 0.05, y, x, y - 0.075); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = W * 0.7; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x - 0.012, y + 0.005, 0.01, 0, 7); ctx.fill();
  }
  if (extras.has('cigarette')) { // held in mouth
    ctx.save(); ctx.translate(mx + 0.05, my + 0.0); ctx.rotate(-0.25);
    ctx.fillStyle = '#f4efe6'; ctx.fillRect(0, -0.012, 0.16, 0.024); ctx.fillStyle = '#d98b3a'; ctx.fillRect(0, -0.012, 0.035, 0.024);
    ctx.fillStyle = '#ff7a2a'; ctx.fillRect(0.15, -0.012, 0.018, 0.024);
    ctx.strokeStyle = INK; ctx.lineWidth = W * 0.5; ctx.strokeRect(0, -0.012, 0.168, 0.024); ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  cache.set(key, tex);
  return tex;
}
