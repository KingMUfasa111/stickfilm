// Post chain: Render → SSAO → Bloom → DOF (close-ups/macro only) → god rays (in-scene shaft meshes)
// → tone map (OutputPass) → colour grade (lift/gamma/gain, sat, split tone) → vignette → grain → FXAA.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { W, H } from './renderer.js';
import { mulberry32 } from './util.js';

// ACES (three's fitted RRT+ODT) for the world; pixels with alpha 0 are flat characters, already
// display-referred, and pass through untouched so their whites stay #fbfbf9. Then sRGB encode.
const ToneMapShader = {
  uniforms: { tDiffuse: { value: null }, uExposure: { value: 1.05 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uExposure; varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
    vec3 aces(vec3 c){
      const mat3 IN = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
      const mat3 OUT = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
      c *= uExposure/0.6; c = IN*c; c = RRTAndODTFit(c); c = OUT*c; return clamp(c,0.,1.);
    }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(0.41666))-0.055, step(0.0031308, c)); }
    void main(){
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = max(t.rgb, 0.);
      float m = clamp(t.a, 0., 1.);
      vec3 o = mix(clamp(c,0.,1.), aces(c), m);
      gl_FragColor = vec4(toSRGB(o), 1.);
    }`,
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uLift: { value: new THREE.Vector3(0, 0, 0) }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1 }, uContrast: { value: 1 },
    uSplitShadow: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSplitHigh: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSplitAmt: { value: 0 },
    uVignette: { value: 0.3 }, uGrain: { value: 0.025 }, uSeed: { value: 0 },
    uOverlay: { value: new THREE.Color(0, 0, 0) }, uOverlayAmt: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 uLift,uGamma,uGain,uSplitShadow,uSplitHigh,uOverlay; uniform float uSat,uContrast,uSplitAmt,uVignette,uGrain,uSeed,uOverlayAmt; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(443.897,441.423)+uSeed*0.1234); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = uGain*(c + uLift*(1.-c));
      c = pow(max(c,0.), 1./uGamma);
      c = (c-0.5)*uContrast+0.5;
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, uSat);
      vec3 split = mix(uSplitShadow, uSplitHigh, smoothstep(0.15,0.85,l)) - 0.5;
      c += split*uSplitAmt*2.*(0.5 - abs(l-0.5));
      c = mix(c, uOverlay, uOverlayAmt);
      vec2 d = vUv-0.5; d.x *= 0.5625/0.5625; float v = smoothstep(0.85, 0.25, length(d*vec2(1.0,0.85))*1.25);
      c *= mix(1., v, uVignette);
      c += (hash(vUv*vec2(1080.,1920.))-0.5)*uGrain;
      gl_FragColor = vec4(clamp(c,0.,1.),1.);
    }`,
};

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.renderToScreen = false;
    this.dummyScene = new THREE.Scene(); this.dummyCam = new THREE.PerspectiveCamera();
    this.renderPass = new RenderPass(this.dummyScene, this.dummyCam);
    // SSAOPass builds its sample kernel + noise with Math.random(): seed it so every browser gets the same kernel
    const rnd = Math.random; Math.random = mulberry32(0x55a0);
    this.ssao = new SSAOPass(this.dummyScene, this.dummyCam, W / 2, H / 2, 16);
    Math.random = rnd;
    this.ssao.kernelRadius = 0.18; this.ssao.minDistance = 0.0006; this.ssao.maxDistance = 0.04;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.5, 0.5, 0.85);
    this.bokeh = new BokehPass(this.dummyScene, this.dummyCam, { focus: 1.0, aperture: 0.002, maxblur: 0.008 });
    this.output = new ShaderPass(ToneMapShader);
    // keep the character mask (alpha) intact through bloom and DOF
    const bm = this.bloom.blendMaterial; bm.blending = THREE.CustomBlending; bm.blendSrc = THREE.SrcAlphaFactor; bm.blendDst = THREE.OneFactor; bm.blendSrcAlpha = THREE.ZeroFactor; bm.blendDstAlpha = THREE.OneFactor;
    const bk = this.bokeh.materialBokeh; bk.fragmentShader = bk.fragmentShader.replace('gl_FragColor.a = 1.0;', 'gl_FragColor.a = texture2D(tColor, vUv).a;'); bk.needsUpdate = true;
    this.grade = new ShaderPass(GradeShader);
    this.fxaa = new ShaderPass(FXAAShader);
    this.fxaa.material.uniforms.resolution.value.set(1 / W, 1 / H);
    for (const p of [this.renderPass, this.ssao, this.bloom, this.bokeh, this.output, this.grade, this.fxaa]) this.composer.addPass(p);
    this.useSSAO = true;
  }
  render(scene, camera, look, frame, opts = {}) {
    this.renderPass.scene = scene; this.renderPass.camera = camera;
    this.ssao.enabled = this.useSSAO && look.ssao !== false && !opts.noSSAO;
    if (this.ssao.enabled) { this.ssao.scene = scene; this.ssao.camera = camera; }
    const b = look.bloom || {};
    this.bloom.strength = b.strength ?? 0.5; this.bloom.threshold = b.threshold ?? 2.0; this.bloom.radius = b.radius ?? 0.35;
    this.bloom.enabled = this.bloom.strength > 0;
    this.bokeh.enabled = !!opts.dof;
    if (opts.dof) {
      this.bokeh.scene = scene; this.bokeh.camera = camera;
      const u = this.bokeh.uniforms; u.focus.value = opts.dof.focus; u.aperture.value = opts.dof.aperture ?? 0.004; u.maxblur.value = opts.dof.maxblur ?? 0.01;
      u.nearClip.value = camera.near; u.farClip.value = camera.far; u.aspect.value = camera.aspect;
    }
    this.output.uniforms.uExposure.value = look.exposure ?? 1.05;
    const g = look.grade || {}, u = this.grade.uniforms;
    u.uLift.value.set(...(g.lift || [0, 0, 0])); u.uGamma.value.set(...(g.gamma || [1, 1, 1])); u.uGain.value.set(...(g.gain || [1, 1, 1]));
    u.uSat.value = g.sat ?? 1.05; u.uContrast.value = g.contrast ?? 1.04;
    u.uSplitShadow.value.set(g.splitShadow || '#808080'); u.uSplitHigh.value.set(g.splitHigh || '#808080'); u.uSplitAmt.value = g.splitAmt ?? 0.15;
    u.uVignette.value = g.vignette ?? 0.3; u.uGrain.value = g.grain ?? 0.025; u.uSeed.value = frame % 97;
    u.uOverlay.value.set(opts.overlay || '#000000'); u.uOverlayAmt.value = opts.overlayAmt || 0;
    this.composer.render();
    return this.composer.readBuffer.texture;
  }
}
