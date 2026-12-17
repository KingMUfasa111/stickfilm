// buildSky: exterior establishing set: an (invented) airliner cruising above a painted cloud sea.
// opts: {time:'day'|'night'|'sunset'}. Plane flies toward +x; clouds scroll to sell speed.
import * as THREE from 'three';
import { rbox, mesh, cyl, plane, painted, paintedTexture, paint, canvasTex, inkOutline, emissiveMat } from './common.js';
import { mulberry32 } from '../util.js';

export function buildAirliner({ night = false } = {}) {
  const g = new THREE.Group(); g.name = 'airliner';
  const L = 14, R = 0.85, N = 60;
  const prof = [];
  for (let i = 0; i <= N; i++) {
    const y = -L / 2 + L * i / N; const u = i / N;
    let r = R;
    if (u < 0.22) r = R * (0.32 + 0.68 * Math.sqrt(Math.sin((u / 0.22) * Math.PI / 2))); // tail taper
    if (u > 0.9) r = R * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.9) / 0.1, 2)) * 0.98 + 0.02); // round nose
    prof.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  const geo = new THREE.LatheGeometry(prof, 48); geo.rotateZ(-Math.PI / 2);
  const livery = canvasTex('livery' + night, 1024, 2048, (ctx, W, H) => {
    ctx.fillStyle = '#f4f2ee'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(0,0,0,${0.015})`; ctx.fillRect((i * 173) % W, (i * 97) % H, 60, 20); }
    // belly (u≈0.25) navy, cheatline orange
    ctx.fillStyle = '#22356e'; ctx.fillRect(W * 0.1, 0, W * 0.3, H);
    ctx.fillStyle = '#f28a2e'; ctx.fillRect(W * 0.4, 0, W * 0.035, H); ctx.fillRect(W * 0.065, 0, W * 0.035, H);
    // windows along the cylindrical section (v = 0.25..0.86)
    for (const u of [0.955, 0.545]) for (let k = 0; k < 34; k++) {
      const v = 0.27 + k * 0.017; if (Math.abs(v - 0.52) < 0.012) continue;
      ctx.fillStyle = night ? '#ffd38a' : '#26324a'; ctx.beginPath(); ctx.roundRect(W * u - 12, H * (1 - v) - 9, 24, 18, 8); ctx.fill();
    }
    // cockpit windows near the nose
    for (const u of [0.92, 0.58]) { ctx.fillStyle = '#1b2233'; ctx.beginPath(); ctx.roundRect(W * u - 40, H * (1 - 0.915) - 14, 80, 30, 10); ctx.fill(); }
    // name painted along the fuselage (upper side, both sides)
    for (const [u, flip] of [[0.88, 1], [0.62, -1]]) {
      ctx.save(); ctx.translate(W * u, H * (1 - 0.6)); ctx.rotate(flip * Math.PI / 2); ctx.scale(-1, -1); ctx.fillStyle = '#22356e'; ctx.font = '800 92px Poppins'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SKYLARK  AIR', 0, 0); ctx.restore();
    }
  });
  const fusMat = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.45, metalness: 0.15, emissive: night ? new THREE.Color('#ffffff') : new THREE.Color(0), emissiveMap: night ? canvasTex('livery-em', 1024, 2048, (ctx, W, H) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); for (const u of [0.955, 0.545]) for (let k = 0; k < 34; k++) { const v = 0.27 + k * 0.017; if (Math.abs(v - 0.52) < 0.012) continue; ctx.fillStyle = '#ffc36a'; ctx.beginPath(); ctx.roundRect(W * u - 12, H * (1 - v) - 9, 24, 18, 8); ctx.fill(); } }) : null, emissiveIntensity: night ? 3 : 0 });
  const fus = new THREE.Mesh(geo, fusMat); fus.castShadow = true; fus.receiveShadow = true; g.add(fus);
  inkOutline(fus, 0.03, 0.85);
  // wings (swept), engines, tail
  const wingShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-1.6, 6.2), new THREE.Vector2(-2.5, 6.2), new THREE.Vector2(-2.6, 0)]);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  const wingMat = paint('#e6e4df');
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, wingMat); w.rotation.x = s * Math.PI / 2; w.position.set(1.2, -0.45, 0); w.castShadow = true; w.receiveShadow = true; g.add(w); inkOutline(w, 0.03, 0.8);
    const eng = cyl(0.42, 0.36, 1.5, paint('#dfdcd6'), { parent: g, pos: [0.9, -0.95, s * 2.4], rot: [0, 0, Math.PI / 2] }); inkOutline(eng, 0.025, 0.8);
    cyl(0.33, 0.33, 0.02, paint('#22242a'), { parent: g, pos: [1.66, -0.95, s * 2.4], rot: [0, 0, Math.PI / 2] });
    rbox(0.8, 0.3, 0.08, paint('#dfdcd6'), { parent: g, pos: [0.7, -0.62, s * 2.4] });
    const hs = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.8, 2.3), new THREE.Vector2(-1.4, 2.3), new THREE.Vector2(-1.3, 0)]), { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), wingMat);
    hs.rotation.x = s * Math.PI / 2; hs.position.set(-5.6, 0.1, 0); g.add(hs); inkOutline(hs, 0.02, 0.8);
  }
  const finTex = canvasTex('fin', 512, 512, (ctx, W, H) => { ctx.fillStyle = '#22356e'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f28a2e'; ctx.beginPath(); ctx.moveTo(W * 0.15, H * 0.75); ctx.quadraticCurveTo(W * 0.45, H * 0.2, W * 0.85, H * 0.35); ctx.quadraticCurveTo(W * 0.5, H * 0.4, W * 0.15, H * 0.75); ctx.fill(); ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.arc(W * 0.66, H * 0.42, 34, 0, 7); ctx.fill(); });
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-1.5, 3.0), new THREE.Vector2(-2.4, 3.0), new THREE.Vector2(-2.6, 0)]), { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 }), new THREE.MeshStandardMaterial({ map: finTex, roughness: 0.5 }));
  fin.geometry.computeBoundingBox(); const bb = fin.geometry.boundingBox; const uv = fin.geometry.attributes.uv, pa = fin.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pa.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pa.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  fin.position.set(-4.5, 0.5, -0.05); fin.castShadow = true; g.add(fin); inkOutline(fin, 0.03, 0.85);
  // nav lights
  const navR = mesh(new THREE.SphereGeometry(0.06, 8, 6), emissiveMat('#ff3030', 8), { parent: g, pos: [-0.4, -0.45, -6.2] });
  const navG = mesh(new THREE.SphereGeometry(0.06, 8, 6), emissiveMat('#30ff60', 8), { parent: g, pos: [-0.4, -0.45, 6.2] });
  const beacon = mesh(new THREE.SphereGeometry(0.07, 8, 6), emissiveMat('#ff5050', 10), { parent: g, pos: [0, 0.86, 0] });
  g.userData.beacon = beacon;
  return g;
}

export function buildSky(opts = {}) {
  const night = opts.time === 'night';
  const g = new THREE.Group(); g.name = 'set:sky';
  const r = mulberry32(7);
  // sky dome
  const skyTex = night
    ? paintedTexture('sky', { stops: [[0, '#02040f'], [0.5, '#0c1440'], [1, '#2a3880']], stars: 900, size: 2048, clouds: 0 }, 2048)
    : paintedTexture('sky', { stops: [[0, '#2f6fd6'], [0.45, '#6fa8f2'], [1, '#d9ebff']], size: 2048, clouds: 6 }, 2048);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  dome.material.color.setScalar(night ? 1.3 : 1.15); dome.rotation.y = 0.3; g.add(dome);
  // sun or moon (bloom source)
  const glowTex = canvasTex('sunglow', 256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,250,235,1)'); gr.addColorStop(0.35, 'rgba(255,240,210,0.35)'); gr.addColorStop(1, 'rgba(255,230,200,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(night ? '#dfe6ff' : '#fff6e0').multiplyScalar(night ? 2.2 : 4), fog: false, depthWrite: false }));
  sun.position.set(night ? -60 : 120, night ? 70 : 90, night ? -150 : -220); sun.scale.setScalar(night ? 24 : 38); g.add(sun);
  // ocean far below
  const ocean = plane(4000, 4000, painted('ocean', { color: night ? '#0b1a3a' : '#1d5fa8', size: 1024 }, { repeat: [40, 40], roughness: 0.4 }), { parent: g, pos: [0, -120, 0], rot: [-Math.PI / 2, 0, 0] });
  // cloud sea: soft painted puffs in layers, scrolling backwards along x
  const puffTex = paintedTexture('cloudPuff', night ? { light: '200,210,255', shadow: '90,100,160', size: 256 } : { light: '255,255,255', shadow: '190,205,230', size: 256 });
  const clouds = new THREE.Group(); g.add(clouds);
  const items = [];
  for (let i = 0; i < 260; i++) {
    const m = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: new THREE.Color(night ? '#9aa8e0' : '#ffffff').multiplyScalar(night ? 0.9 : 1.25), fog: true });
    const s = new THREE.Sprite(m);
    const layer = i % 3;
    const x = -160 + r() * 320, z = -120 + r() * 200, y = -9 - layer * 5 + r() * 3;
    const sc = 10 + r() * 16 + layer * 6;
    s.scale.set(sc * 1.6, sc, 1);
    clouds.add(s); items.push({ s, x, y, z, sp: 6 + layer * 2 });
  }
  // a few big cumulus towers near the plane for parallax
  for (let i = 0; i < 18; i++) {
    const m = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: new THREE.Color(night ? '#aab6ee' : '#ffffff').multiplyScalar(night ? 0.95 : 1.3) });
    const s = new THREE.Sprite(m); const sc = 6 + r() * 6; s.scale.set(sc * 1.4, sc, 1); clouds.add(s);
    items.push({ s, x: -60 + r() * 120, y: -4 + r() * 4, z: -30 - r() * 40, sp: 10 });
  }
  const plane3 = buildAirliner({ night }); g.add(plane3);
  const bounds = { center: [0, 0, 0], radius: 12 };
  const anchors = { plane: [0, 0, 0], nose: [7, 0, 0], window: [3, 0.25, 0.85] };
  return {
    group: g, bounds, anchors, screens: {},
    update(t, state = {}) {
      for (const it of items) { const span = 320; let x = ((it.x - t * it.sp + 160) % span + span) % span - 160; it.s.position.set(x, it.y, it.z); }
      plane3.position.y = Math.sin(t * 0.8) * 0.08; plane3.rotation.x = Math.sin(t * 0.6) * 0.015; plane3.rotation.z = Math.sin(t * 0.5) * 0.01;
      plane3.userData.beacon.material.emissiveIntensity = Math.floor(t * 1.5) % 2 ? 0.5 : 12;
    },
  };
}
