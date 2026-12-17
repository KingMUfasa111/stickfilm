// buildStudio: neutral grey test stage for turnaround sheets (with a foreground bar for occlusion checks).
import * as THREE from 'three';
import { rbox, cyl, painted, paint } from './common.js';

export function buildStudio(opts = {}) {
  const g = new THREE.Group(); g.name = 'set:studio';
  rbox(14, 0.1, 10, painted('plain', { color: '#8a8c92', size: 1024, grime: 0.4 }, { repeat: [3, 3] }), { parent: g, pos: [0, -0.05, -2] });
  rbox(14, 9, 0.1, painted('panel', { color: '#a7a9b0', nx: 4, ny: 2 }, { repeat: [3, 1] }), { parent: g, pos: [0, 4.5, -4] });
  if (opts.bar !== false) cyl(0.04, 0.04, 3, paint('#d9342b'), { parent: g, pos: [opts.barX ?? 0.35, 1.5, 0.9] });
  return { group: g, bounds: { center: [0, 1, 0], radius: 5 }, anchors: {}, screens: {}, update() {} };
}
