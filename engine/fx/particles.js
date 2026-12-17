// Procedural, seeded particle FX. Every particle's state is a pure function of time.
import * as THREE from 'three';
import { mulberry32, hashStr, ease, clamp, pathAt } from '../util.js';
import { canvasTex, inkOutline } from '../materials/painted.js';

const tex = {
  soft: () => canvasTex('fx:soft', 128, 128, (c, W, H) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }),
  star4: () => canvasTex('fx:star4', 128, 128, (c) => { c.translate(64, 64); const g = c.createRadialGradient(0, 0, 0, 0, 0, 22); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -4); c.lineTo(62, 0); c.lineTo(0, 4); c.fill(); } }),
  puff: () => canvasTex('fx:puff', 256, 256, (c, W, H, r) => { // cartoon smoke puff with ink edge
    const blobs = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.28 + r(); return [128 + Math.cos(a) * 46, 128 + Math.sin(a) * 40, 44 + r() * 18]; }); blobs.push([128, 128, 62]);
    c.fillStyle = '#231a17'; for (const [x, y, rr] of blobs) { c.beginPath(); c.arc(x, y, rr + 6, 0, 7); c.fill(); }
    for (const [x, y, rr] of blobs) { const g = c.createRadialGradient(x - 10, y - 14, 4, x, y, rr); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9ced8'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); }
  }),
  wisp: () => canvasTex('fx:wisp', 128, 256, (c, W, H) => { c.strokeStyle = 'rgba(235,238,245,0.9)'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 250); c.bezierCurveTo(10, 190, 118, 140, 64, 90); c.bezierCurveTo(20, 50, 90, 30, 70, 6); c.stroke(); }),
  flame: () => canvasTex('fx:flame', 128, 192, (c) => { const g = c.createRadialGradient(64, 140, 4, 64, 120, 90); g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.35, 'rgba(255,190,60,0.95)'); g.addColorStop(0.7, 'rgba(255,90,20,0.6)'); g.addColorStop(1, 'rgba(200,30,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(64, 4); c.bezierCurveTo(120, 90, 120, 180, 64, 188); c.bezierCurveTo(8, 180, 8, 90, 64, 4); c.fill(); }),
  leaf: () => canvasTex('fx:leaf', 64, 64, (c) => { c.fillStyle = '#d9822b'; c.beginPath(); c.ellipse(32, 32, 26, 12, 0.6, 0, 7); c.fill(); c.strokeStyle = '#231a17'; c.lineWidth = 3; c.stroke(); }),
  bill: () => canvasTex('fx:bill', 128, 64, (c) => { c.fillStyle = '#8fc98a'; c.fillRect(2, 2, 124, 60); c.strokeStyle = '#231a17'; c.lineWidth = 4; c.strokeRect(2, 2, 124, 60); c.fillStyle = '#4c8a4a'; c.beginPath(); c.arc(64, 32, 16, 0, 7); c.fill(); }),
  paper: () => canvasTex('fx:paper', 256, 256, (c, W, H, r) => { c.fillStyle = '#f2ede1'; c.beginPath(); const n = 11; for (let i = 0; i < n; i++) { const a = i / n * 6.283, rr = 90 + r() * 30; c.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } c.closePath(); c.fill(); c.strokeStyle = '#231a17'; c.lineWidth = 7; c.stroke(); c.strokeStyle = 'rgba(35,26,23,0.35)'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(128 + (r() - 0.5) * 120, 128 + (r() - 0.5) * 120); c.lineTo(128 + (r() - 0.5) * 120, 128 + (r() - 0.5) * 120); c.stroke(); } }),
};

function sprite(t, color = '#ffffff', additive = false, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: tex[t](), color: new THREE.Color(color), transparent: true, depthWrite: false, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m); s.castShadow = false; return s;
}

class FX { constructor(spec) { this.spec = spec; this.obj = new THREE.Group(); this.seed = hashStr(JSON.stringify(spec)); } update() {} }

// floating dust motes in a box (catch the light in god-ray shafts)
class Dust extends FX {
  constructor(s) {
    super(s); const r = mulberry32(this.seed); const n = s.count || 80; const b = s.box || [[-1.5, 0.2, -1.5], [1.5, 2.2, 1.5]];
    this.p = Array.from({ length: n }, () => ({ x: b[0][0] + r() * (b[1][0] - b[0][0]), y: b[0][1] + r() * (b[1][1] - b[0][1]), z: b[0][2] + r() * (b[1][2] - b[0][2]), ph: r() * 6.28, sp: 0.03 + r() * 0.05, sz: 0.008 + r() * 0.014 }));
    this.sprites = this.p.map(() => { const sp = sprite('soft', s.color || '#fff6e0', true, s.opacity ?? 0.55); this.obj.add(sp); return sp; });
  }
  update(t) { this.p.forEach((q, i) => { const s = this.sprites[i]; s.position.set(q.x + Math.sin(t * 0.3 + q.ph) * 0.08, q.y + Math.sin(t * q.sp * 6 + q.ph) * 0.06 - t * 0.01, q.z + Math.cos(t * 0.25 + q.ph) * 0.06); s.scale.setScalar(q.sz * (0.8 + 0.4 * Math.sin(t * 2 + q.ph))); }); }
}
// cartoon smoke: puffs (big, ink outlined) or wisps (thin curls from a cigarette)
class Smoke extends FX {
  constructor(s) {
    super(s); const r = mulberry32(this.seed); this.n = s.count || 14; this.life = s.life || 1.8; this.rate = this.n / this.life;
    this.items = Array.from({ length: this.n }, (_, i) => ({ ph: r() * 6.28, dx: (r() - 0.5) * 0.15, dz: (r() - 0.5) * 0.1, rot: r() * 6.28, k: r() }));
    this.sprites = this.items.map(() => { const sp = sprite(s.style === 'puff' ? 'puff' : 'wisp', s.color || '#ffffff', false, 0.9); this.obj.add(sp); return sp; });
  }
  update(t, ctx) {
    const s = this.spec; const origin = ctx.resolvePos(s.at || s.pos, t); if (!origin) { this.obj.visible = false; return; }
    this.obj.visible = t >= (s.start || 0) && (s.end === undefined || t < s.end + this.life);
    const rise = s.rise || 0.35, size = s.size || 0.12;
    this.items.forEach((q, i) => {
      const sp = this.sprites[i];
      const born = (s.start || 0) + i / this.rate; let age = t - born;
      if (age < 0) { sp.visible = false; return; }
      age = age % this.life; const born2 = t - age; if (s.end !== undefined && born2 > s.end) { sp.visible = false; return; }
      sp.visible = true; const u = age / this.life;
      sp.position.set(origin.x + q.dx * u + Math.sin(age * 2.2 + q.ph) * 0.04 * u, origin.y + rise * u + (s.style === 'puff' ? 0 : 0.03), origin.z + q.dz * u);
      const sc = size * (0.35 + u * 1.3);
      sp.scale.set(sc * (s.style === 'puff' ? 1 : 0.5), sc, 1);
      sp.material.rotation = q.rot + age * 0.6 * (q.k - 0.5);
      sp.material.opacity = (s.opacity ?? 0.85) * Math.sin(Math.PI * clamp(u * 1.15));
    });
  }
}
// fire: flickering additive flame sprites + warm point light
class Fire extends FX {
  constructor(s) {
    super(s); const r = mulberry32(this.seed); const n = s.count || 10;
    this.items = Array.from({ length: n }, () => ({ x: (r() - 0.5), z: (r() - 0.5), ph: r() * 6.28, sp: 6 + r() * 6, h: 0.6 + r() * 0.6 }));
    this.sprites = this.items.map(() => { const sp = sprite('flame', '#ffffff', true, 1); this.obj.add(sp); return sp; });
    this.light = new THREE.PointLight(s.lightColor || '#ff9a3a', 0, s.lightDist || 3, 2); this.obj.add(this.light);
    this.embers = Array.from({ length: s.embers ?? 16 }, () => ({ x: (r() - 0.5), z: (r() - 0.5), ph: r(), sp: 0.4 + r() * 0.6 }));
    this.emberSprites = this.embers.map(() => { const sp = sprite('soft', '#ffb347', true, 1); this.obj.add(sp); return sp; });
  }
  update(t, ctx) {
    const s = this.spec; const o = ctx.resolvePos(s.at || s.pos, t); const st = s.start || 0;
    const grow = clamp((t - st) / (s.grow || 1.2)); this.obj.visible = t >= st && grow > 0;
    const W = (s.width || 0.4) * (0.2 + 0.8 * ease.outCubic(grow)), Hh = (s.height || 0.5) * (0.15 + 0.85 * ease.outCubic(grow));
    this.items.forEach((q, i) => { const sp = this.sprites[i]; const fl = 0.8 + 0.25 * Math.sin(t * q.sp + q.ph) + 0.1 * Math.sin(t * q.sp * 2.3); sp.position.set(o.x + q.x * W, o.y + Hh * q.h * fl * 0.45, o.z + q.z * W * 0.6); sp.scale.set(W * 0.6 * fl, Hh * q.h * fl, 1); });
    this.embers.forEach((q, i) => { const sp = this.emberSprites[i]; const u = ((t * q.sp + q.ph) % 1); sp.position.set(o.x + q.x * W + Math.sin(t * 3 + q.ph * 9) * 0.05, o.y + u * Hh * 2.2, o.z + q.z * W); sp.scale.setScalar(0.025 * (1 - u) * grow); });
    this.light.position.set(o.x, o.y + Hh * 0.5, o.z);
    this.light.intensity = (s.light ?? 6) * grow * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3));
  }
}
// sparkles / glints: 4-point stars that twinkle at given points or in a box
class Sparkle extends FX {
  constructor(s) {
    super(s); const r = mulberry32(this.seed); const pts = s.points || Array.from({ length: s.count || 12 }, () => { const b = s.box; return [b[0][0] + r() * (b[1][0] - b[0][0]), b[0][1] + r() * (b[1][1] - b[0][1]), b[0][2] + r() * (b[1][2] - b[0][2])]; });
    this.items = pts.map((p) => ({ p, ph: r() * 6.28, sp: 1.5 + r() * 2.5 }));
    this.sprites = this.items.map(() => { const sp = sprite('star4', s.color || '#ffffff', true, 1); this.obj.add(sp); return sp; });
  }
  update(t) { const s = this.spec; this.items.forEach((q, i) => { const sp = this.sprites[i]; sp.position.set(...q.p); const k = Math.max(0, Math.sin(t * q.sp + q.ph)); sp.scale.setScalar((s.size || 0.08) * (0.2 + k)); sp.material.rotation = t * 0.5 + q.ph; sp.visible = t >= (s.start || 0); }); }
}
// alarm: pulsing red light sweep
class Alarm extends FX {
  constructor(s) { super(s); this.spot = new THREE.SpotLight('#ff2a2a', 0, 8, 0.7, 0.5, 1); this.obj.add(this.spot, this.spot.target); this.pt = new THREE.PointLight('#ff3030', 0, 5, 2); this.obj.add(this.pt); }
  update(t, ctx) { const s = this.spec; const o = new THREE.Vector3(...s.pos); const on = t >= (s.start || 0); const a = t * (s.speed || 6); this.spot.position.copy(o); this.spot.target.position.set(o.x + Math.cos(a) * 3, o.y - 1.5, o.z + Math.sin(a) * 3); this.spot.intensity = on ? (s.intensity || 40) : 0; this.pt.position.copy(o); const pulse = (Math.sin(t * 9) * 0.5 + 0.5); this.pt.intensity = on ? (s.pulse || 6) * pulse : 0; }
}
// exploded view of crumpled paper towels flying apart (staggered easeOutBack)
class PaperExplode extends FX {
  constructor(s) {
    super(s); const r = mulberry32(this.seed); const n = s.count || 14; const mat = new THREE.MeshStandardMaterial({ map: tex.paper(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
    this.items = Array.from({ length: n }, (_, i) => { const geo = new THREE.IcosahedronGeometry(1, 1); const pa = geo.attributes.position; for (let k = 0; k < pa.count; k++) { const f = 0.7 + r() * 0.5; pa.setXYZ(k, pa.getX(k) * f, pa.getY(k) * f * 0.8, pa.getZ(k) * f); } geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f2ede1', roughness: 0.95, flatShading: true })); m.castShadow = true; inkOutline(m, 0.08, 0.9); this.obj.add(m);
      const dir = new THREE.Vector3((r() - 0.5) * 2, 0.3 + r() * 1.2, (r() - 0.2) * 1.5).normalize(); return { m, dir, dist: (s.spread || 0.5) * (0.5 + r() * 0.7), size: (s.size || 0.06) * (0.7 + r() * 0.6), rot: [r() * 6, r() * 6, r() * 6], delay: i * (2 + (i % 3)) / 30, start: new THREE.Vector3((r() - 0.5) * 0.15, r() * 0.12, (r() - 0.5) * 0.1) }; });
  }
  update(t, ctx) {
    const s = this.spec; const o = ctx.resolvePos(s.at || s.pos, t); const st = s.start || 0;
    this.items.forEach((q) => { const k = clamp((t - st - q.delay) / (s.dur || 0.5)); const e = s.explode === false ? 0 : ease.outBack(k, 1.6); q.m.position.copy(o).add(q.start).addScaledVector(q.dir, q.dist * e); q.m.position.y += Math.sin(t * 1.5 + q.rot[0]) * 0.01 * e; q.m.rotation.set(q.rot[0] + t * 0.4 * e, q.rot[1] + t * 0.3 * e, q.rot[2]); q.m.scale.setScalar(q.size); });
  }
}
// ink impact burst lines around a point
class Impact extends FX {
  constructor(s) { super(s); const t = canvasTex('fx:impact', 512, 512, (c) => { c.translate(256, 256); c.strokeStyle = '#231a17'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.lineWidth = 10 - (i % 3) * 2; c.beginPath(); c.moveTo(Math.cos(a) * 150, Math.sin(a) * 150); c.lineTo(Math.cos(a) * (220 + (i % 2) * 25), Math.sin(a) * (220 + (i % 2) * 25)); c.stroke(); } }); this.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); this.obj.add(this.sp); }
  update(t, ctx) { const s = this.spec; const o = ctx.resolvePos(s.at || s.pos, t); const f = (t - (s.start || 0)) * 30; this.sp.visible = f >= 0 && f < (s.frames || 8); if (!o) return; this.sp.position.copy(o); this.sp.scale.setScalar((s.size || 0.9) * (0.85 + 0.15 * Math.min(1, f / 3))); }
}
// generic flutter/fall sprites: leaves, money bills, ice glitter
class Flutter extends FX {
  constructor(s) { super(s); const r = mulberry32(this.seed); const b = s.box; const kind = { leaves: 'leaf', money: 'bill', ice: 'star4' }[s.type];
    this.items = Array.from({ length: s.count || 30 }, () => ({ x: b[0][0] + r() * (b[1][0] - b[0][0]), y: b[0][1] + r() * (b[1][1] - b[0][1]), z: b[0][2] + r() * (b[1][2] - b[0][2]), ph: r() * 6.28, sp: 0.3 + r() * 0.4 }));
    this.sprites = this.items.map(() => { const sp = sprite(kind, '#ffffff', s.type === 'ice', 1); this.obj.add(sp); return sp; }); this.h = b[1][1] - b[0][1]; this.y0 = b[0][1]; }
  update(t) { const s = this.spec; this.items.forEach((q, i) => { const sp = this.sprites[i]; const y = this.y0 + ((q.y - this.y0 - t * q.sp * (s.type === 'ice' ? 0.1 : 1)) % this.h + this.h) % this.h; sp.position.set(q.x + Math.sin(t * 1.3 + q.ph) * 0.2, y, q.z + Math.cos(t + q.ph) * 0.1); sp.material.rotation = Math.sin(t * 2 + q.ph) * 1.2; sp.scale.set((s.size || 0.08) * (0.6 + 0.4 * Math.abs(Math.sin(t * 3 + q.ph))), s.size || 0.08, 1); }); }
}
// debris chunks: beveled rocks with gravity + bounce (closed-form keyframes)
class Debris extends FX {
  constructor(s) { super(s); const r = mulberry32(this.seed); const mat = new THREE.MeshStandardMaterial({ color: s.color || '#9a9590', roughness: 0.9, flatShading: true });
    this.items = Array.from({ length: s.count || 12 }, () => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat); m.castShadow = true; inkOutline(m, 0.12, 0.9); this.obj.add(m); return { m, v: new THREE.Vector3((r() - 0.5) * 2, 2 + r() * 2, (r() - 0.5) * 2), sz: 0.02 + r() * 0.03, rot: r() * 6 }; }); }
  update(t, ctx) { const s = this.spec; const o = ctx.resolvePos(s.at || s.pos, t); const T = Math.max(0, t - (s.start || 0)); this.items.forEach((q) => { let tt = T, y = 0, vy = q.v.y, bounce = 0; while (bounce < 3) { const tl = 2 * vy / 9.8; if (tt < tl) { y = vy * tt - 4.9 * tt * tt; break; } tt -= tl; vy *= 0.4; bounce++; if (bounce === 3) y = 0; } const travel = Math.min(T, 1.2); q.m.position.set(o.x + q.v.x * travel * 0.4, o.y + y + q.sz, o.z + q.v.z * travel * 0.4); q.m.rotation.set(q.rot + T * 3, q.rot * 2 + T * 2, 0); q.m.scale.setScalar(q.sz); }); }
}
// glow: pulsing additive halo (bulbs, LEDs, embers)
class Glow extends FX {
  constructor(s) { super(s); this.sp = sprite('soft', s.color || '#ff3030', true, 1); this.obj.add(this.sp); if (s.light) { this.l = new THREE.PointLight(s.color, 0, s.lightDist || 1.5, 2); this.obj.add(this.l); } }
  update(t, ctx) { const s = this.spec; const o = ctx.resolvePos(s.at || s.pos, t); if (!o) return; const on = t >= (s.start || 0) && (s.end === undefined || t < s.end); const k = s.blink ? (Math.sin(t * s.blink * 6.283) > 0 ? 1 : 0.15) : (0.85 + 0.15 * Math.sin(t * 9)); this.sp.position.copy(o); this.sp.scale.setScalar((s.size || 0.1) * (on ? k : 0)); if (this.l) { this.l.position.copy(o); this.l.intensity = on ? s.light * k : 0; } }
}

// a lit cigarette as a real 3D object travelling along keyed positions (for followObject shots)
class Cigarette extends FX {
  constructor(s) {
    super(s); const sc = s.scale || 1;
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * sc, 0.008 * sc, 0.07 * sc, 12), new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.8 }));
    const filt = new THREE.Mesh(new THREE.CylinderGeometry(0.0082 * sc, 0.0082 * sc, 0.025 * sc, 12), new THREE.MeshStandardMaterial({ color: '#d98b3a', roughness: 0.7 }));
    filt.position.y = -0.0475 * sc; const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0081 * sc, 0.0081 * sc, 0.008 * sc, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a1a').multiplyScalar(4) }));
    tip.position.y = 0.039 * sc; this.cig = new THREE.Group(); this.cig.add(paper, filt, tip); inkOutline(paper, 0.0025 * sc, 0.9); inkOutline(filt, 0.0025 * sc, 0.9);
    this.glow = sprite('soft', '#ff7a2a', true, 0.9); this.obj.add(this.cig, this.glow);
  }
  update(t) {
    const s = this.spec; const p = pathAt(s.path, t); this.obj.visible = t >= (s.start ?? -99) && (s.end === undefined || t < s.end);
    this.cig.position.set(...p); this.cig.rotation.set(0.4 + t * (s.spin ?? 5), 0.3, 1.2 + t * (s.spin ?? 5) * 0.7);
    const tipW = new THREE.Vector3(0, 0.039 * (s.scale || 1), 0).applyEuler(this.cig.rotation).add(this.cig.position);
    this.glow.position.copy(tipW); this.glow.scale.setScalar(0.05 * (s.scale || 1) * (0.85 + 0.15 * Math.sin(t * 20)));
  }
}

export const FX_TYPES = { cigarette: Cigarette, dust: Dust, smoke: Smoke, fire: Fire, sparkle: Sparkle, alarm: Alarm, paperExplode: PaperExplode, impact: Impact, leaves: Flutter, money: Flutter, ice: Flutter, debris: Debris, glow: Glow };
export function createFX(spec) { const C = FX_TYPES[spec.type]; if (!C) { console.warn('unknown fx', spec.type); return null; } return new C(spec); }
