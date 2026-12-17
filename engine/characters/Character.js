// A flat ink stickman living in the 3D world: vector meshes on a cylindrical billboard,
// screen-constant ink widths, light-aware shading, rim light, cast shadow via proxy.
import * as THREE from 'three';
import { Stroke, fillGeometry, fillMaterial, strokeMaterial, flatMaterial, flatMapMaterial, ellipsePts, ensureCCW, bbox, bezierPts, buildProxy, syncProxy, INK } from './rig.js';
import { faceTexture, FACES } from './faces.js';
import { poseFor, blendPose } from './poses.js';
import { rngFor, ease, clamp, keyAt, pathAt, noise1 } from '../util.js';
import { canvasTex } from '../materials/painted.js';

const HM = 0.5; // head diameter in metres
const LEG = 1.05;
const deg = Math.PI / 180;

// ---------- shapes (head-local, unit = head diameter, head centre origin) ----------
const HRX = 0.5, HRY = 0.46;
function arc(a0, a1, sx, sy, n, mod) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * deg; const m = mod ? mod(a) : 1; out.push([Math.cos(a) * sx * m, Math.sin(a) * sy * m]); }
  return out;
}
function fringe(x0, x1, f, n = 14) { const out = []; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; out.push([x, f(x)]); } return out; }
function cap(a0, a1, grow, fr, mod) { // arc over the top from a0 (left) down to a1 (right), then fringe back
  const top = arc(a0, a1, HRX + grow, HRY + grow, 40, mod);
  const e = top[top.length - 1], s = top[0];
  return [...top, ...fringe(e[0] * 0.98, s[0] * 0.98, fr).slice(1, -1)];
}
function hairShapes(style, color) {
  const parts = [];
  switch (style) {
    case 'tuft': parts.push({ layer: 'front', color, pts: cap(198, -18, 0.035, (x) => 0.13 + Math.sin(x * 18) * 0.025 + x * 0.12, (a) => 1 + 0.14 * Math.exp(-Math.pow((a - 104 * deg) / 0.16, 2))) }); break;
    case 'bob':
      parts.push({ layer: 'back', color, pts: [...arc(200, -20, HRX + 0.09, HRY + 0.08, 30), [0.58, -0.08], [0.6, -0.3], [0.42, -0.36], [-0.42, -0.36], [-0.6, -0.3], [-0.58, -0.08]] });
      parts.push({ layer: 'front', color, pts: cap(205, -25, 0.05, (x) => (x < -0.12 ? 0.08 + (x + 0.5) * 0.25 : 0.17 - (x + 0.12) * 0.1)) });
      break;
    case 'buzz': parts.push({ layer: 'front', color, pts: cap(168, 12, 0.012, (x) => 0.29 + Math.abs(x) * 0.05) }); break;
    case 'side-part': parts.push({ layer: 'front', color, pts: cap(200, -20, 0.045, (x) => (x < -0.15 ? 0.12 + (x + 0.5) * 0.5 : 0.3 - (x + 0.15) * 0.25)) }); break;
    case 'bun':
      parts.push({ layer: 'back', color, pts: ellipsePts(0.08, 0.52, 0.17, 0.15, 28) });
      parts.push({ layer: 'front', color, pts: cap(200, -20, 0.03, (x) => 0.2 + Math.sin(x * 9) * 0.03) });
      break;
    case 'curly': parts.push({ layer: 'front', color, pts: cap(200, -20, 0.05, (x) => 0.14 + Math.abs(Math.sin(x * 14)) * 0.05, (a) => 1 + 0.04 * Math.abs(Math.sin(a * 9))) }); break;
    case 'sideburns':
      parts.push({ layer: 'front', color, pts: [[-0.5, 0.18], [-0.42, 0.2], [-0.4, -0.02], [-0.47, -0.06]] });
      parts.push({ layer: 'front', color, pts: [[0.47, -0.06], [0.4, -0.02], [0.42, 0.2], [0.5, 0.18]] });
      break;
    case 'none': default: break;
  }
  return parts;
}
function hatShapes(hat, opt = {}) {
  const parts = [];
  if (hat === 'captain-cap') {
    const c = opt.color || '#1f2a55';
    parts.push({ color: c, pts: [[-0.46, 0.3], [-0.58, 0.58], [-0.4, 0.7], [0, 0.73], [0.4, 0.7], [0.58, 0.58], [0.46, 0.3]] });
    parts.push({ color: '#e0b43c', pts: [[-0.47, 0.31], [0.47, 0.31], [0.49, 0.4], [-0.49, 0.4]] });
    parts.push({ color: '#151515', pts: [[-0.52, 0.32], [0.52, 0.32], [0.46, 0.22], [0, 0.18], [-0.46, 0.22]] });
    parts.push({ color: '#f0c64a', pts: ellipsePts(0, 0.52, 0.085, 0.085, 20) });
  } else if (hat === 'pillbox') {
    const c = opt.color || '#1d5f73';
    parts.push({ color: c, pts: [[0.02, 0.36], [0.44, 0.33], [0.46, 0.5], [0.42, 0.54], [0.06, 0.56], [0.0, 0.52]].map(([x, y]) => [x - 0.05, y + 0.02]) });
    parts.push({ color: '#f5c518', pts: [[0.0, 0.39], [0.42, 0.36], [0.425, 0.4], [0.0, 0.43]].map(([x, y]) => [x - 0.05, y + 0.02]) });
  } else if (hat === 'beanie') {
    const c = opt.color || '#5b6270';
    parts.push({ color: c, pts: cap(196, -16, 0.06, () => 0.2) });
    parts.push({ color: '#454b57', pts: [[-0.52, 0.12], [0.52, 0.12], [0.53, 0.24], [-0.53, 0.24]] });
    parts.push({ color: c, pts: ellipsePts(0, 0.62, 0.09, 0.08, 16) });
  } else if (hat === 'headset') {
    parts.push({ color: '#2a2a30', pts: [[-0.52, 0.0], [-0.42, 0.0], [-0.42, 0.14], [-0.52, 0.14]] });
  }
  return parts;
}
function bodyShape(type, w, h) {
  const conf = { bean: { n: 2.3, egg: 0.13 }, 'capsule-tall': { n: 3.0, egg: 0.05 }, capsule: { n: 2.8, egg: 0.04 }, round: { n: 2.2, egg: 0.08 }, pear: { n: 2.2, egg: 0.22 }, barrel: { n: 3.4, egg: 0.0 } }[type] || { n: 2.4, egg: 0.12 };
  const pts = [], N = 64;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / conf.n) * w / 2, y = Math.sign(s) * Math.pow(Math.abs(s), 2 / conf.n) * h / 2;
    x *= 1 - conf.egg * (y / (h / 2));
    pts.push([x, y + h / 2]); // origin at bottom centre
  }
  return pts;
}

// ---------- outfit details painted onto the body ----------
function outfitTexture(def, w, h) {
  const key = 'outfit:' + JSON.stringify(def.extras || []) + def.color + w + h;
  return canvasTex(key, 512, Math.round(512 * h / w), (ctx, W, Hc) => {
    const X = (u) => u * W, Y = (v) => v * Hc;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ink = (lw = 7) => { ctx.strokeStyle = '#231a17'; ctx.lineWidth = lw; };
    for (const ex of def.extras || []) {
      const [k, v] = ex.split(':');
      if (k === 'collar') { ctx.fillStyle = v || '#ffffff'; ctx.beginPath(); ctx.moveTo(X(0.34), Y(0.0)); ctx.lineTo(X(0.5), Y(0.17)); ctx.lineTo(X(0.66), Y(0.0)); ctx.fill(); ink(6); ctx.stroke(); ink(6); ctx.beginPath(); ctx.moveTo(X(0.3), Y(0.02)); ctx.lineTo(X(0.42), Y(0.12)); ctx.moveTo(X(0.7), Y(0.02)); ctx.lineTo(X(0.58), Y(0.12)); ctx.stroke(); }
      if (k === 'buttons') { const n = +v || 3; for (let i = 0; i < n; i++) { ctx.fillStyle = '#f3efe6'; ctx.beginPath(); ctx.arc(X(0.5), Y(0.26 + i * 0.15), 13, 0, 7); ctx.fill(); ink(4); ctx.stroke(); } }
      if (k === 'pocket') { ink(5); ctx.strokeRect(X(0.6), Y(0.2), X(0.2), Y(0.14)); }
      if (k === 'nametag') { ctx.save(); ctx.translate(X(0.27), Y(0.27)); ctx.rotate(-0.06); ctx.fillStyle = '#fbf6e8'; ctx.fillRect(-X(0.17), -24, X(0.34), 48); ink(4); ctx.strokeRect(-X(0.17), -24, X(0.34), 48); ctx.fillStyle = '#231a17'; ctx.font = 'italic 700 30px "Poppins", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v, 0, 2); ctx.restore(); }
      if (k === 'wings') { ctx.fillStyle = '#f0c64a'; ctx.beginPath(); ctx.ellipse(X(0.73), Y(0.25), 34, 9, -0.15, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(X(0.73), Y(0.25), 11, 0, 7); ctx.fill(); ink(3); ctx.stroke(); }
      if (k === 'tie') { ctx.fillStyle = v || '#d9342b'; ctx.beginPath(); ctx.moveTo(X(0.47), Y(0.05)); ctx.lineTo(X(0.53), Y(0.05)); ctx.lineTo(X(0.56), Y(0.42)); ctx.lineTo(X(0.5), Y(0.5)); ctx.lineTo(X(0.44), Y(0.42)); ctx.closePath(); ctx.fill(); ink(5); ctx.stroke(); }
      if (k === 'scarf') { ctx.fillStyle = v || '#d9342b'; ctx.beginPath(); ctx.moveTo(X(0.25), Y(0.0)); ctx.quadraticCurveTo(X(0.5), Y(0.12), X(0.75), Y(0.0)); ctx.lineTo(X(0.64), Y(0.2)); ctx.lineTo(X(0.58), Y(0.13)); ctx.lineTo(X(0.5), Y(0.26)); ctx.lineTo(X(0.42), Y(0.13)); ctx.closePath(); ctx.fill(); ink(5); ctx.stroke(); }
      if (k === 'epaulettes') { ctx.fillStyle = '#f0c64a'; for (const u of [0.1, 0.9]) for (let i = 0; i < 4; i++) ctx.fillRect(X(u) - 26, Y(0.1 + i * 0.035), 52, 9); }
      if (k === 'belt') { ctx.fillStyle = '#2a2220'; ctx.fillRect(0, Y(0.78), W, Y(0.06)); ctx.fillStyle = '#d8c070'; ctx.fillRect(X(0.45), Y(0.775), X(0.1), Y(0.07)); }
      if (k === 'hoodie') { ink(5); ctx.beginPath(); ctx.moveTo(X(0.42), Y(0.03)); ctx.lineTo(X(0.4), Y(0.3)); ctx.moveTo(X(0.58), Y(0.03)); ctx.lineTo(X(0.6), Y(0.3)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(0.22), Y(0.62)); ctx.lineTo(X(0.78), Y(0.62)); ctx.lineTo(X(0.7), Y(0.85)); ctx.lineTo(X(0.3), Y(0.85)); ctx.closePath(); ctx.stroke(); }
      if (k === 'stripes') { ctx.fillStyle = v || 'rgba(255,255,255,0.5)'; for (let i = 0; i < 4; i++) ctx.fillRect(0, Y(0.3 + i * 0.16), W, Y(0.05)); }
      if (k === 'badge') { ctx.fillStyle = '#f0c64a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, r = i % 2 ? 12 : 26; ctx.lineTo(X(0.3) + Math.cos(a) * r, Y(0.26) + Math.sin(a) * r); } ctx.fill(); ink(3); ctx.stroke(); }
      if (k === 'patch') { ctx.fillStyle = v || '#e8e2d0'; ctx.fillRect(X(0.12), Y(0.6), 40, 34); ink(3); ctx.strokeRect(X(0.12), Y(0.6), 40, 34); }
    }
    // soft painted texture on the cloth
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.025)`; ctx.beginPath(); ctx.ellipse(((i * 97) % 512), ((i * 131) % Hc), 30, 10, i, 0, 7); ctx.fill(); }
  });
}

// ---------- 2D props held in a hand ----------
export const PROPS2D = {
  cigarette: { w: 0.42, h: 0.08, anchor: [0.3, 0.5], draw(ctx, W, H) { ctx.fillStyle = '#f4efe6'; ctx.fillRect(8, 10, W - 30, H - 20); ctx.fillStyle = '#d98b3a'; ctx.fillRect(8, 10, W * 0.22, H - 20); ctx.fillStyle = '#ff6a1a'; ctx.fillRect(W - 24, 10, 16, H - 20); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 6; ctx.strokeRect(8, 10, W - 16, H - 20); }, tip: [1, 0.5] },
  'cigarette-out': { w: 0.3, h: 0.08, anchor: [0.3, 0.5], draw(ctx, W, H) { ctx.fillStyle = '#f4efe6'; ctx.fillRect(8, 10, W - 16, H - 20); ctx.fillStyle = '#d98b3a'; ctx.fillRect(8, 10, W * 0.3, H - 20); ctx.fillStyle = '#555'; ctx.fillRect(W - 22, 10, 14, H - 20); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 6; ctx.strokeRect(8, 10, W - 16, H - 20); } },
  lighter: { w: 0.16, h: 0.26, anchor: [0.5, 0.35], draw(ctx, W, H) { ctx.fillStyle = '#d9342b'; ctx.beginPath(); ctx.roundRect(8, H * 0.3, W - 16, H * 0.66, 14); ctx.fill(); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 7; ctx.stroke(); ctx.fillStyle = '#c0c4cc'; ctx.fillRect(14, H * 0.16, W - 28, H * 0.16); ctx.strokeRect(14, H * 0.16, W - 28, H * 0.16); }, tip: [0.5, 1] },
  handset: { w: 0.2, h: 0.46, anchor: [0.5, 0.45], draw(ctx, W, H) { ctx.fillStyle = '#3a3f4a'; ctx.beginPath(); ctx.roundRect(W * 0.25, 10, W * 0.5, H - 20, 24); ctx.fill(); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 8; ctx.stroke(); ctx.fillStyle = '#1c1f26'; ctx.beginPath(); ctx.roundRect(W * 0.1, 10, W * 0.8, H * 0.2, 20); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(W * 0.1, H * 0.78, W * 0.8, H * 0.2, 20); ctx.fill(); ctx.stroke(); } },
  cup: { w: 0.2, h: 0.24, anchor: [0.5, 0.4], draw(ctx, W, H) { ctx.fillStyle = '#f2efe8'; ctx.beginPath(); ctx.moveTo(8, 14); ctx.lineTo(W - 8, 14); ctx.lineTo(W - 22, H - 8); ctx.lineTo(22, H - 8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 7; ctx.stroke(); ctx.fillStyle = '#2fb5a6'; ctx.fillRect(14, H * 0.4, W - 28, H * 0.16); } },
  clipboard: { w: 0.34, h: 0.44, anchor: [0.3, 0.3], draw(ctx, W, H) { ctx.fillStyle = '#b5894f'; ctx.beginPath(); ctx.roundRect(6, 14, W - 12, H - 20, 12); ctx.fill(); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 7; ctx.stroke(); ctx.fillStyle = '#fbf8ef'; ctx.fillRect(22, 40, W - 44, H - 70); ctx.lineWidth = 4; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(34, 70 + i * 30); ctx.lineTo(W - 40, 70 + i * 30); ctx.stroke(); } ctx.fillStyle = '#9aa0a8'; ctx.fillRect(W * 0.35, 4, W * 0.3, 26); } },
  magazine: { w: 0.4, h: 0.48, anchor: [0.2, 0.3], draw(ctx, W, H) { ctx.fillStyle = '#ef8fb3'; ctx.fillRect(6, 6, W - 12, H - 12); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 7; ctx.strokeRect(6, 6, W - 12, H - 12); ctx.fillStyle = '#fff'; ctx.font = '900 46px Poppins'; ctx.fillText('SKY', 20, 60); } },
};

export class Character {
  constructor(id, def, opts = {}) {
    this.id = id; this.def = def;
    this.scale = def.scale || 1;
    this.rng = rngFor('char:' + id);
    this.seed = Math.floor(this.rng() * 1000);
    const w = def.bodyW ?? ({ bean: 0.9, 'capsule-tall': 0.82, capsule: 0.86, round: 1.0, pear: 0.98, barrel: 0.95 }[def.body] || 0.9);
    const h = def.bodyH ?? ({ bean: 1.0, 'capsule-tall': 1.25, capsule: 1.05, round: 0.85, pear: 1.08, barrel: 1.0 }[def.body] || 1.0);
    this.bw = w; this.bh = h;
    this.P = {
      rootL: [-w / 2 + 0.07, h * 0.18], rootR: [w / 2 - 0.07, h * 0.18], legLen: LEG,
      headC: [0, h / 2 + 0.36],
    };
    this.root = new THREE.Object3D(); this.root.name = 'char:' + id;
    this.rig = new THREE.Object3D(); this.root.add(this.rig);
    const S = HM * this.scale; this.rig.scale.set(S, S, S);
    const lineMat = () => strokeMaterial();
    this.mats = [];
    const track = (m) => { this.mats.push(m); return m; };
    // limbs
    this.limbMat = track(lineMat());
    this.legL = new Stroke(this.limbMat, 0.0); this.legR = new Stroke(this.limbMat, 0.0);
    this.footL = new Stroke(this.limbMat, 0.002); this.footR = new Stroke(this.limbMat, 0.002);
    this.armMatBack = track(lineMat());
    this.armL = new Stroke(this.limbMat, 0.04); this.armR = new Stroke(this.limbMat, 0.04);
    for (const s of [this.legL, this.legR, this.footL, this.footR, this.armL, this.armR]) this.rig.add(s.mesh);
    // body
    this.bodyPts = ensureCCW(bodyShape(def.body, w, h));
    this.bodyFillMat = track(fillMaterial(def.color, { crescent: 0.45, grad: 0.1, hi: 0.08, shadeCol: '#b9bccb' }));
    const bb = bbox(this.bodyPts); this.bodyFillMat.uniforms.uBox.value.set(...bb);
    this.bodyFillMat.uniforms.uMap.value = outfitTexture(def, w, h); this.bodyFillMat.uniforms.uHasMap.value = 1;
    this.bodyFillMat.uniforms.uMapBox.value.set(...bb);
    this.bodyFill = new THREE.Mesh(fillGeometry(this.bodyPts), this.bodyFillMat); this.bodyFill.position.z = 0.01;
    this.bodyLineMat = track(lineMat());
    this.bodyLine = new Stroke(this.bodyLineMat, 0.012);
    this.rig.add(this.bodyFill, this.bodyLine.mesh);
    // head group
    this.head = new THREE.Object3D(); this.rig.add(this.head);
    this.headPts = ensureCCW(ellipsePts(0, 0, HRX, HRY, 56));
    this.headMat = track(fillMaterial(def.skin || '#fbfbf9', { crescent: 0.75, grad: 0.0, hi: 0.06 }));
    this.headMat.uniforms.uBox.value.set(-HRX, -HRY, HRX, HRY);
    this.headMat.uniforms.uMapBox.value.set(-HRX, -HRY, HRX, HRY); this.headMat.uniforms.uHasMap.value = 1;
    this.headFill = new THREE.Mesh(fillGeometry(this.headPts), this.headMat); this.headFill.position.z = 0.02;
    this.headLineMat = track(lineMat());
    this.headLine = new Stroke(this.headLineMat, 0.022);
    this.head.add(this.headFill, this.headLine.mesh);
    this.hairParts = [];
    const [hairStyle, hairColor] = (def.hair || 'none').split(':');
    const parts = [
      ...hairShapes(hairStyle, hairColor || '#7a4b2a').map((p) => ({ ...p, z: p.layer === 'back' ? 0.014 : 0.026 })),
      ...hatShapes(def.hat, def.hatOpts || {}).map((p, i) => ({ ...p, z: 0.03 + i * 0.004 })),
    ];
    for (const p of parts) {
      const pts = ensureCCW(p.pts);
      const m = track(fillMaterial(p.color, { crescent: 0.4, grad: 0.05, hi: 0.12, shadeCol: '#9a9aa8' }));
      m.uniforms.uBox.value.set(...bbox(pts));
      const fill = new THREE.Mesh(fillGeometry(pts), m); fill.position.z = p.z;
      const line = new Stroke(this.headLineMat, p.z + 0.001);
      this.head.add(fill, line.mesh);
      this.hairParts.push({ pts, line });
    }
    // hands (ink dots + highlight spark)
    this.handGeo = new THREE.CircleGeometry(1, 20);
    this.inkMat = flatMaterial(INK);
    this.sparkMat = flatMaterial('#ffffff');
    this.handL = new THREE.Mesh(this.handGeo, this.inkMat); this.handR = new THREE.Mesh(this.handGeo, this.inkMat);
    this.sparkL = new THREE.Mesh(this.handGeo, this.sparkMat); this.sparkR = new THREE.Mesh(this.handGeo, this.sparkMat);
    this.sparkL.userData.noShadow = this.sparkR.userData.noShadow = true;
    this.rig.add(this.handL, this.handR, this.sparkL, this.sparkR);
    // held prop
    this.propMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flatMapMaterial());
    this.propMesh.visible = false; this.rig.add(this.propMesh);
    // shadow proxy
    this.proxyHolder = new THREE.Object3D(); this.root.add(this.proxyHolder);
    this.proxy = null;
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    this.handWorld = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.propTipWorld = new THREE.Vector3();
    this.headWorld = new THREE.Vector3();
  }

  _ensureProxy() {
    if (this.proxy) return;
    this.proxy = buildProxy(this.rig);
    this.proxyHolder.add(this.proxy);
  }

  // Resolve per-frame state from an actor spec (times are shot-relative seconds).
  evaluate(spec, t, tAbs, timing) {
    const st = {};
    // position
    st.pos = spec.path ? pathAt(spec.path, t) : (spec.pos || [0, 0, 0]).slice();
    if (spec.float) { const a = spec.float === true ? 0.06 : spec.float; st.pos[0] += Math.sin(t * 0.9 + this.seed) * a; st.pos[1] += Math.sin(t * 1.3 + this.seed * 2) * a; st.pos[2] += Math.sin(t * 0.7 + this.seed * 3) * a * 0.5; }
    // pose (pose-to-pose with snap: 4 frames easeOutBack)
    const poses = spec.poses || [{ at: -99, pose: spec.pose || 'stand', side: spec.side }];
    const [prevK, curK, dt] = keyAt(poses, t);
    const cur = poseFor(curK.pose, this.P, t - (curK.at > -50 ? curK.at : 0), curK);
    let pose = cur;
    if (prevK && dt < 6 / 30) {
      const prev = poseFor(prevK.pose, this.P, t - prevK.at, prevK);
      const k = ease.outBack(clamp(dt / ((curK.snap ?? 4) / 30)), 1.4);
      pose = blendPose(prev, cur, k);
    }
    // squash & stretch impulses
    let sq = pose.sq;
    if (curK.impact) { const f = dt * 30; sq *= f < 2 ? 0.8 : f < 5 ? 0.8 + (1.08 - 0.8) * (f - 2) / 3 : f < 10 ? 1.08 - 0.08 * (f - 5) / 5 : 1; }
    if (curK.pop) { const f = dt * 30; sq *= f < 3 ? 1.15 : f < 9 ? 1.15 - 0.15 * ease.outCubic((f - 3) / 6) : 1; }
    // idle life: breathing ±1.5% at 0.4 Hz
    sq *= 1 + 0.015 * Math.sin(t * Math.PI * 2 * 0.4 + this.seed);
    pose = { ...pose, sq };
    st.pose = pose;
    // face (instant swaps)
    const faces = spec.faces || [{ at: 0, face: spec.face || 'neutral', mouth: spec.mouth || 'line' }];
    const [, fk] = keyAt(faces, t);
    const face = { face: fk.face || 'neutral', mouth: fk.mouth || 'line', look: fk.look ?? spec.look ?? 0, lookY: fk.lookY || 0, extras: [...(this.def.faceExtras || []), ...(spec.faceExtras || []), ...(fk.extras || [])] };
    if (fk.eyes) face.eyes = fk.eyes; if (fk.brows) face.brows = fk.brows;
    if (face.extras.includes('sweat-drop')) face.sweatT = Math.round(((t * 30) % 24) / 24 * 8) / 8;
    // blink every 2.5–4 s (2 frames)
    const eyes = face.eyes || (FACES[face.face] || FACES.neutral).eyes;
    if (['dot', 'side', 'smug'].includes(eyes) && !spec.noBlink) {
      const r = rngFor('blink:' + this.id); let bt = r() * 2;
      while (bt < tAbs + 1) { if (tAbs >= bt && tAbs < bt + 2 / 30) { face.eyes = 'sleep'; break; } bt += 2.5 + r() * 1.5; }
    }
    // lip-flap from visemes
    if (spec.talk && timing) {
      const vs = timing.visemes.find((v) => v.speaker === spec.talk && tAbs >= v.t0 && tAbs < v.t1);
      const inLine = timing.visemes.some((v) => v.speaker === spec.talk && tAbs >= v.t0 - 0.05 && tAbs < v.t1 + 0.05);
      if (inLine) {
        if (vs && vs.open) face.mouth = /[oɔʊuɒ]/.test(vs.ph) ? 'talk-o' : /[iɪeɛ]/.test(vs.ph) ? 'talk-e' : 'talk-a';
        else face.mouth = 'talk-closed';
      }
    }
    st.face = face;
    // held prop
    const holds = spec.holds || (spec.hold ? [{ at: -99, ...spec.hold }] : null);
    st.hold = holds ? keyAt(holds, t)[1] : null;
    if (st.hold && st.hold.at > t) st.hold = null;
    // visibility and pop-in
    st.visible = !(spec.from !== undefined && t < spec.from) && !(spec.until !== undefined && t >= spec.until);
    st.scale = 1;
    if (spec.popIn !== undefined) { const f = (t - spec.popIn) * 30; st.scale = f < 0 ? 0 : f < 6 ? ease.outBack(f / 6, 2.2) : 1; if (f < 0) st.visible = false; }
    st.flash = spec.flash || null;
    return st;
  }

  update(st, ctx) {
    const { camera, light2, rim, tint, shade, viewH, t } = ctx;
    this.root.visible = st.visible;
    if (!st.visible) return;
    this.root.position.set(...st.pos);
    const S = HM * this.scale * (st.scale ?? 1);
    this.rig.scale.set(S, S, S);
    // cylindrical billboard
    const cp = camera.position;
    const yaw = Math.atan2(cp.x - st.pos[0], cp.z - st.pos[2]);
    this.root.rotation.set(0, yaw, 0);
    // pixels → local units
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const chest = new THREE.Vector3(st.pos[0], st.pos[1] + 1.6 * S, st.pos[2]);
    const dist = Math.max(0.2, chest.clone().sub(cp).dot(fwd));
    const wpp = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / viewH; // metres per pixel
    const px = wpp / S; // local units per pixel
    const headPx = 1 / px;
    const outlinePx = clamp(7 * Math.sqrt(headPx / 230), 5, 9);
    const limbPx = outlinePx * 6 / 7;
    const OL = outlinePx * px, LW = limbPx * px;
    this.lastHeadPx = headPx;

    const p = st.pose;
    const sy = p.sq, sx = 1 / Math.sqrt(p.sq);
    const hip = [p.bx, LEG - 0.06 + p.by];
    const ct = Math.cos(p.tilt), stl = Math.sin(p.tilt);
    const T = (q) => { const x = q[0] * sx, y = (q[1] + this.bh / 2) * sy; return [hip[0] + x * ct - y * stl, hip[1] + x * stl + y * ct]; };
    // body
    this.bodyFill.position.set(hip[0], hip[1], 0.01);
    this.bodyFill.rotation.z = p.tilt; this.bodyFill.scale.set(sx, sy, 1);
    const bodyW = this.bodyPts.map(([x, y]) => T([x, y - this.bh / 2]));
    this.bodyLine.update(bodyW, OL, { closed: true });
    // head
    const hc = T(this.P.headC);
    const bob = Math.sin(t * Math.PI * 2 * 0.4 + this.seed + 1.2) * px; // ±1 px head bob
    this.head.position.set(hc[0] + p.hx, hc[1] + p.hy + bob, 0);
    this.head.rotation.z = p.tilt * 0.6 + p.htilt;
    this.headLine.update(this.headPts, OL, { closed: true });
    for (const hp of this.hairParts) hp.line.update(hp.pts, OL, { closed: true });
    this.headMat.uniforms.uMap.value = faceTexture(st.face);
    // arms
    const arm = (s, key, rootB) => {
      const a = p[key]; const r0 = T(rootB), c = T(a.c), e = T(a.e);
      s.update(bezierPts(r0, c, e, 18), LW);
      return e;
    };
    const eL = arm(this.armL, 'aL', this.P.rootL), eR = arm(this.armR, 'aR', this.P.rootR);
    const armZ = p.armsBehind > 0.5 ? 0.005 : 0.04;
    this.armL.mesh.position.z = this.armR.mesh.position.z = armZ;
    const hr = 0.062;
    this.handL.position.set(eL[0], eL[1], armZ + 0.002); this.handR.position.set(eR[0], eR[1], armZ + 0.002);
    this.handL.scale.setScalar(hr); this.handR.scale.setScalar(hr);
    const sp = Math.max(1.1 * px, 0.008);
    this.sparkL.position.set(eL[0] - hr * 0.35, eL[1] + hr * 0.38, armZ + 0.004); this.sparkR.position.set(eR[0] - hr * 0.35, eR[1] + hr * 0.38, armZ + 0.004);
    this.sparkL.scale.setScalar(sp); this.sparkR.scale.setScalar(sp);
    // legs + feet
    const leg = (s, f, root, foot, knee, dir) => {
      const r0 = T(root), e = [foot[0], foot[1] + 0.03];
      const c = [(r0[0] + e[0]) / 2 + knee[0] + dir * 0.02, (r0[1] + e[1]) / 2 + knee[1]];
      s.update(bezierPts(r0, c, e, 16), LW);
      f.update([[e[0], e[1]], [e[0] + dir * 0.13, e[1] - 0.005]], 0.085 + LW * 0.4);
    };
    leg(this.legL, this.footL, [-0.17, -this.bh / 2 + 0.08], p.fL, p.kL, -1);
    leg(this.legR, this.footR, [0.17, -this.bh / 2 + 0.08], p.fR, p.kR, 1);
    // held prop
    if (st.hold && PROPS2D[st.hold.prop]) {
      const d = PROPS2D[st.hold.prop];
      const tex = canvasTex('prop2d:' + st.hold.prop, Math.round(512 * Math.min(1, d.w / d.h)), Math.round(512 * Math.min(1, d.h / d.w)), d.draw);
      this.propMesh.material.uniforms.uMap.value = tex; this._lastProp = st.hold.prop;
      const hand = st.hold.hand === 'L' ? eL : eR;
      const sc = st.hold.scale || 1;
      this.propMesh.scale.set(d.w * sc, d.h * sc, 1);
      const rot = st.hold.rot || 0;
      this.propMesh.rotation.z = rot;
      const ax = (0.5 - d.anchor[0]) * d.w * sc, ay = (0.5 - d.anchor[1]) * d.h * sc;
      this.propMesh.position.set(hand[0] + ax * Math.cos(rot) - ay * Math.sin(rot), hand[1] + ax * Math.sin(rot) + ay * Math.cos(rot), armZ + 0.001);
      this.propMesh.visible = true;
      if (d.tip) { const tx = (d.tip[0] - 0.5) * d.w * sc, ty = (d.tip[1] - 0.5) * d.h * sc; this.propTipLocal = [this.propMesh.position.x + tx * Math.cos(rot) - ty * Math.sin(rot), this.propMesh.position.y + tx * Math.sin(rot) + ty * Math.cos(rot)]; }
    } else this.propMesh.visible = false;
    // materials: light-aware shading, scene tint, rim light
    const lx = light2 ? light2[0] : 0.6, ly = light2 ? light2[1] : 0.5;
    const shadeF = Math.max(0.65, shade ?? 1);
    for (const m of this.mats) {
      const u = m.uniforms;
      if (u.uLight) u.uLight.value.set(lx, ly).normalize();
      if (u.uTint) u.uTint.value.copy(tint);
      if (u.uShade) u.uShade.value = shadeF;
      if (rim) { u.uRimCol.value.set(rim.color); u.uRimAmt.value = rim.amt ?? 1; u.uRimDir.value.set(rim.dir[0], rim.dir[1]).normalize(); }
      else if (u.uRimAmt) u.uRimAmt.value = 0;
      if (u.uFlash) u.uFlash.value.set(st.flash || 0x000000);
    }
    // world positions of hands/head for FX attachment
    this.root.updateMatrixWorld(true);
    this.handWorld.L.set(eL[0], eL[1], 0.05).applyMatrix4(this.rig.matrixWorld);
    this.handWorld.R.set(eR[0], eR[1], 0.05).applyMatrix4(this.rig.matrixWorld);
    this.headWorld.set(0, 0, 0.05).applyMatrix4(this.head.matrixWorld);
    if (this.propMesh.visible && this.propTipLocal) this.propTipWorld.set(this.propTipLocal[0], this.propTipLocal[1], 0.06).applyMatrix4(this.rig.matrixWorld);
    // shadow proxy faces the key light (flat cut-out shadow)
    this._ensureProxy();
    if (ctx.lightDirWorld) {
      const L = ctx.lightDirWorld; const lyaw = Math.atan2(L.x, L.z);
      const rel = lyaw - yaw;
      this.proxyHolder.rotation.set(0, Math.abs(Math.sin(rel)) > 0.97 ? rel * 0.8 : rel, 0);
    }
    this.proxy.visible = ctx.castShadow !== false;
    syncProxy(this.proxy);
  }
}
