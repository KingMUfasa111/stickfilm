// Shared set-building helpers: beveled boxes, painted signs, animated screens, lathe parts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { painted, paintedTexture, paint, canvasTex, inkOutline, INK } from '../materials/painted.js';

export { painted, paintedTexture, paint, canvasTex, inkOutline, INK };
const geoCache = new Map();
export function rbox(w, h, d, mat, { bevel = 0.04, pos = [0, 0, 0], rot = [0, 0, 0], shadow = true, parent } = {}) {
  const r = Math.min(Math.min(w, h, d) * 0.45, Math.max(Math.min(w, h, d) * bevel, 0.004));
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join(',');
  let g = geoCache.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, 2, r); geoCache.set(key, g); }
  const m = new THREE.Mesh(g, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = shadow; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function mesh(geo, mat, { pos = [0, 0, 0], rot = [0, 0, 0], scale, shadow = true, parent } = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot);
  if (scale) Array.isArray(scale) ? m.scale.set(...scale) : m.scale.setScalar(scale);
  m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
export function cyl(rt, rb, h, mat, opts = {}) { return mesh(new THREE.CylinderGeometry(rt, rb, h, opts.seg || 24), mat, opts); }
export function lathe(profile, mat, opts = {}) { return mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), opts.seg || 40), mat, opts); }
export function plane(w, h, mat, opts = {}) { const m = mesh(new THREE.PlaneGeometry(w, h), mat, opts); m.castShadow = opts.shadow ?? false; return m; }

// Sign with big short readable text (painted canvas). style: {bg, fg, border, font, icon}
export function signTex(key, text, { w = 512, h = 256, bg = '#1d2a3a', fg = '#ffffff', size = 90, sub, subSize = 34, border = '#f5c518', icon, weight = 800, align = 'center' } = {}) {
  return canvasTex('sign:' + key, w, h, (ctx, W, H, r) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.03})`; ctx.beginPath(); ctx.ellipse(r() * W, r() * H, 30 + r() * 40, 8, r() * 3, 0, 7); ctx.fill(); }
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(6, H * 0.04); ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, W - ctx.lineWidth * 2, H - ctx.lineWidth * 2); }
    let x = align === 'left' ? W * 0.08 : W / 2;
    if (icon) { icon(ctx, W, H); }
    ctx.fillStyle = fg; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.font = `${weight} ${size}px "Poppins", sans-serif`;
    const lines = String(text).split('\n');
    const y0 = H / 2 - (lines.length - 1) * size * 0.55 - (sub ? subSize * 0.6 : 0);
    lines.forEach((l, i) => ctx.fillText(l, icon && align === 'center' ? x + W * 0.12 : x, y0 + i * size * 1.1, W * (icon ? 0.68 : 0.88)));
    if (sub) { ctx.font = `600 ${subSize}px "Poppins", sans-serif`; ctx.fillText(sub, icon && align === 'center' ? x + W * 0.12 : x, y0 + lines.length * size * 1.1 - size * 0.25 + subSize * 0.4); }
  });
}
export function signMesh(tex, w, h, { emissive = 0, pos, rot, parent, frame = true, frameColor = '#2a2a30' } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: emissive ? new THREE.Color('#ffffff') : new THREE.Color(0), emissiveMap: emissive ? tex : null, emissiveIntensity: emissive });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.z = frame ? 0.011 : 0; p.receiveShadow = true; g.add(p);
  if (frame) rbox(w + 0.03, h + 0.03, 0.02, paint(frameColor), { parent: g, shadow: false });
  if (pos) g.position.set(...pos); if (rot) g.rotation.set(...rot); if (parent) parent.add(g);
  g.userData.mat = mat;
  return g;
}
// No-smoking pictogram (original drawing): cigarette with smoke, red ring + slash.
export function noSmokingIcon(ctx, cx, cy, R, { lit = true } = {}) {
  ctx.save();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(cx - R * 0.62, cy + R * 0.02, R * 1.05, R * 0.2);
  ctx.fillStyle = '#e07a2a'; ctx.fillRect(cx + R * 0.43, cy + R * 0.02, R * 0.12, R * 0.2);
  ctx.strokeStyle = '#555'; ctx.lineWidth = R * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + R * 0.48, cy - R * 0.05); ctx.bezierCurveTo(cx + R * 0.3, cy - R * 0.25, cx + R * 0.62, cy - R * 0.35, cx + R * 0.45, cy - R * 0.6); ctx.stroke();
  ctx.strokeStyle = lit ? '#e0262b' : '#a33'; ctx.lineWidth = R * 0.16;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - R * 0.64, cy - R * 0.64); ctx.lineTo(cx + R * 0.64, cy + R * 0.64); ctx.stroke();
  ctx.restore();
}

// Animated screen: draw(ctx, W, H, t) is called each frame the screen is visible.
export class Screen {
  constructor(w, h, draw, { res = 512, intensity = 1.6, parent, pos, rot, bezel = true } = {}) {
    this.cv = document.createElement('canvas'); this.cv.width = res; this.cv.height = Math.round(res * h / w);
    this.ctx = this.cv.getContext('2d'); this.draw = draw;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: intensity, roughness: 0.25, metalness: 0.1 });
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.position.z = 0.0135; this.group.add(this.mesh);
    if (bezel) rbox(w + 0.04, h + 0.04, 0.025, paint('#1c1e24'), { parent: this.group, shadow: false });
    if (pos) this.group.position.set(...pos); if (rot) this.group.rotation.set(...rot); if (parent) parent.add(this.group);
    this.lastKey = null;
  }
  update(t, state) {
    const key = Math.floor(t * 15) + JSON.stringify(state || {});
    if (key === this.lastKey) return; this.lastKey = key;
    this.ctx.save(); this.draw(this.ctx, this.cv.width, this.cv.height, t, state || {}); this.ctx.restore();
    this.tex.needsUpdate = true;
  }
  setExternal(tex) { this.mat.emissiveMap = tex || this.tex; this.mat.needsUpdate = true; }
}

export function emissiveMat(color, intensity = 2) { return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.5 }); }

// Volumetric god-ray shaft: additive cone/box with scrolling noise.
export function godRay(from, to, w0, w1, color = '#fff1dc', opacity = 0.16) {
  const len = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).length();
  const geo = new THREE.CylinderGeometry(w0, w1, len, 4, 1, true); geo.rotateY(Math.PI / 4); geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uO: { value: opacity } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT,uO; uniform vec3 uC; varying vec2 vUv; varying vec3 vP;
      float h(float n){return fract(sin(n)*43758.5453);} float n1(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
      void main(){ float s = 0.65+0.35*n1(vUv.x*14.+uT*0.4)*n1(vUv.x*5.-uT*0.25+vUv.y*2.);
        float fade = smoothstep(0.,0.25,vUv.y)*smoothstep(0.,0.15,1.-vUv.y); float edge = sin(vUv.x*3.14159*4.)*0.5+0.5;
        gl_FragColor = vec4(uC*uO*s*fade*(0.6+0.4*edge), 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...from);
  const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  m.castShadow = false; m.receiveShadow = false; m.userData.godray = true;
  return m;
}
