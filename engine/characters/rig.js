// Vector building blocks for flat ink characters: screen-constant-width ribbons
// (limbs and outlines), shaded fill meshes, and the shadow-proxy mirror.
import * as THREE from 'three';

export const INK = new THREE.Color('#231a17');

// ---------- geometry helpers ----------
export function bezierPts(p0, c, p1, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
    out.push([a * p0[0] + b * c[0] + d * p1[0], a * p0[1] + b * c[1] + d * p1[1]]);
  }
  return out;
}
export function ellipsePts(cx, cy, rx, ry, n = 48, rot = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); }
  return out;
}
export function ensureCCW(pts) {
  let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s < 0 ? pts.slice().reverse() : pts;
}
export function bbox(pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}

// Polygon fill geometry (ShapeGeometry) from 2D points.
export function fillGeometry(pts) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(shape, 1);
}

// ---------- Stroke: ribbon mesh rebuilt every frame so width stays in screen pixels ----------
export class Stroke {
  constructor(material, z = 0) {
    this.geometry = new THREE.BufferGeometry();
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.position.z = z;
    this.mesh.frustumCulled = false;
  }
  update(pts, width, { closed = false, caps = true, taper = 0 } = {}) {
    const n = pts.length; if (n < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const pos = [], side = [], nrm = [], idx = [];
    const hw = width / 2;
    const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = P(i - 1), b = P(i + 1);
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      let nx = -ty, ny = tx; // left normal
      // miter scale from the segment normal
      let sx = b[0] - p[0], sy = b[1] - p[1]; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
      const dm = Math.abs(nx * -sy + ny * sx) || 1; const m = Math.min(1.6, 1 / dm);
      let w = hw * m;
      if (taper && !closed) { const u = i / (n - 1); w *= 1 - taper * Math.pow(Math.abs(u - 0.5) * 2, 3); }
      pos.push(p[0] + nx * w, p[1] + ny * w, 0, p[0] - nx * w, p[1] - ny * w, 0);
      // for CCW closed outlines the outward normal is the right normal (-left)
      nrm.push(-nx, -ny, -nx, -ny);
      side.push(-1, 1); // left (inner for CCW) = -1, right (outer) = +1
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = ((i + 1) % n) * 2;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    if (caps && !closed) { // round caps
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        const p = pts[i], q = pts[i === 0 ? 1 : n - 2];
        let tx = (p[0] - q[0]), ty = (p[1] - q[1]); const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const c = pos.length / 3; pos.push(p[0], p[1], 0); nrm.push(tx, ty); side.push(0);
        const K = 8, base = Math.atan2(ty, tx);
        let w = hw; if (taper) w *= 1 - taper;
        for (let k = 0; k <= K; k++) { const ang = base - Math.PI / 2 + Math.PI * k / K; pos.push(p[0] + Math.cos(ang) * w, p[1] + Math.sin(ang) * w, 0); nrm.push(Math.cos(ang), Math.sin(ang)); side.push(1); }
        for (let k = 0; k < K; k++) idx.push(c, c + 1 + k, c + 2 + k);
      }
    }
    const g = this.geometry;
    const setA = (name, arr, size) => {
      const cur = g.getAttribute(name);
      if (cur && cur.array.length === arr.length) { cur.array.set(arr); cur.needsUpdate = true; }
      else g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), size));
    };
    setA('position', pos, 3); setA('nrm', nrm, 2); setA('side', side, 1);
    const ci = g.getIndex();
    if (ci && ci.array.length === idx.length) { ci.array.set(idx); ci.needsUpdate = true; } else g.setIndex(idx);
    g.computeBoundingSphere();
  }
}

// ---------- Materials ----------
// Fill: flat colour + vertical gradient + light-side/shadow-side crescent + soft highlight,
// tinted by the scene's ambient colour, optional overlay map (face / outfit details).
export function fillMaterial(color, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uShadeCol: { value: new THREE.Color(opts.shadeCol || '#d8d9e2') },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uShade: { value: 1 },
      uLight: { value: new THREE.Vector2(0.6, 0.5).normalize() },
      uBox: { value: new THREE.Vector4(-0.5, -0.5, 0.5, 0.5) },
      uMap: { value: null }, uHasMap: { value: 0 },
      uMapBox: { value: new THREE.Vector4(-0.5, -0.5, 0.5, 0.5) },
      uCrescent: { value: opts.crescent ?? 0.6 },
      uGrad: { value: opts.grad ?? 0.1 },
      uHi: { value: opts.hi ?? 0.22 },
      uRimCol: { value: new THREE.Color(0) }, uRimAmt: { value: 0 }, uRimDir: { value: new THREE.Vector2(0, -1) },
      uFlash: { value: new THREE.Color(0) },
    },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 uColor, uShadeCol, uTint, uRimCol, uFlash; uniform float uShade, uCrescent, uGrad, uHi, uHasMap, uRimAmt;
      uniform vec2 uLight, uRimDir; uniform vec4 uBox, uMapBox; uniform sampler2D uMap; varying vec2 vP;
      void main(){
        vec2 c = (uBox.xy+uBox.zw)*.5, h = (uBox.zw-uBox.xy)*.5;
        vec2 p = (vP - c)/h;
        vec3 col = uColor;
        col *= 1. - uGrad*(1. - (p.y*.5+.5));
        float cres = smoothstep(0.92, 1.28, length(p - uLight*0.34));
        col = mix(col, col*uShadeCol*1.02, cres*uCrescent);
        float hi = 1. - smoothstep(0.0, 0.32, length(p - uLight*0.5 - vec2(0.,0.05)));
        col += hi*uHi*0.5;
        float rim = uRimAmt*smoothstep(0.55, 1.0, dot(normalize(p+1e-4), uRimDir))*smoothstep(0.6,1.,length(p));
        col = mix(col, uRimCol, clamp(rim,0.,0.85));
        if (uHasMap > 0.5) {
          vec2 uv = (vP - uMapBox.xy)/(uMapBox.zw - uMapBox.xy);
          if (uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.) { vec4 m = texture2D(uMap, uv); col = mix(col, m.rgb, m.a); }
        }
        col *= uTint * uShade;
        col += uFlash;
        gl_FragColor = vec4(col, 0.);
        #include <colorspace_fragment>
      }`,
  });
}
// Ink stroke with optional rim-light on the outer edge facing a practical light.
export function strokeMaterial(color = INK) {
  return new THREE.ShaderMaterial({
    uniforms: { uInk: { value: new THREE.Color(color) }, uRimCol: { value: new THREE.Color(0) }, uRimAmt: { value: 0 }, uRimDir: { value: new THREE.Vector2(0, -1) }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `attribute vec2 nrm; attribute float side; varying vec2 vN; varying float vS; void main(){ vN=nrm; vS=side; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uInk,uRimCol,uTint; uniform float uRimAmt; uniform vec2 uRimDir; varying vec2 vN; varying float vS;
      void main(){ float r = uRimAmt*smoothstep(0.25,0.8,dot(normalize(vN+1e-5),uRimDir))*smoothstep(-0.2,0.9,vS);
        vec3 ink = uInk*mix(vec3(1.),uTint,0.35);
        gl_FragColor = vec4(mix(ink,uRimCol,clamp(r,0.,1.)),0.);
        #include <colorspace_fragment>
      }`,
  });
}
// Flat display-referred colour (hands, sparks) and flat textured cut-outs (held props); alpha 0 marks
// them as character pixels so the tone-map pass leaves them exactly as authored.
export function flatMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: `void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 0.);
      #include <colorspace_fragment>
    }`,
  });
}
export function flatMapMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < 0.5) discard; gl_FragColor = vec4(t.rgb, 0.);
      #include <colorspace_fragment>
    }`,
  });
}

// ---------- Shadow proxy: invisible mirror of the rig that casts the flat cut-out shadow ----------
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
proxyMat.shadowSide = THREE.DoubleSide;
export function buildProxy(src) {
  const dst = src.isMesh ? new THREE.Mesh(src.geometry, proxyMat) : new THREE.Object3D();
  if (src.isMesh) { dst.castShadow = true; dst.frustumCulled = false; dst.userData.src = src; }
  for (const c of src.children) { if (c.userData.noShadow) continue; dst.add(buildProxy(c)); }
  dst.userData.src = src;
  return dst;
}
export function syncProxy(dst) {
  const s = dst.userData.src;
  dst.position.copy(s.position); dst.quaternion.copy(s.quaternion); dst.scale.copy(s.scale);
  dst.visible = s.visible;
  if (s.isMesh && dst.geometry !== s.geometry) dst.geometry = s.geometry;
  for (const c of dst.children) syncProxy(c);
}
