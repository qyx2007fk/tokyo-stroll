import * as THREE from 'three';

const toon = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
function part(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }

// 可复用的人形（主角与协助人）
export function makeHuman(o = {}) {
  const c = { skin: 0xf2c9a8, hair: 0x15151a, top: 0x1b1b22, bottom: 0x3a2a2e, shoe: 0x111111, accent: 0xe60012, ...o };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mTop = toon(c.top), mBot = toon(c.bottom), mSkin = toon(c.skin), mHair = toon(c.hair), mShoe = toon(c.shoe), mAcc = toon(c.accent);
  const torso = part(new THREE.BoxGeometry(0.42, 0.56, 0.24), mTop, 0, 1.2, 0, body);
  part(new THREE.BoxGeometry(0.14, 0.3, 0.02), toon(0xffffff), 0, 0.1, 0.125, torso);
  part(new THREE.BoxGeometry(0.05, 0.22, 0.025), mAcc, 0, 0.08, 0.13, torso);
  const head = new THREE.Group(); head.position.set(0, 1.62, 0); body.add(head);
  part(new THREE.SphereGeometry(0.135, 14, 12), mSkin, 0, 0, 0, head);
  part(new THREE.CylinderGeometry(0.05, 0.06, 0.1), mSkin, 0, -0.14, 0, head);
  const hair = part(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair, 0, 0.02, -0.012, head);
  if (c.long) part(new THREE.BoxGeometry(0.27, 0.34, 0.1), mHair, 0, -0.15, -0.1, head);
  else for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const s = part(new THREE.ConeGeometry(0.05, 0.13, 4), mHair, Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1 - 0.01, head); s.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); }
  if (c.glasses) { const gm = toon(0x111111); part(new THREE.BoxGeometry(0.1, 0.05, 0.01), gm, -0.06, 0.0, 0.13, head); part(new THREE.BoxGeometry(0.1, 0.05, 0.01), gm, 0.06, 0.0, 0.13, head); }
  if (c.hat) part(new THREE.CylinderGeometry(0.17, 0.2, 0.09, 12), toon(c.hat), 0, 0.12, 0, head);
  hair.castShadow = false;
  const limb = (x, y, len, w, mat, end) => {
    const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p);
    part(new THREE.BoxGeometry(w, len, w * 1.1), mat, 0, -len / 2, 0, p);
    part(end.geo, end.mat, 0, -len - end.dy, end.dz, p); return p;
  };
  const hand = { geo: new THREE.SphereGeometry(0.055, 8, 6), mat: mSkin, dy: 0.02, dz: 0 }, foot = { geo: new THREE.BoxGeometry(0.13, 0.08, 0.26), mat: mShoe, dy: 0, dz: 0.05 };
  const armL = limb(-0.27, 1.45, 0.56, 0.11, mTop, hand), armR = limb(0.27, 1.45, 0.56, 0.11, mTop, hand);
  const legL = limb(-0.11, 0.92, 0.86, 0.16, mBot, foot), legR = limb(0.11, 0.92, 0.86, 0.16, mBot, foot);
  if (c.bag) {
    const bag = part(new THREE.BoxGeometry(0.12, 0.3, 0.42), toon(0x5a3a22), -0.3, 0.92, -0.02, body);
    const cat = new THREE.Group(); cat.position.set(0, 0.2, 0.08); bag.add(cat);
    part(new THREE.SphereGeometry(0.08, 10, 8), toon(0x111114), 0, 0, 0, cat);
    part(new THREE.ConeGeometry(0.03, 0.07, 4), toon(0x111114), 0, 0.09, -0.04, cat); part(new THREE.ConeGeometry(0.03, 0.07, 4), toon(0x111114), 0, 0.09, 0.04, cat);
    part(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: 0x66ccff }), -0.07, 0.01, 0.03, cat); part(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: 0x66ccff }), -0.07, 0.01, -0.03, cat);
  }
  g.userData = { body, head, armL, armR, legL, legR, phase: 0 };
  return g;
}
export function animateHuman(g, speed, dt, t) {
  const u = g.userData;
  if (speed > 0.2) {
    u.phase += dt * (speed > 4.5 ? 11 : 7.5) * Math.min(1.3, 0.55 + speed / 5);
    const a = speed > 4.5 ? 0.95 : 0.55, s = Math.sin(u.phase);
    u.legL.rotation.x = s * a; u.legR.rotation.x = -s * a; u.armL.rotation.x = -s * a * 0.8; u.armR.rotation.x = s * a * 0.8;
    u.body.position.y = Math.abs(Math.cos(u.phase)) * 0.045; u.body.rotation.x = speed > 4.5 ? 0.16 : 0.04;
  } else {
    const k = Math.exp(-dt * 10);
    for (const p of [u.legL, u.legR, u.armL, u.armR]) p.rotation.x *= k;
    u.body.position.y = Math.sin(t * 1.8) * 0.008; u.body.rotation.x *= k; u.head.rotation.y = Math.sin(t * 0.5) * 0.12;
  }
}

export class Player {
  constructor() {
    this.model = makeHuman({ glasses: true, bag: true });
    this.pos = new THREE.Vector3(); this.vy = 0; this.yaw = 0; this.speed = 0; this.walked = 0;
  }
  update(dt, input, camYaw, world) {
    let mx = input.mx, mz = input.mz; const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const max = input.run ? 7.2 : 3.4, target = Math.min(1, l) * max;
    this.speed += (target - this.speed) * Math.min(1, dt * 10);
    if (l > 0.05) {
      const s = Math.sin(camYaw), c = Math.cos(camYaw);
      const dx = mx * c + mz * s, dz = -mx * s + mz * c, want = Math.atan2(dx, dz);
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 12);
      const ox = this.pos.x, oz = this.pos.z;
      this.pos.x += dx / Math.hypot(dx, dz) * this.speed * dt; this.pos.z += dz / Math.hypot(dx, dz) * this.speed * dt;
      world.collide(this.pos, 0.42);
      if (world.inBuilding(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; }
      this.walked += Math.hypot(this.pos.x - ox, this.pos.z - oz);
    }
    if (input.jump && this.pos.y <= 0.001) this.vy = 5.2;
    this.vy -= 15 * dt; this.pos.y = Math.max(0, this.pos.y + this.vy * dt); if (this.pos.y === 0) this.vy = 0;
    this.model.position.copy(this.pos); this.model.rotation.y = this.yaw;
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
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat || new THREE.MeshLambertMaterial({ color: 0xffffff }), N); m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); return m; };
    this.torso = mk(new THREE.BoxGeometry(0.4, 0.58, 0.24).translate(0, 1.2, 0));
    this.head = mk(new THREE.SphereGeometry(0.135, 10, 8).translate(0, 1.62, 0));
    this.hair = mk(new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6).translate(0, 1.64, -0.012));
    this.legs = [mk(new THREE.BoxGeometry(0.16, 0.9, 0.18).translate(0, -0.45, 0)), mk(new THREE.BoxGeometry(0.16, 0.9, 0.18).translate(0, -0.45, 0))];
    this.arms = [mk(new THREE.BoxGeometry(0.11, 0.6, 0.12).translate(0, -0.3, 0)), mk(new THREE.BoxGeometry(0.11, 0.6, 0.12).translate(0, -0.3, 0))];
    this.M = new THREE.Matrix4(); this.T = new THREE.Matrix4(); this.R = new THREE.Matrix4(); this.O = new THREE.Matrix4(); this.col = new THREE.Color();
    for (let i = 0; i < N; i++) this.list.push(Object.assign(new GraphWalker(), { alive: false, i }));
  }
  reset(world) { this.world = world; this.first = true; for (const n of this.list) n.alive = false; }
  spawn(n, px, pz, first) {
    const g = this.world.walkGraph; if (!n.pick(g, px, pz, first ? 4 : 38, 95)) return;
    n.alive = true; n.speed = 1.0 + Math.random() * 0.9; n.ph = Math.random() * 6; n.s = 0.9 + Math.random() * 0.16; n.side = Math.random() < 0.5 ? -1 : 1; n.r = Math.random();
    n.t = Math.random() * n.len; n.pause = 0; n.step(g, 0); n.px = n.x; n.pz = n.z; n.yaw = Math.atan2(n.tx, n.tz);
    const pick = a => a[Math.floor(Math.random() * a.length)], set = (m, c) => { this.col.setHex(c); m.setColorAt(n.i, this.col); };
    const top = pick(TOPS), bot = pick(BOTS); set(this.torso, top); set(this.head, pick(SKIN)); set(this.hair, pick(HAIR)); set(this.legs[0], bot); set(this.legs[1], bot); set(this.arms[0], top); set(this.arms[1], top);
    for (const m of [this.torso, this.head, this.hair, ...this.legs, ...this.arms]) m.instanceColor.needsUpdate = true;
  }
  update(dt, pp, paused) {
    if (!this.world) return; const g = this.world.walkGraph, M = this.M, T = this.T, R = this.R, O = this.O;
    let budget = 6;
    for (const n of this.list) {
      if (!n.alive) { if (budget-- > 0) this.spawn(n, pp.x, pp.z, this.first); if (!n.alive) { M.makeScale(0, 0, 0); for (const m of [this.torso, this.head, this.hair, ...this.legs, ...this.arms]) m.setMatrixAt(n.i, M); continue; } }
      const ex = pp.x - n.px, ez = pp.z - n.pz;
      const moving = !paused && n.pause <= 0 && !(ex * ex + ez * ez < 1.3 && ex * n.tx + ez * n.tz > 0);
      if (n.pause > 0) n.pause -= dt;
      if (moving) { n.step(g, n.speed * dt); n.ph += dt * n.speed * 5.2; }
      const off = n.car ? (n.w / 2 + 1.3) * n.side : (n.r - 0.5) * Math.max(0.5, n.w - 1.2);
      const x = n.x - n.tz * off, z = n.z + n.tx * off; n.px = x; n.pz = z;
      if (Math.hypot(x - pp.x, z - pp.z) > 115) { n.alive = false; continue; }
      const yaw = Math.atan2(n.tx, n.tz); let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 6);
      const sw = moving ? Math.sin(n.ph) * 0.55 : 0;
      M.makeRotationY(n.yaw); M.scale(new THREE.Vector3(n.s, n.s, n.s)); M.setPosition(x, moving ? Math.abs(Math.cos(n.ph)) * 0.04 : 0, z);
      this.torso.setMatrixAt(n.i, M); this.head.setMatrixAt(n.i, M); this.hair.setMatrixAt(n.i, M);
      const limb = (mesh, px, py, a) => { T.makeTranslation(px, py, 0); R.makeRotationX(a); O.multiplyMatrices(M, T).multiply(R); mesh.setMatrixAt(n.i, O); };
      limb(this.legs[0], -0.11, 0.92, sw); limb(this.legs[1], 0.11, 0.92, -sw); limb(this.arms[0], -0.26, 1.46, -sw * 0.8); limb(this.arms[1], 0.26, 1.46, sw * 0.8);
    }
    this.first = false;
    for (const m of [this.torso, this.head, this.hair, ...this.legs, ...this.arms]) { m.count = this.N; m.instanceMatrix.needsUpdate = true; }
  }
  nearest(pp, r) { let b = null, bd = r; for (const n of this.list) if (n.alive && n.px !== undefined) { const d = Math.hypot(n.px - pp.x, n.pz - pp.z); if (d < bd) { bd = d; b = n; } } return b; }
}

const CARC = [0xffffff, 0x111111, 0xc0c0c0, 0x2b2b2b, 0xb71c1c, 0x1e3a8a, 0xf9a825, 0x2e7d32, 0xeeeeee];
export class Traffic {
  constructor(scene, N = 34) {
    this.N = N; this.list = [];
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
    this.body = mk(new THREE.BoxGeometry(1.75, 0.75, 4.3).translate(0, 0.62, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    this.cab = mk(new THREE.BoxGeometry(1.6, 0.62, 2.3).translate(0, 1.28, -0.2), new THREE.MeshLambertMaterial({ color: 0x26313b }));
    this.light = mk(new THREE.BoxGeometry(1.5, 0.16, 0.06).translate(0, 0.72, 2.16), new THREE.MeshBasicMaterial({ color: 0xfff3c0 }));
    this.M = new THREE.Matrix4(); this.col = new THREE.Color();
    for (let i = 0; i < N; i++) this.list.push(Object.assign(new GraphWalker(), { alive: false, i }));
  }
  reset(world) { this.world = world; this.first = true; for (const n of this.list) n.alive = false; }
  update(dt, pp, paused) {
    if (!this.world) return; const g = this.world.carGraph, M = this.M; let budget = 3;
    for (const n of this.list) {
      if (!n.alive && g.length && budget-- > 0 && n.pick(g, pp.x, pp.z, this.first ? 20 : 90, 230)) {
        n.alive = true; n.speed = 6.5 + Math.random() * 3; n.t = Math.random() * n.len; n.yaw = Math.atan2(n.tx, n.tz); n.dead = 0;
        this.col.setHex(CARC[Math.floor(Math.random() * CARC.length)]); this.body.setColorAt(n.i, this.col); this.body.instanceColor.needsUpdate = true;
      }
      if (!n.alive) { M.makeScale(0, 0, 0); this.body.setMatrixAt(n.i, M); this.cab.setMatrixAt(n.i, M); this.light.setMatrixAt(n.i, M); continue; }
      const blocked = Math.hypot(n.x - pp.x, n.z - pp.z) < 7 && ((pp.x - n.x) * n.tx + (pp.z - n.z) * n.tz) > 0;
      if (!paused && !blocked) { const pa = n.a; n.step(g, n.speed * dt); if (g[n.a].nb.length === 1 && pa !== n.a) n.dead++; }
      // 日本靠左行驶
      const off = Math.min(2.6, n.w / 4), x = n.x + n.tz * off, z = n.z - n.tx * off;
      if (Math.hypot(x - pp.x, z - pp.z) > 260 || n.dead > 1) { n.alive = false; continue; }
      const yaw = Math.atan2(n.tx, n.tz); let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 5);
      M.makeRotationY(n.yaw); M.setPosition(x, 0, z); this.body.setMatrixAt(n.i, M); this.cab.setMatrixAt(n.i, M); this.light.setMatrixAt(n.i, M);
    }
    this.first = false;
    this.body.instanceMatrix.needsUpdate = this.cab.instanceMatrix.needsUpdate = this.light.instanceMatrix.needsUpdate = true;
  }
}
