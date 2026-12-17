// buildCabin: narrow-body airliner cabin (aisle along -z) with front galley + lavatory door.
// opts: {time:'day'|'night', rows, shades, lavLight}
import * as THREE from 'three';
import { rbox, mesh, cyl, plane, painted, paintedTexture, paint, canvasTex, inkOutline, signTex, signMesh, noSmokingIcon, Screen, emissiveMat, godRay } from './common.js';

export function ashtray(state = {}) {
  const g = new THREE.Group(); g.name = 'ashtray';
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 0.75, roughness: 0.32 });
  const plate = rbox(0.2, 0.15, 0.025, steel, { parent: g, bevel: 0.25 }); inkOutline(plate, 0.006, 0.9);
  const cup = rbox(0.15, 0.075, 0.06, new THREE.MeshStandardMaterial({ color: '#9da2aa', metalness: 0.6, roughness: 0.4 }), { parent: g, pos: [0, -0.015, 0.025], bevel: 0.2 }); inkOutline(cup, 0.005, 0.9);
  const lidPivot = new THREE.Object3D(); lidPivot.position.set(0, 0.03, 0.02); g.add(lidPivot); // hinge at the back: open lid rests against the plate
  const lid = rbox(0.165, 0.05, 0.014, steel, { parent: lidPivot, pos: [0, 0.025, 0], bevel: 0.3 }); inkOutline(lid, 0.005, 0.9);
  lidPivot.rotation.x = 0.12;
  const lab = plane(0.12, 0.024, new THREE.MeshStandardMaterial({ map: signTex('ashlabel', 'ASHTRAY', { w: 512, h: 100, bg: '#d9dce2', fg: '#2b2d33', size: 70, border: null }), roughness: 0.5 }), { parent: g, pos: [0, -0.018, 0.0562] });
  // crushed cigarette (hidden until state.cig)
  const butt = new THREE.Group(); butt.name = 'butt';
  const paper = new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.8 });
  const c1 = cyl(0.006, 0.006, 0.045, paper, { parent: butt, rot: [0, 0, 1.3], pos: [-0.012, 0, 0] });
  const c2 = cyl(0.006, 0.006, 0.03, paper, { parent: butt, rot: [0, 0.5, 2.2], pos: [0.02, 0.006, 0] });
  cyl(0.0065, 0.0065, 0.016, new THREE.MeshStandardMaterial({ color: '#d98b3a' }), { parent: butt, rot: [0, 0, 1.3], pos: [-0.034, -0.005, 0] });
  cyl(0.007, 0.004, 0.008, new THREE.MeshStandardMaterial({ color: '#3a3a3a' }), { parent: butt, rot: [0, 0.5, 2.2], pos: [0.034, 0.012, 0] });
  inkOutline(c1, 0.002); inkOutline(c2, 0.002);
  // ash bed visible in the open cup
  plane(0.128, 0.044, new THREE.MeshStandardMaterial({ map: canvasTex('ashbed', 256, 96, (ctx, W, H, r) => { ctx.fillStyle = '#26272b'; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(${150 + r() * 60 | 0},${150 + r() * 60 | 0},${150 + r() * 60 | 0},${0.25 + r() * 0.4})`; ctx.beginPath(); ctx.arc(r() * W, r() * H, 1 + r() * 4, 0, 7); ctx.fill(); } }), roughness: 0.95 }), { parent: g, pos: [0, 0.0235, 0.025], rot: [-Math.PI / 2, 0, 0] });
  butt.position.set(0, 0.03, 0.028); butt.visible = false; g.add(butt);
  g.userData.butt = butt;
  return g;
}

function seat(mat, matAccent, parent, x, z, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  rbox(0.48, 0.13, 0.5, mat, { parent: g, pos: [0, 0.46, 0], bevel: 0.25 });
  const back = rbox(0.48, 0.78, 0.13, mat, { parent: g, pos: [0, 0.88, -0.22], rot: [-0.12, 0, 0], bevel: 0.2 });
  rbox(0.42, 0.18, 0.02, paint('#f2f0ea', { grime: 0.1 }), { parent: g, pos: [0, 1.15, -0.15], rot: [-0.12, 0, 0], bevel: 0.3, shadow: false }); // headrest cover
  rbox(0.05, 0.06, 0.4, matAccent, { parent: g, pos: [0.25, 0.62, -0.02], bevel: 0.3 });
  rbox(0.05, 0.4, 0.05, paint('#3a3d46'), { parent: g, pos: [0, 0.2, 0], bevel: 0.2 });
  rbox(0.38, 0.03, 0.3, paint('#2e3140'), { parent: g, pos: [0, 0.75, -0.31], rot: [-0.12 + Math.PI / 2 - 0.05, 0, 0], bevel: 0.2, shadow: false }); // stowed tray on back
  return g;
}

export function buildCabin(opts = {}) {
  const night = opts.time === 'night';
  const g = new THREE.Group(); g.name = 'set:cabin';
  const rows = opts.rows || 9, pitch = 0.86, zFront = 1.45, zEnd = -rows * pitch - 0.4;
  const L = zFront - zEnd, zc = (zFront + zEnd) / 2;
  const wallCol = night ? '#c9c7c2' : '#ece8df';
  // floor
  rbox(3.9, 0.1, L, painted('plain', { color: '#5f6470', size: 512, grime: 0.5 }, { repeat: [3, 6] }), { parent: g, pos: [0, -0.05, zc], bevel: 0.01 });
  const carpet = plane(0.8, L, painted('carpet', { color: '#3f5a8a', accent: '#d9a441', n: 6, size: 512 }, { repeat: [1, L / 1.2], roughness: 0.95 }), { parent: g, pos: [0, 0.004, zc], rot: [-Math.PI / 2, 0, 0] });
  carpet.receiveShadow = true;
  // side walls + upper curve
  const panelMat = painted('panel', { color: wallCol, nx: 2, ny: 1, rivets: false }, { repeat: [L / 1.72, 1], roughness: 0.6 });
  for (const s of [-1, 1]) {
    rbox(0.12, 1.75, L, panelMat, { parent: g, pos: [s * 1.95, 0.87, zc], bevel: 0.02, shadow: false });
    rbox(0.12, 0.9, L, panelMat, { parent: g, pos: [s * 1.78, 1.95, zc], rot: [0, 0, s * 0.45], bevel: 0.02, shadow: false });
    // dado panel stripe
    rbox(0.02, 0.06, L, paint('#9aa3b5'), { parent: g, pos: [s * 1.885, 0.62, zc], shadow: false });
  }
  // overhead bins with doors per row + latch
  const binMat = painted('plain', { color: night ? '#d5d3cf' : '#f1eee7', size: 512, grime: 0.2 }, { roughness: 0.5 });
  const latchMat = paint('#5a5f6a');
  for (let r = 0; r < rows; r++) {
    const z = -r * pitch + 0.1;
    for (const s of [-1, 1]) {
      rbox(0.72, 0.46, pitch - 0.02, binMat, { parent: g, pos: [s * 1.47, 1.92, z], bevel: 0.08, shadow: false });
      rbox(0.04, 0.12, 0.16, latchMat, { parent: g, pos: [s * 1.1, 1.82, z], bevel: 0.3, shadow: false });
      // passenger service unit: reading lights + sign
      rbox(0.55, 0.06, pitch - 0.04, paint('#d8d6d0'), { parent: g, pos: [s * 1.43, 1.65, z], bevel: 0.2, shadow: false });
      for (let k = 0; k < 3; k++) {
        const lit = night ? (r === 2 && s < 0 && k === 1) : false;
        cyl(0.022, 0.022, 0.012, lit ? emissiveMat('#ffd9a0', 6) : paint('#b9bcc4'), { parent: g, pos: [s * (1.25 + k * 0.16), 1.615, z + 0.1], shadow: false });
      }
      const ns = signMesh(rowSignTex(), 0.18, 0.07, { parent: g, pos: [s * 1.2, 1.62, z - 0.18], rot: [Math.PI / 2, 0, 0], emissive: night ? 1.2 : 1.6, frame: false });
    }
  }
  // ceiling + light strips
  rbox(2.4, 0.1, L, painted('plain', { color: night ? '#b8b9c2' : '#f4f2ec', size: 512, grime: 0.15 }), { parent: g, pos: [0, 2.42, zc], bevel: 0.02, shadow: false });
  for (const s of [-1, 1]) {
    const strip = rbox(0.06, 0.04, L - 0.4, emissiveMat(night ? '#7b8cff' : '#fff2da', night ? 1.4 : 3.5), { parent: g, pos: [s * 1.08, 2.2, zc], shadow: false });
  }
  // windows (sky behind), frames, shades
  const skyTex = night
    ? paintedTexture('sky', { stops: [[0, '#070b26'], [0.6, '#1a2560'], [1, '#33408a']], stars: 120, clouds: 4, cloudRGB: '120,140,220', size: 512 }, 512)
    : paintedTexture('sky', { stops: [[0, '#5b9cf0'], [0.55, '#9fc8ff'], [1, '#e9f3ff']], clouds: 10, size: 512 }, 512);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex.clone(), toneMapped: true });
  skyMat.map.needsUpdate = true; skyMat.color.setScalar(night ? 1.2 : 2.2);
  const frameShape = (w, h, r, t) => { const s = new THREE.Shape(); const rr = (sh, w, h, r) => { sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); }; rr(s, w + t * 2, h + t * 2, r + t); const hole = new THREE.Path(); rr(hole, w, h, r); s.holes.push(hole); return s; };
  const frameGeo = new THREE.ExtrudeGeometry(frameShape(0.27, 0.38, 0.11, 0.06), { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  const frameMat = paint('#e1ddd4');
  const shadeMat = paint(night ? '#9b9aa6' : '#eae7e0');
  const winGroup = new THREE.Group(); g.add(winGroup);
  for (let r = 0; r < rows; r++) for (const s of [-1, 1]) {
    const z = -r * pitch + 0.05;
    const w = new THREE.Group(); w.position.set(s * 1.885, 1.2, z); w.rotation.y = -s * Math.PI / 2; winGroup.add(w);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.4), skyMat); sky.position.z = -0.005; w.add(sky);
    const fr = new THREE.Mesh(frameGeo, frameMat); fr.receiveShadow = true; w.add(fr);
    const closed = night ? (r * 7 + (s > 0 ? 3 : 0)) % 5 !== 0 : (r * 5 + (s > 0 ? 1 : 0)) % 4 === 0;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), shadeMat); sh.position.set(0, closed ? 0.0 : 0.3, 0.008); sh.scale.y = closed ? 1 : 0.25; sh.position.y = closed ? 0 : 0.155; w.add(sh);
  }
  // seats
  const fab = painted('fabric', { color: '#2d3f73', accent: '#2fb5a6', stripes: 6, size: 512 }, { roughness: 0.9 });
  const fabA = paint('#3a4a7a');
  const seatXs = [0.62, 1.1, 1.58];
  for (let r = 0; r < rows; r++) for (const s of [-1, 1]) for (const x of seatXs) seat(fab, fabA, g, s * x, -r * pitch - 0.25);
  // seat-back screens on the first two rows (animated flight map), static on the rest
  const screens = {};
  const mapDraw = (ctx, W, H, t, st) => flightMap(ctx, W, H, t, st);
  for (let r = 0; r < 2; r++) for (const s of [-1, 1]) for (const x of seatXs) {
    const name = `seat${r}${s > 0 ? 'R' : 'L'}${seatXs.indexOf(x)}`;
    const scr = new Screen(0.22, 0.14, mapDraw, { res: 512, parent: g, pos: [s * x, 1.02, -r * pitch - 0.25 - 0.32], rot: [0.1, Math.PI, 0], intensity: night ? 1.4 : 1.2 });
    screens[name] = scr;
  }
  // front bulkhead, lav door, galley
  const bulkMat = painted('panel', { color: '#e9e3d6', nx: 3, ny: 2 }, { repeat: [1, 1] });
  rbox(0.53, 2.5, 0.12, bulkMat, { parent: g, pos: [-1.685, 1.25, zFront + 0.06], bevel: 0.02 });
  rbox(2.53, 2.5, 0.12, bulkMat, { parent: g, pos: [0.685, 1.25, zFront + 0.06], bevel: 0.02 });
  rbox(0.84, 0.52, 0.12, bulkMat, { parent: g, pos: [-1.0, 2.24, zFront + 0.06], bevel: 0.02 });
  // lav doorway: little lit room behind the door
  rbox(0.84, 1.98, 0.02, emissiveMat(night ? '#c8d8ff' : '#f4f8ff', night ? 0.8 : 1.4), { parent: g, pos: [-1.0, 1.0, zFront + 0.6], shadow: false });
  for (const sx of [-1, 1]) rbox(0.02, 1.98, 0.6, paint('#dfe3ea'), { parent: g, pos: [-1.0 + sx * 0.42, 1.0, zFront + 0.3], shadow: false });
  const doorPivot = new THREE.Object3D(); doorPivot.position.set(-1.42, 0, zFront - 0.04); g.add(doorPivot);
  const doorMat = painted('panel', { color: '#d9d4c8', nx: 1, ny: 2 }, { roughness: 0.55 });
  const door = rbox(0.84, 1.96, 0.06, doorMat, { parent: doorPivot, pos: [0.42, 1.0, 0], bevel: 0.03 });
  inkOutline(door, 0.006, 0.6);
  const doorFront = new THREE.Group(); doorFront.position.set(0.42, 0, -0.035); doorFront.rotation.y = Math.PI; doorPivot.add(doorFront);
  cyl(0.02, 0.02, 0.16, paint('#8a8f99'), { parent: doorFront, pos: [-0.3, 1.0, 0.03], rot: [0, 0, 0] });
  const occTex = (occ) => signTex('occ' + occ, occ ? 'OCCUPIED' : 'VACANT', { w: 512, h: 128, bg: occ ? '#b3161c' : '#1f8a3a', fg: '#ffffff', size: 64, border: null });
  const occ = signMesh(occTex(0), 0.2, 0.05, { parent: doorFront, pos: [-0.3, 1.22, 0.012], emissive: 1.8, frame: false });
  occ.userData.tex = [occTex(0), occTex(1)];
  const tray = ashtray(); tray.position.set(0.16, 1.0, 0.01); doorFront.add(tray);
  const nsTex = canvasTex('nosmoke-placard', 512, 512, (ctx, W, H) => { ctx.fillStyle = '#f6f4ee'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#231a17'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10); noSmokingIcon(ctx, W / 2, H * 0.42, W * 0.3); ctx.fillStyle = '#c81e24'; ctx.font = '800 64px Poppins'; ctx.textAlign = 'center'; ctx.fillText('NO SMOKING', W / 2, H * 0.88); });
  const placard = signMesh(nsTex, 0.22, 0.22, { parent: doorFront, pos: [0.16, 1.26, 0.012], frame: false });
  signMesh(signTex('lavsign', 'LAVATORY', { w: 768, h: 160, bg: '#2a3346', fg: '#ffffff', size: 92, border: '#f5c518' }), 0.6, 0.125, { parent: g, pos: [-1.0, 2.12, zFront - 0.01], emissive: 0.9 });
  // galley: counters, carts, ovens, coffee maker, PA handset, jumpseat
  const steel = new THREE.MeshStandardMaterial({ color: '#b9bcc3', metalness: 0.55, roughness: 0.38, map: canvasTex('brushed', 256, 256, (c, W, H, r) => { c.fillStyle = '#c6c9d0'; c.fillRect(0, 0, W, H); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`; c.fillRect(0, r() * H, W, 1 + r() * 2); } }) });
  rbox(1.5, 1.0, 0.55, steel, { parent: g, pos: [1.05, 0.5, zFront - 0.3], bevel: 0.03 });
  for (let i = 0; i < 2; i++) {
    const cart = rbox(0.42, 0.92, 0.5, steel, { parent: g, pos: [0.65 + i * 0.5, 0.48, zFront - 0.3], bevel: 0.05 }); inkOutline(cart, 0.006, 0.5);
    rbox(0.36, 0.05, 0.02, paint(i ? '#d9342b' : '#2f5fd0'), { parent: g, pos: [0.65 + i * 0.5, 0.85, zFront - 0.56], shadow: false });
    rbox(0.3, 0.03, 0.03, paint('#4a4f5a'), { parent: g, pos: [0.65 + i * 0.5, 0.7, zFront - 0.57], bevel: 0.4, shadow: false });
  }
  rbox(1.55, 0.04, 0.6, paint('#9ea2ab'), { parent: g, pos: [1.05, 1.02, zFront - 0.3], shadow: false });
  for (let i = 0; i < 3; i++) { rbox(0.44, 0.38, 0.42, steel, { parent: g, pos: [0.6 + i * 0.47, 1.68, zFront - 0.25], bevel: 0.05 }); rbox(0.3, 0.18, 0.02, new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.2, metalness: 0.4 }), { parent: g, pos: [0.6 + i * 0.47, 1.7, zFront - 0.47], shadow: false }); }
  const coffee = rbox(0.28, 0.32, 0.28, paint('#2b2e36'), { parent: g, pos: [1.55, 1.2, zFront - 0.25], bevel: 0.1 });
  cyl(0.012, 0.012, 0.01, emissiveMat('#ff3a2a', 5), { parent: g, pos: [1.48, 1.3, zFront - 0.4], rot: [Math.PI / 2, 0, 0], shadow: false });
  cyl(0.06, 0.05, 0.12, paint('#f0ede6'), { parent: g, pos: [0.85, 1.1, zFront - 0.22] });
  cyl(0.04, 0.035, 0.1, paint('#f0ede6'), { parent: g, pos: [1.05, 1.09, zFront - 0.35] });
  cyl(0.04, 0.035, 0.1, paint('#f0ede6'), { parent: g, pos: [1.12, 1.09, zFront - 0.3] });
  rbox(0.1, 0.24, 0.06, paint('#2a2d35'), { parent: g, pos: [0.12, 1.42, zFront - 0.04], bevel: 0.3 }); // PA handset cradle
  rbox(0.42, 0.62, 0.12, painted('fabric', { color: '#2d3f73', accent: '#2fb5a6', stripes: 3, size: 256 }), { parent: g, pos: [0.15, 1.0, zFront - 0.1], bevel: 0.15 }); // jumpseat
  signMesh(signTex('galley', 'CREW ONLY', { w: 512, h: 128, bg: '#f5c518', fg: '#231a17', size: 70, border: '#231a17' }), 0.38, 0.095, { parent: g, pos: [1.05, 2.0, zFront - 0.01] });
  signMesh(signTex('exit', 'EXIT', { w: 384, h: 160, bg: '#0f6b3a', fg: '#ffffff', size: 110, border: null }), 0.26, 0.11, { parent: g, pos: [0.0, 2.25, zFront - 0.01], emissive: 2.2, frame: true });
  // big lit no-smoking / seatbelt panel at the front
  const bigSign = signMesh(canvasTex('bignosmoke', 1024, 384, (ctx, W, H) => { ctx.fillStyle = '#1c2230'; ctx.fillRect(0, 0, W, H); noSmokingIcon(ctx, H * 0.55, H / 2, H * 0.38); ctx.fillStyle = '#ffffff'; ctx.font = '800 120px Poppins'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('NO SMOKING', H * 1.05, H * 0.5, W - H * 1.05 - 30); }), 0.8, 0.3, { parent: g, pos: [0.0, 1.92, zFront - 0.02], emissive: 1.3 });
  // carry-on clutter + magazines in seat pockets
  for (let r = 0; r < rows; r++) {
    rbox(0.3, 0.2, 0.18, paint(['#c0503a', '#3a6ea8', '#555b66', '#7d4fc9'][r % 4]), { parent: g, pos: [((r % 2) ? -1 : 1) * 1.3, 0.12, -r * pitch - 0.05], bevel: 0.2 });
    if (r % 2 === 0) rbox(0.2, 0.26, 0.012, paint(['#ef8fb3', '#f5c518', '#2fb5a6'][r % 3]), { parent: g, pos: [0.62, 0.62, -r * pitch - 0.25 - 0.355], rot: [0.1, 0, 0], shadow: false });
  }
  // god rays through windows (day)
  if (!night) for (let r = 0; r < 4; r++) g.add(godRay([1.8, 1.25, -r * pitch + 0.05], [0.2, 0.05, -r * pitch - 0.4], 0.14, 0.42, '#fff1dc', 0.06));
  const bounds = { center: [0, 1, -2.0], radius: 6, strip: [{ pos: [0, 2.3, -1.5], look: [0, 0, -1.5], w: 1.2, h: 6 }] };
  const anchors = { lavDoor: [-1.0, 0, zFront - 0.25], ashtray: [-1.16, 1.0, zFront - 0.1], aisleFront: [0, 0, 0.8], galley: [0.9, 0, 0.6] };
  return {
    group: g, bounds, anchors, screens,
    update(t, state = {}) {
      const open = state.doorOpen ?? 0; doorPivot.rotation.y = -open * 1.6;
      occ.userData.mat.map = occ.userData.tex[state.occupied ? 1 : 0]; occ.userData.mat.emissiveMap = occ.userData.mat.map;
      tray.userData.butt.visible = !!state.ashtrayCig;
      for (const k in screens) screens[k].update(t, state.screen || {});
      g.traverse((o) => { if (o.userData.godray) o.material.uniforms.uT.value = t; });
    },
  };
}

function rowSignTex() {
  return canvasTex('rowsign', 384, 150, (ctx, W, H) => { ctx.fillStyle = '#20242e'; ctx.fillRect(0, 0, W, H); noSmokingIcon(ctx, H * 0.6, H / 2, H * 0.38); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(W * 0.55, H * 0.25, W * 0.35, H * 0.5, 10); ctx.fill(); ctx.fillStyle = '#20242e'; ctx.fillRect(W * 0.6, H * 0.45, W * 0.25, H * 0.1); });
}

// Seat-back moving map (invented UI). state.alert switches to the "nearest airport" panel.
export function flightMap(ctx, W, H, t, st) {
  ctx.fillStyle = '#0d2a4a'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#123c66'; for (let i = 0; i < 40; i++) { ctx.fillRect(((i * 53) % W), ((i * 37) % H), 2, 2); }
  // coastline
  ctx.fillStyle = '#3f7a4a'; ctx.beginPath(); ctx.moveTo(0, H * 0.75); ctx.bezierCurveTo(W * 0.15, H * 0.6, W * 0.1, H * 0.95, W * 0.22, H); ctx.lineTo(0, H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, H * 0.1); ctx.bezierCurveTo(W * 0.85, H * 0.2, W * 0.95, H * 0.35, W * 0.88, H * 0.5); ctx.lineTo(W, H * 0.55); ctx.fill();
  // route
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W * 0.12, H * 0.85); ctx.quadraticCurveTo(W * 0.5, H * 0.2, W * 0.92, H * 0.3); ctx.stroke(); ctx.setLineDash([]);
  const k = 0.52 + (st.progress || 0) * 0.02 + t * 0.002; const px = (1 - k) * (1 - k) * W * 0.12 + 2 * (1 - k) * k * W * 0.5 + k * k * W * 0.92, py = (1 - k) * (1 - k) * H * 0.85 + 2 * (1 - k) * k * H * 0.2 + k * k * H * 0.3;
  ctx.save(); ctx.translate(px, py); ctx.rotate(-0.2); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -14); ctx.lineTo(-6, 0); ctx.lineTo(-12, 14); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H * 0.2);
  ctx.fillStyle = '#ffffff'; ctx.font = `700 ${H * 0.11}px Poppins`; ctx.textBaseline = 'middle'; ctx.fillText('ALT 35,000 FT', W * 0.04, H * 0.1);
  ctx.fillStyle = '#9fd6ff'; ctx.fillText('OVER OCEAN', W * 0.6, H * 0.1);
  if (st.alert) {
    const blink = Math.floor(t * 3) % 2 === 0;
    ctx.fillStyle = 'rgba(10,12,20,0.82)'; ctx.fillRect(W * 0.06, H * 0.3, W * 0.88, H * 0.58);
    ctx.strokeStyle = blink ? '#ff4a3a' : '#ffb347'; ctx.lineWidth = 6; ctx.strokeRect(W * 0.06, H * 0.3, W * 0.88, H * 0.58);
    ctx.fillStyle = '#ffffff'; ctx.font = `800 ${H * 0.12}px Poppins`; ctx.textAlign = 'center'; ctx.fillText('NEAREST AIRPORT', W / 2, H * 0.45);
    ctx.fillStyle = '#ffb347'; ctx.font = `800 ${H * 0.2}px Poppins`; ctx.fillText('3 HR 10 MIN', W / 2, H * 0.68);
    ctx.textAlign = 'left';
  }
}
