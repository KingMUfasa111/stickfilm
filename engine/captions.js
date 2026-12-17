// One-word pop captions, rendered in their own orthographic overlay after post-processing.
import * as THREE from 'three';
import { W, H } from './renderer.js';
import { ease, clamp } from './util.js';

export class Captions {
  constructor(words, emphasis = []) {
    this.groups = groupWords(words);
    this.emph = new Set(emphasis);
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = 420;
    this.ctx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1);
    const m = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, 420), m);
    this.mesh.position.y = H / 2 - H * 0.70; // vertical centre at 70% of frame height
    this.scene.add(this.mesh);
    this.last = '';
  }
  groupAt(t) {
    let g = null;
    for (const gr of this.groups) { if (gr.t0 <= t + 1e-4) g = gr; else break; }
    if (!g) return null;
    if (t > g.hideAt) return null;
    return g;
  }
  render(renderer, t, fps) {
    const g = this.groupAt(t);
    const f = g ? Math.floor((t - g.t0) * fps + 1e-4) : 0;
    const key = g ? g.text + '|' + Math.min(f, 5) : '';
    if (key !== this.last) {
      this.last = key;
      const ctx = this.ctx; ctx.clearRect(0, 0, W, 420);
      if (g) {
        // pop: 0.6 → 1.08 → 1.0 over 4 frames (easeOutBack)
        const k = clamp(f / 4);
        const sc = f >= 4 ? 1 : 0.6 + 0.4 * ease.outBack(k, 2.6);
        const emph = g.idx.some((i) => this.emph.has(i));
        const size = 74 * (emph ? 1.15 : 1);
        ctx.save(); ctx.translate(W / 2, 210); ctx.scale(sc, sc);
        ctx.font = `800 ${size}px "Poppins"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.miterLimit = 2;
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowOffsetY = 4; ctx.shadowBlur = 6;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 18; // 9 px outside the glyph
        ctx.strokeText(g.text, 0, 0);
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = emph ? '#ffd84a' : '#ffffff';
        ctx.fillText(g.text, 0, 0);
        ctx.restore();
      }
      this.tex.needsUpdate = true;
    }
    if (!g) return;
    renderer.autoClear = false;
    renderer.render(this.scene, this.cam);
    renderer.autoClear = true;
  }
}

// Group very fast short words ("in the", "the trash") into 2–3 word captions.
function groupWords(words) {
  const out = [];
  let i = 0;
  while (i < words.length) {
    const g = { idx: [i], text: words[i].w, t0: words[i].t0, t1: words[i].t1 };
    let j = i + 1;
    while (j < words.length && g.idx.length < 3) {
      const w = words[j], prev = words[j - 1];
      const fast = (w.t1 - g.t0) < 0.42 && w.w.length <= 5 && words[g.idx[0]].w.length <= 4 && !/[.,?!:]$/.test(prev.w) && (g.text + ' ' + w.w).length <= 13;
      if (!fast) break;
      g.idx.push(j); g.text += ' ' + w.w; g.t1 = w.t1; j++;
    }
    out.push(g); i = j;
  }
  for (let k = 0; k < out.length; k++) {
    const next = out[k + 1];
    out[k].hideAt = next ? (next.t0 - out[k].t1 > 0.7 ? out[k].t1 + 0.3 : next.t0) : out[k].t1 + 0.5;
  }
  return out;
}
