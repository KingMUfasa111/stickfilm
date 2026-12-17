// buildLavatory: airliner lavatory as a cut-away diorama (camera-side wall removed).
// opts: {cutaway: bool, night: bool}. state: {lidUp, led, binFire, flapOpen}
import * as THREE from 'three';
import { rbox, mesh, cyl, lathe, plane, painted, paint, canvasTex, inkOutline, signTex, signMesh, noSmokingIcon, emissiveMat } from './common.js';

export function buildLavatory(opts = {}) {
  const g = new THREE.Group(); g.name = 'set:lavatory';
  const night = !!opts.night;
  const X = 0.85, Z = 0.85, HT = 2.15;
  const wallMat = painted('panel', { color: '#ece9e1', nx: 2, ny: 3, rivets: false }, { roughness: 0.5 });
  // floor
  rbox(2 * X + 0.2, 0.1, 2 * Z + 0.2, painted('tiles', { color: '#8d929c', nx: 6, ny: 6, size: 1024 }, { roughness: 0.7 }), { parent: g, pos: [0, -0.05, 0], bevel: 0.01 });
  // walls: back (z=-Z), left (x=-X), right (x=+X); ceiling
  rbox(2 * X + 0.2, HT, 0.1, wallMat, { parent: g, pos: [0, HT / 2, -Z - 0.05], bevel: 0.01, shadow: false });
  rbox(0.1, HT, 2 * Z + 0.2, wallMat, { parent: g, pos: [-X - 0.05, HT / 2, 0], bevel: 0.01, shadow: false });
  if (!opts.cutaway) rbox(0.1, HT, 2 * Z + 0.2, wallMat, { parent: g, pos: [X + 0.05, HT / 2, 0], bevel: 0.01, shadow: false });
  else {
    // cut-away wall: show the layers inside the wall (cross-section strata, outlined story object)
    const strata = painted('soil', { bands: [['#ece9e1', 0.14], ['#3a3f4a', 0.06], ['#e3c873', 0.5], ['#8f97a6', 0.1], ['#c9ced6', 0.2]], size: 512 }, { roughness: 0.8 });
    for (const [z, d] of [[-0.62, 0.66], [0.55, 0.8]]) {
      const w = rbox(0.34, HT, d, strata, { parent: g, pos: [X + 0.17, HT / 2, z], bevel: 0.01 });
      inkOutline(w, 0.006, 0.8);
    }
    rbox(0.34, 0.6, 0.6, strata, { parent: g, pos: [X + 0.17, HT - 0.3, -0.0], bevel: 0.01 });
    // wiring + duct running inside the wall
    cyl(0.05, 0.05, 2 * Z, paint('#9aa3b0'), { parent: g, pos: [X + 0.2, 1.75, 0], rot: [Math.PI / 2, 0, 0] });
    for (const [c, y] of [['#d9342b', 1.55], ['#2f5fd0', 1.5], ['#f5c518', 1.45]]) cyl(0.01, 0.01, 2 * Z, paint(c), { parent: g, pos: [X + 0.12, y, 0], rot: [Math.PI / 2, 0, 0] });
  }
  rbox(2 * X + 0.2, 0.08, 2 * Z + 0.2, paint('#f2f0ea'), { parent: g, pos: [0, HT + 0.04, 0], bevel: 0.01, shadow: false });
  // ceiling light panel
  rbox(0.9, 0.03, 0.4, emissiveMat(night ? '#c8d4ff' : '#f2f7ff', night ? 1.5 : 3.2), { parent: g, pos: [0, HT - 0.02, -0.25], shadow: false });
  // toilet (hero prop): lathe bowl, seat ring, raised lid with sticker
  const toilet = new THREE.Group(); toilet.position.set(-0.3, 0, -0.5); g.add(toilet);
  const steelWhite = new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.28, metalness: 0.05 });
  const bowl = lathe([[0.0, 0.0], [0.17, 0.0], [0.19, 0.08], [0.16, 0.18], [0.2, 0.32], [0.25, 0.42], [0.25, 0.45], [0.0, 0.45]], steelWhite, { parent: toilet, seg: 36 });
  bowl.scale.set(1, 1, 1.18); inkOutline(bowl, 0.008, 0.85);
  const seatRing = mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 32), paint('#e9e7e2'), { parent: toilet, pos: [0, 0.47, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 1.2, 1] }); inkOutline(seatRing, 0.006, 0.85);
  const lidPivot = new THREE.Object3D(); lidPivot.position.set(0, 0.48, -0.22); toilet.add(lidPivot);
  const lidTex = canvasTex('lid', 512, 600, (ctx, W, H) => { ctx.fillStyle = '#eeece6'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(W * 0.18, H * 0.2, W * 0.64, H * 0.55, 30); ctx.fill(); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 8; ctx.stroke(); noSmokingIcon(ctx, W / 2, H * 0.42, W * 0.22); ctx.fillStyle = '#c81e24'; ctx.font = '800 52px Poppins'; ctx.textAlign = 'center'; ctx.fillText('NO SMOKING', W / 2, H * 0.7); });
  const lidMat = new THREE.MeshStandardMaterial({ map: lidTex, roughness: 0.4 });
  const lid = rbox(0.44, 0.52, 0.04, [paint('#eeece6'), paint('#eeece6'), paint('#eeece6'), paint('#eeece6'), lidMat, paint('#eeece6')], { parent: lidPivot, pos: [0, 0.26, 0], bevel: 0.25 });
  inkOutline(lid, 0.006, 0.85);
  // flush panel + signs on back wall
  signMesh(signTex('flush', 'FLUSH', { w: 384, h: 160, bg: '#d9dce2', fg: '#2b2d33', size: 80, border: '#2b2d33' }), 0.2, 0.08, { parent: g, pos: [-0.3, 1.05, -Z + 0.01] });
  const nsTex = canvasTex('lav-nosmoke', 768, 300, (ctx, W, H) => { ctx.fillStyle = '#1c2230'; ctx.fillRect(0, 0, W, H); noSmokingIcon(ctx, H * 0.55, H / 2, H * 0.38); ctx.fillStyle = '#fff'; ctx.font = '800 92px Poppins'; ctx.textBaseline = 'middle'; ctx.fillText('NO SMOKING', H * 1.05, H / 2, W - H * 1.05 - 24); });
  signMesh(nsTex, 0.62, 0.24, { parent: g, pos: [-0.2, 1.72, -Z + 0.01], emissive: 1.2 });
  signMesh(signTex('rts', 'RETURN TO SEAT', { w: 768, h: 140, bg: '#1c2230', fg: '#ffd84a', size: 72, border: null }), 0.5, 0.09, { parent: g, pos: [0.45, 2.0, -Z + 0.01], emissive: 1.4 });
  signMesh(signTex('att', 'ATTENDANT', { w: 512, h: 128, bg: '#2f5fd0', fg: '#ffffff', size: 64, border: null }), 0.18, 0.045, { parent: g, pos: [-0.72, 1.3, -Z + 0.01] });
  cyl(0.015, 0.015, 0.5, paint('#9aa0a8'), { parent: g, pos: [-X + 0.05, 1.05, -0.4], rot: [Math.PI / 2, 0, 0] }); // grab rail
  // vanity along the right wall with basin, faucet, soap, mirror, towel dispenser, trash flap
  const vanMat = painted('panel', { color: '#d8d2c4', nx: 2, ny: 1 }, { roughness: 0.55 });
  const vx = X - 0.3, vz = 0.05;
  rbox(0.6, 0.05, 1.1, paint('#b6b9bf'), { parent: g, pos: [vx, 0.9, vz], bevel: 0.2 });
  if (!opts.cutaway) {
    rbox(0.56, 0.86, 1.08, vanMat, { parent: g, pos: [vx, 0.44, vz], bevel: 0.02 });
  } else {
    // open cabinet: back + sides + floor only, so the bin is visible
    rbox(0.04, 0.86, 1.08, vanMat, { parent: g, pos: [X - 0.02, 0.44, vz], bevel: 0.02 });
    for (const dz of [-0.53]) rbox(0.56, 0.86, 0.03, vanMat, { parent: g, pos: [vx, 0.44, vz + dz], bevel: 0.02 });
    rbox(0.56, 0.03, 1.08, vanMat, { parent: g, pos: [vx, 0.015, vz], bevel: 0.02 });
  }
  // trash flap ("PUSH") on vanity front (hero)
  const flapPivot = new THREE.Object3D(); flapPivot.position.set(vx - 0.29, 0.78, vz + 0.2); g.add(flapPivot);
  const flapTex = signTex('push', 'PUSH', { w: 512, h: 256, bg: '#bfc3ca', fg: '#2b2d33', size: 120, border: '#2b2d33' });
  const flap = rbox(0.02, 0.16, 0.3, [paint('#bfc3ca'), new THREE.MeshStandardMaterial({ map: flapTex, metalness: 0.4, roughness: 0.4 }), paint('#bfc3ca'), paint('#bfc3ca'), paint('#bfc3ca'), paint('#bfc3ca')], { parent: flapPivot, pos: [0, -0.08, 0], bevel: 0.2 });
  // ensure readable face: put the text on a plane facing -x
  plane(0.28, 0.14, new THREE.MeshStandardMaterial({ map: flapTex, metalness: 0.3, roughness: 0.45 }), { parent: flapPivot, pos: [-0.012, -0.08, 0], rot: [0, -Math.PI / 2, 0] });
  inkOutline(flap, 0.006, 0.9);
  // waste bin inside the cabinet (hero) + paper towels
  const bin = new THREE.Group(); bin.position.set(vx + 0.02, 0.03, vz + 0.2); g.add(bin);
  const binMat = new THREE.MeshStandardMaterial({ color: '#9ea4ad', metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const binBox = mesh(new THREE.BoxGeometry(0.42, 0.62, 0.38, 1, 1, 1), [binMat, binMat, hidden, binMat, binMat, binMat], { parent: bin, pos: [0, 0.31, 0] }); // open top
  inkOutline(binBox, 0.006, 0.85);
  const towelMat = new THREE.MeshStandardMaterial({ color: '#f2ede1', roughness: 0.95, flatShading: true });
  const towels = new THREE.Group(); bin.add(towels);
  const rr = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 26; i++) {
    const geo = new THREE.IcosahedronGeometry(0.07 + rr(i) * 0.03, 1); const pa = geo.attributes.position;
    for (let k = 0; k < pa.count; k++) { const f = 0.75 + rr(i * 31 + k) * 0.45; pa.setXYZ(k, pa.getX(k) * f, pa.getY(k) * f * 0.7, pa.getZ(k) * f); }
    geo.computeVertexNormals();
    const m = mesh(geo, towelMat, { parent: towels, pos: [(rr(i + 3) - 0.5) * 0.32, 0.12 + rr(i + 7) * 0.52, (rr(i + 11) - 0.5) * 0.28], rot: [rr(i) * 6, rr(i + 1) * 6, 0] });
    if (i % 2 === 0) inkOutline(m, 0.008, 0.6);
  }
  // auto fire extinguisher bottle above the bin (real lavatory detail)
  cyl(0.035, 0.035, 0.2, paint('#d9342b'), { parent: g, pos: [vx + 0.15, 0.78, vz + 0.42], rot: [0, 0, Math.PI / 2] });
  // basin + faucet + soap
  const basin = lathe([[0, -0.1], [0.14, -0.08], [0.18, 0.0], [0.19, 0.02], [0, 0.02]], new THREE.MeshStandardMaterial({ color: '#c4c8cf', metalness: 0.7, roughness: 0.25 }), { parent: g, pos: [vx - 0.02, 0.92, vz - 0.2], seg: 32 });
  cyl(0.015, 0.015, 0.18, new THREE.MeshStandardMaterial({ color: '#d0d3d8', metalness: 0.9, roughness: 0.2 }), { parent: g, pos: [vx + 0.18, 1.0, vz - 0.2] });
  cyl(0.012, 0.012, 0.14, new THREE.MeshStandardMaterial({ color: '#d0d3d8', metalness: 0.9, roughness: 0.2 }), { parent: g, pos: [vx + 0.12, 1.08, vz - 0.2], rot: [0, 0, Math.PI / 2] });
  cyl(0.035, 0.035, 0.12, paint('#2fb5a6'), { parent: g, pos: [vx + 0.15, 0.99, vz + 0.12] });
  // mirror + light bar + towel dispenser (only when the right wall exists)
  if (!opts.cutaway) {
    const mirTex = canvasTex('mirror', 512, 512, (ctx, W, H) => { const gr = ctx.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#dfe7ef'); gr.addColorStop(0.5, '#a9b6c4'); gr.addColorStop(1, '#cfd9e3'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(W * 0.2, 0); ctx.lineTo(W * 0.35, 0); ctx.lineTo(W * 0.05, H); ctx.lineTo(0, H); ctx.lineTo(0, H * 0.7); ctx.fill(); ctx.fillRect(W * 0.55, 0, W * 0.06, H); });
    plane(0.9, 0.62, new THREE.MeshStandardMaterial({ map: mirTex, roughness: 0.1, metalness: 0.3 }), { parent: g, pos: [X - 0.005, 1.48, vz - 0.05], rot: [0, -Math.PI / 2, 0] });
    rbox(0.06, 0.05, 0.92, emissiveMat('#fff6e6', 3), { parent: g, pos: [X - 0.04, 1.84, vz - 0.05], shadow: false });
    rbox(0.1, 0.28, 0.24, paint('#c9ccd2'), { parent: g, pos: [X - 0.05, 1.2, vz + 0.45], bevel: 0.15 });
    plane(0.12, 0.1, paint('#f6f2e8'), { parent: g, pos: [X - 0.105, 1.04, vz + 0.45], rot: [0, -Math.PI / 2, 0.2] });
  }
  // smoke detector on the ceiling (hero for the alarm shot)
  const det = new THREE.Group(); det.position.set(0.0, HT - 0.03, -0.1); g.add(det);
  const detTex = canvasTex('detector', 512, 512, (ctx, W, H) => { ctx.fillStyle = '#f2f1ec'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(35,26,23,0.5)'; ctx.lineWidth = 10; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(W / 2, H / 2, 60 + i * 45, 0, 7); ctx.stroke(); } ctx.fillStyle = '#231a17'; ctx.font = '800 38px Poppins'; ctx.textAlign = 'center'; ctx.fillText('SMOKE', W / 2, H * 0.9); });
  const detBody = cyl(0.16, 0.18, 0.06, [paint('#f2f1ec'), new THREE.MeshStandardMaterial({ map: detTex, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: detTex, roughness: 0.5 })], { parent: det, pos: [0, -0.03, 0] });
  inkOutline(detBody, 0.006, 0.85);
  const led = mesh(new THREE.SphereGeometry(0.018, 12, 8), emissiveMat('#ff2020', 0.4), { parent: det, pos: [0.1, -0.065, 0.06] });
  signMesh(signTex('detlab', 'SMOKE DETECTOR', { w: 768, h: 128, bg: '#f2f1ec', fg: '#c81e24', size: 70, border: '#c81e24' }), 0.38, 0.065, { parent: g, pos: [0, HT - 0.005, -0.1 - 0.28], rot: [Math.PI / 2, 0, 0], frame: false });
  // left wall: door panel (bi-fold) + coat hook + sanitary bag holder
  rbox(0.05, 1.95, 0.8, painted('panel', { color: '#d9d4c8', nx: 1, ny: 2 }), { parent: g, pos: [-X + 0.03, 0.98, 0.25], bevel: 0.03 });
  rbox(0.05, 0.04, 0.12, paint('#8a8f99'), { parent: g, pos: [-X + 0.07, 1.05, -0.05], bevel: 0.3 });
  signMesh(signTex('lock', 'LOCK', { w: 384, h: 128, bg: '#1f8a3a', fg: '#ffffff', size: 70, border: null }), 0.12, 0.04, { parent: g, pos: [-X + 0.065, 1.15, -0.05], rot: [0, Math.PI / 2, 0], frame: false });
  cyl(0.02, 0.02, 0.06, paint('#8a8f99'), { parent: g, pos: [-X + 0.08, 1.75, 0.5], rot: [0, 0, Math.PI / 2] });
  rbox(0.03, 0.3, 0.2, paint('#c9ccd2'), { parent: g, pos: [-X + 0.03, 1.45, -0.55], bevel: 0.2 });
  // vents, tissue, baby-change panel
  cyl(0.04, 0.05, 0.05, paint('#c9ccd2'), { parent: g, pos: [0.4, HT - 0.03, -0.55] });
  rbox(0.5, 0.06, 0.12, painted('panel', { color: '#d8d2c4', nx: 2, ny: 1 }), { parent: g, pos: [0.0, 1.55, -Z + 0.06], bevel: 0.2 });
  rbox(0.16, 0.1, 0.12, paint('#f0ece2'), { parent: g, pos: [-0.65, 0.95, -Z + 0.08], bevel: 0.2 });

  const bounds = { center: [0, 1, 0], radius: 2.6, ceiling: [-X, X, -Z, Z, HT] };
  const anchors = { toilet: [-0.3, 0.45, -0.5], flap: [vx - 0.3, 0.7, vz + 0.2], bin: [vx + 0.02, 0.4, vz + 0.2], binTop: [vx + 0.02, 0.62, vz + 0.2], detector: [0, HT - 0.08, -0.1], led: [0.1, HT - 0.1, -0.04], mirror: [X - 0.05, 1.48, vz - 0.05], stand: [-0.1, 0, 0.1] };
  return {
    group: g, bounds, anchors, screens: {},
    update(t, state = {}) {
      lidPivot.rotation.x = state.lidUp === false ? -Math.PI / 2 + 0.02 : -0.12;
      const blink = state.led ? (Math.floor(t * 6) % 2 === 0 ? 12 : 2) : 0.4;
      led.material.emissiveIntensity = blink;
      flapPivot.rotation.z = (state.flapOpen ?? 0) * -0.9;
      towels.visible = state.towels !== false;
    },
  };
}
