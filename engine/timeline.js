// Film runner: film.json → deterministic renderFrame(i).
import * as THREE from 'three';
import { SETS } from './sets/index.js';
import { buildLights, PRESETS } from './lighting.js';
import { Character } from './characters/Character.js';
import { createFX } from './fx/particles.js';
import { cameraPose, applyCamera } from './camera.js';
import { Post } from './post.js';
import { Captions } from './captions.js';
import { Compositor, transitionState } from './transitions.js';
import { boilOutlines } from './materials/painted.js';
import { W, H } from './renderer.js';
import { ease, clamp, lerp } from './util.js';

function keepAlpha(root) {
  root.traverse((o) => {
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) if (m.blending === THREE.AdditiveBlending) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  });
}

const WORD_RE = /^([we]):(\d+)([+-][\d.]+)?$/;

export class Film {
  constructor(renderer, data) {
    this.r = renderer; this.data = data; this.fps = data.fps || 30;
    this.words = data.words || [];
    this.timing = { visemes: data.visemes || [] };
    this.post = new Post(renderer);
    this.comp = new Compositor(renderer);
    this.captions = new Captions(this.words, data.emphasis || []);
    this.scenes = new Map(); this.layers = new Map();
    this.camera = new THREE.PerspectiveCamera(40, W / H, 0.03, 900);
    this.rtScreen = new THREE.WebGLRenderTarget(512, 896, { type: THREE.UnsignedByteType });
    this.resolveShots();
  }
  wordTime(m, rel) {
    const [, kind, idx, off] = m; const w = this.words[+idx];
    if (!w) throw new Error('bad word ref ' + m[0]);
    return (kind === 'e' ? w.t1 : w.t0) + (off ? parseFloat(off) : 0) - rel;
  }
  resolveTimes(obj, rel) {
    if (typeof obj === 'string') { const m = obj.match(WORD_RE); return m ? this.wordTime(m, rel) : obj; }
    if (Array.isArray(obj)) return obj.map((o) => this.resolveTimes(o, rel));
    if (obj && typeof obj === 'object') { const o = {}; for (const k in obj) o[k] = this.resolveTimes(obj[k], rel); return o; }
    return obj;
  }
  resolveShots() {
    const shots = this.data.shots;
    for (const s of shots) {
      if (typeof s.at === 'string') { const m = s.at.match(WORD_RE); s.t0 = this.wordTime(m, 0) - (s.lead ?? 0.05); }
      else if (s.t0 === undefined) s.t0 = s.at ?? 0;
    }
    shots[0].t0 = 0;
    this.duration = this.data.duration || (this.words.length ? this.words[this.words.length - 1].t1 + 0.7 : 10);
    shots.forEach((s, i) => { s.t1 = i < shots.length - 1 ? shots[i + 1].t0 : this.duration; });
    for (const s of shots) {
      const raw = s; const r = this.resolveTimes({ camera: raw.camera, actors: raw.actors, fx: raw.fx, setState: raw.setState, sfx: raw.sfx, keyScale: raw.keyScale, look: raw.look, dof: raw.dof, screens: raw.screens, charLight: raw.charLight }, s.t0);
      Object.assign(s, r);
      s.dur = s.t1 - s.t0;
    }
    this.shots = shots;
    this.frameCount = Math.ceil(this.duration * this.fps);
    const last = this.words[this.words.length - 1];
    this.stamp = this.data.stamp ? { t: last ? last.t1 : this.duration - 0.6, ...this.data.stamp } : null;
  }
  sceneFor(shot) {
    const key = shot.set + JSON.stringify(shot.setOpts || {}) + '|' + shot.lighting;
    if (this.scenes.has(key)) return this.scenes.get(key);
    const scene = new THREE.Scene();
    const set = SETS[shot.set](shot.setOpts || {});
    scene.add(set.group);
    const L = buildLights(shot.lighting, set.bounds);
    scene.add(L.group);
    const p = L.preset;
    scene.background = new THREE.Color(p.bg || '#000000');
    if (p.fog) scene.fog = new THREE.Fog(p.fog.color, p.fog.near, p.fog.far);
    keepAlpha(scene);
    const S = { key, scene, set, lights: L, preset: p, baseKey: L.key.intensity };
    this.scenes.set(key, S);
    return S;
  }
  layerFor(shot) {
    if (this.layers.has(shot.id)) return this.layers.get(shot.id);
    const S = this.sceneFor(shot);
    const group = new THREE.Group(); group.name = 'shot:' + shot.id; S.scene.add(group);
    const actors = (shot.actors || []).map((a) => {
      const def = this.data.cast[a.cast || a.id];
      if (!def) throw new Error('unknown cast ' + (a.cast || a.id));
      const c = new Character(a.id, def); group.add(c.root); return { c, spec: a };
    });
    const fx = (shot.fx || []).map((f) => { const o = createFX(f); if (o) group.add(o.obj); return o; }).filter(Boolean);
    keepAlpha(group);
    const L = { group, actors, fx, scene: S };
    this.layers.set(shot.id, L);
    return L;
  }
  stateAt(spec, t) {
    const out = {};
    for (const k in spec || {}) {
      const v = spec[k];
      if (Array.isArray(v) && v.length && typeof v[0] === 'object' && 'at' in v[0]) {
        let cur = v[0], nxt = null;
        for (let i = 0; i < v.length; i++) { if (v[i].at <= t) { cur = v[i]; nxt = v[i + 1] || null; } }
        if (t < v[0].at) { out[k] = v[0].v; continue; }
        if (typeof cur.v === 'number' && nxt && typeof nxt.v === 'number' && nxt.ease !== 'step') {
          const d = nxt.dur ?? (nxt.at - cur.at); const k2 = clamp((t - (nxt.at - d)) / d);
          out[k] = t >= nxt.at - d ? lerp(cur.v, nxt.v, (ease[nxt.ease] || ease.inOutCubic)(k2)) : cur.v;
        } else out[k] = cur.v;
      } else out[k] = v;
    }
    return out;
  }
  resolvePosFor(layer, set) {
    return (ref, t) => {
      if (!ref) return null;
      if (Array.isArray(ref)) return new THREE.Vector3(...ref);
      const [kind, id, part, ox, oy, oz] = String(ref).split(':');
      const off = new THREE.Vector3(+ox || 0, +oy || 0, +oz || 0);
      if (kind === 'anchor') return new THREE.Vector3(...set.anchors[id]).add(new THREE.Vector3(+part || 0, +ox || 0, +oy || 0));
      if (kind === 'actor') {
        const a = layer.actors.find((x) => x.spec.id === id); if (!a) return null;
        const c = a.c;
        if (part === 'handR') return c.handWorld.R.clone().add(off);
        if (part === 'handL') return c.handWorld.L.clone().add(off);
        if (part === 'head') return c.headWorld.clone().add(off);
        if (part === 'tip') return (c.propMesh.visible ? c.propTipWorld : c.handWorld.R).clone().add(off);
        return c.root.position.clone().add(off);
      }
      return null;
    };
  }
  // Render one shot at shot-time t into the post chain; returns the output texture.
  renderShot(shot, t, frame, opts = {}) {
    const S = this.sceneFor(shot); const layer = this.layerFor(shot);
    for (const [id, l] of this.layers) if (l.scene === S) l.group.visible = id === shot.id;
    const tAbs = shot.t0 + t;
    const state = this.stateAt(shot.setState, t);
    S.set.update(tAbs, state, frame);
    // in-shot lighting changes
    const ks = shot.keyScale ? this.stateAt({ k: shot.keyScale }, t).k : 1;
    S.lights.key.intensity = S.baseKey * ks;
    const cam = this.camera; cam.aspect = W / H;
    const resolveTarget = (id, tt) => { const a = layer.actors.find((x) => x.spec.id === id); if (!a) return null; const st = a.c.evaluate(a.spec, tt, shot.t0 + tt, this.timing); return new THREE.Vector3(...st.pos); };
    const cp = cameraPose(shot.camera || {}, t, shot.dur, resolveTarget);
    applyCamera(cam, cp);
    // screens showing another shot (screenReveal)
    if (shot.screens && !opts.nested) {
      for (const name in shot.screens) {
        const ref = shot.screens[name]; const scr = S.set.screens[name]; if (!scr) continue;
        if (ref.shot) {
          const src = this.shots.find((s) => s.id === ref.shot);
          const tex = this.renderShot(src, (ref.t ?? src.dur) + t, frame, { nested: true, noSSAO: true });
          this.comp.copy(tex, this.rtScreen);
          scr.setExternal(this.rtScreen.texture);
          applyCamera(cam, cp);
          for (const [id, l] of this.layers) if (l.scene === S) l.group.visible = id === shot.id;
          S.set.update(tAbs, state, frame);
        }
      }
    }
    // characters
    const p = S.preset; const cl = shot.charLight || {};
    const Ld = S.lights.lightDir.clone().transformDirection(cam.matrixWorldInverse);
    const ctxBase = { camera: cam, viewH: H, t: tAbs, light2: [Ld.x, Ld.y], lightDirWorld: S.lights.lightDir, tint: new THREE.Color(cl.tint || p.tint || '#ffffff'), shade: cl.shade ?? p.shade ?? 1, rim: cl.rim || null };
    for (const a of layer.actors) {
      const st = a.c.evaluate(a.spec, t, tAbs, this.timing);
      a.c.update(st, { ...ctxBase, shade: a.spec.shade ?? ctxBase.shade, rim: a.spec.rim || ctxBase.rim, tint: a.spec.tint ? new THREE.Color(a.spec.tint) : ctxBase.tint });
    }
    const resolvePos = this.resolvePosFor(layer, S.set);
    for (const f of layer.fx) f.update(t, { resolvePos });
    boilOutlines(frame);
    const look = { ...p, ...(shot.look || {}), bloom: { ...(p.bloom || {}), ...(shot.look?.bloom || {}) }, grade: { ...(p.grade || {}), ...(shot.look?.grade || {}) } };
    const ov = shot.overlay ? this.stateAt({ o: shot.overlay }, t).o : null;
    return this.post.render(S.scene, cam, look, frame, { dof: shot.dof, noSSAO: opts.noSSAO, overlay: shot.overlayColor, overlayAmt: ov || 0 });
  }
  renderInto(target, shot, t, frame, blur) {
    if (!blur) { const tex = this.renderShot(shot, t, frame); this.comp.copy(tex, target); return; }
    const N = blur === 'whip' ? 9 : 5; this.comp.clear(this.comp.rtAcc); // whips travel far: more sub-frames, no strobing
    for (let k = 0; k < N; k++) { const tex = this.renderShot(shot, t + (k - (N - 1) / 2) / (N * this.fps), frame); this.comp.copy(tex, this.comp.rtAcc, 1 / N, true); }
    this.comp.copy(this.comp.rtAcc.texture, target);
  }
  renderFrame(i) {
    const fps = this.fps; let t = i / fps;
    let iris = 2, irisC = [0.5, 0.5];
    if (this.stamp && t >= this.stamp.t) {
      const since = t - this.stamp.t; const hold = 6 / fps, close = (this.stamp.frames || 14) / fps;
      t = this.stamp.t; // freeze the final frame
      const k = clamp((since - hold) / close);
      iris = k <= 0 ? 2 : lerp(0.75, 0.0, ease.inOutCubic(k));
      irisC = this.stamp.center || [0.5, 0.5];
    }
    const ts = transitionState(this.shots, t, fps);
    this.renderInto(this.comp.rtA, ts.a.shot, ts.a.t, i, ts.blur);
    if (iris < 1.5 && this.stamp.target) { // iris closes on the hero object, projected through the final camera
      const v = new THREE.Vector3(...this.stamp.target).project(this.camera); irisC = [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5];
    }
    if (ts.b) this.renderInto(this.comp.rtB, ts.b.shot, ts.b.t, i, false);
    this.comp.present({ a: this.comp.rtA.texture, b: ts.b ? this.comp.rtB.texture : null, mode: ts.mode, k: ts.k, amt: ts.amt, color: ts.color, center: ts.center, size: ts.size, zoom: ts.zoom, band: ts.band, iris, irisC });
    if (iris > 0.02) this.captions.render(this.r, i / fps, fps);
    return { shot: ts.a.shot.id, t };
  }
  shotAtFrame(i) { const t = i / this.fps; return this.shots.find((s) => t >= s.t0 && t < s.t1) || this.shots[this.shots.length - 1]; }
  // Every visual event gets a sound: explicit shot sfx + automatic ones from transitions, moves and acting.
  sfxEvents() {
    const ev = [...(this.data.sfx || [])];
    for (const s of this.shots) {
      for (const e of s.sfx || []) ev.push({ ...e, t: s.t0 + (e.at || 0) });
      const tin = typeof s.transitionIn === 'string' ? { type: s.transitionIn } : (s.transitionIn || {});
      if (tin.type === 'whipPan') ev.push({ t: s.t0 - 0.12, name: 'whoosh' });
      if (tin.type === 'flashCut') ev.push({ t: s.t0, name: tin.color && tin.color !== '#ffffff' ? 'alarm-hit' : 'hit' });
      if (tin.type === 'throughWindow' || tin.type === 'wipeByForeground') ev.push({ t: s.t0 - 0.2, name: 'whoosh-soft' });
      if (tin.type === 'dissolve') ev.push({ t: s.t0 - 0.15, name: 'shimmer' });
      if (s.camera?.snap) ev.push({ t: s.t0 + s.camera.snap.at, name: 'whoosh-short' });
      if (s.camera?.move === 'revealPullback') ev.push({ t: s.t0, name: 'whoosh-soft' });
      for (const a of s.actors || []) {
        if (a.popIn !== undefined) ev.push({ t: s.t0 + a.popIn, name: 'pop' });
        for (const k of a.poses || []) { if (k.impact && k.at >= 0) ev.push({ t: s.t0 + k.at, name: 'thud' }); if (k.pop && k.at >= 0) ev.push({ t: s.t0 + k.at, name: 'pop' }); }
      }
    }
    return ev.filter((e) => e.t >= 0 && e.t < this.duration).sort((a, b) => a.t - b.t);
  }
}
