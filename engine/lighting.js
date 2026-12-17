// Named lighting presets: key + fill/ambient + practicals + atmosphere + grade.
// "tint"/"shade" feed the flat characters so they take on the scene's light colour.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
RectAreaLightUniformsLib.init();

export const PRESETS = {
  'day-interior-window': {
    key: { color: '#fff1dc', intensity: 3.0, dir: [-0.5, 0.8, 0.35] }, hemi: { sky: '#cfe0ff', ground: '#5a3a40', intensity: 0.6 },
    tint: '#fff8ee', bloom: { strength: 0.35 }, grade: { splitShadow: '#6f86c9', splitHigh: '#ffd9a8', splitAmt: 0.2, vignette: 0.28 }, godrays: true, exposure: 1.08,
  },
  'night-cell-moon': {
    key: { color: '#6f86ff', intensity: 1.2, dir: [-0.6, 0.7, 0.4] }, hemi: { sky: '#2a2f6a', ground: '#1b1f4a', intensity: 0.35 }, ambient: { color: '#1b1f4a', intensity: 0.35 },
    tint: '#9aa6e8', shade: 0.92, bloom: { strength: 0.8, threshold: 2.0 }, grade: { splitShadow: '#3a3aa8', splitHigh: '#ffb070', splitAmt: 0.35, contrast: 1.1, vignette: 0.38 }, exposure: 1.1,
  },
  'vault-gold': {
    key: { color: '#ffe2a8', intensity: 3.2, dir: [0.1, 1, 0.2] }, hemi: { sky: '#7a6030', ground: '#4a3820', intensity: 0.7 },
    tint: '#ffe9c4', bloom: { strength: 0.6 }, grade: { sat: 1.15, splitShadow: '#5a4020', splitHigh: '#ffe0a0', splitAmt: 0.25 },
  },
  'canteen-spotlight': {
    key: { color: '#fff0d8', intensity: 6, dir: [0, 1, 0.05], spot: true }, hemi: { sky: '#2a2f3a', ground: '#151820', intensity: 0.25 },
    tint: '#f6efe4', bloom: { strength: 0.45 }, grade: { vignette: 0.45, contrast: 1.08 },
  },
  'fluorescent-institutional': {
    key: { color: '#eef4ff', intensity: 2.0, dir: [0.15, 1, 0.3] }, hemi: { sky: '#eef4ff', ground: '#8a8f99', intensity: 1.0 }, areaGrid: { color: '#eef4ff', intensity: 4 },
    tint: '#f6f9ff', bloom: { strength: 0.35 }, grade: { splitShadow: '#7a90b0', splitHigh: '#f4f8ff', splitAmt: 0.12, sat: 1.0 }, exposure: 1.1,
  },
  'space-sun': {
    key: { color: '#ffffff', intensity: 4.0, dir: [1, 0.3, 0.4] }, ambient: { color: '#05060c', intensity: 0.15 },
    tint: '#ffffff', bloom: { strength: 0.9, threshold: 2.0 }, grade: { contrast: 1.15, vignette: 0.35 }, exposure: 1.0,
  },
  'control-room-blue': {
    key: { color: '#7d9bff', intensity: 0.8, dir: [0.2, 1, 0.5] }, hemi: { sky: '#1a2a6a', ground: '#0a1030', intensity: 0.5 },
    tint: '#b9c8ff', bloom: { strength: 0.75, threshold: 2.0 }, grade: { splitShadow: '#2030a0', splitHigh: '#80e0ff', splitAmt: 0.3, sat: 1.15 },
  },
  'night-sleep-blue': {
    key: { color: '#5d6fb8', intensity: 0.9, dir: [-0.7, 0.6, 0.3] }, hemi: { sky: '#26305c', ground: '#121530', intensity: 0.45 },
    tint: '#8d9ad6', shade: 0.95, bloom: { strength: 0.7, threshold: 2.0 }, grade: { sat: 0.82, splitShadow: '#2a3290', splitHigh: '#ffc890', splitAmt: 0.3, vignette: 0.42, contrast: 1.06 }, exposure: 1.15,
  },
  'exterior-sunny': {
    key: { color: '#ffe9c4', intensity: 3.5, dir: [0.6, 0.55, 0.5] }, hemi: { sky: '#9cc8ff', ground: '#c8d8e8', intensity: 0.9 },
    tint: '#fffaf0', bloom: { strength: 0.45, threshold: 2.0 }, grade: { splitShadow: '#5a7ac0', splitHigh: '#ffe8c0', splitAmt: 0.18, sat: 1.08, vignette: 0.22 }, fog: { color: '#cfe2f6', near: 40, far: 400 }, exposure: 1.05,
  },
  // project presets for the airliner sets
  'cabin-day': {
    key: { color: '#fff3e0', intensity: 2.6, dir: [0.75, 0.55, 0.25] }, hemi: { sky: '#e6eeff', ground: '#c9bfb4', intensity: 1.0 }, areaStrip: { color: '#fff4e2', intensity: 3 },
    tint: '#fffaf2', bloom: { strength: 0.35 }, grade: { splitShadow: '#7088c0', splitHigh: '#ffe2b8', splitAmt: 0.16, vignette: 0.28 }, godrays: true, exposure: 1.08,
  },
  'cabin-night': {
    key: { color: '#7d8fd8', intensity: 1.2, dir: [0.75, 0.55, 0.25] }, hemi: { sky: '#5a68a8', ground: '#2a2f50', intensity: 0.9 }, areaStrip: { color: '#8a9cff', intensity: 1.6 },
    tint: '#a6b2e8', shade: 0.95, bloom: { strength: 0.55, threshold: 2.0 }, grade: { sat: 0.88, splitShadow: '#2a3290', splitHigh: '#ffc890', splitAmt: 0.28, vignette: 0.4, contrast: 1.05 }, exposure: 1.2,
  },
  'lav-fluoro': {
    key: { color: '#f2f7ff', intensity: 2.2, dir: [0.2, 1, 0.45] }, hemi: { sky: '#eef4ff', ground: '#7a7f8a', intensity: 0.9 }, areaGrid: { color: '#eef6ff', intensity: 3.5 },
    tint: '#f6f9ff', bloom: { strength: 0.35 }, grade: { splitShadow: '#6a80a8', splitHigh: '#f6f4ea', splitAmt: 0.14, sat: 1.02, vignette: 0.32 }, exposure: 1.08,
  },
  'lav-night': {
    key: { color: '#c8d4ff', intensity: 1.3, dir: [0.2, 1, 0.45] }, hemi: { sky: '#3a4478', ground: '#15182c', intensity: 0.55 },
    tint: '#b4bde6', bloom: { strength: 0.75, threshold: 2.0 }, grade: { splitShadow: '#2a3290', splitHigh: '#ffb070', splitAmt: 0.3, vignette: 0.4, contrast: 1.08 }, exposure: 1.1,
  },
  'alarm-red': {
    key: { color: '#ffb0a0', intensity: 1.4, dir: [0.2, 1, 0.45] }, hemi: { sky: '#5a1a2a', ground: '#1a0a10', intensity: 0.55 },
    tint: '#ffb8b0', bloom: { strength: 0.9, threshold: 2.0 }, grade: { splitShadow: '#601020', splitHigh: '#ff9070', splitAmt: 0.35, vignette: 0.45, contrast: 1.1 }, exposure: 1.1,
  },
  'studio-grey': {
    key: { color: '#fff1dc', intensity: 3.0, dir: [-0.5, 0.8, 0.45] }, hemi: { sky: '#cfe0ff', ground: '#5a5a60', intensity: 0.7 },
    tint: '#ffffff', bloom: { strength: 0.2 }, grade: { vignette: 0.2 },
  },
};

export function buildLights(name, bounds) {
  const p = PRESETS[name] || PRESETS['day-interior-window'];
  const g = new THREE.Group(); g.name = 'lights:' + name;
  const dir = new THREE.Vector3(...p.key.dir).normalize();
  const center = new THREE.Vector3(...(bounds?.center || [0, 1, 0]));
  const R = bounds?.radius || 6;
  let key;
  if (p.key.spot) {
    key = new THREE.SpotLight(p.key.color, p.key.intensity * 8, R * 3, 0.42, 0.45, 1.2);
    key.position.copy(center).addScaledVector(dir, R * 0.9);
    key.target.position.copy(center); g.add(key.target);
    key.shadow.camera.near = 0.5; key.shadow.camera.far = R * 3;
  } else {
    key = new THREE.DirectionalLight(p.key.color, p.key.intensity);
    key.position.copy(center).addScaledVector(dir, R * 1.5);
    key.target.position.copy(center); g.add(key.target);
    const sc = key.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.1; sc.far = R * 4;
  }
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  g.add(key);
  if (p.hemi) g.add(new THREE.HemisphereLight(p.hemi.sky, p.hemi.ground, p.hemi.intensity));
  if (p.ambient) g.add(new THREE.AmbientLight(p.ambient.color, p.ambient.intensity));
  if (p.areaGrid && bounds?.ceiling) {
    const [x0, x1, z0, z1, y] = bounds.ceiling;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const l = new THREE.RectAreaLight(p.areaGrid.color, p.areaGrid.intensity, (x1 - x0) / 3, (z1 - z0) / 3);
      l.position.set(x0 + (x1 - x0) * (0.25 + i * 0.5), y - 0.02, z0 + (z1 - z0) * (0.25 + j * 0.5)); l.lookAt(l.position.x, 0, l.position.z); g.add(l);
    }
  }
  if (p.areaStrip && bounds?.strip) {
    for (const s of bounds.strip) { const l = new THREE.RectAreaLight(p.areaStrip.color, p.areaStrip.intensity, s.w, s.h); l.position.set(...s.pos); l.lookAt(...s.look); g.add(l); }
  }
  return { group: g, key, preset: p, lightDir: dir };
}
