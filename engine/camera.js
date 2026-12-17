// Camera direction: every shot moves. Moves are pure functions of shot time.
import * as THREE from 'three';
import { lensToFov } from './renderer.js';
import { ease, clamp, lerp, lerp3, fbm1 } from './util.js';

const V = (a) => new THREE.Vector3(...a);

// spec fields: move, from, to, lookAt, lookAtTo, lens, lensTo, arc (deg), roll, handheld (deg),
// snap {at, factor}, track (actor id) + offset/offsetTo, follow (fx/prop target), ease
export function cameraPose(spec, t, dur, resolveTarget) {
  const uRaw = t / Math.max(dur, 1e-3);
  const u = clamp(uRaw);
  const eFn = ease[spec.ease] || (spec.move === 'revealPullback' ? ease.inOutCubic : ease.inOutSine);
  // extrapolate gently beyond the shot so transitions keep both shots moving
  const e = eFn(u) + (uRaw - u) * 0.9;
  let from = V(spec.from || [0, 1.4, 3]);
  let look = V(spec.lookAt || [0, 1.2, 0]);
  let lookTo = spec.lookAtTo ? V(spec.lookAtTo) : look.clone();
  let to;
  if (spec.to) to = V(spec.to);
  else {
    const d = look.clone().sub(from);
    const amt = { pushIn: 0.07, pullOut: -0.08, revealPullback: -0.6 }[spec.move] ?? 0.05; // default: slow push-in
    to = from.clone().addScaledVector(d, amt);
  }
  if (spec.track && resolveTarget) {
    const p = resolveTarget(spec.track, t);
    if (p) {
      const off0 = V(spec.offset || [0, 0.3, 2.6]), off1 = spec.offsetTo ? V(spec.offsetTo) : off0.clone().multiplyScalar(0.94);
      const lk = p.clone().add(V(spec.lookOffset || [0, 1.1, 0]));
      look = lk; lookTo = lk.clone();
      from = lk.clone().add(off0); to = lk.clone().add(off1);
    }
  }
  const pos = from.clone().lerp(to, e);
  const tgt = look.clone().lerp(lookTo, e);
  // gentle arc (default 2°) around the look target
  const arcDeg = spec.arc ?? ({ arcLeft: -14, arcRight: 14 }[spec.move] ?? 2);
  const ang = THREE.MathUtils.degToRad(arcDeg) * (e - 0.5);
  const rel = pos.clone().sub(tgt);
  rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
  pos.copy(tgt).add(rel);
  let fov = lensToFov(lerp(spec.lens || 40, spec.lensTo || spec.lens || 40, e));
  // snap zoom: 4-frame punch-in, easeOutExpo
  let yawOff = 0, pitchOff = 0, roll = THREE.MathUtils.degToRad(spec.roll || 0);
  if (spec.snap) {
    const k = clamp((t - spec.snap.at) / (4 / 30));
    fov *= lerp(1, spec.snap.factor ?? 0.72, ease.outExpo(k));
  }
  if (spec.handheld) {
    const a = THREE.MathUtils.degToRad(spec.handheld);
    yawOff += fbm1(t * 1.7, 11) * a; pitchOff += fbm1(t * 1.9, 23) * a * 0.8; roll += fbm1(t * 1.3, 37) * a * 0.5;
  }
  if (spec.whipOut) { const k = clamp((t - (dur - spec.whipOut.frames / 30)) / (spec.whipOut.frames / 30)); yawOff += spec.whipOut.dir * THREE.MathUtils.degToRad(38) * ease.inCubic(k); }
  if (spec.whipIn) { const k = clamp(t / (spec.whipIn.frames / 30)); yawOff -= spec.whipIn.dir * THREE.MathUtils.degToRad(38) * (1 - ease.outExpo(k)); }
  return { pos, target: tgt, fov, yawOff, pitchOff, roll };
}

export function applyCamera(camera, cp) {
  camera.position.copy(cp.pos);
  camera.fov = cp.fov; camera.updateProjectionMatrix();
  camera.up.set(0, 1, 0);
  camera.lookAt(cp.target);
  if (cp.yawOff || cp.pitchOff || cp.roll) {
    camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), cp.yawOff);
    camera.rotateX(cp.pitchOff);
    camera.rotateZ(cp.roll);
  }
  camera.updateMatrixWorld(true);
}
