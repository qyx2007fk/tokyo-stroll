import * as THREE from 'three';
import { kindOf, KINDS, LANDMARK_KINDS } from './kinds.js';
import { prepLandmarks, buildLandmarks, setLandmarkNight } from './landmarks.js';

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
  build(tile) {
    // 统一三角形绕序与法线方向一致（双面材质会按绕序翻转法线）
    const P = this.p, Nn = this.n, Cc = this.c, U = this.u, sw = (arr, i, j, k) => { for (let m = 0; m < k; m++) { const t = arr[i * k + m]; arr[i * k + m] = arr[j * k + m]; arr[j * k + m] = t; } };
    for (let t = 0; t < P.length / 9; t++) {
      const i = t * 9, ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
      if ((ay * bz - az * by) * Nn[i] + (az * bx - ax * bz) * Nn[i + 1] + (ax * by - ay * bx) * Nn[i + 2] < 0) { const a = t * 3 + 1, b = t * 3 + 2; sw(P, a, b, 3); sw(Nn, a, b, 3); sw(Cc, a, b, 3); sw(U, a, b, 2); }
    }
    if (tile) for (let i = 0, j = 0; i < this.p.length; i += 3, j += 2) { this.u[j] = this.p[i] / tile; this.u[j + 1] = this.p[i + 2] / tile; }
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
// pts: [x, z, top, bottom]
function deck3(acc, pts, w, col, colSide) {
  const [L, R] = sides(pts, w);
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = pts[i][2], t1 = pts[i + 1][2], b0 = pts[i][3], b1 = pts[i + 1][3], a = L[i], b = R[i], c = R[i + 1], d = L[i + 1];
    acc.quad([a[0], t0, a[1]], [b[0], t0, b[1]], [c[0], t1, c[1]], [d[0], t1, d[1]], [0, 1, 0], col);
    if (b0 > 0.01 || b1 > 0.01) acc.quad([a[0], b0, a[1]], [b[0], b0, b[1]], [c[0], b1, c[1]], [d[0], b1, d[1]], [0, -1, 0], colSide);
    const nx = a[0] - b[0], nz = a[1] - b[1], nl = Math.hypot(nx, nz) || 1;
    acc.quad([a[0], b0, a[1]], [d[0], b1, d[1]], [d[0], t1, d[1]], [a[0], t0, a[1]], [nx / nl, 0, nz / nl], colSide);
    acc.quad([b[0], b0, b[1]], [c[0], b1, c[1]], [c[0], t1, c[1]], [b[0], t0, b[1]], [-nx / nl, 0, -nz / nl], colSide);
  }
}
// 沿 [x,z,y] 折线铺带；off>0 时铺左右两条（钢轨），step>0 时改为横向枕木
function ribbon3(acc, pts, w, dy, col, off = 0, step = 0) {
  if (step) { for (const q of along(pts, step)) { const y = hAt(pts, q) + dy, nx = -q.tz, nz = q.tx, hx = nx * off * 0.75, hz = nz * off * 0.75, ax = q.tx * w / 2, az = q.tz * w / 2; acc.quad([q.x - hx - ax, y, q.z - hz - az], [q.x + hx - ax, y, q.z + hz - az], [q.x + hx + ax, y, q.z + hz + az], [q.x - hx + ax, y, q.z - hz + az], [0, 1, 0], col); } return; }
  const lines = off ? sides(pts, off) : [pts];
  for (const ln of lines) { const [L, R] = sides(ln, w); for (let i = 0; i < pts.length - 1; i++) { const y0 = pts[i][2] + dy, y1 = pts[i + 1][2] + dy; acc.quad([L[i][0], y0, L[i][1]], [R[i][0], y0, R[i][1]], [R[i + 1][0], y1, R[i + 1][1]], [L[i + 1][0], y1, L[i + 1][1]], [0, 1, 0], col); } }
}
// along() 产出点处的插值高度
function hAt(pts, q) { let best = 1e9, y = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], ll = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.z - a[1]) * dz) / ll)); const d = Math.hypot(a[0] + dx * t - q.x, a[1] + dz * t - q.z); if (d < best) { best = d; y = a[2] + (b[2] - a[2]) * t; } } return y; }
function mergeBoxes(list) { const acc = new Acc(), c = new THREE.Color(1, 1, 1); for (const [sx, sy, sz, x, y, z] of list) acc.box(x, z, sx, sz, y - sy / 2, y + sy / 2, c); return acc.build(); }
function* along(pts, step, start = step / 2) {
  let acc = start;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    while (acc < l) { const t = acc / l; yield { x: a[0] + dx * t, z: a[1] + dz * t, tx: dx / l, tz: dz / l }; acc += step; }
    acc -= l;
  }
}
const ROOFC = ['#4a4f58', '#5b3b32', '#2f3f5a', '#6d6d6d', '#7a4a3a', '#3f4a3f'].map(c => new THREE.Color(c));
const tagCol = s => s && (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(s) || THREE.Color.NAMES[s]) ? new THREE.Color(s) : null;
function roofV(R, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } for (const q of [a, b, c]) R.v(q[0], q[1], q[2], nx / l, ny / l, nz / l, col); }
// 坡屋顶：近似矩形用最小外接矩形做双坡/四坡/单坡，其余做攒尖
function pitchedRoof(R, p, h, rs, rh, col, wall, area) {
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > best) { best = l; ux = (c[0] - a[0]) / l; uz = (c[1] - a[1]) / l; } }
  let vx = -uz, vz = ux, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const q of p) { const u = q[0] * ux + q[1] * uz, v = q[0] * vx + q[1] * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  if (u1 - u0 < v1 - v0) { [ux, uz, vx, vz, u0, u1, v0, v1] = [vx, vz, -ux, -uz, v0, v1, -u1, -u0]; }
  const H = h + (rh || Math.min(3.4, (v1 - v0) * 0.34)), P = (u, v, y) => [u * ux + v * vx, y, u * uz + v * vz];
  if (area / ((u1 - u0) * (v1 - v0)) > 0.8 && !/pyramidal|dome|onion|round/.test(rs || '')) {
    const o = 0.35; u0 -= o; u1 += o; v0 -= o; v1 += o; const vm = (v0 + v1) / 2;
    if (rs === 'skillion') { roofV(R, P(u0, v0, H), P(u1, v0, H), P(u1, v1, h), col); roofV(R, P(u0, v0, H), P(u1, v1, h), P(u0, v1, h), col); for (const u of [u0, u1]) roofV(R, P(u, v0, H), P(u, v1, h), P(u, v0, h), wall); return; }
    const hip = /hipped/.test(rs || '') ? Math.min((u1 - u0) * 0.3, (v1 - v0) / 2) : 0, A = P(u0 + hip, vm, H), B = P(u1 - hip, vm, H);
    for (const v of [v0, v1]) { roofV(R, P(u0, v, h), P(u1, v, h), B, col); roofV(R, P(u0, v, h), B, A, col); }
    roofV(R, P(u0, v0, h), P(u0, v1, h), A, hip ? col : wall); roofV(R, P(u1, v0, h), P(u1, v1, h), B, hip ? col : wall);
  } else { let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; roofV(R, [a[0], h, a[1]], [c[0], h, c[1]], [cx, H, cz], col); } }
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
  const mk = (w, h, fn, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const r = rng(7), N = 8, S = 1024, cw = S / N;
  const lit = []; for (let i = 0; i < N * N; i++) lit.push(r());
  const grime = g => { for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.035})`; g.fillRect(r() * S, r() * S, 2 + r() * 5, 20 + r() * 120); } };
  // 立面样式：0 办公格窗 1 玻璃幕墙 2 住宅阳台 3 横向带窗 4 竖条瓷砖
  const WIN = [
    (x, y) => [[x + 16, y + 20, cw - 32, cw - 52]],
    (x, y) => [[x + 3, y + 4, cw - 6, cw - 8]],
    (x, y) => [[x + 14, y + 16, cw * 0.42, cw - 50], [x + cw * 0.6, y + 16, cw * 0.28, cw - 70]],
    (x, y) => [[x, y + 26, cw, cw - 66]],
    (x, y) => [[x + 34, y + 14, cw - 68, cw - 36]],
  ];
  const facades = WIN.map((win, st) => {
    const map = mk(S, S, g => {
      g.fillStyle = st === 1 ? '#aab3ba' : '#ebe8e2'; g.fillRect(0, 0, S, S);
      if (st === 4) for (let y = 0; y < S; y += 8) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y, S, 1); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = x * cw, Y = y * cw, k = lit[y * N + x];
        if (st !== 1) { g.fillStyle = '#bdb9b1'; g.fillRect(X, Y + cw - 8, cw, 8); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X, Y + cw - 10, cw, 2); }
        if (st === 4) { g.fillStyle = '#cfcbc3'; g.fillRect(X, Y, 12, cw); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + 12, Y, 3, cw); }
        for (const [wx, wy, ww, wh] of win(X, Y)) {
          g.fillStyle = '#8f8b84'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
          const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, k > 0.5 ? '#6f8aa3' : '#56708a'); gr.addColorStop(1, k > 0.5 ? '#3f5368' : '#2f4152'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
          g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + ww * 0.55, wy); g.lineTo(wx + ww * 0.2, wy + wh); g.lineTo(wx, wy + wh); g.fill();
          if (st !== 1 && ww > 50) { g.fillStyle = '#8f8b84'; g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); }
          if (k < 0.3 && st !== 1) { g.fillStyle = 'rgba(230,225,210,.75)'; g.fillRect(wx, wy, ww, wh * (0.3 + k)); }
        }
        if (st === 2) { g.fillStyle = '#d9d5cd'; g.fillRect(X + 6, Y + cw - 40, cw - 12, 30); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X + 6, Y + cw - 10, cw - 12, 3); g.fillStyle = '#9a968e'; g.fillRect(X + 6, Y + cw - 42, cw - 12, 3); if (k > 0.6) { g.fillStyle = '#e8e8e8'; g.fillRect(X + cw * 0.62, Y + cw - 30, 26, 18); } }
        if (st === 1) { g.fillStyle = '#7d868e'; g.fillRect(X, Y, 3, cw); g.fillRect(X, Y, cw, 4); }
      }
      grime(g);
    });
    const em = mk(S, S, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = lit[(y * N + x + st * 7) % (N * N)]; if (k < (st === 2 ? 0.55 : 0.4)) continue;
        g.fillStyle = k > 0.85 ? '#d6e8ff' : k > 0.6 ? '#ffdc96' : '#ffc170'; g.globalAlpha = 0.5 + k * 0.5;
        for (const [wx, wy, ww, wh] of win(x * cw, y * cw)) g.fillRect(wx, wy, ww, wh);
      }
      g.globalAlpha = 1;
    });
    return { map, em };
  });
  // 一层店面：4 种门脸横向排列
  const SW = 1024, SH = 256, shopDraw = (g, e) => {
    g.fillStyle = e ? '#000' : '#d8d4cc'; g.fillRect(0, 0, SW, SH);
    g.fillStyle = e ? '#fff' : '#ffffff'; g.fillRect(0, 0, SW, 58); if (!e) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 52, SW, 6); }
    for (let i = 0; i < 4; i++) {
      const X = i * 256, glass = e ? '#ffe2a8' : '#2f3d4a', fr = e ? '#000' : '#77777a';
      const pane = (x, y, w, h) => { g.fillStyle = fr; g.fillRect(X + x - 4, y - 4, w + 8, h + 8); g.fillStyle = glass; g.fillRect(X + x, y, w, h); if (!e) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(X + x, y, w, 14); } };
      if (i === 0) { pane(16, 78, 130, 130); pane(164, 78, 76, 178); }
      else if (i === 1) { pane(12, 78, 56, 178); pane(76, 78, 56, 178); pane(150, 78, 94, 120); }
      else if (i === 2) { pane(90, 78, 76, 178); if (!e) { g.fillStyle = '#5a3a22'; g.fillRect(X + 8, 70, 70, 186); g.fillRect(X + 178, 70, 70, 186); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + 8 + k * 12, 70, 2, 186); g.fillRect(X + 178 + k * 12, 70, 2, 186); } } else { g.fillStyle = '#ff7b3a'; g.fillRect(X + 20, 90, 34, 110); } }
      else { pane(10, 78, 236, 100); pane(92, 78, 72, 178); if (!e) { g.fillStyle = '#9a968e'; g.fillRect(X + 10, 190, 236, 66); } }
      if (!e) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X, 58, 3, SH); }
    }
  };
  const shop = mk(SW, SH, g => shopDraw(g, 0)), shopE = mk(SW, SH, g => shopDraw(g, 1));
  // 袖看板图集：8 块竖排招牌
  const WORDS = ['カラオケ', '居酒屋', 'ラーメン', '薬局', '焼肉', 'カフェ', 'ホテル', '寿司', '麻雀', '歯科', '美容室', '不動産', '古着', 'ゲーム', '串カツ', '喫茶'], BG = ['#e60012', '#0f4fa8', '#111111', '#f5c400', '#ffffff', '#0b7a3b', '#d81b8c', '#ff6f00'], FG = ['#ffffff', '#ffffff', '#ffe14a', '#111111', '#e60012', '#ffffff', '#ffffff', '#111111'];
  const signs = mk(1024, 512, g => {
    for (let i = 0; i < 16; i++) {
      const X = (i % 8) * 128, Y = Math.floor(i / 8) * 256, k = (i * 3 + (i > 7 ? 5 : 0)) % 8; g.fillStyle = BG[k]; g.fillRect(X, Y, 128, 256); g.strokeStyle = FG[k]; g.lineWidth = 5; g.strokeRect(X + 7, Y + 7, 114, 242);
      const w = WORDS[i], fs = Math.min(84, 216 / w.length); g.fillStyle = FG[k]; g.font = `900 ${fs}px "Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans CJK SC","Microsoft YaHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      [...w].forEach((ch, j) => g.fillText(ch, X + 64, Y + 128 + (j - (w.length - 1) / 2) * fs * 1.06));
    }
  });
  signs.wrapS = signs.wrapT = THREE.ClampToEdgeWrapping;
  // 地面材质：沥青 / 铺砖 / 草地
  const noise = (g, n, a, b) => { for (let i = 0; i < n; i++) { const v = a + r() * (b - a); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); } };
  const asphalt = mk(256, 256, g => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 256, 256); noise(g, 9000, 200, 255); for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } });
  const paving = mk(256, 256, g => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 215 + r() * 40; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } noise(g, 2500, 190, 255); });
  const grass = mk(256, 256, g => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 256, 256); noise(g, 14000, 195, 255); });
  const glow = mk(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.25, 'rgba(255,214,150,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  return { facades, shop, shopE, signs, asphalt, paving, grass, glow };
}
let TEX = null;

const FACADES = ['#e8e3d8', '#d9d4c7', '#cfd3d6', '#bfc5c9', '#e6d7c3', '#c9b8a3', '#b7a99a', '#dcdcdc', '#a9b4bd', '#f1ece2', '#c5cbb9', '#d7c2bd'].map(c => new THREE.Color(c));
const GLASS = ['#9db7c9', '#8fb0c4', '#a9c4d1', '#7f9fb5'].map(c => new THREE.Color(c));
const WHITE = new THREE.Color(1, 1, 1);
const AWN = ['#e60012', '#f5a623', '#1e88e5', '#2e9e4f', '#d81b8c', '#ffffff', '#222222', '#8e44ad', '#e67e22', '#00a3a3'].map(c => new THREE.Color(c));

export async function loadDistrict(id, opts) {
  const d = await (await fetch(`data/${id}.json`)).json();
  return new District(id, d, opts || {});
}

export class District {
  constructor(id, d, opts) {
    this.id = id; this.d = d; this.group = new THREE.Group(); this.mats = []; this.anims = []; this.extraPoi = []; this.ll = opts.ll || [0, 0];
    this.lmPrep = prepLandmarks(id, d); this.addFiller();
    if (!TEX) TEX = makeTextures();
    this.rand = rng(id.length * 977 + id.charCodeAt(1));
    this.buildCollision();
    this.buildBuildings();
    this.buildGround();
    this.buildGraphs();
    this.buildRail();
    this.buildRoadIndex();
    this.buildProps();
    this.buildOpen();
    this.buildPois();
    this.buildStations();
    buildLandmarks(this, this.lmPrep, this.ll);
    this.buildMap();
    this.signs = new Map(); this.signT = 0;
    this.signGroup = new THREE.Group(); this.group.add(this.signGroup);
  }
  mat(m) { this.mats.push(m); return m; }
  add(geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = !!o.cast; m.receiveShadow = o.recv !== false; if (o.order !== undefined) m.renderOrder = o.order; m.frustumCulled = false; this.group.add(m); return m; }

  // ---------- 碰撞 ----------
  buildCollision() {
    this.eg = new Map(); this.bg = new Map(); this.solid = [];
    for (const b of this.d.b) { if (polyArea(b.p) < 0) b.p.reverse(); if (b.m || b.nocol || b.fill) continue; this.addSolid(b.p, b.h, b); }
  }
  addSolid(p, h, b) {
    if (!b) { if (polyArea(p) < 0) p = p.slice().reverse(); b = { p, h, hide: true }; }
    const idx = this.solid.length; this.solid.push(b);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i], c = b.p[(i + 1) % b.p.length];
      x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[1]); z1 = Math.max(z1, a[1]);
      const e = [a[0], a[1], c[0], c[1]];
      for (let gx = Math.floor(Math.min(a[0], c[0]) / 16); gx <= Math.floor(Math.max(a[0], c[0]) / 16); gx++)
        for (let gz = Math.floor(Math.min(a[1], c[1]) / 16); gz <= Math.floor(Math.max(a[1], c[1]) / 16); gz++) { const k = gx + ',' + gz; let l = this.eg.get(k); if (!l) this.eg.set(k, l = []); l.push(e); }
    }
    for (let gx = Math.floor(x0 / 32); gx <= Math.floor(x1 / 32); gx++) for (let gz = Math.floor(z0 / 32); gz <= Math.floor(z1 / 32); gz++) { const k = gx + ',' + gz; let l = this.bg.get(k); if (!l) this.bg.set(k, l = []); l.push(idx); }
  }
  addBox(x, z, w, d, rot = 0, h = 3) { const c = Math.cos(rot), s = Math.sin(rot); this.addSolid([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c - b * s, z + a * s + b * c]), h); }
  // 数据范围外的远景街区（无碰撞），避免地平线空荡
  addFiller() {
    let X = 0, Z = 0; for (const b of this.d.b) for (const q of b.p) { X = Math.max(X, Math.abs(q[0])); Z = Math.max(Z, Math.abs(q[1])); }
    X = Math.min(X, 460) + 10; Z = Math.min(Z, 500) + 10; const r = rng(this.id.length * 31 + 5), low = /asakusa|ueno/.test(this.id) ? 0.6 : 1, C = 42;
    for (let x = -950; x < 950; x += C) for (let z = -950; z < 950; z += C) {
      const cx = x + C / 2, cz = z + C / 2; if (Math.abs(cx) < X + C / 2 && Math.abs(cz) < Z + C / 2) continue;
      for (let k = 0; k < 2; k++) { const w = 12 + r() * 14, d = 12 + r() * 14, ox = (k ? 1 : -1) * (C / 4) + (r() - 0.5) * 4, oz = (r() - 0.5) * 8, h = (10 + Math.pow(r(), 2.2) * 80) * low; const px = cx + ox, pz = cz + oz;
        this.d.b.push({ p: [[px - w / 2, pz - d / 2], [px + w / 2, pz - d / 2], [px + w / 2, pz + d / 2], [px - w / 2, pz + d / 2]], h: Math.round(h), fill: true }); }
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
    const NS = TEX.facades.length, W = TEX.facades.map(() => new Acc()), S = new Acc(), R = new Acc(), G = new Acc(), rand = this.rand, C = s => new THREE.Color(s);
    const unitC = [C('#b9bcc0'), C('#8f949a'), C('#d6d3cc')];
    for (const b of this.d.b) {
      const p = b.p, h = Math.max(4, b.h), base = b.m || 0;
      if (base >= h || b.hide || b.o) continue;
      const tall = h > 55, area = Math.abs(polyArea(p)), glassy = tall || b.g, tc = tagCol(b.c);
      const col0 = (glassy ? GLASS : FACADES)[Math.floor(rand() * (glassy ? GLASS.length : FACADES.length))], col = tc ? tc.clone().lerp(WHITE, 0.12) : col0;
      const style = glassy ? 1 : /apartments|residential|house|hotel|dormitory/.test(b.k || '') ? 2 : h < 14 && rand() < 0.45 ? 2 : [0, 3, 4, 0, 1][Math.floor(rand() * 5)];
      const awn = AWN[Math.floor(rand() * AWN.length)], acc = W[style];
      const shopH = !base && h > 7 ? 4 : 0, rc = tagCol(b.rc) || col.clone().multiplyScalar(0.55), pc = col.clone().multiplyScalar(0.8), par = tall ? 1.2 : 0.55;
      const pitch = !tall && !base && (b.rs ? !/flat/.test(b.rs) : h <= 12.5 && area > 25 && area < 170 && (/house|detached|residential|temple|shrine/.test(b.k || '') || rand() < (/asakusa|ueno|harajuku/.test(this.id) ? 0.4 : 0.2))), rcP = pitch ? (tagCol(b.rc) || ROOFC[Math.floor(rand() * ROOFC.length)]) : rc;
      let u = Math.floor(rand() * 8) * 3, uOff = Math.floor(rand() * 8) / 8; const hasAwn = shopH && rand() < 0.55, signy = shopH && h > 9 && h < 60;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
        if (l < 0.05) continue;
        const tx = dx / l, tz = dz / l, n = [tz, 0, -tx], y0 = base + shopH;
        const u0 = u / 24, u1 = (u + l) / 24, v0 = uOff, v1 = uOff + Math.max(1, Math.round((h - y0) / 3.5)) / 8;
        acc.quad([a[0], y0, a[1]], [a[0], h, a[1]], [c[0], h, c[1]], [c[0], y0, c[1]], n, col, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
        if (!pitch) R.quad([a[0], h, a[1]], [a[0], h + par, a[1]], [c[0], h + par, c[1]], [c[0], h, c[1]], n, pc);
        if (shopH) {
          const s0 = Math.floor(u / 8) / 4, s1 = s0 + Math.max(1, Math.round(l / 8)) / 4; S.quad([a[0], 0, a[1]], [a[0], shopH, a[1]], [c[0], shopH, c[1]], [c[0], 0, c[1]], n, awn, [[s0, 0], [s0, 1], [s1, 1], [s1, 0]]);
          if (hasAwn && l > 5) { const o = 1.0, e = 0.4; R.quad([a[0] + tx * e, 3.25, a[1] + tz * e], [c[0] - tx * e, 3.25, c[1] - tz * e], [c[0] - tx * e + n[0] * o, 2.85, c[1] - tz * e + n[2] * o], [a[0] + tx * e + n[0] * o, 2.85, a[1] + tz * e + n[2] * o], [n[0] * 0.4, 0.9, n[2] * 0.4], awn); }
        }
        // 袖看板（竖排招牌）
        if (signy && l > 7 && rand() < 0.5) {
          const m = 1 + Math.floor(rand() * Math.min(3, l / 9));
          for (let k = 0; k < m; k++) {
            const t = 1.5 + rand() * (l - 3), sh = Math.min(h - shopH - 1.5, 3 + rand() * 4), sw = Math.min(1.1, sh * 0.3), sy = shopH + 0.6 + rand() * Math.max(0.1, h - shopH - sh - 1.6);
            const px = a[0] + tx * t, pz = a[1] + tz * t, qx = px + n[0] * sw, qz = pz + n[2] * sw, id = Math.floor(rand() * 16), ua = (id % 8) / 8, ub = ua + 1 / 8, va = id > 7 ? 0 : 0.5, vb = va + 0.5;
            for (const sgn of [1, -1]) { const ox = tx * 0.05 * sgn, oz = tz * 0.05 * sgn, U0 = sgn > 0 ? ua : ub, U1 = sgn > 0 ? ub : ua; G.quad([px + ox, sy, pz + oz], [qx + ox, sy, qz + oz], [qx + ox, sy + sh, qz + oz], [px + ox, sy + sh, pz + oz], [tx * sgn, 0, tz * sgn], WHITE, [[U0, va], [U1, va], [U1, vb], [U0, vb]]); }
          }
        }
        u += l;
      }
      const tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []);
      if (pitch) pitchedRoof(R, p, h, b.rs, b.rh, rcP, col, area); else for (const t of tris) for (const i of [t[0], t[2], t[1]]) R.v(p[i][0], h, p[i][1], 0, 1, 0, rc);
      if (base) for (const t of tris) for (const i of t) R.v(p[i][0], base, p[i][1], 0, -1, 0, rc);
      // 屋顶设备：空调外机 / 水箱 / 楼梯间
      if (area > 90 && !tall && !pitch) {
        let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length; const rr = Math.sqrt(area) * 0.22;
        for (let k = 0, m = 1 + Math.floor(rand() * 3); k < m; k++) { const x = cx + (rand() - 0.5) * rr * 2, z = cz + (rand() - 0.5) * rr * 2; if (!inPoly(p, x, z)) continue; const t = Math.floor(rand() * 3); R.box(x, z, [1.6, 2.2, 3.2][t], [1.1, 2.2, 2.6][t], h, h + [0.9, 2.4, 2.8][t], unitC[t], rand() * 3); }
      } else if (tall && area > 300) { let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length; R.box(cx, cz, Math.sqrt(area) * 0.4, Math.sqrt(area) * 0.4, h, h + 5, pc); R.box(cx, cz, 0.3, 0.3, h + 5, h + 14, unitC[1]); }
    }
    this.wallMats = TEX.facades.map((f, i) => { const m = this.mat(new THREE.MeshLambertMaterial({ map: f.map, emissiveMap: f.em, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide })); this.add(W[i].build(), m, { cast: true }); return m; });
    this.shopMat = this.mat(new THREE.MeshLambertMaterial({ map: TEX.shop, emissiveMap: TEX.shopE, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide }));
    this.add(S.build(), this.shopMat, { cast: false });
    this.add(R.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
    this.signMat = this.mat(new THREE.MeshLambertMaterial({ map: TEX.signs, emissiveMap: TEX.signs, emissive: 0xffffff, emissiveIntensity: 0.12, side: THREE.DoubleSide }));
    this.add(G.build(), this.signMat, { cast: true });
  }

  // ---------- 地面与道路 ----------
  buildGround() {
    const C = s => new THREE.Color(s), d = this.d;
    const flat = (acc, order, map, tile) => this.add(acc.build(tile), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, map: map || null, side: THREE.DoubleSide, depthWrite: false })), { order });
    const gg = new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), gu = gg.attributes.uv; for (let i = 0; i < gu.count; i++) gu.setXY(i, gu.getX(i) * 600, gu.getY(i) * 600);
    const g = this.add(gg, this.mat(new THREE.MeshLambertMaterial({ color: 0xa3a097, map: TEX.paving })), { order: -10 });
    g.position.y = -0.01;
    const park = new Acc(), water = new Acc(), foot = new Acc(), ped = new Acc(), side = new Acc(), curb = new Acc(), asp = new Acc(), mark = new Acc(), st = new Acc();
    this.struct = st;
    const WH = C('#ececec'), YL = C('#e8b93a'), cap = (acc, r, w, col) => { ribbon(acc, r.p, w, 0, col); disc(acc, r.p[0], w / 2, 0, col); disc(acc, r.p[r.p.length - 1], w / 2, 0, col); };
    const dash = (pts, step, len, wd, off, col) => { for (const q of along(pts, step)) { const nx = -q.tz, nz = q.tx, cx = q.x + nx * off, cz = q.z + nz * off, ax = q.tx * len / 2, az = q.tz * len / 2, bx = nx * wd / 2, bz = nz * wd / 2; mark.quad([cx - ax - bx, 0, cz - az - bz], [cx - ax + bx, 0, cz - az + bz], [cx + ax + bx, 0, cz + az + bz], [cx + ax - bx, 0, cz + az - bz], [0, 1, 0], col); } };
    for (const p of d.g || []) park.flatPoly(p.p, 0, C('#93c46e'));
    for (const p of d.w || []) water.flatPoly(p.p, 0, C('#4f86a8'));
    for (const p of d.wl || []) ribbon(water, p.p, 28, 0, C('#4f86a8'));
    this.elev = []; const brs = [];
    for (const r of d.r) {
      const w = roadWidth(r);
      if (r.br) { brs.push(r); continue; }
      if (r.a && r.p.length > 3) { ped.flatPoly(r.p.slice(0, -1), 0, C('#c2b6a8')); continue; }
      if (r.x) { dash(r.p, 1.1, 0.5, 3.8, 0, WH); continue; }
      if (r.t === 'pedestrian') cap(ped, r, w, C('#c2b6a8'));
      else if (FOOT.has(r.t)) ribbon(foot, r.p, w, 0, C(r.t === 'steps' ? '#8a8378' : '#b4b0a6'));
      else {
        const big = CAR.has(r.t);
        if (r.t !== 'service') { cap(side, r, w + (big ? 5.6 : 2.6), C('#bdb8ad')); cap(curb, r, w + 0.5, C('#7f7f7c')); }
        cap(asp, r, w, C(big ? '#75777e' : '#84868c'));
        if (big && w >= 8) {
          if (w >= 10) { ribbon(mark, r.p, 0.16, 0, YL); dash(r.p, 9, 4.5, 0.14, w / 4, WH); dash(r.p, 9, 4.5, 0.14, -w / 4, WH); } else dash(r.p, 8, 4, 0.15, 0, WH);
          const [L, Rr] = sides(r.p, w - 0.9); ribbon(mark, L, 0.13, 0, WH); ribbon(mark, Rr, 0.13, 0, WH);
        } else if (!big && w >= 5 && r.t !== 'service') { const [L] = sides(r.p, w - 1.6); ribbon(mark, L, 0.12, 0, C('#cfd8cf')); }
      }
    }
    this.buildBridges(brs);
    flat(park, -9, TEX.grass, 5); const wm = flat(water, -9); wm.material.emissive = new THREE.Color(0x1a3a55); wm.material.emissiveIntensity = 0.25;
    flat(foot, -8, TEX.paving, 3.2); flat(side, -7.6, TEX.paving, 3.2); flat(ped, -7.4, TEX.paving, 4.8); flat(curb, -7); flat(asp, -6, TEX.asphalt, 7); flat(mark, -5);
  }

  // 高架道路 / 人行天桥：连续成链，接地端按坡度落地，避免悬空断头
  buildBridges(brs) {
    const st = this.struct, C = s => new THREE.Color(s), key = q => q[0] + ',' + q[1], ground = new Set();
    for (const r of this.d.r) if (!r.br) for (const q of r.p) ground.add(key(q));
    const foot = r => FOOT.has(r.t) || r.t === 'pedestrian', tgt = r => r.t.startsWith('motorway') ? 12 : r.t.startsWith('trunk') ? 7.5 : r.t === 'steps' ? null : 5.6;
    const ends = new Map(), used = new Set(), cnt = new Map();
    brs.forEach(r => { for (const q of r.p) cnt.set(key(q), (cnt.get(key(q)) || 0) + 1); });
    brs.forEach((r, i) => { for (const e of [r.p[0], r.p[r.p.length - 1]]) { const k = key(e) + (foot(r) ? 'f' : 'c'); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
    const CON = C('#a8a49b'), CON2 = C('#8f8c85'), ASPH = C('#76787e'), FT = C('#b9b3a6'), RAILC = C('#b5b8bd'), BLUE = C('#5d7f9c'), WH = C('#e4e4e4'), STEP = C('#8d877c');
    brs.forEach((r, i) => {
      if (used.has(i)) return; used.add(i); const f = foot(r), sf = f ? 'f' : 'c';
      let pts = r.p.slice(), et = r.p.slice(1).map(() => tgt(r)), w = roadWidth(r), mw = r.t.startsWith('motorway');
      for (let dir = 0; dir < 2; dir++) {
        for (;;) { const end = pts[pts.length - 1], c = (ends.get(key(end) + sf) || []).find(j => !used.has(j)); if (c === undefined) break; used.add(c); let q = brs[c].p; if (key(q[0]) !== key(end)) q = q.slice().reverse(); pts = pts.concat(q.slice(1)); et = et.concat(q.slice(1).map(() => tgt(brs[c]))); w = Math.max(w, roadWidth(brs[c])); mw = mw || brs[c].t.startsWith('motorway'); }
        pts.reverse(); et.reverse();
      }
      const P = [pts[0]], E = [];
      for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let j = 1; j <= n; j++) { P.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); E.push(et[k]); } }
      const n = P.length, cum = [0]; for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
      let T = P.map((_, k) => { const v = [E[k - 1], E[k]].filter(x => x !== null && x !== undefined); return v.length ? Math.max(...v) : null; });
      const known = T.map((v, k) => v === null ? -1 : k).filter(k => k >= 0);
      T = !known.length ? T.map(() => 5.6) : T.map((v, k) => { if (v !== null) return v; let lo = -1, hi = -1; for (const j of known) { if (j < k) lo = j; else { hi = j; break; } } return lo < 0 ? T[hi] : hi < 0 ? T[lo] : T[lo] + (T[hi] - T[lo]) * (cum[k] - cum[lo]) / (cum[hi] - cum[lo]); });
      const edge = q => Math.abs(q[0]) > BOUND.x + 25 || Math.abs(q[1]) > BOUND.z + 25;
      const grounded = q => !edge(q) && (ground.has(key(q)) || (cnt.get(key(q)) || 0) < 2); if (grounded(pts[0])) T[0] = 0; if (grounded(pts[pts.length - 1])) T[n - 1] = 0;
      const G = f ? 0.45 : mw ? 0.055 : 0.085, h = T.slice();
      for (let k = 1; k < n; k++) h[k] = Math.min(h[k], h[k - 1] + G * (cum[k] - cum[k - 1]));
      for (let k = n - 2; k >= 0; k--) h[k] = Math.min(h[k], h[k + 1] + G * (cum[k + 1] - cum[k]));
      const run = P.map((q, k) => [q[0], q[1], Math.max(0, h[k])]), bw = f ? Math.max(w, 3) : w, th = mw ? 1.5 : f ? 0.5 : 0.9;
      deck3(st, run.map(q => [q[0], q[1], q[2] + 0.03, q[2] > th + 1.6 ? q[2] - th : 0]), bw, f ? FT : ASPH, mw ? CON : CON2);
      const [L, R] = sides(run, bw - 0.2);
      for (const e of [L, R]) deck3(st, e.map((q, k) => [q[0], q[1], run[k][2] + (f ? 1.15 : 1.0), run[k][2] + 0.03]), 0.22, f ? BLUE : RAILC, f ? BLUE : RAILC);
      if (!f && bw >= 7) { ribbon3(st, run, 0.14, 0.06, WH, bw / 2 - 0.9); ribbon3(st, run, 0.14, 0.06, C('#e8b93a')); }
      if (f) for (const q of along(run, 0.34)) { const y = hAt(run, q); const sl = Math.abs(hAt(run, { x: q.x + q.tx * 0.5, z: q.z + q.tz * 0.5 }) - y) / 0.5; if (sl > 0.15) { const nx = -q.tz * bw / 2, nz = q.tx * bw / 2; st.quad([q.x - nx, y + 0.05, q.z - nz], [q.x + nx, y + 0.05, q.z + nz], [q.x + nx + q.tx * 0.08, y + 0.05, q.z + nz + q.tz * 0.08], [q.x - nx + q.tx * 0.08, y + 0.05, q.z - nz + q.tz * 0.08], [0, 1, 0], STEP); } }
      for (const q of along(run, f ? 12 : 22)) { const y = hAt(run, q) - th; if (y < 1.6) continue; const rot = Math.atan2(q.tx, -q.tz); if (f) for (const sd of [-1, 1]) { const px = q.x - q.tz * sd * (bw / 2 - 0.3), pz = q.z + q.tx * sd * (bw / 2 - 0.3); st.box(px, pz, 0.45, 0.45, 0, y, CON2); this.addBox(px, pz, 0.6, 0.6, 0, y); } else { const sx = mw ? bw * 0.45 : 2.2; st.box(q.x, q.z, sx, 1.6, 0, y, CON2, rot); this.addBox(q.x, q.z, sx + 0.2, 1.8, rot, y); } }
      let a = -1; for (let k = 0; k <= n; k++) { const low = k < n && run[k][2] > 0.05 && run[k][2] < 2.4; if (low && a < 0) a = k; if (!low && a >= 0) { if (k - a > 1) { const sg = run.slice(a, k), [l2, r2] = sides(sg, bw); this.addSolid(l2.concat(r2.reverse()), 3); } a = -1; } }
    });
  }
  // 道路 / 铁路占地索引：街道物件、树木、灌木避开路面
  buildRoadIndex() {
    const d = this.d;
    const segs = new Map(), addSeg = (a, b, w) => { const e = [a[0], a[1], b[0], b[1], w]; for (const q of along([a, b], 8, 0)) { const k = Math.floor(q.x / 16) + ',' + Math.floor(q.z / 16); let l = segs.get(k); if (!l) segs.set(k, l = []); if (l.at(-1) !== e) l.push(e); } };
    for (const r of d.r) if (!r.br && !FOOT.has(r.t) && !r.a) { const w = roadWidth(r) + 1.2; for (let i = 0; i < r.p.length - 1; i++) addSeg(r.p[i], r.p[i + 1], w); }
    for (const r of d.rail || []) if (!r.br) for (let i = 0; i < r.p.length - 1; i++) addSeg(r.p[i], r.p[i + 1], 6);
    this.onRoad = (x, z, m) => { for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) { const l = segs.get((Math.floor(x / 16) + gx) + ',' + (Math.floor(z / 16) + gz)); if (!l) continue; for (const e of l) { const dx = e[2] - e[0], dz = e[3] - e[1]; let t = ((x - e[0]) * dx + (z - e[1]) * dz) / (dx * dx + dz * dz || 1); t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - e[0] - dx * t, z - e[1] - dz * t) < e[4] / 2 + m) return true; } } return false; };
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
    const HL = l => 6.8 * Math.pow(Math.max(1, l), 0.72), tgt = r => r.br ? HL(r.l || 1) : r.bp ? null : (r.e || r.l > 0) ? 3.2 : 0;
    // 串联相连的轨道段，逐段记录目标高度
    const key = p => p[0] + ',' + p[1], ends = new Map(), used = new Set();
    rails.forEach((r, i) => { for (const e of [r.p[0], r.p[r.p.length - 1]]) { const k = key(e); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
    const chains = [];
    rails.forEach((r, i) => {
      if (used.has(i)) return; used.add(i);
      let pts = r.p.slice(), et = r.p.slice(1).map(() => tgt(r)); const names = [r.n];
      for (let dir = 0; dir < 2; dir++) {
        for (;;) {
          const end = pts[pts.length - 1], c = (ends.get(key(end)) || []).find(j => !used.has(j));
          if (c === undefined) break; used.add(c);
          let q = rails[c].p; if (key(q[0]) !== key(end)) q = q.slice().reverse();
          pts = pts.concat(q.slice(1)); et = et.concat(q.slice(1).map(() => tgt(rails[c]))); names.push(rails[c].n);
        }
        pts.reverse(); et.reverse();
      }
      // 加密到 ≤8m 一点
      const P = [pts[0]], E = [];
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8));
        for (let j = 1; j <= n; j++) { P.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); E.push(et[k]); }
      }
      const n = P.length, cum = [0]; for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
      // 点目标 = 相邻边目标的较大者
      let T = P.map((_, k) => { const a = E[k - 1], b = E[k], v = [a, b].filter(x => x !== null && x !== undefined); return v.length ? Math.max(...v) : null; });
      // 未知段（穿越建筑）按两端插值
      const known = T.map((v, k) => v === null ? -1 : k).filter(k => k >= 0);
      if (!known.length) T = T.map(() => 0);
      else T = T.map((v, k) => { if (v !== null) return v; let lo = -1, hi = -1; for (const j of known) { if (j < k) lo = j; else { hi = j; break; } } if (lo < 0) return T[hi]; if (hi < 0) return T[lo]; return T[lo] + (T[hi] - T[lo]) * (cum[k] - cum[lo]) / (cum[hi] - cum[lo]); });
      // 两段高架之间的短地面段连成高架
      for (let k = 0; k < n;) {
        if (T[k] >= 1) { k++; continue; }
        let j = k; while (j < n && T[j] < 1) j++;
        if (k > 0 && j < n && cum[j] - cum[k - 1] < 240) for (let m = k; m < j; m++) T[m] = T[k - 1] + (T[j] - T[k - 1]) * (cum[m] - cum[k - 1]) / (cum[j] - cum[k - 1]);
        k = j;
      }
      // 坡度限制：高架两端以 5.5% 坡度落地
      const G = 0.055, h = T.slice();
      for (let k = 1; k < n; k++) h[k] = Math.max(h[k], h[k - 1] - G * (cum[k] - cum[k - 1]));
      for (let k = n - 2; k >= 0; k--) h[k] = Math.max(h[k], h[k + 1] - G * (cum[k + 1] - cum[k]));
      const p3 = P.map((q, k) => [q[0], q[1], h[k] < 0.15 ? 0 : h[k]]);
      const nm = names.find(s => s) || '';
      chains.push({ pts: p3, cum, len: cum[n - 1], name: nm });
    });
    // 几何：地面道床 / 高架桥面+桥墩+护栏 / 低路堤
    const bal = new Acc(), BAL = C('#6b6258'), GRV = C('#7a7268'), CON = C('#b1aea6'), CON2 = C('#9c9990'), RAIL = C('#55575c'), SLP = C('#5a5148');
    const walls = [];
    const lift = (pts, dy) => pts.map(q => [q[0], q[1], q[2] + dy]);
    for (const ch of chains) {
      const P = ch.pts; let k = 0;
      while (k < P.length - 1) {
        const up = P[k][2] > 0 || P[k + 1][2] > 0; let j = k + 1;
        while (j < P.length - 1 && ((P[j][2] > 0 || P[j + 1][2] > 0) === up)) j++;
        const run = P.slice(k, j + 1);
        if (!up) { ribbon(bal, run, 3.8, 0, BAL); ribbon(bal, run, 2.6, 0, GRV); ribbon3(st, run, 0.24, 0.02, SLP, 1.44, 3); }
        else {
          const r4 = run.map(q => [q[0], q[1], q[2] + 0.02, q[2] > 3.4 ? q[2] - 1.0 : 0]);
          deck3(st, r4, 4.6, CON, CON2);
          const [L, R] = sides(run, 4.6);
          for (const e of [L, R]) deck3(st, e.map((q, i) => [q[0], q[1], run[i][2] + 0.8, run[i][2] + 0.02]), 0.2, CON, CON);
          ribbon3(st, run, 2.8, 0.05, GRV);
          for (const q of along(run, 18)) { const y = hAt(run, q); if (y > 3.6) { st.box(q.x, q.z, 1.5, 1.5, 0, y - 1, CON2, Math.atan2(q.tx, q.tz)); this.addBox(q.x, q.z, 1.7, 1.7, Math.atan2(q.tx, q.tz), y - 1); } }
          // 低矮段（路堤/坡道）加碰撞
          let a = -1; for (let i = 0; i <= run.length; i++) { const low = i < run.length && run[i][2] < 3.4; if (low && a < 0) a = i; if (!low && a >= 0) { if (i - a > 1) walls.push(run.slice(a, i)); a = -1; } }
        }
        ribbon3(st, run, 0.13, 0.2, RAIL, 1.44);
        k = j;
      }
    }
    this.add(bal.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })), { order: -6 });
    for (const w of walls) { const [L, R] = sides(w, 4.8); this.addSolid(L.concat(R.reverse()), 3); }
    // 列车：按线路名配色
    chains.sort((a, b) => b.len - a.len);
    this.trains = [];
    const LC = [[/山手/, 0x9acd32], [/中央線|中央本線|快速/, 0xf15a22], [/総武/, 0xffd400], [/京浜東北/, 0x00b2e5], [/埼京|りんかい/, 0x00ac9a], [/東海道|上野東京/, 0xf68b1e], [/常磐/, 0x1da15a], [/銀座/, 0xff9500], [/丸ノ内/, 0xf62e36], [/日比谷/, 0xb5b5ac], [/東横/, 0xda0442], [/田園都市/, 0x20a288], [/井の頭/, 0xdd0077], [/小田急/, 0x1e6eb9], [/京王/, 0xdd0077], [/西武/, 0x00a6bf], [/新幹線/, 0x1060c0], [/京成/, 0x005aaa], [/東武|スカイツリー/, 0x0f6cc3]];
    const body = new THREE.BoxGeometry(2.9, 3.2, 19.4).translate(0, 2.05, 0), band = new THREE.BoxGeometry(2.94, 0.5, 19.42).translate(0, 1.55, 0), win = new THREE.BoxGeometry(2.96, 0.9, 17).translate(0, 2.65, 0);
    const bog = mergeBoxes([[2.3, 0.6, 2.8, 0, 0.3, 6.6], [2.3, 0.6, 2.8, 0, 0.3, -6.6], [2.5, 0.25, 18.6, 0, 0.55, 0]]);
    const mBody = this.mat(new THREE.MeshLambertMaterial({ color: 0xd9dde0 })), mBog = this.mat(new THREE.MeshLambertMaterial({ color: 0x2a2b2e }));
    this.trainWin = this.mat(new THREE.MeshLambertMaterial({ color: 0x26313b, emissive: 0xffe2a8, emissiveIntensity: 0 }));
    const dflt = { shibuya: 0x9acd32, shinjuku: 0x9acd32, akihabara: 0xffd400, asakusa: 0x0f6cc3, ueno: 0x9acd32, harajuku: 0x9acd32, ginza: 0x9acd32 }, bandMats = new Map();
    chains.filter(c => c.len > 260).slice(0, 5).forEach((ch, ci) => {
      const col = (LC.find(([re]) => re.test(ch.name)) || [0, dflt[this.id] || 0x9acd32])[1];
      if (!bandMats.has(col)) bandMats.set(col, this.mat(new THREE.MeshLambertMaterial({ color: col })));
      const cars = [];
      for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; const b = new THREE.Mesh(body, mBody); b.castShadow = true; g.add(b, new THREE.Mesh(band, bandMats.get(col)), new THREE.Mesh(win, this.trainWin), new THREE.Mesh(bog, mBog)); this.group.add(g); cars.push(g); }
      this.trains.push({ ch, cars, s: ci * 170, dir: ci % 2 ? -1 : 1, wait: ci * 6 });
    });
    this.railChains = chains;
  }
  railPoint(ch, s, out) {
    if (s < 0 || s > ch.len) return false;
    let lo = 0, hi = ch.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ch.cum[m] <= s) lo = m; else hi = m; }
    const a = ch.pts[lo], b = ch.pts[hi], L = ch.cum[hi] - ch.cum[lo] || 1, t = (s - ch.cum[lo]) / L;
    out.set(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t + 0.2, a[1] + (b[1] - a[1]) * t); out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); out.pitch = -Math.atan2(b[2] - a[2], L);
    return true;
  }

  // ---------- 街道小物 ----------
  buildProps() {
    const st = this.struct, C = s => new THREE.Color(s), rand = this.rand, d = this.d;
    const lamps = [], trees = (d.tree || []).filter(t => !this.onRoad(t[0], t[1], -0.6)).map(t => ({ x: t[0], z: t[1] }));
    for (const r of d.r) {
      if (r.br || FOOT.has(r.t) || r.t === 'service' || r.a) continue;
      const w = roadWidth(r); let side = 1;
      for (const q of along(r.p, 26, 8)) {
        side = -side; const o = (w / 2 + 0.7) * side, x = q.x - q.tz * o, z = q.z + q.tx * o;
        if (Math.abs(x) > BOUND.x + 30 || Math.abs(z) > BOUND.z + 30 || !this.clearAt(x, z, 0.5) || this.onRoad(x, z, 0)) continue;
        lamps.push({ x, z, tx: -q.tz * -side, tz: q.tx * -side });
        if (w >= 9 && rand() < 0.7) { const o2 = (w / 2 + 1.1) * -side, tx = q.x - q.tz * o2 + q.tx * 6, tz = q.z + q.tx * o2 + q.tz * 6; if (this.clearAt(tx, tz, 1) && !this.onRoad(tx, tz, 0.3)) trees.push({ x: tx, z: tz }); }
      }
    }
    for (const p of d.g || []) {
      const a = Math.abs(polyArea(p.p)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      for (let i = 0, n = Math.min(40, a / 70); i < n; i++) { const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0); if (inPoly(p.p, x, z) && !this.inBuilding(x, z) && !this.onRoad(x, z, 1.2)) trees.push({ x, z, park: 1 }); }
    }
    const pole = C('#5c6066'), dark = C('#2a2d30'), poles = [], bushes = [], wires = [];
    // 电线杆与电线（小路）、绿化带灌木（大路）
    for (const r of d.r) {
      if (r.br || FOOT.has(r.t) || r.a) continue; const w = roadWidth(r);
      if (!CAR.has(r.t) && r.t !== 'service' && w < 8) {
        let prev = null;
        for (const q of along(r.p, 32, 14)) {
          const o = w / 2 + 0.55, x = q.x + q.tz * o, z = q.z - q.tx * o;
          if (Math.abs(x) > BOUND.x + 30 || Math.abs(z) > BOUND.z + 30 || !this.clearAt(x, z, 0.4) || this.onRoad(x, z, -0.12)) { prev = null; continue; }
          const p = { x, z, tx: q.tx, tz: q.tz }; poles.push(p);
          if (prev && Math.hypot(prev.x - x, prev.z - z) < 45) for (const [hy, so] of [[8.6, 0.55], [8.6, -0.55], [7.4, 0]]) for (let k = 0; k < 6; k++) { const f = t => [prev.x + (x - prev.x) * t - q.tz * so, hy - Math.sin(t * Math.PI) * 0.45, prev.z + (z - prev.z) * t + q.tx * so]; wires.push(...f(k / 6), ...f((k + 1) / 6)); }
          prev = p;
        }
      } else if (CAR.has(r.t) && w >= 9) {
        for (const sd of [1, -1]) for (const q of along(r.p, 3.2, 5)) { const o = (w / 2 + 0.75) * sd, x = q.x - q.tz * o, z = q.z + q.tx * o; if (rand() < 0.5 && Math.abs(x) < BOUND.x + 30 && Math.abs(z) < BOUND.z + 30 && this.clearAt(x, z, 0.8) && !this.onRoad(x, z, 0.1)) bushes.push({ x, z, s: 0.75 + rand() * 0.4 }); }
      }
    }
    for (const p of d.g || []) { for (let i = 0; i < p.p.length; i++) { const a = p.p[i], c = p.p[(i + 1) % p.p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); for (let t = 1; t < l; t += 2.2) if (rand() < 0.22) { const x = a[0] + (c[0] - a[0]) * t / l, z = a[1] + (c[1] - a[1]) * t / l; if (!this.inBuilding(x, z) && !this.onRoad(x, z, 0.5)) bushes.push({ x, z, s: 0.55 + rand() * 0.35 }); } } }
    for (const l of lamps) {
      const rot = Math.atan2(l.tz, l.tx);
      st.box(l.x, l.z, 0.34, 0.34, 0, 0.5, dark); st.box(l.x, l.z, 0.15, 0.15, 0.5, 5.3, pole); this.addBox(l.x, l.z, 0.4, 0.4);
      st.box(l.x + l.tx * 0.6, l.z + l.tz * 0.6, 1.3, 0.1, 5.2, 5.3, pole, rot); st.box(l.x + l.tx * 1.15, l.z + l.tz * 1.15, 0.6, 0.3, 5.06, 5.22, dark, rot);
    }
    for (const p of poles) {
      const rot = Math.atan2(p.tz, p.tx);
      st.box(p.x, p.z, 0.3, 0.3, 0, 9.2, C('#8a8780')); this.addBox(p.x, p.z, 0.4, 0.4); st.box(p.x, p.z, 0.14, 1.7, 8.5, 8.66, C('#6f6c66'), rot); st.box(p.x, p.z, 0.12, 1.1, 7.3, 7.44, C('#6f6c66'), rot);
      if (rand() < 0.4) st.box(p.x + p.tz * 0.35, p.z - p.tx * 0.35, 0.5, 0.5, 6.4, 7.2, C('#9aa0a6'), rot);
    }
    for (const s of d.traffic_signals || []) {
      const p = this.curbSpot(s[0], s[1]), rot = rand() * 3, c = Math.cos(rot), sn = Math.sin(rot);
      st.box(p.x, p.z, 0.2, 0.2, 0, 5.4, pole); this.addBox(p.x, p.z, 0.36, 0.36, rot); st.box(p.x + c * 1.1, p.z + sn * 1.1, 2.4, 0.12, 5.2, 5.32, pole, rot); st.box(p.x + c * 2, p.z + sn * 2, 1.5, 0.3, 4.75, 5.2, dark, rot);
      [['#19c37d', -0.45], ['#f2b632', 0], ['#e53935', 0.45]].forEach(([col, o]) => st.box(p.x + c * (2 + o) - sn * 0.16, p.z + sn * (2 + o) + c * 0.16, 0.3, 0.06, 4.84, 5.12, C(col), rot));
      st.box(p.x, p.z, 0.36, 0.3, 2.4, 3.1, dark, rot + 1.57); st.box(p.x + sn * 0.16, p.z - c * 0.16, 0.26, 0.04, 2.45, 2.72, C('#19c37d'), rot + 1.57); st.box(p.x + sn * 0.16, p.z - c * 0.16, 0.26, 0.04, 2.78, 3.05, C('#e53935'), rot + 1.57);
    }
    // 公园长椅
    for (const p of d.g || []) { const a = Math.abs(polyArea(p.p)); if (a < 150) continue; let cx = 0, cz = 0; for (const q of p.p) { cx += q[0]; cz += q[1]; } cx /= p.p.length; cz /= p.p.length;
      for (let i = 0, n = Math.min(4, 1 + a / 500); i < n; i++) { const x = cx + (rand() - 0.5) * Math.sqrt(a) * 0.5, z = cz + (rand() - 0.5) * Math.sqrt(a) * 0.5, rt = rand() * 3; if (!inPoly(p.p, x, z) || this.inBuilding(x, z) || this.onRoad(x, z, 1)) continue; st.box(x, z, 1.7, 0.5, 0.38, 0.46, C('#8a5a34'), rt); st.box(x - Math.sin(rt) * -0.22, z + Math.cos(rt) * -0.22, 1.7, 0.07, 0.46, 0.95, C('#8a5a34'), rt); st.box(x, z, 1.5, 0.36, 0, 0.38, dark, rt); } }
    this.lamps = lamps;
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
    if (wires.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const wl = new THREE.LineSegments(wg, this.mat(new THREE.LineBasicMaterial({ color: 0x1c1c20 }))); wl.frustumCulled = false; this.group.add(wl); }
    const dm = new THREE.Object3D(), inst = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, this.mat(mat), n || 1); m.count = n; m.castShadow = !!cast; m.receiveShadow = !!cast; m.frustumCulled = false; this.group.add(m); return m; };
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0x777766 });
    const bulbs = inst(new THREE.BoxGeometry(0.5, 0.05, 0.22), this.bulbMat, lamps.length);
    // 夜间：灯头光晕 + 地面光斑
    this.glowMat = new THREE.MeshBasicMaterial({ map: TEX.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.poolMat = new THREE.MeshBasicMaterial({ map: TEX.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const pools = inst(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), this.poolMat, lamps.length); pools.renderOrder = 1;
    const hp = []; lamps.forEach((l, i) => {
      const x = l.x + l.tx * 1.15, z = l.z + l.tz * 1.15; dm.scale.setScalar(1); dm.rotation.set(0, Math.atan2(l.tz, l.tx), 0); dm.position.set(x, 5.04, z); dm.updateMatrix(); bulbs.setMatrixAt(i, dm.matrix);
      dm.rotation.set(0, 0, 0); dm.position.set(x, 0.07, z); dm.updateMatrix(); pools.setMatrixAt(i, dm.matrix); hp.push(x, 5.0, z);
    });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
    this.haloMat = this.mat(new THREE.PointsMaterial({ map: TEX.glow, size: 3.2, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.halos = new THREE.Points(hg, this.haloMat); this.halos.frustumCulled = false; this.halos.renderOrder = 3; this.group.add(this.halos); this.pools = pools; this.mats.push(this.bulbMat, this.glowMat);
    // 树：树干 + 三团树冠
    const blob = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), lp = [];
    for (const g of [blob(1.55, 0, 3.9, 0), blob(1.15, 0.95, 3.3, 0.35), blob(1.1, -0.8, 3.45, -0.55), blob(0.95, 0.1, 4.9, 0.2)]) lp.push(...g.attributes.position.array);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.computeVertexNormals();
    const tp = [...new THREE.CylinderGeometry(0.13, 0.24, 3.0, 7).translate(0, 1.5, 0).toNonIndexed().attributes.position.array];
    for (const [rz, ry] of [[0.6, 0], [-0.55, 2.2]]) tp.push(...new THREE.CylinderGeometry(0.06, 0.1, 1.5, 5).translate(0, 0.75, 0).rotateZ(rz).rotateY(ry).translate(0, 2.3, 0).toNonIndexed().attributes.position.array);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.computeVertexNormals();
    const trunk = inst(tg, new THREE.MeshLambertMaterial({ color: 0x5f4330 }), trees.length, true), leaf = inst(lg, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), trees.length, true);
    const bush = inst(new THREE.IcosahedronGeometry(0.62, 1).scale(1.25, 0.8, 1).translate(0, 0.42, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), bushes.length, true);
    this._tree = { tg, lg, inst };
    const sk = /asakusa|ueno/.test(this.id) ? 0.6 : 0, lc = new THREE.Color();
    trees.forEach((t, i) => {
      const s = 0.8 + rand() * 0.6; dm.position.set(t.x, 0, t.z); dm.rotation.set(0, rand() * 6, 0); dm.scale.set(s, s * (0.9 + rand() * 0.3), s); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); leaf.setMatrixAt(i, dm.matrix); this.addBox(t.x, t.z, 0.5 * s, 0.5 * s);
      if (rand() < (t.sakura ? 1 : Math.max(sk, t.park ? 0.5 : 0.12))) lc.setHSL(0.94 + rand() * 0.03, 0.75, 0.8 + rand() * 0.08); else lc.setHSL(0.26 + rand() * 0.09, 0.45, 0.3 + rand() * 0.13);
      leaf.setColorAt(i, lc);
    });
    bushes.forEach((t, i) => { dm.position.set(t.x, 0, t.z); dm.rotation.set(0, rand() * 6, 0); dm.scale.setScalar(t.s); dm.updateMatrix(); bush.setMatrixAt(i, dm.matrix); lc.setHSL(0.28 + rand() * 0.06, 0.42, 0.24 + rand() * 0.1); bush.setColorAt(i, lc); });
  }
  // 空地补充街道物件：长椅、花坛、停放的自行车、贩卖机、餐车、旗帜、扭蛋机等
  buildOpen() {
    const st = new Acc(), C = s => new THREE.Color(s), rand = this.rand, id = this.id, d = this.d;
    const onRoad = this.onRoad;
    const T = { akihabara: ['gacha', 'gacha', 'vend', 'nobori', 'aframe', 'bikes', 'planter'], asakusa: ['stonelamp', 'nobori', 'stall', 'planter', 'bench', 'vend'], ueno: ['bench', 'stall', 'planter', 'stonelamp', 'vend', 'bikes'],
      harajuku: ['crepe', 'planter', 'bench', 'bikes', 'aframe', 'vend'], ginza: ['planter', 'parasol', 'bench', 'parasol'], shinjuku: ['vend', 'bikes', 'aframe', 'nobori', 'truck', 'planter'], shibuya: ['truck', 'planter', 'bikes', 'parasol', 'vend', 'aframe'] }[id] || ['planter', 'bench'];
    const dark = C('#2b2d31'), wood = C('#8a5a34'), solid = (x, z, w, dd, rt) => { const c = Math.cos(rt), sn = Math.sin(rt), P = [[-w / 2, -dd / 2], [w / 2, -dd / 2], [w / 2, dd / 2], [-w / 2, dd / 2]].map(([a, b]) => [x + a * c - b * sn, z + a * sn + b * c]); this.addSolid(P, 2); };
    const bike = (x, z, rt, col) => { const c = Math.cos(rt), sn = Math.sin(rt); for (const o of [-0.5, 0.5]) st.box(x + c * 0 - sn * o, z + sn * 0 + c * o, 0.06, 0.6, 0.05, 0.65, dark, rt); st.box(x, z, 0.06, 1.0, 0.45, 0.52, col, rt); st.box(x - sn * 0.35, z + c * 0.35, 0.5, 0.05, 0.8, 0.85, dark, rt); st.box(x + sn * 0.25, z - c * 0.25, 0.18, 0.26, 0.75, 0.82, dark, rt); st.box(x - sn * 0.55, z + c * 0.55, 0.34, 0.3, 0.6, 0.85, C('#b0b4b8'), rt); };
    // 大块空地：口袋公园 / 投币停车场
    this.pockets = []; this._pk = [];
    const G = C('#7fb35e'), PAV = C('#c9bfae'), ASP = C('#5f6167'), WL = C('#f2f2f2'), YLW = C('#ffcf2e');
    for (let x = -BOUND.x + 14; x < BOUND.x - 14; x += 22) for (let z = -BOUND.z + 14; z < BOUND.z - 14; z += 22) {
      const px = x + (rand() - 0.5) * 6, pz = z + (rand() - 0.5) * 6;
      if (this.inBuilding(px, pz) || onRoad(px, pz, 7.5) || !this.clearAt(px, pz, 7.5)) continue;
      const rt = Math.round(rand() * 4) * Math.PI / 2 + (rand() - 0.5) * 0.2, c = Math.cos(rt), sn = Math.sin(rt), L = (a, b) => [px + a * c - b * sn, pz + a * sn + b * c];
      const quad = (w, h, y, col, ox = 0, oz = 0) => { const P = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => L(a + ox, b + oz)); st.quad([P[0][0], y, P[0][1]], [P[1][0], y, P[1][1]], [P[2][0], y, P[2][1]], [P[3][0], y, P[3][1]], [0, 1, 0], col); };
      if (rand() < 0.5) {
        quad(12, 12, 0.04, PAV); quad(10.6, 10.6, 0.06, G); quad(2, 12, 0.08, PAV);
        for (const [a, b] of [[-3.2, -3.2], [3.2, 3.2], [-3.2, 3.4], [3.4, -3]]) { const [tx, tz] = L(a, b); this._pk.push({ x: tx, z: tz, sakura: rand() < 0.7 }); }
        for (const o of [-1.6, 1.6]) { const [bx, bz] = L(o, 0); st.box(bx, bz, 0.45, 1.6, 0.4, 0.48, wood, rt); }
        const [sx, sz] = L(0, 5.2); st.box(sx, sz, 0.6, 0.6, 0, 0.9, C('#8a8e94'), rt); st.box(sx, sz, 0.08, 0.08, 0.9, 2.6, dark, rt); st.box(sx, sz, 1.6, 0.06, 1.9, 2.5, C('#2e7d32'), rt);
        this.pockets.push({ x: px, z: pz, k: 'park' });
      } else {
        quad(13, 11, 0.04, ASP);
        for (let i = 0; i <= 4; i++) quad(0.12, 4.6, 0.06, WL, -6 + i * 3, -2.6);
        for (let i = 0; i <= 4; i++) quad(0.12, 4.6, 0.06, WL, -6 + i * 3, 2.6);
        for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { if (rand() < 0.35) continue; const [cx, cz] = L(-4.5 + i * 3, sd * 2.6), col = C(['#f5f5f5', '#202226', '#9aa3ad', '#c62828', '#1e4f9a', '#e8e1d0'][Math.floor(rand() * 6)]);
          st.box(cx, cz, 1.7, 4.2, 0.25, 1.05, col, rt); st.box(cx, cz - 0, 1.55, 2.2, 1.05, 1.6, C('#2b3540'), rt); st.box(cx, cz, 1.5, 2.0, 1.6, 1.66, col, rt); solid(cx, cz, 1.8, 4.3, rt); }
        const [ppx, ppz] = L(6.2, -5); st.box(ppx, ppz, 0.12, 0.12, 0, 3.6, C('#888'), rt); st.box(ppx, ppz, 1.1, 0.2, 2.6, 3.7, YLW, rt); st.box(ppx, ppz, 0.6, 0.22, 2.85, 3.45, C('#111'), rt);
        const [mx, mz] = L(-6.1, 5); st.box(mx, mz, 0.5, 0.4, 0, 1.3, C('#eeeeee'), rt); st.box(mx, mz, 0.52, 0.42, 1.0, 1.3, YLW, rt);
        this.pockets.push({ x: px, z: pz, k: 'parking' });
      }
    }
    if (this._pk.length) {
      const { tg, lg, inst } = this._tree, dm = new THREE.Object3D(), lc = new THREE.Color(), tr = inst(tg, new THREE.MeshLambertMaterial({ color: 0x5f4330 }), this._pk.length, true), lf = inst(lg, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), this._pk.length, true);
      this._pk.forEach((t, i) => { const sc = 0.9 + rand() * 0.4; this.addBox(t.x, t.z, 0.5 * sc, 0.5 * sc); dm.position.set(t.x, 0, t.z); dm.rotation.set(0, rand() * 6, 0); dm.scale.setScalar(sc); dm.updateMatrix(); tr.setMatrixAt(i, dm.matrix); lf.setMatrixAt(i, dm.matrix); if (t.sakura) lc.setHSL(0.94 + rand() * 0.03, 0.75, 0.82); else lc.setHSL(0.27 + rand() * 0.06, 0.45, 0.34); lf.setColorAt(i, lc); this.addSolid([[t.x - 0.3, t.z - 0.3], [t.x + 0.3, t.z - 0.3], [t.x + 0.3, t.z + 0.3], [t.x - 0.3, t.z + 0.3]], 3); });
    }
    let n = 0;
    for (let x = -BOUND.x + 6; x < BOUND.x - 6; x += 7) for (let z = -BOUND.z + 6; z < BOUND.z - 6; z += 7) {
      const px = x + (rand() - 0.5) * 4, pz = z + (rand() - 0.5) * 4; if (rand() > 0.42) continue;
      if (this.inBuilding(px, pz) || onRoad(px, pz, 1.2) || !this.clearAt(px, pz, 3.2)) continue;
      const kind = T[Math.floor(rand() * T.length)], rt = rand() * Math.PI, c = Math.cos(rt), sn = Math.sin(rt), L = (a, b) => [px + a * c - b * sn, pz + a * sn + b * c]; n++;
      if (kind === 'bench') { st.box(px, pz, 1.8, 0.5, 0.4, 0.48, wood, rt); const [bx, bz] = L(0, -0.22); st.box(bx, bz, 1.8, 0.07, 0.48, 0.95, wood, rt); for (const o of [-0.75, 0.75]) { const [lx, lz] = L(o, 0); st.box(lx, lz, 0.08, 0.45, 0, 0.4, dark, rt); } }
      else if (kind === 'planter') { const w = 1.4 + rand() * 1.6; st.box(px, pz, w, 0.9, 0, 0.6, C('#9b958a'), rt); for (let i = 0; i < 5; i++) { const [fx, fz] = L((i / 4 - 0.5) * (w - 0.4), (rand() - 0.5) * 0.5); st.box(fx, fz, 0.3, 0.3, 0.6, 0.85 + rand() * 0.2, C(['#e64a8a', '#ffd84a', '#ffffff', '#5aa04a', '#ff7043'][Math.floor(rand() * 5)]), rand()); } solid(px, pz, w, 0.9, rt); }
      else if (kind === 'bikes') { const m = 3 + Math.floor(rand() * 4); for (let i = 0; i < m; i++) { const [bx, bz] = L((i - m / 2) * 0.6, 0); bike(bx, bz, rt + Math.PI / 2 + (rand() - 0.5) * 0.15, C(['#c62828', '#eeeeee', '#1565c0', '#2e7d32', '#212121', '#f9a825'][Math.floor(rand() * 6)])); } st.box(px, pz, m * 0.6 + 0.4, 0.06, 0, 0.35, C('#8a8e94'), rt); }
      else if (kind === 'vend') { for (const o of [-0.55, 0.55]) { const [vx, vz] = L(o, 0); st.box(vx, vz, 1.0, 0.75, 0, 1.85, C(['#d32f2f', '#1976d2', '#f5f5f5', '#2e7d32'][Math.floor(rand() * 4)]), rt); } solid(px, pz, 2.2, 0.8, rt); this.extraPoi.push({ x: px + (-sn) * 0.9, z: pz + c * 0.9, k: 'vending_machine', n: '自动贩卖机' }); }
      else if (kind === 'gacha') { for (let i = 0; i < 4; i++) { const [gx, gz] = L((i - 1.5) * 0.62, 0); st.box(gx, gz, 0.55, 0.5, 0, 0.75, C('#eeeeee'), rt); st.box(gx, gz, 0.5, 0.45, 0.75, 1.3, C(['#ff4f9a', '#45c8ff', '#ffd84a', '#7ed957'][i]), rt); st.box(gx, gz, 0.55, 0.5, 1.3, 1.42, C('#e60012'), rt); } solid(px, pz, 2.5, 0.55, rt); this.extraPoi.push({ x: px - sn * 0.9, z: pz + c * 0.9, k: 'gacha', n: 'ガチャガチャ' }); }
      else if (kind === 'nobori') { for (let i = 0; i < 3; i++) { const [fx, fz] = L(i * 1.1 - 1.1, 0); st.box(fx, fz, 0.05, 0.05, 0, 2.8, C('#888'), rt); const [gx, gz] = L(i * 1.1 - 1.1 + 0.28, 0); st.box(gx, gz, 0.55, 0.03, 1.0, 2.7, C(['#e60012', '#1e88e5', '#ffd84a', '#ffffff', '#2e9e4f'][Math.floor(rand() * 5)]), rt); } }
      else if (kind === 'aframe') { st.box(px, pz, 0.6, 0.4, 0, 0.95, C(['#111', '#f5f5f5', '#c62828'][Math.floor(rand() * 3)]), rt); }
      else if (kind === 'stonelamp') { st.box(px, pz, 0.8, 0.8, 0, 0.3, C('#8f8a80')); st.box(px, pz, 0.3, 0.3, 0.3, 1.3, C('#8f8a80')); st.box(px, pz, 0.7, 0.7, 1.3, 1.85, C('#a8a296')); st.box(px, pz, 0.95, 0.95, 1.85, 2.05, C('#7f7a70')); st.box(px, pz, 0.3, 0.3, 2.05, 2.35, C('#7f7a70')); solid(px, pz, 0.8, 0.8, 0); }
      else if (kind === 'parasol') { st.box(px, pz, 0.8, 0.8, 0.72, 0.78, C('#f2f2f2'), rt); st.box(px, pz, 0.08, 0.08, 0, 2.3, C('#666'), rt); st.box(px, pz, 2.6, 2.6, 2.3, 2.42, C(['#e60012', '#ffffff', '#1e5bd8', '#2e9e4f'][Math.floor(rand() * 4)]), rt); for (const o of [-0.8, 0.8]) { const [cx, cz] = L(o, 0); st.box(cx, cz, 0.4, 0.4, 0, 0.45, dark, rt); } }
      else if (kind === 'truck' || kind === 'stall' || kind === 'crepe') {
        const w = kind === 'truck' ? 4.2 : 2.6, dd = kind === 'truck' ? 2 : 1.6, col = C(kind === 'crepe' ? '#ff8fc8' : kind === 'stall' ? '#b5532a' : ['#f5f5f5', '#ffd84a', '#7ec8e3'][Math.floor(rand() * 3)]);
        if (kind === 'truck') { st.box(px, pz, w, dd, 0.35, 2.5, col, rt); const [hx, hz] = L(w / 2 + 0.6, 0); st.box(hx, hz, 1.2, dd, 0.35, 1.9, col, rt); for (const a of [-1.4, 1.4]) for (const b of [-0.9, 0.9]) { const [wx, wz] = L(a, b); st.box(wx, wz, 0.6, 0.25, 0, 0.6, dark, rt); } const [ax, az] = L(0, -dd / 2 - 0.5); st.box(ax, az, w * 0.8, 1, 2.2, 2.3, C('#e60012'), rt); }
        else { st.box(px, pz, w, dd, 0, 1.0, wood, rt); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [qx, qz] = L(a * w / 2.1, b * dd / 2.1); st.box(qx, qz, 0.1, 0.1, 1.0, 2.3, wood, rt); } st.box(px, pz, w + 0.4, dd + 0.4, 2.3, 2.5, col, rt); const [fx, fz] = L(0, -dd / 2 - 0.05); st.box(fx, fz, w, 0.05, 1.8, 2.3, C('#f5efe0'), rt); }
        solid(px, pz, w + (kind === 'truck' ? 1.4 : 0), dd, rt); const [ox, oz] = L(0, -dd / 2 - 1.4);
        this.extraPoi.push({ x: ox, z: oz, k: kind === 'crepe' ? 'crepe' : kind === 'stall' ? 'stall' : 'fast_food', n: kind === 'crepe' ? 'クレープ屋台' : kind === 'stall' ? '屋台' : 'キッチンカー' });
      }
    }
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true })), { cast: true });
    // 林荫大道
    const av = { harajuku: /^表参道$/, ginza: /^中央通り$/, shibuya: /^渋谷中央通り$|^文化村通り$/, ueno: /^中央通り$/ }[id];
    if (av) { const pts = []; for (const r of d.r) if (av.test(r.n || '') && !r.br) { const w = roadWidth(r); for (const sd of [1, -1]) for (const q of along(r.p, 11, 4)) { const o = (w / 2 + 2.2) * sd, x = q.x - q.tz * o, z = q.z + q.tx * o; if (this.clearAt(x, z, 1.2) && !onRoad(x, z, 0.2)) pts.push([x, z]); } }
      if (pts.length) { const dm = new THREE.Object3D(), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.32, 4.5, 7).translate(0, 2.25, 0), this.mat(new THREE.MeshLambertMaterial({ color: 0x5f4330 })), pts.length), crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1).scale(1, 1.25, 1).translate(0, 6.5, 0), this.mat(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })), pts.length), lc = new THREE.Color();
        pts.forEach(([x, z], i) => { const sc = 0.85 + rand() * 0.35; dm.position.set(x, 0, z); dm.rotation.set(0, rand() * 6, 0); dm.scale.setScalar(sc); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix); crown.setMatrixAt(i, dm.matrix); lc.setHSL(0.25 + rand() * 0.06, 0.45, 0.3 + rand() * 0.1); crown.setColorAt(i, lc); });
        for (const m of [trunk, crown]) { m.castShadow = true; m.frustumCulled = false; this.group.add(m); } }
    }
  }
  curbSpot(x, z) { for (let r = 3.5; r < 16; r += 1.5) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!this.onRoad(px, pz, 0.1) && this.clearAt(px, pz, 0.4)) return { x: px, z: pz }; } return this.findFree(x + 3.5, z + 3.5, 0.4); }
  lampsNear(x, z, n) {
    const out = [];
    for (const l of this.lamps) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d > 3600) continue; l._d = d; let i = out.length; while (i > 0 && out[i - 1]._d > d) i--; if (i < n) { out.splice(i, 0, l); if (out.length > n) out.pop(); } }
    return out;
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
    const push = this._push = (x, z, k, n, e, extra) => {
      if (Math.abs(x) > BOUND.x - 4 || Math.abs(z) > BOUND.z - 4) return;
      const key = k + '|' + n + '|' + Math.round(x / 6) + '|' + Math.round(z / 6); if (seen.has(key)) return; seen.add(key);
      const door = this.doorFor(x, z), kind = kindOf(k);
      const p = { x: door.x, z: door.z, nx: door.nx, nz: door.nz, k, n, e, kind, id: this.id + ':' + k + ':' + n + ':' + Math.round(x) + ':' + Math.round(z), ...extra };
      if (n && (LANDMARK_KINDS.has(k) || (extra && extra.tall)) && !seenLm.has(n)) { seenLm.add(n); p.lm = true; this.landmarks.push(p); }
      this.pois.push(p);
      const g = Math.floor(p.x / 32) + ',' + Math.floor(p.z / 32); let l = this.pg.get(g); if (!l) this.pg.set(g, l = []); l.push(p);
    };
    for (const p of this.d.poi) push(p.x, p.z, p.k, p.n || '地铁入口', p.e, { c: p.c, ref: p.ref });
    for (const v of this.d.vend || []) push(v[0], v[1], 'vending_machine', '自动贩卖机');
    for (const p of this.extraPoi) push(p.x, p.z, p.k, p.n);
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
    }
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
  }
  // 地铁出入口（带顶棚、楼梯口、站名牌与线路标志柱）与车站站牌
  buildStations() {
    const st = new Acc(), sg = new Acc(), C = s => new THREE.Color(s), WHT = new THREE.Color(1, 1, 1), FONT = '"Noto Sans CJK SC","Hiragino Sans","Microsoft YaHei",sans-serif';
    const ents = this.pois.filter(p => p.k === 'subway_entrance').slice(0, 94), sts = this.pois.filter(p => p.k === 'station' || p.k === 'train_station').slice(0, 8);
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d');
    const isToei = p => /都営|浅草線|大江戸|三田線|新宿線/.test(p.n || '') || (/asakusa/.test(this.id) && !/メトロ|銀座線/.test(p.n || ''));
    const logo = (cx, cy, r, toei) => { g.fillStyle = toei ? '#4fa83d' : '#009bbf'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#fff'; if (toei) { g.beginPath(); g.moveTo(cx, cy + r * 0.62); g.arc(cx, cy + r * 0.62, r * 0.95, -Math.PI * 0.82, -Math.PI * 0.18); g.closePath(); g.fill(); } else { g.font = `900 ${r * 1.35}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', cx, cy + r * 0.06); } g.textAlign = 'left'; };
    const uvOf = (x, y, w, h) => { const u0 = x / 2048, u1 = (x + w) / 2048, v0 = 1 - (y + h) / 1024, v1 = 1 - y / 1024; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
    const clean = n => (n || '').replace(/[（(].*?[)）]/g, '').replace(/\s*(出口|出入口|Exit)?\s*[A-Z]?\d+[a-z]?$/i, '').replace(/駅$/, '').trim() || '地下鉄';
    // 图集：0-93 入口牌（256×64），94/95 标志，底部 8 块站名大牌（512×128）
    for (const tl of [0, 1]) { const x = (94 + tl) % 8 * 256, y = Math.floor((94 + tl) / 8) * 64; g.fillStyle = '#fff'; g.fillRect(x, y, 64, 64); logo(x + 32, y + 32, 28, tl); }
    const signUV = ents.map((p, i) => {
      const x = i % 8 * 256, y = Math.floor(i / 8) * 64, toei = isToei(p); g.fillStyle = '#fff'; g.fillRect(x, y, 256, 64); g.fillStyle = toei ? '#4fa83d' : '#009bbf'; g.fillRect(x, y + 57, 256, 7); logo(x + 30, y + 29, 23, toei);
      g.fillStyle = '#111'; g.textBaseline = 'middle'; let tx = x + 60; if (p.ref) { g.font = `900 30px ${FONT}`; g.fillText(p.ref, tx, y + 29, 62); tx += Math.min(62, g.measureText(p.ref).width) + 10; }
      g.font = `900 22px ${FONT}`; g.fillText(clean(p.n), tx, y + 22, x + 250 - tx); g.font = `700 12px ${FONT}`; g.fillStyle = '#555'; g.fillText(toei ? 'Toei Subway' : 'Tokyo Metro', tx, y + 45, x + 250 - tx);
      return uvOf(x + 2, y + 2, 252, 60);
    });
    const face = (acc, cx, cy, cz, nx, nz, w, h, uv) => { const tx = nz, tz = -nx, a = [cx - tx * w / 2, cy - h / 2, cz - tz * w / 2], b = [cx + tx * w / 2, cy - h / 2, cz + tz * w / 2]; acc.quad(a, b, [b[0], cy + h / 2, b[2]], [a[0], cy + h / 2, a[2]], [nx, 0, nz], WHT, uv); };
    const free = (pts, m) => pts.every(([x, z]) => !this.inBuilding(x, z) && !this.onRoad(x, z, m) && Math.abs(x) < BOUND.x && Math.abs(z) < BOUND.z);
    const GLS = C('#9fc3d6'), STL = C('#c9cdd2'), RF = C('#eceeef'), PIT = C('#26282c'), POLE = C('#5c6066');
    ents.forEach((p, i) => {
      const toei = isToei(p), OP = C(toei ? '#4fa83d' : '#009bbf');
      let nx = p.nx, nz = p.nz, placed = null;
      for (const [sgn, flip] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const n2 = [nx * flip, nz * flip], t = [-n2[1] * sgn, n2[0] * sgn], cx = p.x + n2[0] * 0.3 + t[0] * 2.7, cz = p.z + n2[1] * 0.3 + t[1] * 2.7, L = (a, b) => [cx + t[0] * a + n2[0] * b, cz + t[1] * a + n2[1] * b];
        if (free([L(-2.2, -1.2), L(2.2, -1.2), L(2.2, 1.2), L(-2.2, 1.2), L(0, 0)], -0.3)) { placed = { t, n2, L, cx, cz }; break; }
      }
      if (!placed) { const px = p.x + p.nx * 0.6, pz = p.z + p.nz * 0.6; st.box(px, pz, 0.14, 0.14, 0, 3.0, POLE); for (const [fx, fz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) face(sg, px + fx * 0.3, 3.25, pz + fz * 0.3, fx, fz, 0.6, 0.6, uvOf(94 % 8 * 256 + (toei ? 256 : 0), 11 * 64, 64, 64)); st.box(px, pz, 0.6, 0.6, 2.95, 3.0, POLE); return; }
      const { t, n2, L, cx, cz } = placed, rot = Math.atan2(t[1], t[0]);
      for (const sd of [-1, 1]) { const [wx, wz] = L(0, sd * 1.08); st.box(wx, wz, 4.3, 0.12, 0, 1.05, STL, rot); st.box(wx, wz, 4.3, 0.05, 1.05, 2.45, GLS, rot); for (const a of [-2.1, 0, 2.1]) { const [qx, qz] = L(a, sd * 1.08); st.box(qx, qz, 0.1, 0.1, 0, 2.5, STL, rot); } }
      { const [ex, ez] = L(2.12, 0); st.box(ex, ez, 0.12, 2.25, 0, 2.5, STL, rot); }
      st.box(cx, cz, 4.7, 2.6, 2.5, 2.62, RF, rot); st.box(cx, cz, 4.76, 2.66, 2.38, 2.5, OP, rot);
      const flat = (a0, a1, b0, b1, y, col) => { const P = [L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)]; st.quad([P[0][0], y, P[0][1]], [P[1][0], y, P[1][1]], [P[2][0], y, P[2][1]], [P[3][0], y, P[3][1]], [0, 1, 0], col); };
      flat(-2.05, 2.05, -1.0, 1.0, 0.035, PIT);
      for (let k = 0; k < 11; k++) flat(-1.95 + k * 0.36, -1.95 + k * 0.36 + 0.07, -0.95, 0.95, 0.045, C('#9a9da2').lerp(PIT, k / 11));
      for (const sd of [-1, 1]) flat(-2.05, 2.05, sd * 0.92 - 0.04, sd * 0.92 + 0.04, 0.05, C('#d9c34a'));
      const [fx, fz] = L(-2.37, 0), [bx, bz] = L(2.37, 0), [sx, sz] = L(0, 1.34), [s2x, s2z] = L(0, -1.34);
      face(sg, fx, 2.56, fz, -t[0], -t[1], 2.3, 0.56, signUV[i]); face(sg, bx, 2.56, bz, t[0], t[1], 2.3, 0.56, signUV[i]); face(sg, sx, 2.56, sz, n2[0], n2[1], 2.3, 0.56, signUV[i]); face(sg, s2x, 2.56, s2z, -n2[0], -n2[1], 2.3, 0.56, signUV[i]);
      const [px, pz] = L(-2.5, 1.45); st.box(px, pz, 0.13, 0.13, 0, 3.4, POLE); st.box(px, pz, 0.62, 0.62, 3.38, 3.42, POLE); const lu = uvOf((94 + (toei ? 1 : 0)) % 8 * 256, 11 * 64, 64, 64);
      for (const [ox, oz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) face(sg, px + ox * 0.31, 3.72, pz + oz * 0.31, ox, oz, 0.6, 0.6, lu);
      st.box(px, pz, 0.62, 0.62, 4.02, 4.06, POLE);
      this.addSolid([L(-2.2, -1.2), L(2.2, -1.2), L(2.2, 1.2), L(-2.2, 1.2)], 2.6);
    });
    // 车站站牌：双柱大牌 + 雨棚
    sts.forEach((p, j) => {
      const x0 = (j % 4) * 512, y0 = 768 + Math.floor(j / 4) * 128, jr = !/メトロ|地下鉄|都営/.test(p.n), col = jr ? '#008f3c' : '#009bbf', nm = clean(p.n);
      g.fillStyle = '#fff'; g.fillRect(x0, y0, 512, 128); g.fillStyle = col; g.fillRect(x0, y0, 512, 30); g.fillStyle = '#fff'; g.font = `900 20px ${FONT}`; g.textBaseline = 'middle'; g.fillText(jr ? 'JR  STATION' : 'METRO  STATION', x0 + 14, y0 + 16);
      g.fillStyle = '#111'; g.font = `900 52px ${FONT}`; g.textAlign = 'center'; g.fillText(nm + (jr ? '駅' : ''), x0 + 256, y0 + 72, 480); g.font = `700 20px ${FONT}`; g.fillStyle = '#444'; g.fillText((p.e || '').replace(/ Station$/i, '') + ' Station', x0 + 256, y0 + 111, 480); g.textAlign = 'left';
      let nx = p.nx, nz = p.nz, ox = p.x + nx * 2.2, oz = p.z + nz * 2.2; if (this.onRoad(ox, oz, 0.3) || this.inBuilding(ox, oz)) { ox = p.x; oz = p.z; if (this.onRoad(ox, oz, 0.3)) { const q = this.curbSpot(p.x, p.z); ox = q.x; oz = q.z; } }
      const tx = nz, tz = -nx, uv = uvOf(x0 + 2, y0 + 2, 508, 124);
      for (const sd of [-1, 1]) st.box(ox + tx * sd * 1.9, oz + tz * sd * 1.9, 0.2, 0.2, 0, 5.4, C('#3a3d42'));
      st.box(ox, oz, 4.1, 0.24, 4.1, 5.3, C('#3a3d42'), Math.atan2(tz, tx)); face(sg, ox + nx * 0.13, 4.7, oz + nz * 0.13, nx, nz, 3.9, 0.95, uv); face(sg, ox - nx * 0.13, 4.7, oz - nz * 0.13, -nx, -nz, 3.9, 0.95, uv);
      st.box(ox, oz, 4.4, 0.36, 5.3, 5.42, C(col), Math.atan2(tz, tx));
    });
    this.stTex = new THREE.CanvasTexture(cv); this.stTex.colorSpace = THREE.SRGBColorSpace; this.stTex.anisotropy = 4;
    this.add(st.build(), this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { cast: true });
    this.stSignMat = this.mat(new THREE.MeshLambertMaterial({ map: this.stTex, emissiveMap: this.stTex, emissive: 0xffffff, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
    this.add(sg.build(), this.stSignMat, { cast: false });
  }
  addPoi(x, z, k, n) { this._push(x, z, k, n); }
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
    this.t = (this.t || 0) + dt; this.petals(dt, pos); for (const f of this.anims) f(dt, this.t);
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
      t.cars.forEach((c, i) => { const ok = this.railPoint(t.ch, t.s - i * 20 * t.dir, v); c.visible = ok; if (ok) { c.position.copy(v); c.rotation.y = v.yaw; c.rotation.x = v.pitch; } });
    }
  }
  // 樱花飘落（四月）
  petals(dt, pos) {
    if (!this.pt) {
      const N = /asakusa|ueno/.test(this.id) ? 420 : 220, a = new Float32Array(N * 3), r = this.rand;
      for (let i = 0; i < N; i++) { a[i * 3] = pos.x + (r() - 0.5) * 70; a[i * 3 + 1] = r() * 16; a[i * 3 + 2] = pos.z + (r() - 0.5) * 70; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const m = this.mat(new THREE.PointsMaterial({ color: 0xffc4dc, size: 0.16, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
      this.pt = new THREE.Points(g, m); this.pt.frustumCulled = false; this.group.add(this.pt); this.ptN = N;
    }
    const a = this.pt.geometry.attributes.position.array, t = this.t;
    for (let i = 0; i < this.ptN; i++) {
      const j = i * 3; a[j] += (Math.sin(t * 0.9 + i) * 0.6 + 0.5) * dt; a[j + 1] -= (0.55 + (i % 7) * 0.06) * dt; a[j + 2] += Math.cos(t * 0.7 + i * 1.3) * 0.5 * dt;
      if (a[j + 1] < 0 || Math.abs(a[j] - pos.x) > 36 || Math.abs(a[j + 2] - pos.z) > 36) { a[j] = pos.x + (Math.random() - 0.5) * 70; a[j + 1] = 8 + Math.random() * 9; a[j + 2] = pos.z + (Math.random() - 0.5) * 70; }
    }
    this.pt.geometry.attributes.position.needsUpdate = true;
  }
  setNight(k) {
    setLandmarkNight(this, k);
    for (const m of this.wallMats) m.emissiveIntensity = k * 0.95; this.shopMat.emissiveIntensity = 0.15 + k * 0.95; this.signMat.emissiveIntensity = 0.12 + k * 0.9; if (this.stSignMat) this.stSignMat.emissiveIntensity = 0.35 + k * 0.6; this.trainWin.emissiveIntensity = k;
    const g = Math.max(0, (k - 0.25) / 0.75); this.bulbMat.color.setHex(g > 0.1 ? 0xfff0c0 : 0x777766); this.haloMat.opacity = g * 0.9; this.poolMat.opacity = g * 0.3; this.halos.visible = this.pools.visible = g > 0.01;
  }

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
    g.fillStyle = '#5a0f16'; g.strokeStyle = '#a3212c'; g.lineWidth = 0.7; for (const b of d.b) { if (b.fill) continue; path(b.p, 1); g.fill(); g.stroke(); }
    const rl = (d.rail || []).filter(r => !r.sub);
    g.strokeStyle = '#0b0b0d'; g.lineWidth = 5.5; for (const r of rl) { path(r.p); g.stroke(); }
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 3; for (const r of rl) { path(r.p); g.stroke(); }
    g.strokeStyle = '#0b0b0d'; g.lineWidth = 3; g.lineCap = 'butt'; g.setLineDash([7, 7]); for (const r of rl) { path(r.p); g.stroke(); } g.setLineDash([]); g.lineCap = 'round';
    this.mapCanvas = c; this.mapScale = sc;
  }
  dispose() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
    for (const m of this.mats) m.dispose(); if (this.stTex) this.stTex.dispose();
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
