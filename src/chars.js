import * as THREE from 'three';

// 三阶卡通渐变，给角色 P5 式的硬边阴影
const GRAD = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, ...o });
function part(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
const grp = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const cap = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 4, 10).translate(0, -len / 2, 0);
// 合并几何体（可带顶点色），供实例化使用
function merge(parts) {
  const P = [], N = [], C = [];
  for (const [g0, col] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(col === undefined ? 0xffffff : col);
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return o;
}
const DIM = { hip: 0.93, thigh: 0.45, shin: 0.43, sh: 1.43, shx: 0.215, uarm: 0.29, farm: 0.27, head: 1.64 };
const capL = (r, len) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - r * 2), 2, 6).translate(0, -len / 2, 0);
const chestGeo = (n = 14) => new THREE.CylinderGeometry(0.2, 0.155, 0.5, n).scale(1, 1, 0.64).translate(0, 0.27, 0);
const pelvisGeo = (n = 14) => new THREE.CylinderGeometry(0.158, 0.17, 0.2, n).scale(1, 1, 0.66).translate(0, -0.04, 0);
const footGeo = () => new THREE.BoxGeometry(0.105, 0.075, 0.27).translate(0, -DIM.shin - 0.035, 0.06);

// 格纹裤（秀尽学园）
let PLAID = null;
function plaidTex() {
  if (PLAID) return PLAID;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#231417'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(150,24,36,.75)'; g.fillRect(0, 20, 64, 22); g.fillRect(20, 0, 22, 64);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 28, 64, 6); g.fillRect(28, 0, 6, 64);
  g.fillStyle = 'rgba(230,70,80,.8)'; g.fillRect(0, 10, 64, 2); g.fillRect(10, 0, 2, 64); g.fillRect(0, 52, 64, 1); g.fillRect(52, 0, 1, 64);
  PLAID = new THREE.CanvasTexture(c); PLAID.wrapS = PLAID.wrapT = THREE.RepeatWrapping; PLAID.repeat.set(2, 3); PLAID.colorSpace = THREE.SRGBColorSpace; PLAID.magFilter = THREE.NearestFilter;
  return PLAID;
}
// 卡通描边（反向外扩壳）
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x0a0a0c, side: THREE.BackSide });
OUTLINE.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.0075;'); };
function outline(root) {
  const list = []; root.traverse(m => { if (m.isMesh && !m.userData.noOutline && m.geometry.attributes.normal && m.geometry.attributes.position.count > 12) { m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius > 0.035) list.push(m); } });
  for (const m of list) { const o = new THREE.Mesh(m.geometry, OUTLINE); o.castShadow = false; o.userData.noOutline = true; m.add(o); }
}
const lathe = (pts, seg = 18, p0 = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, p0, pl);
const TORSO = [[0.148, -0.02], [0.152, 0.06], [0.165, 0.17], [0.188, 0.3], [0.205, 0.41], [0.2, 0.47], [0.16, 0.525], [0.07, 0.56], [0.001, 0.565]];
const tilt = (g, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0, s = [1, 1, 1]) => g.scale(...s).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

// 可复用的人形（主角与协助人）：带肩/肘/腕/髋/膝/踝关节
export function makeHuman(o = {}) {
  const c = { skin: 0xf2c9a8, hair: 0x15151a, top: 0x1b1b22, bottom: 0x3a2a2e, shoe: 0x111111, accent: 0xe60012, iris: 0x3a2a22, ...o };
  const g = new THREE.Group(), body = grp(0, 0, 0, g);
  const mTop = toon(c.top), mTopD = toon(new THREE.Color(c.top).multiplyScalar(0.7)), mBot = c.plaid ? toon(0xffffff, { map: plaidTex() }) : toon(c.bottom), mSkin = toon(c.skin), mHair = toon(c.hair), mShoe = toon(c.shoe), mAcc = toon(c.accent), mW = toon(0xf4f4f6), mK = toon(0x16161a);
  const jacket = !c.long && !o.noJacket;
  // 骨盆、腰带
  const hips = grp(0, DIM.hip, 0, body); part(pelvisGeo(16), mBot, 0, 0, 0, hips);
  part(new THREE.CylinderGeometry(0.162, 0.162, 0.04, 16).scale(1, 1, 0.68), mK, 0, 0.06, 0, hips); part(new THREE.BoxGeometry(0.05, 0.036, 0.02), toon(0xb8b8b8), 0, 0.06, 0.112, hips);
  if (c.skirt) part(new THREE.CylinderGeometry(0.17, 0.28, 0.34, 16).scale(1, 1, 0.8), mBot, 0, -0.17, 0, hips);
  // 躯干：衬衫 + 敞开的外套
  const torso = grp(0, DIM.hip + 0.05, 0, body);
  part(lathe(TORSO.map(([r, y]) => [r * 0.97, y]), 18).scale(1, 1, 0.62), jacket ? mW : mTop, 0, 0, 0, torso);
  if (jacket) {
    const jm = toon(c.top, { side: THREE.DoubleSide });
    part(lathe([[0.17, -0.2], [0.163, -0.08], [0.158, 0.06], [0.17, 0.17], [0.194, 0.3], [0.212, 0.41], [0.207, 0.47], [0.167, 0.53], [0.09, 0.56]], 20, 0.42, Math.PI * 2 - 0.84).scale(1, 1, 0.64), jm, 0, 0, 0, torso);
    for (const s of [-1, 1]) { const l = part(new THREE.BoxGeometry(0.055, 0.25, 0.012), mTopD, s * 0.075, 0.38, 0.118, torso); l.rotation.set(-0.12, 0, s * 0.33); }
    for (const y of [0.12, 0.02]) part(new THREE.SphereGeometry(0.012, 6, 4), toon(0xc9b26b), 0.078, y, 0.112, torso).userData.noOutline = true;
    part(new THREE.CylinderGeometry(0.068, 0.072, 0.07, 14), mW, 0, 0.56, 0, torso); // 领口
  } else {
    part(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 16).scale(1, 1, 0.66), mTop, 0, -0.08, 0, torso);
    part(new THREE.TorusGeometry(0.075, 0.018, 6, 16), mAcc, 0, 0.545, 0, torso).rotation.x = Math.PI / 2;
  }
  part(new THREE.BoxGeometry(0.03, 0.2, 0.01), mAcc, 0, 0.4, 0.106, torso).rotation.x = -0.1;
  const neck = part(new THREE.CylinderGeometry(0.046, 0.054, 0.12, 12), mSkin, 0, 0.6, 0, torso); neck.castShadow = false;
  // 头部
  const head = grp(0, DIM.head - DIM.hip - 0.05, 0, torso);
  part(new THREE.SphereGeometry(0.122, 24, 18).scale(0.92, 1.1, 1), mSkin, 0, 0.005, 0, head);
  part(new THREE.SphereGeometry(0.078, 14, 10).scale(1, 0.72, 0.95), mSkin, 0, -0.07, 0.03, head).userData.noOutline = true;
  part(new THREE.SphereGeometry(0.03, 8, 6).scale(0.9, 0.7, 0.9), mSkin, 0, -0.112, 0.07, head).userData.noOutline = true;
  const flat = (geo, mat, x, y, z, rz = 0) => { const m = part(geo, mat, x, y, z, head); m.rotation.z = rz; m.castShadow = false; m.userData.noOutline = true; return m; };
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }), iris = new THREE.MeshBasicMaterial({ color: c.iris }), pup = new THREE.MeshBasicMaterial({ color: 0x0c0c10 }), lash = new THREE.MeshBasicMaterial({ color: 0x141418 });
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(0.028, 8, 6).scale(0.8, 1.35, 0.5), mSkin, s * 0.112, -0.012, -0.005, head).userData.noOutline = true;
    flat(new THREE.SphereGeometry(0.03, 14, 10).scale(1.2, 1.05, 0.3), eyeW, s * 0.045, 0.0, 0.112);
    flat(new THREE.SphereGeometry(0.019, 12, 10).scale(0.9, 1.15, 0.25), iris, s * 0.043, -0.002, 0.1195);
    flat(new THREE.SphereGeometry(0.01, 8, 6).scale(1, 1.2, 0.25), pup, s * 0.043, -0.003, 0.1225);
    flat(new THREE.SphereGeometry(0.0055, 6, 4).scale(1, 1, 0.3), eyeW, s * 0.039 + 0.006, 0.008, 0.1245);
    flat(new THREE.BoxGeometry(0.066, 0.006, 0.006), lash, s * 0.046, 0.03, 0.12, -s * 0.12);
    flat(new THREE.BoxGeometry(0.012, 0.01, 0.006), lash, s * 0.079, 0.025, 0.116, -s * 0.6);
    flat(new THREE.BoxGeometry(0.052, 0.011, 0.008), mHair, s * 0.047, 0.056, 0.118, -s * 0.16);
    flat(new THREE.CircleGeometry(0.016, 10), new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.28 }), s * 0.064, -0.04, 0.1);
  }
  flat(new THREE.ConeGeometry(0.011, 0.03, 4), mSkin, 0, -0.03, 0.124).rotation.x = 1.95;
  flat(new THREE.BoxGeometry(0.03, 0.006, 0.006), toon(0x9a4a48), 0, -0.073, 0.112);
  // 头发：合并为一个网格（蓬松卷发）
  const hp = [], hairBits = (geo) => hp.push([geo, c.hair]);
  hairBits(new THREE.SphereGeometry(0.138, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(1, 1.1, 1.08).translate(0, 0.014, -0.012));
  hairBits(new THREE.SphereGeometry(0.134, 16, 10).scale(1, 1.02, 0.82).translate(0, -0.005, -0.05));
  const tuft = (x, y, z, rx, rz, s = 1, ry = 0) => hairBits(tilt(new THREE.ConeGeometry(0.046 * s, 0.17 * s, 5), rx, ry, rz, x, y, z, [1, 1, 0.75]));
  if (c.long) {
    hairBits(new THREE.CapsuleGeometry(0.105, 0.32, 4, 12).scale(1.22, 1, 0.55).translate(0, -0.18, -0.09));
    for (const s of [-1, 1]) hairBits(new THREE.CapsuleGeometry(0.032, 0.22, 3, 8).translate(s * 0.122, -0.12, 0.025));
    for (let i = -3; i <= 3; i++) tuft(i * 0.034, 0.058 - Math.abs(i) * 0.004, 0.118, Math.PI - 0.35, i * 0.12, 0.7);
  } else {
    for (let i = -3; i <= 3; i++) tuft(i * 0.034 + (i % 2) * 0.006, 0.098 - Math.abs(i) * 0.008, 0.112, Math.PI - 0.55 - (i % 2) * 0.12, i * 0.22, 0.55 + (i % 2) * 0.1 + (Math.abs(i) === 3 ? 0.15 : 0));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + r * 0.3, rr = r ? 0.12 : 0.085, y = r ? 0.06 : 0.12; tuft(Math.cos(a) * rr, y, Math.sin(a) * rr - 0.025, Math.sin(a) * (r ? 1.75 : 1.25), -Math.cos(a) * (r ? 1.75 : 1.25), r ? 0.8 : 0.72); }
    for (const s of [-1, 1]) { tuft(s * 0.124, 0.0, 0.04, 0.3, s * 2.75, 0.6); tuft(s * 0.105, -0.05, -0.07, -0.4, s * 2.9, 0.7); }
    for (let i = -1; i <= 1; i++) tuft(i * 0.06, -0.05, -0.122, -2.65, i * 0.3, 0.8);
  }
  const hair = new THREE.Mesh(merge(hp), mHair); hair.castShadow = true; head.add(hair);
  if (c.glasses) { const gm = toon(0x111111); for (const s of [-1, 1]) { const r = part(new THREE.TorusGeometry(0.037, 0.0045, 5, 18).scale(1.12, 0.9, 1), gm, s * 0.047, 0.002, 0.131, head); r.userData.noOutline = true; part(new THREE.BoxGeometry(0.006, 0.006, 0.11), gm, s * 0.09, 0.008, 0.07, head).userData.noOutline = true; } part(new THREE.BoxGeometry(0.026, 0.006, 0.006), gm, 0, 0.008, 0.134, head).userData.noOutline = true; }
  if (c.hat) { const hm = toon(c.hat); part(new THREE.SphereGeometry(0.142, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.8, 1.05), hm, 0, 0.06, -0.005, head); part(new THREE.CylinderGeometry(0.11, 0.12, 0.012, 16).scale(1, 1, 0.9), hm, 0, 0.065, 0.12, head).rotation.x = 0.15; }
  // 手臂（袖子、袖口、手掌与拇指）
  const arm = s => {
    const sh = grp(s * DIM.shx, DIM.sh - DIM.hip - 0.05, 0, torso);
    part(new THREE.SphereGeometry(0.07, 12, 10).scale(1.05, 1, 1), mTop, 0, 0, 0, sh); part(new THREE.CylinderGeometry(0.06, 0.052, DIM.uarm + 0.02, 12).translate(0, -DIM.uarm / 2, 0), mTop, 0, 0, 0, sh);
    const el = grp(0, -DIM.uarm, 0, sh); part(new THREE.SphereGeometry(0.053, 10, 8), mTop, 0, 0, 0, el);
    part(new THREE.CylinderGeometry(0.052, 0.058, DIM.farm, 12).translate(0, -DIM.farm / 2, 0), mTop, 0, 0, 0, el);
    part(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 10), jacket ? mW : mTopD, 0, -DIM.farm + 0.01, 0, el);
    const w = grp(0, -DIM.farm - 0.005, 0, el);
    part(new THREE.CylinderGeometry(0.03, 0.033, 0.04, 8).translate(0, -0.015, 0), mSkin, 0, 0, 0, w).userData.noOutline = true;
    part(new THREE.SphereGeometry(0.042, 10, 8).scale(0.62, 1.1, 1.0).translate(0, -0.06, 0.005), mSkin, 0, 0, 0, w);
    part(new THREE.CapsuleGeometry(0.013, 0.035, 2, 6).rotateX(0.5).translate(0, -0.05, 0.035), mSkin, -s * 0.012, 0, 0, w).userData.noOutline = true;
    return { s: sh, e: el, w };
  };
  // 腿（锥形裤管、裤脚、乐福鞋）
  const leg = s => {
    const h = grp(s * 0.088, 0, 0, hips);
    part(new THREE.SphereGeometry(0.088, 12, 8), mBot, 0, 0, 0, h);
    part(new THREE.CylinderGeometry(0.087, 0.07, DIM.thigh, 12).translate(0, -DIM.thigh / 2, 0), mBot, 0, 0, 0, h);
    const k = grp(0, -DIM.thigh, 0, h); part(new THREE.SphereGeometry(0.07, 10, 8), mBot, 0, 0, 0, k);
    part(new THREE.CylinderGeometry(0.068, 0.064, DIM.shin - 0.02, 12).translate(0, -(DIM.shin - 0.02) / 2, 0), mBot, 0, 0, 0, k);
    const a = grp(0, -DIM.shin + 0.005, 0, k);
    part(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.95, 0.85, 2.15).translate(0, -0.035, 0.06), mShoe, 0, 0, 0, a);
    part(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 10).scale(0.95, 1, 1.05).translate(0, -0.035, -0.02), mShoe, 0, 0, 0, a);
    part(new THREE.BoxGeometry(0.115, 0.026, 0.27).translate(0, -0.075, 0.05), toon(c.shoe === 0x111111 ? 0x3a2418 : 0xf2f2f2), 0, 0, 0, a);
    return { h, k, a };
  };
  const armL = arm(-1), armR = arm(1), legL = leg(-1), legR = leg(1);
  if (c.bag) {
    const bm = toon(0x5a3a22), bag = grp(-0.29, -0.02, -0.03, hips);
    part(new THREE.BoxGeometry(0.11, 0.27, 0.4), bm, 0, 0, 0, bag); part(new THREE.BoxGeometry(0.115, 0.1, 0.41), toon(0x3d2716), 0, 0.09, 0, bag);
    const strap = part(new THREE.BoxGeometry(0.02, 0.62, 0.05), toon(0x3d2716), 0.13, 0.27, 0, bag); strap.rotation.z = -0.62;
    const cat = grp(0, 0.2, 0.09, bag), cm = toon(0x111114);
    part(new THREE.SphereGeometry(0.078, 14, 12), cm, 0, 0, 0, cat);
    for (const s of [-1, 1]) { part(new THREE.ConeGeometry(0.03, 0.07, 4), cm, 0, 0.085, s * 0.042, cat); part(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0x66ccff }), -0.066, 0.012, s * 0.03, cat).userData.noOutline = true; }
    part(new THREE.SphereGeometry(0.03, 8, 6), mW, -0.06, -0.03, 0, cat); part(new THREE.TorusGeometry(0.06, 0.012, 6, 14), toon(0xffd84a), 0, -0.06, 0, cat).rotation.x = Math.PI / 2;
  }
  outline(g);
  g.userData = { body, hips, torso, head, armL, armR, legL, legR, phase: 0, w: 0, run: 0, air: 0, squash: 0, lean: 0, acc: 0, ps: 0 };
  return g;
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// 步态：返回一侧腿/臂的关节角（负的 x 旋转 = 向前摆）
function gait(ph, w, run) {
  const s = Math.sin(ph), c = Math.cos(ph), A = (0.5 + run * 0.5) * w, swing = Math.max(0, c);
  return { hip: -s * A - run * 0.18 * w, knee: (0.12 + (0.95 + run * 0.85) * swing * swing + Math.max(0, -s) * 0.25 * run) * w, sh: s * A * (0.75 + run * 0.35), el: -(0.18 + run * 1.15 + Math.max(0, s) * (0.3 + run * 0.2)) * w };
}
// 日式买菜车（ママチャリ）
export function makeBike() {
  const g = new THREE.Group(), fr = toon(0xc62828), dk = toon(0x1a1a1e), mt = toon(0xb9bcc2);
  const tube = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 6), m); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); c.castShadow = true; g.add(c); return c; };
  const wheel = z => { const w = new THREE.Group(); w.position.set(0, 0.33, z); const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 6, 24), dk); t.rotation.y = Math.PI / 2; w.add(t); for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.6, 0.01), mt); sp.rotation.x = i / 6 * Math.PI; w.add(sp); } g.add(w); return w; };
  const rw = wheel(-0.5), fw = wheel(0.55), C = [0, 0.32, 0.02];
  tube(C, [0, 0.33, -0.5], 0.022, fr); tube(C, [0, 0.86, -0.24], 0.026, fr); tube([0, 0.33, -0.5], [0, 0.82, -0.22], 0.018, fr); tube(C, [0, 0.82, 0.42], 0.03, fr); tube([0, 0.82, 0.42], [0, 0.33, 0.55], 0.022, mt); tube([0, 0.82, 0.42], [0, 1.04, 0.38], 0.02, mt);
  tube([-0.28, 1.06, 0.3], [0.28, 1.06, 0.3], 0.016, mt); tube([0, 1.04, 0.38], [0, 1.06, 0.3], 0.016, mt);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), dk); seat.position.set(0, 0.9, -0.25); g.add(seat);
  const bk = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.28), mt); bk.position.set(0, 0.88, 0.62); g.add(bk);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.36), mt); rack.position.set(0, 0.74, -0.48); g.add(rack);
  for (const z of [-0.5, 0.55]) { const fd = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 16, 1, true, 0, Math.PI * 0.8), mt); fd.rotation.set(0, 0, Math.PI / 2); fd.rotation.y = z < 0 ? 0.2 : Math.PI + 0.2; fd.position.set(0, 0.33, z); }
  const crank = new THREE.Group(); crank.position.set(...C); g.add(crank); for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.03).translate(0, -0.085, 0), mt); arm.position.x = s * 0.1; arm.rotation.x = s > 0 ? 0 : Math.PI; crank.add(arm); }
  g.userData = { rw, fw, crank, a: 0 }; g.visible = false; return g;
}
// 双骨骼 IK：腿局部平面内（前 z，下 -y）求髋/膝角
function legIK(L, ty, tz) { const L1 = DIM.thigh, L2 = DIM.shin + 0.04, d = Math.min(Math.hypot(ty, tz), (L1 + L2) * 0.995), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)))), phi = Math.atan2(tz, -ty); L.h.rotation.x = -(phi + a); L.k.rotation.x = k; }
export function animateHuman(g, speed, dt, t, st) {
  const u = g.userData, y = st ? st.y : 0, vy = st ? st.vy : 0;
  if (st && st.bike) {
    const b = st.bike.userData; b.a += speed * dt / 0.33 * 0.45; b.rw.rotation.x = b.fw.rotation.x = -b.a / 0.45 * 1; b.crank.rotation.x = -b.a;
    u.body.position.set(0, 0.02, -0.2); u.body.rotation.set(0.05, 0, -(st.turn || 0) * 0.04); u.hips.rotation.set(0, 0, 0); u.torso.rotation.set(0.38, 0, 0); u.head.rotation.set(-0.3, 0, 0); u.torso.scale.setScalar(1);
    const hy = DIM.hip + 0.02, hz = -0.2;
    for (const [L, o] of [[u.legL, 0], [u.legR, Math.PI]]) { const a = -b.a + o, py = 0.32 + Math.cos(a) * 0.16, pz = 0.02 + Math.sin(a) * 0.16; legIK(L, py - hy + 0.06, pz - hz); }
    for (const A of [u.armL, u.armR]) { A.s.rotation.set(-1.05, 0, 0); A.e.rotation.x = -0.35; } u.armL.s.rotation.z = -0.1; u.armR.s.rotation.z = 0.1;
    for (const L of [u.legL, u.legR]) if (L.a) L.a.rotation.x = 0.25;
    u.w = 0; u.run = 0; u.air = 0; return;
  }
  if (st && st.sit) {
    const br = Math.sin(t * 1.7);
    u.body.position.set(0, st.sit - DIM.hip + 0.05, -0.05); u.body.rotation.set(0, 0, 0); u.hips.rotation.set(0, 0, 0); u.torso.rotation.set(-0.06 + br * 0.012, 0, 0); u.torso.scale.setScalar(1);
    u.head.rotation.set(0.15 + Math.sin(t * 0.3) * 0.06, Math.sin(t * 0.37) * 0.35 * Math.max(0, Math.sin(t * 0.13)), 0);
    for (const L of [u.legL, u.legR]) { L.h.rotation.set(-1.45, 0, 0); L.k.rotation.x = 1.45; if (L.a) L.a.rotation.x = 0; }
    u.legL.h.rotation.z = -0.07; u.legR.h.rotation.z = 0.07;
    for (const A of [u.armL, u.armR]) { A.s.rotation.set(-0.5, 0, 0); A.e.rotation.x = -0.95; }
    u.armL.s.rotation.z = -0.12; u.armR.s.rotation.z = 0.12;
    u.w = 0; u.run = 0; u.air = 0; return;
  }
  u.body.position.z = 0;
  u.w = damp(u.w, Math.min(1, speed / 2.6), 9, dt); u.run = damp(u.run, Math.max(0, Math.min(1, (speed - 3.6) / 3)), 7, dt);
  u.air = damp(u.air, y > 0.02 ? 1 : 0, y > 0.02 ? 18 : 12, dt);
  if (st && st.landed) u.squash = Math.min(1, st.landed);
  u.squash = damp(u.squash, 0, 9, dt); u.lean = damp(u.lean, st ? st.turn : 0, 8, dt);
  u.acc = damp(u.acc, Math.max(-12, Math.min(12, (speed - u.ps) / Math.max(dt, 1e-3))), 6, dt); u.ps = speed;
  const stride = 1.45 + u.run * 1.15; u.phase += dt * Math.max(speed, u.w > 0.05 ? 1.2 : 0) / stride * Math.PI * 2;
  const w = u.w * (1 - u.air), run = u.run, L = gait(u.phase, w, run), R = gait(u.phase + Math.PI, w, run), a = u.air, q = u.squash, idle = 1 - u.w;
  const up = Math.max(-1, Math.min(1, vy / 5));
  u.legL.h.rotation.x = L.hip * (1 - a) + a * (-0.75 + up * 0.25) - q * 0.5; u.legL.k.rotation.x = L.knee * (1 - a) + a * (1.25 - up * 0.5) + q * 1.0;
  u.legR.h.rotation.x = R.hip * (1 - a) + a * (-0.15 - up * 0.35) - q * 0.5; u.legR.k.rotation.x = R.knee * (1 - a) + a * (0.7 + up * 0.3) + q * 1.0;
  const br = Math.sin(t * 1.7), sway = Math.sin(t * 0.55);
  u.armL.s.rotation.x = R.sh * (1 - a) - a * 0.5 + idle * br * 0.025; u.armR.s.rotation.x = L.sh * (1 - a) + a * 0.35 + idle * br * 0.025;
  u.armL.e.rotation.x = R.el * (1 - a) - a * 0.7 - idle * 0.1; u.armR.e.rotation.x = L.el * (1 - a) - a * 0.5 - idle * 0.1;
  const out = 0.07 + run * 0.1 * w + a * (0.55 + up * 0.35); u.armL.s.rotation.z = -out; u.armR.s.rotation.z = out;
  const bob = Math.abs(Math.cos(u.phase));
  u.body.position.y = (-(1 - bob) * (0.035 + run * 0.045) - run * 0.03) * w - q * 0.2 + idle * br * 0.006;
  u.body.rotation.x = (0.035 + run * 0.2) * w + q * 0.18 - a * 0.08; u.body.rotation.z = -u.lean * (0.05 + run * 0.1);
  u.hips.rotation.y = Math.sin(u.phase) * 0.13 * w; u.hips.rotation.z = Math.sin(u.phase) * 0.035 * w + idle * sway * 0.03;
  u.torso.rotation.y = -Math.sin(u.phase) * (0.1 + run * 0.12) * w; u.torso.rotation.z = -idle * sway * 0.025; u.torso.rotation.x = idle * br * 0.012;
  u.torso.scale.setScalar(1 + idle * br * 0.006);
  // 加减速时身体前后倾
  u.body.rotation.x += Math.max(-0.12, Math.min(0.14, u.acc * 0.018)) * (1 - a);
  // 待机：右手插兜、左手自然下垂，重心左右换脚
  const pk = idle * (1 - a), mix = (x, y, k) => x + (y - x) * k;
  u.armR.s.rotation.x = mix(u.armR.s.rotation.x, 0.2, pk); u.armR.s.rotation.z = mix(u.armR.s.rotation.z, 0.24, pk); u.armR.e.rotation.x = mix(u.armR.e.rotation.x, -0.62, pk);
  u.armL.e.rotation.x = mix(u.armL.e.rotation.x, -0.2 - br * 0.03, pk); u.armL.s.rotation.z = mix(u.armL.s.rotation.z, -0.1, pk);
  if (u.armR.w) { u.armR.w.rotation.set(mix(-0.1 - run * 0.4 * w, 0.35, pk), 0, mix(0, -0.3, pk)); u.armL.w.rotation.set(-0.1 - run * 0.4 * w, 0, 0); }
  const wsh = Math.sin(t * 0.31) * idle * (1 - a); u.hips.rotation.z += wsh * 0.05; u.legL.h.rotation.z = -0.02 + wsh * 0.04 * (wsh > 0 ? 1 : 0.4); u.legR.h.rotation.z = 0.02 + wsh * 0.04 * (wsh < 0 ? 1 : 0.4);
  // 踝关节：着地时脚掌放平，摆腿时脚尖下垂，起跳时绷脚
  if (u.legL.a) for (const [Lg, G] of [[u.legL, L], [u.legR, R]]) { const flatA = -(Lg.h.rotation.x + Lg.k.rotation.x + u.body.rotation.x), sw = Math.max(0, Math.cos(G === L ? u.phase : u.phase + Math.PI)); Lg.a.rotation.x = Math.max(-0.7, Math.min(0.9, flatA * (1 - sw * 0.6 * w) + sw * 0.35 * w + a * 0.45)); }
  u.head.rotation.y = Math.sin(u.phase) * 0.08 * w + idle * Math.sin(t * 0.37) * 0.28 * Math.max(0, Math.sin(t * 0.11 + 1)); u.head.rotation.x = -run * 0.12 * w + idle * Math.sin(t * 0.23) * 0.04;
}

export class Player {
  constructor() {
    this.model = makeHuman({ glasses: true, bag: true, plaid: true }); this.bike = makeBike(); this.model.add(this.bike); this.riding = false;
    this.pos = new THREE.Vector3(); this.vy = 0; this.yaw = 0; this.speed = 0; this.walked = 0; this.turn = 0; this.landed = 0; this.st = { y: 0, vy: 0, turn: 0, landed: 0 };
  }
  setLook(look) { const old = this.model; this.model = makeHuman({ glasses: true, bag: true, plaid: !look.bottom, ...look }); this.model.add(this.bike); this.model.position.copy(old.position); this.model.rotation.copy(old.rotation); return old; }
  ride(on) { this.riding = on; this.bike.visible = on; this.st.bike = on ? this.bike : null; }
  update(dt, input, camYaw, world) {
    let mx = input.mx, mz = input.mz; const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const max = this.riding ? (input.run ? 12 : 8) : input.run ? 7.2 : 3.2, target = Math.min(1, l) * max;
    this.speed += (target - this.speed) * Math.min(1, dt * (target > this.speed ? 6.5 : 11));
    let turn = 0;
    if (l > 0.05) {
      const s = Math.sin(camYaw), c = Math.cos(camYaw);
      const dx = mx * c + mz * s, dz = -mx * s + mz * c, want = Math.atan2(dx, dz);
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const dy = d * Math.min(1, dt * 11); this.yaw += dy; turn = dy / Math.max(dt, 1e-3);
      // 朝向与移动方向夹角大时减速，避免“滑步”
      const f = Math.max(0.25, Math.cos(Math.min(1.4, Math.abs(d)))), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const ox = this.pos.x, oz = this.pos.z;
      this.pos.x += fx * this.speed * f * dt; this.pos.z += fz * this.speed * f * dt;
      world.collide(this.pos, 0.42);
      if (world.inBuilding(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; }
      this.walked += Math.hypot(this.pos.x - ox, this.pos.z - oz);
    }
    this.turn = Math.max(-4, Math.min(4, turn));
    const wasAir = this.pos.y > 0;
    if (input.jump && this.pos.y <= 0.001 && !this.riding) this.vy = 5.4;
    this.vy -= 15 * dt; this.pos.y = Math.max(0, this.pos.y + this.vy * dt);
    this.landed = 0; if (this.pos.y === 0) { if (wasAir) this.landed = Math.min(1, -this.vy / 6); this.vy = 0; }
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
    Object.assign(this.st, { y: this.pos.y, vy: this.vy, turn: this.turn, landed: this.landed, bike: this.riding ? this.bike : null });
  }
}

// 沿路网行走的群众 / 车辆
const SKIN = [0xf2c9a8, 0xe8b894, 0xf6d6bd, 0xd9a47e], HAIR = [0x15151a, 0x2a1d16, 0x4a3323, 0x101018, 0x6b4a2a, 0x9a8a80, 0xc9a26b],
  TOPS = [0xffffff, 0x1b1b22, 0x2f4f8f, 0xb23b3b, 0xe6c84a, 0x4a8f5a, 0x8a8a8a, 0xd98ab0, 0x33333a, 0xe8e0d0, 0x5a3a7a, 0xf08a24, 0x7fb6d9],
  BOTS = [0x22232b, 0x3a4a6a, 0x5a5a5a, 0x2a2a2a, 0x6b5a45, 0x1b2a44, 0x8a2f3a];

class GraphWalker {
  pick(graph, px, pz, rMin, rMax) {
    for (let k = 0; k < 40; k++) {
      const i = Math.floor(Math.random() * graph.length), n = graph[i]; if (!n.nb.length) continue;
      const d = Math.hypot(n.x - px, n.z - pz); if (d < rMin || d > rMax) continue;
      this.a = i; this.next(graph, -1); return true;
    }
    return false;
  }
  next(graph, prev) {
    const n = graph[this.a]; let j = Math.floor(Math.random() * n.nb.length);
    if (n.nb[j] === prev && n.nb.length > 1) j = (j + 1) % n.nb.length;
    this.b = n.nb[j]; this.w = n.w[j]; this.car = n.car[j]; const m = graph[this.b];
    this.len = Math.hypot(m.x - n.x, m.z - n.z) || 0.01; this.t = 0; this.tx = (m.x - n.x) / this.len; this.tz = (m.z - n.z) / this.len;
  }
  step(graph, d) {
    this.t += d;
    while (this.t >= this.len) { const over = this.t - this.len, prev = this.a; this.a = this.b; this.next(graph, prev); this.t = over; }
    const n = graph[this.a]; this.x = n.x + this.tx * this.t; this.z = n.z + this.tz * this.t;
  }
}

export class Crowd {
  constructor(scene, N = 150) {
    this.N = N; this.list = []; this.scene = scene;
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD, vertexColors: true });
    const mk = geo => { const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return m; };
    const hy = DIM.head, K = 0x1c1c22;
    this.top = mk(merge([[chestGeo(8).translate(0, DIM.hip + 0.05, 0)], [new THREE.SphereGeometry(0.2, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 0.64).translate(0, DIM.hip + 0.57, 0)]]));
    this.pelvis = mk(merge([[pelvisGeo(8).translate(0, DIM.hip, 0)]]));
    this.skirt = mk(merge([[new THREE.CylinderGeometry(0.17, 0.27, 0.36, 12).scale(1, 1, 0.8).translate(0, DIM.hip - 0.17, 0)]]));
    this.head = mk(merge([[new THREE.SphereGeometry(0.125, 9, 7).scale(0.94, 1.12, 1).translate(0, hy, 0)], [new THREE.CylinderGeometry(0.048, 0.055, 0.12, 8).translate(0, hy - 0.15, 0)],
      [new THREE.SphereGeometry(0.016, 4, 3).scale(1, 1.1, 0.4).translate(-0.047, hy + 0.004, 0.118), K], [new THREE.SphereGeometry(0.016, 4, 3).scale(1, 1.1, 0.4).translate(0.047, hy + 0.004, 0.118), K]]));
    const capG = () => new THREE.SphereGeometry(0.14, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1.1, 1.06).translate(0, hy + 0.012, -0.01), backG = () => new THREE.SphereGeometry(0.136, 8, 6).scale(1, 1.05, 0.8).translate(0, hy, -0.045);
    this.hairS = mk(merge([[capG()], [backG()], [new THREE.BoxGeometry(0.2, 0.05, 0.04).translate(0, hy + 0.075, 0.115)]]));
    this.hairL = mk(merge([[capG()], [backG()], [new THREE.BoxGeometry(0.2, 0.05, 0.04).translate(0, hy + 0.075, 0.115)], [new THREE.CapsuleGeometry(0.105, 0.3, 2, 6).scale(1.2, 1, 0.55).translate(0, hy - 0.17, -0.095)]]));
    this.cap = mk(merge([[new THREE.CylinderGeometry(0.135, 0.145, 0.1, 12).translate(0, hy + 0.125, -0.005)], [new THREE.BoxGeometry(0.2, 0.014, 0.16).translate(0, hy + 0.085, 0.14)]]));
    this.bagM = mk(merge([[new THREE.BoxGeometry(0.3, 0.38, 0.14).translate(0, DIM.hip + 0.33, -0.2)]]));
    const thigh = () => merge([[capL(0.082, DIM.thigh + 0.05).translate(0, 0.03, 0)]]), shin = () => merge([[capL(0.066, DIM.shin + 0.02).translate(0, 0.03, 0)], [footGeo(), 0x2a2a2e]]);
    const ua = () => merge([[new THREE.SphereGeometry(0.068, 6, 4)], [capL(0.056, DIM.uarm + 0.03).translate(0, 0.02, 0)]]), fa = () => merge([[capL(0.049, DIM.farm + 0.02).translate(0, 0.02, 0)], [new THREE.SphereGeometry(0.047, 6, 4).scale(0.8, 1.25, 1).translate(0, -DIM.farm - 0.04, 0)]]);
    this.thigh = [mk(thigh()), mk(thigh())]; this.shin = [mk(shin()), mk(shin())]; this.ua = [mk(ua()), mk(ua())]; this.fa = [mk(fa()), mk(fa())];
    this.all = [this.top, this.pelvis, this.skirt, this.head, this.hairS, this.hairL, this.cap, this.bagM, ...this.thigh, ...this.shin, ...this.ua, ...this.fa];
    this.M = new THREE.Matrix4(); this.T = new THREE.Matrix4(); this.R = new THREE.Matrix4(); this.O = new THREE.Matrix4(); this.O2 = new THREE.Matrix4(); this.Z = new THREE.Matrix4().makeScale(0, 0, 0); this.col = new THREE.Color(); this.sv = new THREE.Vector3();
    for (let i = 0; i < N; i++) this.list.push(Object.assign(new GraphWalker(), { alive: false, i }));
  }
  reset(world) { this.world = world; this.first = true; for (const n of this.list) n.alive = false; }
  spawn(n, px, pz, first) {
    const g = this.world.walkGraph; if (!n.pick(g, px, pz, first ? 4 : 38, 95)) return;
    n.alive = true; n.speed = 1.0 + Math.random() * 0.9; n.ph = Math.random() * 6; n.s = 0.9 + Math.random() * 0.16; n.side = Math.random() < 0.5 ? -1 : 1; n.r = Math.random(); n.mv = 0;
    n.t = Math.random() * n.len; n.pause = 0; n.step(g, 0); n.px = n.x; n.pz = n.z; n.yaw = Math.atan2(n.tx, n.tz);
    const pick = a => a[Math.floor(Math.random() * a.length)], set = (m, c) => { this.col.setHex(c); m.setColorAt(n.i, this.col); };
    const top = pick(TOPS), bot = pick(BOTS), skin = pick(SKIN), hair = pick(HAIR), fem = Math.random() < 0.48;
    n.long = fem && Math.random() < 0.75; n.skirt = fem && Math.random() < 0.4; n.cap = !n.long && Math.random() < 0.14; n.bag = Math.random() < 0.3; const sleeve = Math.random() < 0.6 ? top : skin;
    set(this.top, top); set(this.pelvis, bot); set(this.skirt, bot); set(this.head, skin); set(this.hairS, hair); set(this.hairL, hair); set(this.cap, pick(TOPS)); set(this.bagM, pick(BOTS));
    for (let k = 0; k < 2; k++) { set(this.thigh[k], n.skirt ? skin : bot); set(this.shin[k], n.skirt ? skin : bot); set(this.ua[k], top); set(this.fa[k], sleeve); }
    for (const m of this.all) m.instanceColor.needsUpdate = true;
  }
  update(dt, pp, paused) {
    if (!this.world) return; const g = this.world.walkGraph, M = this.M, T = this.T, R = this.R, O = this.O, O2 = this.O2, Z = this.Z;
    let budget = 6;
    for (const n of this.list) {
      if (!n.alive) { if (budget-- > 0) this.spawn(n, pp.x, pp.z, this.first); if (!n.alive) { for (const m of this.all) m.setMatrixAt(n.i, Z); continue; } }
      const ex = pp.x - n.px, ez = pp.z - n.pz;
      const moving = !paused && n.pause <= 0 && !(ex * ex + ez * ez < 1.3 && ex * n.tx + ez * n.tz > 0);
      if (n.pause > 0) n.pause -= dt;
      n.mv = damp(n.mv, moving ? 1 : 0, 8, dt);
      if (moving) { n.step(g, n.speed * dt); n.ph += dt * n.speed / 1.45 * Math.PI * 2; }
      const off = n.car ? (n.w / 2 + 1.3) * n.side : (n.r - 0.5) * Math.max(0.5, n.w - 1.2);
      const x = n.x - n.tz * off, z = n.z + n.tx * off; n.px = x; n.pz = z;
      if (Math.hypot(x - pp.x, z - pp.z) > 115) { n.alive = false; for (const m of this.all) m.setMatrixAt(n.i, Z); continue; }
      const yaw = Math.atan2(n.tx, n.tz); let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 6);
      const w = n.mv, L = gait(n.ph, w, 0), Rg = gait(n.ph + Math.PI, w, 0);
      M.makeRotationY(n.yaw); M.scale(this.sv.set(n.s, n.s, n.s)); M.setPosition(x, -(1 - Math.abs(Math.cos(n.ph))) * 0.035 * w * n.s, z);
      this.top.setMatrixAt(n.i, M); this.pelvis.setMatrixAt(n.i, M); this.head.setMatrixAt(n.i, M); this.skirt.setMatrixAt(n.i, n.skirt ? M : Z);
      this.hairS.setMatrixAt(n.i, n.long ? Z : M); this.hairL.setMatrixAt(n.i, n.long ? M : Z); this.cap.setMatrixAt(n.i, n.cap ? M : Z); this.bagM.setMatrixAt(n.i, n.bag ? M : Z);
      const limb = (m1, m2, px, py, len, a, b, rz) => {
        T.makeTranslation(px, py, 0); R.makeRotationX(a); O.multiplyMatrices(M, T).multiply(R); if (rz) { R.makeRotationZ(rz); O.multiply(R); } m1.setMatrixAt(n.i, O);
        T.makeTranslation(0, -len, 0); R.makeRotationX(b); O2.multiplyMatrices(O, T).multiply(R); m2.setMatrixAt(n.i, O2);
      };
      limb(this.thigh[0], this.shin[0], -0.088, DIM.hip, DIM.thigh, L.hip, L.knee); limb(this.thigh[1], this.shin[1], 0.088, DIM.hip, DIM.thigh, Rg.hip, Rg.knee);
      limb(this.ua[0], this.fa[0], -DIM.shx, DIM.sh, DIM.uarm, Rg.sh, Rg.el - 0.1, -0.07); limb(this.ua[1], this.fa[1], DIM.shx, DIM.sh, DIM.uarm, L.sh, L.el - 0.1, 0.07);
    }
    this.first = false;
    for (const m of this.all) { m.count = this.N; m.instanceMatrix.needsUpdate = true; }
  }
  nearest(pp, r) { let b = null, bd = r; for (const n of this.list) if (n.alive && n.px !== undefined) { const d = Math.hypot(n.px - pp.x, n.pz - pp.z); if (d < bd) { bd = d; b = n; } } return b; }
}

const CARC = [0xffffff, 0x18181b, 0xc0c4c8, 0x34363b, 0xb71c1c, 0x1e3a8a, 0xf9a825, 0x2e7d32, 0xe8e6e0, 0x7a8791, 0x5b2333];
const CARS = [[1, 1, 1], [0.94, 1.24, 0.8], [1.04, 1.1, 1.08], [1, 0.96, 1.02]];
function carGeos() {
  const prof = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
  const ex = (pts, w, bevel) => new THREE.ExtrudeGeometry(prof(pts), { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, steps: 1 }).translate(0, 0, -(w - bevel * 2) / 2).rotateY(-Math.PI / 2);
  const body = ex([[-2.1, 0.3], [2.05, 0.3], [2.15, 0.5], [2.1, 0.74], [1.2, 0.88], [-1.95, 0.9], [-2.14, 0.76], [-2.16, 0.45]], 1.72, 0.07);
  const roof = ex([[-1.45, 1.36], [0.35, 1.36], [0.3, 1.42], [-1.4, 1.42]], 1.4, 0.03);
  const glass = ex([[-1.85, 0.88], [1.15, 0.86], [0.42, 1.38], [-1.5, 1.38]], 1.5, 0.04);
  const wh = (x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2).translate(x, 0.33, z), hub = (x, z) => new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10).rotateZ(Math.PI / 2).translate(x, 0.33, z);
  const W = [], lamp = (x, z, w = 0.42) => new THREE.BoxGeometry(w, 0.13, 0.06).translate(x, 0.68, z);
  for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.38]) { W.push([wh(x, z), 0x141416], [hub(x, z), 0xb9bcc2]); }
  W.push([new THREE.BoxGeometry(1.76, 0.16, 0.1).translate(0, 0.36, 2.13), 0x2a2c30], [new THREE.BoxGeometry(1.76, 0.16, 0.1).translate(0, 0.36, -2.14), 0x2a2c30], [new THREE.BoxGeometry(0.5, 0.11, 0.03).translate(0, 0.48, 2.17), 0xf2f2ee]);
  return { body: merge([[body], [roof]]), glass: merge([[glass]]), wheels: merge(W), head: merge([[lamp(-0.6, 2.13)], [lamp(0.6, 2.13)]]), tail: merge([[lamp(-0.62, -2.16, 0.36)], [lamp(0.62, -2.16, 0.36)]]),
    beam: merge([[new THREE.PlaneGeometry(2.6, 9).rotateX(-Math.PI / 2).translate(0, 0.06, 6.8)]]) };
}
export class Traffic {
  constructor(scene, N = 34) {
    this.N = N; this.list = []; const G = carGeos(), L = o => new THREE.MeshLambertMaterial(o);
    const mk = (geo, mat, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.castShadow = cast; scene.add(m); return m; };
    this.body = mk(G.body, L({ color: 0xffffff })); this.glass = mk(G.glass, L({ color: 0x1d2630, emissive: 0x35506a, emissiveIntensity: 0.25 })); this.wheels = mk(G.wheels, L({ vertexColors: true }));
    this.headM = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }); this.head = mk(G.head, this.headM, false); this.tail = mk(G.tail, new THREE.MeshBasicMaterial({ color: 0xff2a1a }), false);
    const c = document.createElement('canvas'); c.width = 32; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,240,200,0)'); gr.addColorStop(1, 'rgba(255,240,200,1)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 128);
    const rg = x.createLinearGradient(0, 0, 32, 0); rg.addColorStop(0, '#000'); rg.addColorStop(0.5, 'rgba(0,0,0,0)'); rg.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = rg; x.fillRect(0, 0, 32, 128);
    const bg = G.beam, bp = bg.attributes.position, uv = []; for (let i = 0; i < bp.count; i++) uv.push((bp.getX(i) + 1.3) / 2.6, 1 - (bp.getZ(i) - 2.3) / 9); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.beamM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.beam = mk(bg, this.beamM, false); this.beam.renderOrder = 2;
    this.all = [this.body, this.glass, this.wheels, this.head, this.tail, this.beam];
    this.M = new THREE.Matrix4(); this.Z = new THREE.Matrix4().makeScale(0, 0, 0); this.col = new THREE.Color(); this.sv = new THREE.Vector3();
    for (let i = 0; i < N; i++) this.list.push(Object.assign(new GraphWalker(), { alive: false, i }));
  }
  setNight(k) { this.beamM.opacity = k * 0.55; this.beam.visible = k > 0.02; this.headM.color.setHex(k > 0.3 ? 0xfff6d8 : 0xd8d8d0); }
  reset(world) { this.world = world; this.first = true; for (const n of this.list) n.alive = false; }
  update(dt, pp, paused) {
    if (!this.world) return; const g = this.world.carGraph, M = this.M; let budget = 3;
    for (const n of this.list) {
      if (!n.alive && g.length && budget-- > 0 && n.pick(g, pp.x, pp.z, this.first ? 20 : 90, 230)) {
        n.alive = true; n.speed = 6.5 + Math.random() * 3; n.v = n.speed; n.t = Math.random() * n.len; n.yaw = Math.atan2(n.tx, n.tz); n.dead = 0; n.sc = CARS[Math.floor(Math.random() * CARS.length)];
        this.col.setHex(CARC[Math.floor(Math.random() * CARC.length)]); this.body.setColorAt(n.i, this.col); this.body.instanceColor.needsUpdate = true;
      }
      if (!n.alive) { for (const m of this.all) m.setMatrixAt(n.i, this.Z); continue; }
      const blocked = Math.hypot(n.x - pp.x, n.z - pp.z) < 8 && ((pp.x - n.x) * n.tx + (pp.z - n.z) * n.tz) > 0;
      n.v = damp(n.v, paused || blocked ? 0 : n.speed, blocked ? 5 : 1.5, dt);
      if (n.v > 0.05) { const pa = n.a; n.step(g, n.v * dt); if (g[n.a].nb.length === 1 && pa !== n.a) n.dead++; }
      // 日本靠左行驶
      const off = Math.min(2.6, n.w / 4), x = n.x + n.tz * off, z = n.z - n.tx * off;
      if (Math.hypot(x - pp.x, z - pp.z) > 260 || n.dead > 1) { n.alive = false; for (const m of this.all) m.setMatrixAt(n.i, this.Z); continue; }
      const yaw = Math.atan2(n.tx, n.tz); let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 5);
      n.cx = x; n.cz = z; M.makeRotationY(n.yaw); M.scale(this.sv.set(...n.sc)); M.setPosition(x, 0, z); for (const m of this.all) m.setMatrixAt(n.i, M);
    }
    this.first = false;
    for (const m of this.all) m.instanceMatrix.needsUpdate = true;
  }
  // 车辆碰撞：按车身朝向的矩形把玩家推出
  collide(pos, r) {
    let hit = false;
    for (const n of this.list) {
      if (!n.alive || n.cx === undefined) continue; const dx = pos.x - n.cx, dz = pos.z - n.cz; if (dx * dx + dz * dz > 16) continue;
      const fx = Math.sin(n.yaw), fz = Math.cos(n.yaw), hw = 0.92 * n.sc[0], hl = 2.2 * n.sc[2];
      const lx = dx * fz - dz * fx, lz = dx * fx + dz * fz, cx = Math.max(-hw, Math.min(hw, lx)), cz = Math.max(-hl, Math.min(hl, lz));
      let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
      if (d >= r) continue; hit = true;
      if (d < 1e-4) { const px = hw - Math.abs(lx), pz = hl - Math.abs(lz); if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; d = -px; } else { ox = 0; oz = Math.sign(lz) || 1; d = -pz; } }
      else { ox /= d; oz /= d; }
      const k = r - d; pos.x += (ox * fz + oz * fx) * k; pos.z += (-ox * fx + oz * fz) * k;
    }
    return hit;
  }
}
