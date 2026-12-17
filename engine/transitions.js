// Transition library + final compositor.
// cut, dissolve, screenReveal (handled in-scene), throughWindow, followObject (camera), whipPan, flashCut, wipeByForeground.
import * as THREE from 'three';
import { W, H } from './renderer.js';
import { ease, clamp } from './util.js';

const CompShader = {
  uniforms: {
    tA: { value: null }, tB: { value: null }, uMode: { value: 0 }, uK: { value: 0 },
    uColor: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: 0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uSize: { value: new THREE.Vector2(0.3, 0.2) }, uZoom: { value: 1 },
    uIris: { value: 2 }, uIrisC: { value: new THREE.Vector2(0.5, 0.5) }, uBand: { value: new THREE.Color('#3a3f4a') },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    uniform sampler2D tA,tB; uniform int uMode; uniform float uK,uAmt,uZoom,uIris; uniform vec3 uColor,uBand; uniform vec2 uCenter,uSize,uIrisC; varying vec2 vUv;
    float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){
      vec3 a = texture2D(tA, vUv).rgb; vec3 c = a;
      if (uMode==1) { vec3 b = texture2D(tB, vUv).rgb; c = mix(a,b,uK); }
      else if (uMode==2) { c = mix(a, uColor, uAmt); }
      else if (uMode==3) { // foreground object sweeps across the lens (soft-edged band), B revealed behind it
        vec3 b = texture2D(tB, vUv).rgb;
        float x = vUv.x + (vUv.y-0.5)*0.18; float edge = mix(1.25,-0.25,uK);
        float band = smoothstep(edge-0.2, edge-0.17, x)*(1.-smoothstep(edge+0.17, edge+0.2, x));
        c = x < edge ? a : b; // A left of the object, B right of it... object moving left
        c = mix(c, uBand*(0.75+0.25*sin(x*60.)), band);
      }
      else if (uMode==4) { // through a window/porthole: A punches in, B revealed inside the opening
        vec2 za = (vUv-uCenter)/uZoom+uCenter; a = texture2D(tA, za).rgb;
        vec3 b = texture2D(tB, vUv).rgb;
        vec2 p = (vUv-uCenter)*vec2(1.,1.7777);
        float d = rbox(p, uSize*uZoom, 0.08*uZoom);
        float m = 1.-smoothstep(-0.004, 0.004, d);
        c = mix(a, b, m);
        c = mix(c, vec3(0.137,0.102,0.09), (1.-smoothstep(0.0,0.012*uZoom,abs(d)))*step(0.,uK)*0.9*(1.-m*0.0));
      }
      // ink-circle iris stamp
      if (uIris < 1.5) {
        vec2 p = (vUv-uIrisC)*vec2(1.,1.7777); float d = length(p);
        float ring = smoothstep(uIris-0.012, uIris-0.006, d)*(1.-smoothstep(uIris+0.006,uIris+0.012,d));
        c = d > uIris ? vec3(0.02,0.015,0.015) : c;
        c = mix(c, vec3(0.137,0.102,0.09), ring);
      }
      gl_FragColor = vec4(c,1.);
    }`,
};

export class Compositor {
  constructor(renderer) {
    this.renderer = renderer;
    const mk = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
    this.rtA = mk(); this.rtB = mk(); this.rtAcc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); this.rtTmp = mk();
    this.mat = new THREE.ShaderMaterial({ ...CompShader, uniforms: THREE.UniformsUtils.clone(CompShader.uniforms), depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.copyMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, w: { value: 1 } }, vertexShader: CompShader.vertexShader, fragmentShader: `uniform sampler2D t; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t,vUv).rgb*w, 1.); }`, depthTest: false, depthWrite: false });
    this.copyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copyMat); this.copyScene = new THREE.Scene(); this.copyScene.add(this.copyQuad);
  }
  copy(tex, target, w = 1, additive = false) {
    this.copyMat.uniforms.t.value = tex; this.copyMat.uniforms.w.value = w;
    this.copyMat.blending = additive ? THREE.AdditiveBlending : THREE.NoBlending; this.copyMat.transparent = additive;
    const r = this.renderer; r.setRenderTarget(target);
    if (!additive) r.clear(); r.autoClear = false; r.render(this.copyScene, this.cam); r.autoClear = true;
  }
  clear(target) { this.renderer.setRenderTarget(target); this.renderer.setClearColor(0x000000, 1); this.renderer.clear(); }
  present(opts) {
    const u = this.mat.uniforms;
    u.tA.value = opts.a; u.tB.value = opts.b || opts.a;
    u.uMode.value = opts.mode || 0; u.uK.value = opts.k || 0; u.uAmt.value = opts.amt || 0;
    if (opts.color) u.uColor.value.set(opts.color);
    if (opts.center) u.uCenter.value.set(...opts.center);
    if (opts.size) u.uSize.value.set(...opts.size);
    u.uZoom.value = opts.zoom || 1;
    if (opts.band) u.uBand.value.set(opts.band);
    u.uIris.value = opts.iris ?? 2; if (opts.irisC) u.uIrisC.value.set(...opts.irisC);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.cam);
  }
}

// Given shots with resolved t0/t1 and transitionIn specs, describe what to draw at time t.
// Returns {a: {shot, t}, b?: {shot, t}, mode, k, amt, color, ...}
export function transitionState(shots, t, fps) {
  let i = shots.findIndex((s) => t >= s.t0 && t < s.t1);
  if (i < 0) i = t < shots[0].t0 ? 0 : shots.length - 1;
  const cur = shots[i], next = shots[i + 1], prev = shots[i - 1];
  const F = 1 / fps;
  const st = { a: { shot: cur, t: t - cur.t0 }, mode: 0 };
  // incoming transition of the current shot
  const tin = cur.transitionIn || { type: 'cut' };
  const tt = typeof tin === 'string' ? { type: tin } : tin;
  const since = t - cur.t0;
  if (prev && tt.type === 'dissolve') {
    const d = (tt.frames || 10) * F;
    if (since < d / 2) { st.a = { shot: prev, t: t - prev.t0 }; st.b = { shot: cur, t: since }; st.mode = 1; st.k = ease.inOutSine(clamp((since + d / 2) / d)); }
  }
  if (next) {
    const nt = typeof next.transitionIn === 'string' ? { type: next.transitionIn } : (next.transitionIn || { type: 'cut' });
    const until = next.t0 - t;
    if (nt.type === 'dissolve') { const d = (nt.frames || 10) * F; if (until <= d / 2) { st.b = { shot: next, t: t - next.t0 }; st.mode = 1; st.k = ease.inOutSine(clamp((d / 2 - until) / d)); } }
    if (nt.type === 'throughWindow') { const d = (nt.frames || 14) * F; if (until <= d) { const k = clamp(1 - until / d); st.b = { shot: next, t: t - next.t0 }; st.mode = 4; st.k = k; st.zoom = 1 + ease.inCubic(k) * 4.5; st.center = nt.center || [0.5, 0.5]; st.size = nt.size || [0.12, 0.1]; } }
    if (nt.type === 'wipeByForeground') { const d = (nt.frames || 8) * F; if (until <= d / 2) { st.b = { shot: next, t: t - next.t0 }; st.mode = 3; st.k = clamp((d / 2 - until) / d); st.band = nt.color; } }
  }
  if (prev && tt.type === 'wipeByForeground') { const d = (tt.frames || 8) * F; if (since < d / 2) { st.a = { shot: prev, t: t - prev.t0 }; st.b = { shot: cur, t: since }; st.mode = 3; st.k = clamp((since + d / 2) / d); st.band = tt.color; } }
  if (tt.type === 'flashCut' && since < (tt.frames || 3) * F) { st.mode = 2; st.color = tt.color || '#ffffff'; st.amt = 0.9 * (1 - since / ((tt.frames || 3) * F)); }
  // motion blur on whips and snap zooms
  st.blur = false;
  if (tt.type === 'whipPan' && since < 5 * F) st.blur = 'whip';
  if (next) { const nt = typeof next.transitionIn === 'object' ? next.transitionIn : { type: next.transitionIn }; if (nt.type === 'whipPan' && next.t0 - t <= 5 * F) st.blur = 'whip'; }
  if (cur.camera?.snap && since >= cur.camera.snap.at - F && since < cur.camera.snap.at + 4 * F) st.blur = true;
  return st;
}
