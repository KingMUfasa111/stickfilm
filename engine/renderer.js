import * as THREE from 'three';

export const W = 1080, H = 1920;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // ACES applied in post (ToneMapShader) so characters can bypass it
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  return renderer;
}

// Focal length (full-frame equivalent, diagonal-matched) → vertical FOV for a 9:16 frame.
export function lensToFov(mm) {
  const diag = 43.27, vert = diag * 16 / Math.hypot(9, 16);
  return THREE.MathUtils.radToDeg(2 * Math.atan(vert / (2 * mm)));
}
