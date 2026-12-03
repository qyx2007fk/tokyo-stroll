import * as THREE from 'three';
import { kindOf, KINDS, LANDMARK_KINDS } from './kinds.js';

const RW = { motorway: 13, motorway_link: 7, trunk: 12, trunk_link: 7, primary: 11, primary_link: 7, secondary: 10, secondary_link: 6, tertiary: 8, tertiary_link: 6, unclassified: 6, residential: 5.5, living_street: 5, service: 3.5, pedestrian: 6, footway: 2.4, path: 1.8, steps: 2.4, cycleway: 2 };
const CAR = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const FOOT = new Set(['footway', 'path', 'steps', 'pedestrian', 'cycleway']);
const roadWidth = r => { const d = RW[r.t] || 4; return r.l && !FOOT.has(r.t) ? Math.max(d, r.l * 3.2 + 1.5) : d; };
export const BOUND = { x: 390, z: 420 };

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

class Acc {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  v(x, y, z, nx, ny, nz, col, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.u.push(u, w); }
  quad(a, b, c, d, n, col, uv) {
    const q = [a, b, c, a, c, d], t = uv ? [uv[0], uv[1], uv[2], uv[0], uv[2], uv[3]] : null;
    for (let i = 0; i < 6; i++) this.v(q[i][0], q[i][1], q[i][2], n[0], n[1], n[2], col, t ? t[i][0] : 0, t ? t[i][1] : 0);
  }
  flatPoly(pts, y, col, up = 1) {
    if (pts.length < 3) return;
    const tris = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const t of tris) for (const i of t) this.v(pts[i][0], y, pts[i][1], 0, up, 0, col);
  }
  box(cx, cz, sx, sz, y0, y1, col, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), hx = sx / 2, hz = sz / 2;
    const P = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
    for (let i = 0; i < 4; i++) {
      const a = P[i], b = P[(i + 1) % 4], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [dz / l, 0, -dx / l], col);
    }
    this.quad([P[0][0], y1, P[0][1]], [P[1][0], y1, P[1][1]], [P[2][0], y1, P[2][1]], [P[3][0], y1, P[3][1]], [0, 1, 0], col);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
}

function sides(pts, w) {
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    L.push([pts[i][0] + nx, pts[i][1] + nz]); R.push([pts[i][0] - nx, pts[i][1] - nz]);
  }
  return [L, R];
}
function ribbon(acc, pts, w, y, col) {
  const [L, R] = sides(pts, w);
  for (let i = 0; i < pts.length - 1; i++)
    acc.quad([L[i][0], y, L[i][1]], [R[i][0], y, R[i][1]], [R[i + 1][0], y, R[i + 1][1]], [L[i + 1][0], y, L[i + 1][1]], [0, 1, 0], col);
}
function disc(acc, p, r, y, col) {
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2;
    acc.v(p[0], y, p[1], 0, 1, 0, col); acc.v(p[0] + Math.cos(a) * r, y, p[1] + Math.sin(a) * r, 0, 1, 0, col); acc.v(p[0] + Math.cos(b) * r, y, p[1] + Math.sin(b) * r, 0, 1, 0, col);
  }
}
function deck(acc, pts, w, y, th, col) {
  const [L, R] = sides(pts, w), y0 = y - th, dn = [0, -1, 0];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = L[i], b = R[i], c = R[i + 1], d = L[i + 1];
    acc.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, 1, 0], col);
    acc.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]], [d[0], y0, d[1]], dn, col);
    acc.quad([a[0], y0, a[1]], [d[0], y0, d[1]], [d[0], y, d[1]], [a[0], y, a[1]], [1, 0, 0], col);
    acc.quad([b[0], y0, b[1]], [c[0], y0, c[1]], [c[0], y, c[1]], [b[0], y, b[1]], [-1, 0, 0], col);
  }
}
function* along(pts, step, start = step / 2) {
  let acc = start;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    while (acc < l) { const t = acc / l; yield { x: a[0] + dx * t, z: a[1] + dz * t, tx: dx / l, tz: dz / l }; acc += step; }
    acc -= l;
  }
}
function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function makeTextures() {
  const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const r = rng(7), N = 8, S = 512, cw = S / N;
  const lit = []; for (let i = 0; i < N * N; i++) lit.push(r());
  const wall = mk(S, S, g => {
    g.fillStyle = '#e9e6e0'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      g.fillStyle = '#b9b5ad'; g.fillRect(x * cw, y * cw + cw - 5, cw, 5);
      const k = lit[y * N + x]; g.fillStyle = k > 0.5 ? '#53687d' : '#3d4f63'; g.fillRect(x * cw + 9, y * cw + 10, cw - 18, cw - 26);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x * cw + 9, y * cw + 10, cw - 18, 7);
    }
  });
  const wallE = mk(S, S, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = lit[y * N + x]; if (k < 0.45) continue;
      g.fillStyle = k > 0.85 ? '#cfe6ff' : k > 0.6 ? '#ffd98a' : '#ffbf66'; g.globalAlpha = 0.55 + k * 0.45; g.fillRect(x * cw + 9, y * cw + 10, cw - 18, cw - 26);
    }
    g.globalAlpha = 1;
  });
  const shop = mk(256, 128, g => {
    g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 30);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 26, 256, 4);
    g.fillStyle = '#2f3d4a'; g.fillRect(10, 40, 130, 70); g.fillRect(156, 40, 88, 88);
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(10, 40, 130, 10); g.fillRect(156, 40, 88, 10);
    g.fillStyle = '#888'; g.fillRect(198, 40, 4, 88);
  });
  const shopE = mk(256, 128, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#ffe2a8'; g.fillRect(10, 40, 130, 70); g.fillRect(156, 40, 88, 88);
    g.fillStyle = '#fff'; g.fillRect(0, 4, 256, 20);
  });
  return { wall, wallE, shop, shopE };
}
let TEX = null;

const FACADES = ['#e8e3d8', '#d9d4c7', '#cfd3d6', '#bfc5c9', '#e6d7c3', '#c9b8a3', '#b7a99a', '#dcdcdc', '#a9b4bd', '#f1ece2', '#c5cbb9', '#d7c2bd'].map(c => new THREE.Color(c));
const GLASS = ['#9db7c9', '#8fb0c4', '#a9c4d1', '#7f9fb5'].map(c => new THREE.Color(c));
const AWN = ['#e60012', '#f5a623', '#1e88e5', '#2e9e4f', '#d81b8c', '#ffffff', '#222222', '#8e44ad', '#e67e22', '#00a3a3'].map(c => new THREE.Color(c));

export async function loadDistrict(id, opts) {
  const d = await (await fetch(`data/${id}.json`)).json();
  return new District(id, d, opts || {});
}

export class District {
  constructor(id, d, opts) {
    this.id = id; this.d = d; this.group = new THREE.Group(); this.mats = [];
    if (!TEX) TEX = makeTextures();
    this.rand = rng(id.length * 977 + id.charCodeAt(1));
    this.buildCollision();
    this.buildBuildings();
    this.buildGround();
    this.buildGraphs();
    this.buildRail();
    this.buildProps();
    this.buildPois();
    this.buildMap();
    this.signs = new Map(); this.signT = 0;
    this.signGroup = new THREE.Group(); this.group.add(this.signGroup);
  }
  mat(m) { this.mats.push(m); return m; }
  add(geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = !!o.cast; m.receiveShadow = o.recv !== false; if (o.order !== undefined) m.renderOrder = o.order; m.frustumCulled = false; this.group.add(m); return m; }

  // ---------- 碰撞 ----------
  buildCollision() {
    this.eg = new Map(); this.bg = new Map(); this.solid = [];
    for (const b of this.d.b) {
      if (polyArea(b.p) < 0) b.p.reverse();
      if (b.m) continue;
      const idx = this.solid.length; this.solid.push(b);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < b.p.length; i++) {
        const a = b.p[i], c = b.p[(i + 1) % b.p.length];
        x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
        const e = [a[0], a[1], c[0], c[1]];
        for (let gx = Math.floor(Math.min(a[0], c[0]) / 16); gx <= Math.floor(Math.max(a[0], c[0]) / 16); gx++)
          for (let gz = Math.floor(Math.min(a[1], c[1]) / 16); gz <= Math.floor(Math.max(a[1], c[1]) / 16); gz++) {
            const k = gx + ',' + gz; let l = this.eg.get(k); if (!l) this.eg.set(k, l = []); l.push(e);
          }
      }
      for (let gx = Math.floor(x0 / 32); gx <= Math.floor(x1 / 32); gx++) for (let gz = Math.floor(z0 / 32); gz <= Math.floor(z1 / 32); gz++) {
        const k = gx + ',' + gz; let l = this.bg.get(k); if (!l) this.bg.set(k, l = []); l.push(idx);
      }
    }
  }
  buildingAt(x, z) {
    const l = this.bg.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)); if (!l) return null;
    for (const i of l) if (inPoly(this.solid[i].p, x, z)) return this.solid[i];
    return null;
  }
  inBuilding(x, z) { return !!this.buildingAt(x, z); }
  collide(pos, r) {
    for (let pass = 0; pass < 2; pass++) {
      const gx0 = Math.floor((pos.x - r) / 16), gx1 = Math.floor((pos.x + r) / 16), gz0 = Math.floor((pos.z - r) / 16), gz1 = Math.floor((pos.z + r) / 16);
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
        const l = this.eg.get(gx + ',' + gz); if (!l) continue;
        for (const e of l) {
          const dx = e[2] - e[0], dz = e[3] - e[1], ll = dx * dx + dz * dz || 1;
          let t = ((pos.x - e[0]) * dx + (pos.z - e[1]) * dz) / ll; t = Math.max(0, Math.min(1, t));
          const cx = e[0] + dx * t, cz = e[1] + dz * t, ox = pos.x - cx, oz = pos.z - cz, dd = Math.hypot(ox, oz);
          if (dd < r && dd > 1e-5) { pos.x += ox / dd * (r - dd); pos.z += oz / dd * (r - dd); }
        }
      }
    }
    pos.x = Math.max(-BOUND.x, Math.min(BOUND.x, pos.x)); pos.z = Math.max(-BOUND.z, Math.min(BOUND.z, pos.z));
  }
  clearAt(x, z, r) {
    if (this.inBuilding(x, z)) return false;
    const p = { x, z }; this.collide(p, r); return Math.hypot(p.x - x, p.z - z) < 0.01;
  }
  findFree(x, z, r = 1.2) {
    for (let k = 0; k < 400; k++) {
      const rad = k * 0.6, a = k * 2.4, px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
      if (Math.abs(px) < BOUND.x && Math.abs(pz) < BOUND.z && this.clearAt(px, pz, r)) return { x: px, z: pz };
    }
    return { x, z };
  }

  // ---------- 建筑 ----------
  buildBuildings() {
    const W = new Acc(), S = new Acc(), R = new Acc(), rand = this.rand;
    for (const b of this.d.b) {
      const p = b.p, h = Math.max(4, b.h), base = b.m || 0;
      if (base >= h) continue;
      const tall = h > 55;
      const col = (tall ? GLASS : FACADES)[Math.floor(rand() * (tall ? GLASS.length : FACADES.length))];
      const awn = AWN[Math.floor(rand() * AWN.length)];
      const shopH = !base && h > 7 ? 4 : 0;
      let u = Math.floor(rand() * 8) * 3, uOff = Math.floor(rand() * 8) / 8;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
        if (l < 0.05) continue;
        const n = [dz / l, 0, -dx / l], y0 = base + shopH;
        const u0 = u / 24, u1 = (u + l) / 24, v0 = uOff, v1 = uOff + Math.max(1, Math.round((h - y0) / 3.5)) / 8;
        W.quad([a[0], y0, a[1]], [a[0], h, a[1]], [c[0], h, c[1]], [c[0], y0, c[1]], n, col, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
        if (shopH) { const s0 = u / 8, s1 = s0 + Math.max(1, Math.round(l / 8)); S.quad([a[0], 0, a[1]], [a[0], shopH, a[1]], [c[0], shopH, c[1]], [c[0], 0, c[1]], n, awn, [[s0, 0], [s0, 1], [s1, 1], [s1, 0]]); }
        u += l;
      }
      const rc = col.clone().multiplyScalar(0.55);
      const tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []);
      for (const t of tris) for (const i of [t[0], t[2], t[1]]) R.v(p[i][0], h, p[i][1], 0, 1, 0, rc);
      if (base) for (const t of tris) for (const i of t) R.v(p[i][0], base, p[i][1], 0, -1, 0, rc);
    }
    this.wallMat = this.mat(new THREE.MeshLambertMaterial({ map: TEX.wall, emissiveMap: TEX.wallE, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide }));
    this.shopMat = this.mat(new THREE.MeshLambertMaterial({ map: TEX.shop, emissiveMap: TEX.shopE, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide }));
    this.add(W.build(), this.wallMat, { cast: true }); this.add(S.build(), this.shopMat, { cast: false });
    this.add(R.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: false });
  }

  // ---------- 地面与道路 ----------
  buildGround() {
    const C = s => new THREE.Color(s), d = this.d;
    const flat = (acc, order) => this.add(acc.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })), { order });
    const g = this.add(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), this.mat(new THREE.MeshLambertMaterial({ color: 0x9a988f })), { order: -10 });
    g.position.y = -0.01;
    const park = new Acc(), foot = new Acc(), ped = new Acc(), asp = new Acc(), mark = new Acc(), st = new Acc();
    this.struct = st;
    for (const p of d.g || []) park.flatPoly(p.p, 0, C('#6f9a55'));
    for (const p of d.w || []) park.flatPoly(p.p, 0, C('#4f86a8'));
    for (const p of d.wl || []) ribbon(park, p.p, 28, 0, C('#4f86a8'));
    this.elev = [];
    for (const r of d.r) {
      const w = roadWidth(r);
      if (r.br) {
        if (r.t.startsWith('motorway') || r.t.startsWith('trunk')) { deck(st, r.p, w, 13, 1.2, C('#8d9096')); for (const q of along(r.p, 30)) st.box(q.x, q.z, 1.6, 1.6, 0, 11.8, C('#9a9a9a')); }
        else if (r.t !== 'steps' && r.t !== 'service') deck(st, r.p, Math.max(w, 3), 5.5, 0.5, C('#b9b3a6'));
        continue;
      }
      if (r.a && r.p.length > 3) { ped.flatPoly(r.p.slice(0, -1), 0, C('#b8ada0')); continue; }
      if (r.x) { for (const q of along(r.p, 1.3)) { const nx = -q.tz * 1.9, nz = q.tx * 1.9, ax = q.tx * 0.32, az = q.tz * 0.32; mark.quad([q.x - nx - ax, 0, q.z - nz - az], [q.x + nx - ax, 0, q.z + nz - az], [q.x + nx + ax, 0, q.z + nz + az], [q.x - nx + ax, 0, q.z - nz + az], [0, 1, 0], C('#f2f2f2')); } continue; }
      if (r.t === 'pedestrian') { ribbon(ped, r.p, w, 0, C('#b8ada0')); disc(ped, r.p[0], w / 2, 0, C('#b8ada0')); disc(ped, r.p[r.p.length - 1], w / 2, 0, C('#b8ada0')); }
      else if (FOOT.has(r.t)) ribbon(foot, r.p, w, 0, C(r.t === 'steps' ? '#8a8378' : '#aaa69c'));
      else {
        const col = C('#3d3f45'); ribbon(asp, r.p, w, 0, col); disc(asp, r.p[0], w / 2, 0, col); disc(asp, r.p[r.p.length - 1], w / 2, 0, col);
        if (CAR.has(r.t) && w >= 8) ribbon(mark, r.p, 0.18, 0, C('#d9d9d9'));
      }
    }
    flat(park, -9); flat(foot, -8); flat(ped, -7); flat(asp, -6); flat(mark, -5);
  }

  // ---------- 路网图 ----------
  buildGraphs() {
    const mk = (filter) => {
      const map = new Map(), nodes = [];
      const id = p => { const k = p[0] + ',' + p[1]; let i = map.get(k); if (i === undefined) { i = nodes.length; map.set(k, i); nodes.push({ x: p[0], z: p[1], nb: [], w: [], car: [] }); } return i; };
      for (const r of this.d.r) {
        if (r.br || r.a || !filter(r)) continue;
        const w = roadWidth(r), car = CAR.has(r.t);
        for (let i = 0; i < r.p.length - 1; i++) {
          const p = r.p[i], q = r.p[i + 1];
          if (Math.abs(p[0]) > BOUND.x + 40 || Math.abs(p[1]) > BOUND.z + 40 || Math.abs(q[0]) > BOUND.x + 40 || Math.abs(q[1]) > BOUND.z + 40) continue;
          if (this.inBuilding((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
          const a = id(p), b = id(q); if (a === b) continue;
          nodes[a].nb.push(b); nodes[a].w.push(w); nodes[a].car.push(car); nodes[b].nb.push(a); nodes[b].w.push(w); nodes[b].car.push(car);
        }
      }
      return nodes.filter(n => n.nb.length) && nodes;
    };
    this.walkGraph = mk(r => !r.t.startsWith('motorway') && r.t !== 'steps');
    this.carGraph = mk(r => CAR.has(r.t));
    this.sg = new Map();
    for (const r of this.d.r) {
      if (!r.n || r.br) continue; const w = roadWidth(r);
      for (let i = 0; i < r.p.length - 1; i++) {
        const a = r.p[i], b = r.p[i + 1], s = [a[0], a[1], b[0], b[1], r.n, w], seen = new Set();
        for (const q of along([a, b], 12, 0)) { const k = Math.floor(q.x / 32) + ',' + Math.floor(q.z / 32); if (seen.has(k)) continue; seen.add(k); let l = this.sg.get(k); if (!l) this.sg.set(k, l = []); l.push(s); }
      }
    }
  }
  streetAt(x, z) {
    let best = null, bd = 1e9;
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const l = this.sg.get((Math.floor(x / 32) + gx) + ',' + (Math.floor(z / 32) + gz)); if (!l) continue;
      for (const e of l) {
        const dx = e[2] - e[0], dz = e[3] - e[1]; let t = ((x - e[0]) * dx + (z - e[1]) * dz) / (dx * dx + dz * dz || 1); t = Math.max(0, Math.min(1, t));
        const dd = Math.hypot(x - e[0] - dx * t, z - e[1] - dz * t) - e[5] / 2;
        if (dd < bd && dd < 5) { bd = dd; best = e[4]; }
      }
    }
    return best;
  }

  // ---------- 铁路与电车 ----------
  buildRail() {
    const st = this.struct, C = s => new THREE.Color(s), rails = this.d.rail || [];
    const bal = new Acc();
    for (const r of rails) {
      if (r.br) { deck(st, r.p, 4.2, 6.6, 1, C('#a7a59d')); for (const q of along(r.p, 24)) st.box(q.x, q.z, 1.4, 1.4, 0, 5.6, C('#b3b0a8')); }
      else ribbon(bal, r.p, 3.8, 0, C('#6b6258'));
    }
    this.add(bal.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })), { order: -6 });
    // 串联轨道
    const key = p => p[0] + ',' + p[1], ends = new Map(), used = new Set();
    rails.forEach((r, i) => { for (const e of [r.p[0], r.p[r.p.length - 1]]) { const k = key(e); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
    const chains = [];
    rails.forEach((r, i) => {
      if (used.has(i)) return; used.add(i);
      let pts = r.p.map(p => [p[0], p[1], r.br ? 7.1 : 0.25]);
      for (let dir = 0; dir < 2; dir++) {
        for (;;) {
          const end = pts[pts.length - 1], c = (ends.get(end[0] + ',' + end[1]) || []).find(j => !used.has(j));
          if (c === undefined) break; used.add(c);
          let q = rails[c].p; if (key(q[0]) !== end[0] + ',' + end[1]) q = q.slice().reverse();
          pts = pts.concat(q.slice(1).map(p => [p[0], p[1], rails[c].br ? 7.1 : 0.25]));
        }
        pts.reverse();
      }
      let len = 0; const cum = [0]; for (let k = 1; k < pts.length; k++) { len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); cum.push(len); }
      if (len > 260) chains.push({ pts, cum, len });
    });
    chains.sort((a, b) => b.len - a.len);
    this.trains = [];
    const cols = { shibuya: 0x8fc31f, shinjuku: 0x8fc31f, akihabara: 0xffd400, asakusa: 0xff9500 };
    const body = new THREE.BoxGeometry(2.9, 3.3, 19.4).translate(0, 1.95, 0), band = new THREE.BoxGeometry(2.94, 0.5, 19.42).translate(0, 1.5, 0), win = new THREE.BoxGeometry(2.96, 0.9, 17).translate(0, 2.55, 0);
    const mBody = this.mat(new THREE.MeshLambertMaterial({ color: 0xd9dde0 })), mBand = this.mat(new THREE.MeshLambertMaterial({ color: cols[this.id] || 0x8fc31f }));
    this.trainWin = this.mat(new THREE.MeshLambertMaterial({ color: 0x26313b, emissive: 0xffe2a8, emissiveIntensity: 0 }));
    chains.slice(0, 4).forEach((ch, ci) => {
      const cars = [];
      for (let i = 0; i < 6; i++) { const g = new THREE.Group(); const b = new THREE.Mesh(body, mBody); b.castShadow = true; g.add(b, new THREE.Mesh(band, mBand), new THREE.Mesh(win, this.trainWin)); this.group.add(g); cars.push(g); }
      this.trains.push({ ch, cars, s: ci * 170, dir: ci % 2 ? -1 : 1, wait: ci * 6 });
    });
  }
  railPoint(ch, s, out) {
    if (s < 0 || s > ch.len) return false;
    let lo = 0, hi = ch.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ch.cum[m] <= s) lo = m; else hi = m; }
    const a = ch.pts[lo], b = ch.pts[hi], t = (s - ch.cum[lo]) / (ch.cum[hi] - ch.cum[lo] || 1);
    out.set(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, a[1] + (b[1] - a[1]) * t); out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return true;
  }

  // ---------- 街道小物 ----------
  buildProps() {
    const st = this.struct, C = s => new THREE.Color(s), rand = this.rand, d = this.d;
    const lamps = [], trees = (d.tree || []).map(t => ({ x: t[0], z: t[1] }));
    for (const r of d.r) {
      if (r.br || FOOT.has(r.t) || r.t === 'service' || r.a) continue;
      const w = roadWidth(r); let side = 1;
      for (const q of along(r.p, 26, 8)) {
        side = -side; const o = (w / 2 + 0.7) * side, x = q.x - q.tz * o, z = q.z + q.tx * o;
        if (Math.abs(x) > BOUND.x + 30 || Math.abs(z) > BOUND.z + 30 || !this.clearAt(x, z, 0.5)) continue;
        lamps.push({ x, z, tx: -q.tz * -side, tz: q.tx * -side });
        if (w >= 9 && rand() < 0.7) { const o2 = (w / 2 + 1.1) * -side, tx = q.x - q.tz * o2 + q.tx * 6, tz = q.z + q.tx * o2 + q.tz * 6; if (this.clearAt(tx, tz, 1)) trees.push({ x: tx, z: tz }); }
      }
    }
    for (const p of d.g || []) {
      const a = Math.abs(polyArea(p.p)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      for (let i = 0, n = Math.min(40, a / 70); i < n; i++) { const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0); if (inPoly(p.p, x, z) && !this.inBuilding(x, z)) trees.push({ x, z }); }
    }
    const pole = C('#5c6066');
    for (const l of lamps) { st.box(l.x, l.z, 0.16, 0.16, 0, 5.2, pole); st.box(l.x + l.tx * 0.6, l.z + l.tz * 0.6, 1.3, 0.12, 5.1, 5.22, pole, Math.atan2(l.tz, l.tx)); }
    for (const s of d.traffic_signals || []) { const p = this.findFree(s[0] + 3.5, s[1] + 3.5, 0.4); st.box(p.x, p.z, 0.2, 0.2, 0, 5, pole); st.box(p.x, p.z, 0.45, 1.3, 4.3, 4.9, C('#2a2d30'), rand() * 3); }
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
    const dm = new THREE.Object3D();
    this.bulbMat = this.mat(new THREE.MeshBasicMaterial({ color: 0x777766 }));
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), this.bulbMat, lamps.length || 1);
    lamps.forEach((l, i) => { dm.position.set(l.x + l.tx * 1.15, 5.02, l.z + l.tz * 1.15); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix); });
    bulbs.count = lamps.length; bulbs.frustumCulled = false; this.group.add(bulbs);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 6).translate(0, 1.3, 0), this.mat(new THREE.MeshLambertMaterial({ color: 0x6b4a32 })), trees.length || 1);
    const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1).translate(0, 3.8, 0), this.mat(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), trees.length || 1);
    const sakura = this.id === 'asakusa', lc = new THREE.Color();
    trees.forEach((t, i) => {
      const s = 0.8 + rand() * 0.6; dm.position.set(t.x, 0, t.z); dm.rotation.set(0, rand() * 6, 0); dm.scale.set(s, s, s); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); leaf.setMatrixAt(i, dm.matrix);
      if (sakura && rand() < 0.6) lc.setHSL(0.93, 0.7, 0.8 + rand() * 0.08); else lc.setHSL(0.27 + rand() * 0.08, 0.45, 0.33 + rand() * 0.12);
      leaf.setColorAt(i, lc);
    });
    trunk.count = leaf.count = trees.length; trunk.castShadow = leaf.castShadow = true; trunk.frustumCulled = leaf.frustumCulled = false; this.group.add(trunk, leaf);
  }

  // ---------- 店铺与地标 ----------
  doorFor(x, z) {
    const b = this.buildingAt(x, z); if (!b) return { x, z, nx: 0, nz: 1 };
    let best = null, bd = 1e9;
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i], c = b.p[(i + 1) % b.p.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l); t = Math.max(0.15, Math.min(0.85, t));
      const nx = dz / l, nz = -dx / l, px = a[0] + dx * t + nx * 1.1, pz = a[1] + dz * t + nz * 1.1, dd = Math.hypot(px - x, pz - z);
      if (dd < bd && !this.inBuilding(px, pz)) { bd = dd; best = { x: px, z: pz, nx, nz }; }
    }
    return best || { x, z, nx: 0, nz: 1 };
  }
  buildPois() {
    this.pois = []; this.pg = new Map(); this.landmarks = [];
    const seenLm = new Set(), seen = new Set();
    const push = (x, z, k, n, e, extra) => {
      if (Math.abs(x) > BOUND.x - 4 || Math.abs(z) > BOUND.z - 4) return;
      const key = k + '|' + n + '|' + Math.round(x / 6) + '|' + Math.round(z / 6); if (seen.has(key)) return; seen.add(key);
      const door = this.doorFor(x, z), kind = kindOf(k);
      const p = { x: door.x, z: door.z, nx: door.nx, nz: door.nz, k, n, e, kind, id: this.id + ':' + k + ':' + n + ':' + Math.round(x) + ':' + Math.round(z), ...extra };
      if (n && (LANDMARK_KINDS.has(k) || (extra && extra.tall)) && !seenLm.has(n)) { seenLm.add(n); p.lm = true; this.landmarks.push(p); }
      this.pois.push(p);
      const g = Math.floor(p.x / 32) + ',' + Math.floor(p.z / 32); let l = this.pg.get(g); if (!l) this.pg.set(g, l = []); l.push(p);
    };
    for (const p of this.d.poi) push(p.x, p.z, p.k, p.n || '地铁入口', p.e, { c: p.c });
    for (const v of this.d.vend || []) push(v[0], v[1], 'vending_machine', '自动贩卖机');
    for (const b of this.d.b) {
      if (!b.n || b.m) continue; const tall = b.h >= 60, k = KINDS[b.k] ? b.k : null;
      if (!tall && !k) continue;
      let cx = 0, cz = 0; for (const q of b.p) { cx += q[0]; cz += q[1]; } cx /= b.p.length; cz /= b.p.length;
      push(cx, cz, k || 'attraction', b.n, b.e, { tall, h: b.h });
    }
    // 自动贩卖机与雕塑实体
    const st = new Acc(), C = s => new THREE.Color(s);
    for (const p of this.pois) {
      if (p.k === 'vending_machine') st.box(p.x, p.z, 1.0, 0.7, 0, 1.85, C(['#d32f2f', '#1976d2', '#f5f5f5'][Math.floor(this.rand() * 3)]), this.rand() * 3);
      else if (p.k === 'artwork' && !/ハチ公/.test(p.n)) { st.box(p.x - p.nx * 0.2, p.z - p.nz * 0.2, 0.9, 0.9, 0, 0.8, C('#8f8a80')); st.box(p.x - p.nx * 0.2, p.z - p.nz * 0.2, 0.4, 0.4, 0.8, 2.0, C('#7a5a34'), 0.6); }
      else if (/ハチ公像/.test(p.n)) this.group.add(makeHachiko(p.x + 1.6, p.z));
      else if (p.n === '雷門') this.group.add(makeLantern(p.x - p.nx * 1.1, p.z - p.nz * 1.1));
    }
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
  }
  poisNear(x, z, r) {
    const out = [], g0 = Math.floor((x - r) / 32), g1 = Math.floor((x + r) / 32), h0 = Math.floor((z - r) / 32), h1 = Math.floor((z + r) / 32);
    for (let gx = g0; gx <= g1; gx++) for (let gz = h0; gz <= h1; gz++) { const l = this.pg.get(gx + ',' + gz); if (!l) continue; for (const p of l) { const dd = Math.hypot(p.x - x, p.z - z); if (dd < r) { p._d = dd; out.push(p); } } }
    return out;
  }
  makeSign(p, found) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 96; const g = c.getContext('2d');
    g.transform(1, 0, -0.18, 1, 18, 0);
    g.fillStyle = '#000'; g.fillRect(2, 8, 360, 80);
    g.fillStyle = p.lm ? (found ? '#c9a227' : '#e60012') : p.kind.col; g.fillRect(2, 8, 14, 80);
    g.fillStyle = '#fff'; g.font = '900 30px "Hiragino Sans","Noto Sans CJK SC","Microsoft YaHei",sans-serif'; g.textBaseline = 'middle';
    let n = p.n; while (g.measureText(n).width > 320 && n.length > 2) n = n.slice(0, -2) + '…';
    g.fillText(n, 26, 38);
    g.fillStyle = p.lm ? '#ffd84a' : p.kind.col; g.font = '900 20px sans-serif'; g.fillText((p.lm ? (found ? '★ 已打卡 · ' : '？ 未打卡地标 · ') : '') + p.kind.zh, 26, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
    s.scale.set(p.lm ? 4.8 : 3.4, p.lm ? 1.2 : 0.85, 1); let h = 0; for (let i = 0; i < p.id.length; i++) h = (h * 31 + p.id.charCodeAt(i)) >>> 0;
    s.position.set(p.x, (p.lm ? 4.6 : 2.7) + (h % 4) * 0.62, p.z); s.renderOrder = 5; s.userData.found = found;
    return s;
  }
  refreshSign(p) { const s = this.signs.get(p); if (s) { this.signGroup.remove(s); s.material.map.dispose(); s.material.dispose(); this.signs.delete(p); } this.signT = 0; }
  update(dt, pos, found) {
    this.signT -= dt;
    if (this.signT <= 0) {
      this.signT = 0.4;
      const near = this.poisNear(pos.x, pos.z, 55).sort((a, b) => (a._d - (a.lm ? 25 : 0)) - (b._d - (b.lm ? 25 : 0))).slice(0, 34), set = new Set(near);
      for (const [p, s] of this.signs) if (!set.has(p)) { this.signGroup.remove(s); s.material.map.dispose(); s.material.dispose(); this.signs.delete(p); }
      for (const p of near) if (!this.signs.has(p)) { const s = this.makeSign(p, found.has(p.id)); this.signs.set(p, s); this.signGroup.add(s); }
    }
    const v = this._v || (this._v = new THREE.Vector3());
    for (const t of this.trains) {
      if (t.wait > 0) { t.wait -= dt; continue; }
      t.s += 15 * dt * t.dir;
      if (t.s > t.ch.len + 140 || t.s < -140) { t.dir = -t.dir; t.wait = 5 + Math.random() * 10; }
      t.cars.forEach((c, i) => { const ok = this.railPoint(t.ch, t.s - i * 20 * t.dir, v); c.visible = ok; if (ok) { c.position.copy(v); c.rotation.y = v.yaw; } });
    }
  }
  setNight(k) { this.wallMat.emissiveIntensity = k * 0.95; this.shopMat.emissiveIntensity = 0.15 + k * 0.9; this.trainWin.emissiveIntensity = k; this.bulbMat.color.setHex(k > 0.3 ? 0xfff0c0 : 0x777766); }

  // ---------- 小地图底图 ----------
  buildMap() {
    const S = 1024, sc = S / 1000, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const X = x => (x + 500) * sc, Z = z => (z + 500) * sc, d = this.d;
    const path = (p, close) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); if (close) g.closePath(); };
    g.fillStyle = '#17171b'; g.fillRect(0, 0, S, S); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#2c5a36'; for (const p of d.g || []) { path(p.p, 1); g.fill(); }
    g.fillStyle = '#27506e'; for (const p of d.w || []) { path(p.p, 1); g.fill(); }
    g.strokeStyle = '#27506e'; g.lineWidth = 28 * sc; for (const p of d.wl || []) { path(p.p); g.stroke(); }
    for (const pass of [0, 1]) for (const r of d.r) {
      const f = FOOT.has(r.t); if (f !== !pass || r.br) continue;
      g.strokeStyle = f ? '#55555c' : '#c9c9cf'; g.lineWidth = Math.max(1.2, roadWidth(r) * sc * (f ? 0.6 : 0.9)); path(r.p); g.stroke();
    }
    g.fillStyle = '#5a0f16'; g.strokeStyle = '#a3212c'; g.lineWidth = 0.7; for (const b of d.b) { path(b.p, 1); g.fill(); g.stroke(); }
    g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.setLineDash([6, 4]); for (const r of d.rail || []) { path(r.p); g.stroke(); } g.setLineDash([]);
    this.mapCanvas = c; this.mapScale = sc;
  }
  dispose() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
    for (const m of this.mats) m.dispose();
  }
}

function makeHachiko(x, z) {
  const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: 0x8f8a80 }), br = new THREE.MeshLambertMaterial({ color: 0x6b4a2a });
  const add = (geo, m, px, py, pz, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(1.6, 1.3, 1.6), stone, 0, 0.65, 0);
  add(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8), br, 0, 1.75, -0.05, 0.5);
  add(new THREE.SphereGeometry(0.24, 10, 8), br, 0, 2.2, 0.22); add(new THREE.BoxGeometry(0.16, 0.14, 0.22), br, 0, 2.15, 0.45);
  add(new THREE.ConeGeometry(0.07, 0.16, 4), br, -0.13, 2.45, 0.2); add(new THREE.ConeGeometry(0.07, 0.16, 4), br, 0.13, 2.45, 0.2);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.6), br, -0.14, 1.6, 0.25); add(new THREE.CylinderGeometry(0.06, 0.06, 0.6), br, 0.14, 1.6, 0.25);
  add(new THREE.TorusGeometry(0.12, 0.04, 6, 10, 4), br, 0, 1.75, -0.4);
  g.position.set(x, 0, z); return g;
}
function makeLantern(x, z) {
  const g = new THREE.Group();
  const l = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshLambertMaterial({ color: 0xd8201c, emissive: 0x7a0c08 })); l.scale.y = 1.25; l.position.y = 5;
  const m = new THREE.MeshLambertMaterial({ color: 0x111111 });
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.35, 16), m); t.position.y = 6.8; const b = t.clone(); b.position.y = 3.2;
  g.add(l, t, b); g.position.set(x, 0, z); return g;
}
