// 地标建筑与远景（按真实位置放置的程序化模型）
import * as THREE from 'three';

const R2 = Math.SQRT2;
class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.nm = new THREE.Matrix3(); }
  add(geo, col, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); this.m.compose(new THREE.Vector3(...p), this.q.setFromEuler(this.e.set(...r)), new THREE.Vector3(...s)); g.applyMatrix4(this.m);
    const c = new THREE.Color(col); this.P.push(...g.attributes.position.array); this.N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) this.C.push(c.r, c.g, c.b); return this;
  }
  box(x, y, z, w, h, d, col, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, [x, y + h / 2, z], [0, ry, 0]); }
  cyl(x, y, z, rt, rb, h, col, seg = 12) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, [x, y + h / 2, z]); }
  // 方形台锥（屋顶），半宽 (tx,tz)->(bx,bz)
  roof(x, y, z, bx, bz, tx, tz, h, col) { const g = new THREE.CylinderGeometry(R2 * 0.5, R2 * 0.5, h, 4, 1).rotateY(Math.PI / 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setX(i, p.getX(i) * 2 * (top ? tx : bx)); p.setZ(i, p.getZ(i) * 2 * (top ? tz : bz)); } g.computeVertexNormals(); return this.add(g, col, [x, y + h / 2, z]); }
  build(haze) {
    const g = new THREE.BufferGeometry(); let C = this.C;
    if (haze) { const h = new THREE.Color(haze[0]); C = C.map((v, i) => v + ([h.r, h.g, h.b][i % 3] - v) * haze[1]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
  }
}
const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const JP = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Sans CJK JP","Noto Sans CJK SC",serif', JPS = '"Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
function lanternTex(label, bg = '#c8201a') {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 14) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y, w, 2); }
    g.fillStyle = '#111'; g.font = `900 ${Math.min(150, 360 / label.length)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const x of [w * 0.25, w * 0.75]) [...label].forEach((ch, i) => g.fillText(ch, x, h / 2 + (i - (label.length - 1) / 2) * Math.min(150, 360 / label.length) * 0.55, 200));
  });
}
function signTex(lines, bg, fg, w = 1024, h = 192, font = JPS) {
  return canvasTex(w, h, g => {
    if (Array.isArray(bg)) { const gr = g.createLinearGradient(0, 0, w, 0); bg.forEach((c, i) => gr.addColorStop(i / (bg.length - 1), c)); g.fillStyle = gr; } else g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([t, s, y]) => { g.font = `900 ${s}px ${font}`; g.fillText(t, w / 2, y * h, w - 50); });
  });
}

// ---------- 模型 ----------
function pagoda(W, H) {
  const k = new Kit(), red = 0xc0321f, wall = 0xf0e6cf, rf = 0x3d4a47, gold = 0xc9a227;
  k.box(0, 0, 0, W * 1.05, 1.4, W * 1.05, 0x9b958a); let y = 1.4; const bh = H * 0.072, rh = H * 0.035;
  for (let i = 0; i < 5; i++) {
    const w = W * (0.62 - i * 0.055); k.box(0, y, 0, w, bh, w, wall); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * w / 2, y, sz * w / 2, 0.5, bh, 0.5, red);
    k.box(0, y, w / 2 + 0.01, w * 0.3, bh * 0.75, 0.1, red); k.box(0, y, -w / 2 - 0.01, w * 0.3, bh * 0.75, 0.1, red);
    y += bh; const rw = W * (0.98 - i * 0.07) / 2; k.roof(0, y, 0, rw, rw, w * 0.42, w * 0.42, rh, rf); k.box(0, y - 0.4, 0, w * 1.05, 0.4, w * 1.05, red); y += rh;
  }
  k.cyl(0, y, 0, 0.5, 0.5, H * 0.3, gold, 8); for (let i = 0; i < 9; i++) k.cyl(0, y + 2 + i * H * 0.022, 0, 1.3 - i * 0.05, 1.3 - i * 0.05, 0.35, gold, 10);
  k.add(new THREE.SphereGeometry(1, 10, 8), gold, [0, y + H * 0.3, 0]); return k;
}
function gate(w, d, h, two) {
  const k = new Kit(), red = 0xc0321f, rf = 0x34383a, wall = 0xe8dcc6;
  k.box(0, 0, 0, w * 1.02, 0.5, d * 1.02, 0x8f8a80);
  const ph = two ? h * 0.42 : h * 0.62;
  for (const x of [-w * 0.46, -w / 6, w / 6, w * 0.46]) for (const z of [-d * 0.36, d * 0.36]) k.cyl(x, 0.5, z, 0.42, 0.48, ph, red, 10);
  for (const s of [-1, 1]) { k.box(s * w * 0.31, 0.5, 0, w * 0.27, ph * 0.86, d * 0.3, red); k.box(s * w * 0.31, ph * 0.3, d * 0.155, w * 0.24, ph * 0.5, 0.15, 0x2a1a14); k.box(s * w * 0.31, ph * 0.3, -d * 0.155, w * 0.24, ph * 0.5, 0.15, 0x2a1a14); }
  k.box(0, ph, 0, w * 0.98, 0.8, d * 0.8, red);
  let y = ph + 0.8;
  if (two) { k.roof(0, y, 0, w * 0.6, d * 0.62, w * 0.5, d * 0.4, 1.4, rf); y += 1.4; k.box(0, y, 0, w * 0.86, h * 0.2, d * 0.66, wall); for (const x of [-0.42, -0.14, 0.14, 0.42]) k.box(x * w, y, d * 0.335, 0.4, h * 0.2, 0.3, red); y += h * 0.2; }
  k.roof(0, y, 0, w * 0.64, d * 0.75, w * 0.42, d * 0.08, h - y - 0.6, rf); k.box(0, h - 0.8, 0, w * 0.86, 0.9, 0.8, rf);
  for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.5, 1.6, 6), 0xc9a227, [s * w * 0.43, h - 0.2, 0]);
  return { k, lanternY: ph * (two ? 0.55 : 0.5) };
}
function hall(w, d, h) {
  const k = new Kit(), red = 0xc0321f, wall = 0xefe6d2, rf = 0x2f3a38, gold = 0xc9a227;
  k.box(0, 0, 0, w, 2.2, d, 0x9b958a); k.box(0, 0, d / 2 + 2, w * 0.4, 1.2, 4, 0x8f8a80); k.box(0, 1.1, d / 2 + 0.6, w * 0.4, 1.1, 1.4, 0x8f8a80);
  const bw = w * 0.78, bd = d * 0.74, bh = h * 0.33; k.box(0, 2.2, 0, bw, bh, bd, wall);
  for (let i = 0; i <= 8; i++) { const x = -bw / 2 + bw * i / 8; k.cyl(x, 2.2, bd / 2 + 1.5, 0.55, 0.6, bh, red, 10); k.cyl(x, 2.2, -bd / 2, 0.5, 0.5, bh, red, 8); }
  k.box(0, 2.2, bd / 2 + 0.05, bw * 0.6, bh * 0.85, 0.2, red); k.box(0, 2.2 + bh, bd * 0.05, bw * 1.05, 1.2, bd + 3.5, red);
  const y = 3.4 + bh; k.roof(0, y, 0.8, w * 0.62, d * 0.64, w * 0.33, d * 0.06, h - y - 1, rf); k.box(0, h - 1.2, 0.8, w * 0.68, 1.2, 1, rf);
  k.add(new THREE.ConeGeometry(2.4, 4.5, 3).rotateX(Math.PI / 2), gold, [0, y + (h - y) * 0.45, d * 0.55], [0, 0, 0], [1, 1, 0.3]);
  return k;
}
function torii(span, H) {
  const k = new Kit(), wood = 0x6e5236;
  for (const s of [-1, 1]) { k.cyl(s * span / 2, 0, 0, 0.65, 0.78, H, wood, 14); k.cyl(s * span / 2, 0, 0, 1.0, 1.0, 1.0, 0x3a2c20, 14); }
  k.box(0, H * 0.76, 0, span * 1.18, 1.1, 0.9, wood); k.box(0, H * 0.76 + 1.1, 0, 0.9, H * 0.24 - 1.1 + 0.05, 0.6, wood);
  for (const s of [-1, 1]) { k.add(new THREE.BoxGeometry(span * 0.72, 1.2, 1.5), wood, [s * span * 0.34, H + 0.6, 0], [0, 0, s * 0.045]); k.add(new THREE.BoxGeometry(span * 0.72, 0.6, 1.7), 0x2a2018, [s * span * 0.34, H + 1.4, 0], [0, 0, s * 0.06]); }
  return k;
}
function godzilla() {
  const k = new Kit(), sk = 0x3b4840, dk = 0x27302b, wt = 0xf2efe6;
  k.add(new THREE.SphereGeometry(2.6, 14, 10), sk, [0, 0, 0], [0, 0, 0], [1, 0.95, 1.25]);
  k.add(new THREE.SphereGeometry(1.8, 12, 8), sk, [0, -0.2, 2.8], [0.1, 0, 0], [1, 0.62, 1.4]);
  k.add(new THREE.BoxGeometry(2.6, 0.8, 3.2), dk, [0, -1.7, 2.3], [0.42, 0, 0]);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2; k.add(new THREE.ConeGeometry(0.17, 0.5, 4), wt, [Math.sin(a) * 1.25, -1.0, 2.6 + Math.cos(a) * 1.25], [Math.PI, 0, 0]); }
  for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2; k.add(new THREE.ConeGeometry(0.15, 0.45, 4), wt, [Math.sin(a) * 1.0, -1.65, 2.9 + Math.cos(a) * 1.0]); }
  for (const s of [-1, 1]) { k.add(new THREE.BoxGeometry(1.2, 0.35, 0.8), dk, [s * 1.35, 0.95, 2.2], [0, s * 0.3, -s * 0.3]); }
  k.add(new THREE.CylinderGeometry(2.3, 3.2, 7, 12).rotateX(Math.PI / 2), sk, [0, -1.4, -3.6], [0.35, 0, 0]);
  for (let i = 0; i < 4; i++) k.add(new THREE.ConeGeometry(1.1 - i * 0.12, 2.6 - i * 0.3, 3), 0xb9c2b8, [0, 1.6 - i * 0.5, -2.2 - i * 1.6], [-0.5, 0, 0], [0.35, 1, 1]);
  return k;
}
function wakoClock() {
  const k = new Kit(), st = 0xd8cdb4;
  k.cyl(0, 0, 0, 5.4, 5.6, 2, st, 24); k.cyl(0, 2, 0, 4.8, 4.8, 6.5, st, 24); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.cyl(Math.cos(a) * 4.9, 2, Math.sin(a) * 4.9, 0.3, 0.3, 6.5, 0xeae2cf, 8); }
  k.cyl(0, 8.5, 0, 5.1, 5.1, 0.8, st, 24); k.add(new THREE.SphereGeometry(4.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x5d7f70, [0, 9.3, 0], [0, 0, 0], [1, 0.75, 1]);
  k.cyl(0, 12.4, 0, 0.6, 0.9, 1.6, 0x5d7f70, 10); k.cyl(0, 14, 0, 0.12, 0.35, 4, 0xc9a227, 6); return k;
}
function kabukiza(w, d) {
  const k = new Kit(), wh = 0xefeae0, rf = 0x2b2c30, red = 0xb22a20;
  k.box(0, 0, 0, w, 11, d, wh); k.box(0, 0, d / 2 - 0.1, w * 0.96, 3.6, 0.4, 0x1d1d20);
  k.roof(0, 11, 0, w * 0.54, d * 0.54, w * 0.4, d * 0.32, 5, rf); k.box(0, 16, 0, w * 0.84, 4.5, d * 0.66, wh); k.roof(0, 20.5, 0, w * 0.46, d * 0.38, w * 0.2, d * 0.06, 5.5, rf);
  k.add(new THREE.CylinderGeometry(w * 0.13, w * 0.13, 4, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), rf, [0, 11, d / 2 + 0.6], [0, 0, 0], [1, 0.6, 1]);
  k.box(0, 8.5, d / 2 + 0.6, w * 0.7, 0.5, 1.2, red); for (let i = 0; i < 14; i++) k.box(-w * 0.35 + w * 0.7 * i / 13, 8.5, d / 2 + 1.1, 0.12, 1, 0.12, red);
  return k;
}
function arch(span, H, tex) {
  const k = new Kit(); for (const s of [-1, 1]) { k.box(s * span / 2, 0, 0, 0.55, H + 2.6, 0.55, 0x2b2b30); k.box(s * span / 2, 0, 0, 0.9, 0.6, 0.9, 0x55555a); }
  k.box(0, H + 2.5, 0, span + 0.8, 0.3, 0.7, 0x2b2b30); k.box(0, H - 0.25, 0, span + 0.8, 0.3, 0.7, 0x2b2b30); return k;
}
function tower109(r, h) { const k = new Kit(); k.cyl(0, 0, 0, r, r, h, 0xc8ccd2, 32); for (let y = 6; y < h - 6; y += 3.6) k.cyl(0, y, 0, r + 0.08, r + 0.08, 0.35, 0x7f878f, 32); k.cyl(0, h, 0, r * 0.9, r * 0.95, 1.2, 0x5a6068, 32); k.cyl(0, h + 1.2, 0, 0.35, 0.35, 8, 0x9aa0a6, 6); return k; }
function flame() { const k = new Kit(); k.add(new THREE.SphereGeometry(4.5, 18, 12), 0xe8b53a, [0, 0, 0], [0, 0, 0], [1.25, 1, 1]); k.add(new THREE.ConeGeometry(4.2, 26, 16).rotateZ(-Math.PI / 2), 0xe8b53a, [14, 1.5, 0], [0, 0, 0.12], [1, 0.75, 0.65]); return k; }
// 远景塔（按 1 单位 = 1 米建模，放置时整体缩放）
function skytree() { const k = new Kit(), c = 0xdbe3ec; k.cyl(0, 0, 0, 9, 36, 350, c, 9); k.cyl(0, 340, 0, 19, 17, 16, 0xb9c4cf, 24); k.cyl(0, 356, 0, 9, 9, 84, c, 12); k.cyl(0, 440, 0, 13, 12, 10, 0xb9c4cf, 20); k.cyl(0, 450, 0, 5, 8, 120, c, 10); k.cyl(0, 570, 0, 1.4, 4, 64, 0xe8edf2, 6); return k; }
function tokyoTower() { const k = new Kit(); const band = (y0, y1, w0, w1, col) => k.roof(0, y0, 0, w0, w0, w1, w1, y1 - y0, col); const ys = [0, 40, 80, 120, 150, 190, 225, 250]; for (let i = 0; i < ys.length - 1; i++) { const f = y => 40 - (40 - 6) * Math.pow(y / 250, 0.6); band(ys[i], ys[i + 1], f(ys[i]), f(ys[i + 1]), i % 2 ? 0xf6f2ea : 0xef5a24); } k.box(0, 145, 0, 30, 10, 30, 0xf6f2ea); k.box(0, 245, 0, 13, 6, 13, 0xef5a24); for (let i = 0; i < 6; i++) k.cyl(0, 251 + i * 14, 0, 2.2 - i * 0.28, 2.4 - i * 0.28, 14, i % 2 ? 0xf6f2ea : 0xef5a24, 8); return k; }
function tocho() { const k = new Kit(), c = 0xb3b6b9, d = 0x8f9396; k.box(0, 0, 0, 110, 60, 46, d); for (const s of [-1, 1]) { k.box(s * 24, 0, 0, 34, 200, 34, c); k.box(s * 24, 200, 0, 26, 43, 26, c); k.box(s * 24, 0, 17.2, 4, 220, 1, d); } k.box(0, 0, 0, 16, 160, 30, d); return k; }
function docomo() { const k = new Kit(), c = 0xc4c7cc; k.box(0, 0, 0, 36, 160, 30, c); k.box(0, 160, 0, 28, 30, 24, c); k.box(0, 190, 0, 18, 22, 16, c); k.add(new THREE.ConeGeometry(4, 60, 4).rotateY(Math.PI / 4), 0xd8dade, [0, 242, 0]); return k; }

// ---------- 放置 ----------
const MZ = 110940;
const xzOf = (ll0, lat, lon) => [(lon - ll0[1]) * 111320 * Math.cos(ll0[0] * Math.PI / 180), -(lat - ll0[0]) * MZ];
function centroid(p) { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }
function frame(polys, toward) {
  const pts = polys.flat(), big = polys.reduce((a, b) => b.length > a.length ? b : a); let L = 0, ang = 0;
  for (let i = 0; i < big.length; i++) { const a = big[i], b = big[(i + 1) % big.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of pts) { const u = x * ux + z * uz, v = x * vx + z * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, cx = cu * ux + cv * vx, cz = cu * uz + cv * vz, tx = toward ? toward[0] - cx : 0, tz = toward ? toward[1] - cz : 1;
  const C = [[ux, uz, v1 - v0, u1 - u0], [-ux, -uz, v1 - v0, u1 - u0], [vx, vz, u1 - u0, v1 - v0], [-vx, -vz, u1 - u0, v1 - v0]].sort((a, b) => (b[0] * tx + b[1] * tz) - (a[0] * tx + a[1] * tz))[0];
  return { cx, cz, rot: Math.atan2(C[0], C[1]), w: C[2], d: C[3], fx: C[0], fz: C[1] };
}
const local = (f, lx, lz) => [f.cx + lx * Math.cos(f.rot) + lz * Math.sin(f.rot), f.cz - lx * Math.sin(f.rot) + lz * Math.cos(f.rot)];
const rect = (f, x0, x1, z0, z1) => [local(f, x0, z0), local(f, x1, z0), local(f, x1, z1), local(f, x0, z1)];
function nearestRoad(d, x, z, filter) {
  let best = null, bd = 1e9;
  for (const r of d.r) { if (r.br || (filter && !filter(r))) continue; for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], ll = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / ll; t = Math.max(0, Math.min(1, t)); const px = a[0] + dx * t, pz = a[1] + dz * t, dd = Math.hypot(px - x, pz - z); if (dd < bd) { bd = dd; const l = Math.sqrt(ll); best = { x: px, z: pz, tx: dx / l, tz: dz / l, r }; } } }
  return best;
}
const named = (d, re) => d.b.filter(b => re.test(b.n || '') || re.test(b.e || ''));

const DEF = {
  shibuya: { hub: [0, 10], screens: 6, sky: true, items: [{ t: '109', re: /^Shibuya 109$/, toward: [-115, 0] }] },
  shinjuku: { hub: [-110, -60], screens: 5, items: [{ t: 'godzilla', re: /新宿東宝ビル/, toward: [-75, -270] }, { t: 'arch', road: /歌舞伎町一番街通り/, end: [-137, -138], label: 'kabukicho' }] },
  akihabara: { hub: [5, 140], screens: 5, boards: /中央通り/, items: [] },
  asakusa: { items: [{ t: 'pagoda', re: /^五重塔$/ }, { t: 'gate', re: /^宝蔵門$/, label: '小舟町', two: true, road: /仲見世通り/ }, { t: 'gate', re: /^雷門$/, label: '雷門', road: /仲見世通り/ }, { t: 'hall', re: /^本殿$/, toward: [14, -150] }, { t: 'flame', re: /アサヒビール本社/ }] },
  ueno: { items: [{ t: 'arch', road: /アメ横通り/, end: [57, 57], label: 'ameyoko' }, { t: 'statue', at: [-28, 92], n: '西郷隆盛像' }, { t: 'panda', at: [-88, -405], n: '熊猫像' }] },
  harajuku: { trees: /^表参道$/, items: [{ t: 'torii', at: [-330, 45], n: '明治神宮 大鳥居' }, { t: 'arch', road: /竹下通り/, end: [-179, -178], label: 'takeshita' }] },
  ginza: { hub: [10, 25], screens: 3, trees: /^中央通り$/, items: [{ t: 'wako', re: /^Seiko House Ginza$/, toward: [16, 24] }, { t: 'kabukiza', re: /^歌舞伎座$|^歌舞伎座タワー$/, toward: [190, 150] }] },
};
const FAR = [['skytree', 35.7101, 139.8107, skytree, 634], ['tokyotower', 35.6586, 139.7454, tokyoTower, 333], ['tocho', 35.6896, 139.6917, tocho, 243], ['docomo', 35.6838, 139.7024, docomo, 272]];

// 构建前：隐藏被替换的建筑、追加 POI 与新建筑轮廓
export function prepLandmarks(id, d) {
  const def = DEF[id] || { items: [] }, out = [];
  for (const it of def.items) {
    const o = { ...it };
    if (it.re) { const bs = named(d, it.re); if (!bs.length) continue; o.f = frame(bs.map(b => b.p), it.toward || [0, 0]); o.h = Math.max(...bs.map(b => b.h)); o.bs = bs; }
    if (it.t === 'arch') { const r = d.r.find(r => it.road.test(r.n || '')); if (!r) continue; let p = r.p, e = it.end; if (Math.hypot(p.at(-1)[0] - e[0], p.at(-1)[1] - e[1]) < Math.hypot(p[0][0] - e[0], p[0][1] - e[1])) p = p.slice().reverse(); const dx = p[1][0] - p[0][0], dz = p[1][1] - p[0][1], l = Math.hypot(dx, dz); o.f = { cx: p[0][0] + dx / l * 4, cz: p[0][1] + dz / l * 4, rot: Math.atan2(dx, dz) }; o.span = (r.t === 'pedestrian' ? 7 : 9) + 1.5; }
    if (it.t === 'torii') { const n = nearestRoad(d, it.at[0], it.at[1], r => !/steps/.test(r.t)); if (!n) continue; o.f = { cx: n.x, cz: n.z, rot: Math.atan2(n.tx, n.tz) }; d.poi.push({ x: n.x + n.tz * 4, z: n.z - n.tx * 4, k: 'attraction', n: it.n }); }
    if (it.t === 'statue' || it.t === 'panda') { o.f = { cx: it.at[0], cz: it.at[1], rot: 0 }; d.poi.push({ x: it.at[0] + 2.5, z: it.at[1] + 2.5, k: 'artwork', n: it.n }); }
    if (o.bs && /pagoda|gate|hall|kabukiza/.test(it.t)) for (const b of o.bs) { b.hide = true; if (it.t === 'gate') b.nocol = true; }
    if (it.t === 'hall') d.poi.push({ x: o.f.cx + o.f.fx * (o.f.d / 2 + 4), z: o.f.cz + o.f.fz * (o.f.d / 2 + 4), k: 'place_of_worship', n: '浅草寺 本堂' });
    if (it.t === 'gate' && it.road) { const n = nearestRoad(d, o.f.cx, o.f.cz, r => it.road.test(r.n || '')); if (n) { o.f.rot = Math.atan2(n.tx, n.tz); const w = o.f.w, dd = o.f.d; o.f.w = Math.max(w, dd); o.f.d = Math.min(w, dd); } }
    if (it.t === 'kabukiza') { const f = o.f, back = rect(f, -f.w * 0.3, f.w * 0.22, -f.d / 2, -f.d / 2 + f.d * 0.42); d.b.push({ p: back, h: 145, n: '歌舞伎座タワー', tall: true }); f.d *= 0.56; f.cx += f.fx * f.d * 0.38; f.cz += f.fz * f.d * 0.38; }
    out.push(o);
  }
  return { def, items: out };
}

// 构建后：放置模型、碰撞、动态大屏
export function buildLandmarks(w, prep, ll) {
  const grp = new THREE.Group(), mat = w.mat(new THREE.MeshLambertMaterial({ vertexColors: true })), lit = [];
  const put = (kit, f, y = 0, cast = true) => { const m = new THREE.Mesh(kit.build(), mat); m.position.set(f.cx, y, f.cz); m.rotation.y = f.rot; m.castShadow = cast; m.receiveShadow = true; grp.add(m); return m; };
  const solid = (f, x0, x1, z0, z1, h = 20) => w.addSolid(rect(f, x0, x1, z0, z1), h);
  const emis = (tex, extra = {}) => { const m = w.mat(new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.2, ...extra })); lit.push(m); return m; };
  for (const o of prep.items) {
    const f = o.f;
    if (o.t === 'pagoda') { const s = Math.min(f.w, f.d); put(pagoda(s, o.h), f); solid(f, -s * 0.5, s * 0.5, -s * 0.5, s * 0.5, o.h); }
    else if (o.t === 'gate') {
      const { k, lanternY } = gate(f.w, f.d, Math.max(10, o.h), o.two); const g = put(k, f);
      const lr = Math.min(f.d * 0.22, 2.1), lh = lr * 2.3, ln = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, lh, 28, 4), emis(lanternTex(o.label), { emissiveIntensity: 0.15 }));
      const pos = ln.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / (lh / 2), s = 1 - 0.16 * y * y; pos.setX(i, pos.getX(i) * s); pos.setZ(i, pos.getZ(i) * s); } ln.geometry.computeVertexNormals();
      ln.position.set(0, lanternY + 0.6, 0); ln.castShadow = true; g.add(ln); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(lr * 0.8, lr * 0.8, 0.35, 20), mat); c.position.set(0, lanternY + 0.6 + s * lh / 2, 0); g.add(c); }
      solid(f, -f.w / 2, -f.w / 6, -f.d / 2, f.d / 2, o.h); solid(f, f.w / 6, f.w / 2, -f.d / 2, f.d / 2, o.h);
    }
    else if (o.t === 'hall') { put(hall(f.w, f.d, Math.max(26, o.h)), f); solid(f, -f.w / 2, f.w / 2, -f.d / 2, f.d / 2 + 2, o.h); }
    else if (o.t === 'torii') { const span = 11, g = put(torii(span, 12), f); for (const s of [-1, 1]) solid(f, s * span / 2 - 0.8, s * span / 2 + 0.8, -0.8, 0.8, 12); }
    else if (o.t === 'arch') {
      const H = 5.2, g = put(arch(o.span, H), f); for (const s of [-1, 1]) solid(f, s * o.span / 2 - 0.4, s * o.span / 2 + 0.4, -0.4, 0.4, 8);
      const T = { kabukicho: () => signTex([['歌舞伎町一番街', 120, 0.55]], '#c0141c', '#fff'), ameyoko: () => signTex([['アメ横', 120, 0.45], ['AMEYOKO · アメヤ横丁', 40, 0.82]], '#f7f7f2', '#1b3e9a'), takeshita: () => signTex([['竹下通り', 120, 0.48], ['TAKESHITA STREET', 40, 0.84]], ['#ff6fb5', '#b36bff', '#45c8ff'], '#fff') }[o.label]();
      const sm = emis(T, { emissiveIntensity: 0.35, side: THREE.DoubleSide }), sp = new THREE.Mesh(new THREE.BoxGeometry(o.span + 0.6, 2.4, 0.5), [mat, mat, mat, mat, sm, sm]); sp.position.set(0, H + 1.25, 0); g.add(sp);
      if (o.label === 'takeshita') for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), w.mat(new THREE.MeshLambertMaterial({ color: [0xff5fa8, 0xffd84a, 0x45c8ff, 0xb36bff][i % 4] }))); b.position.set(-o.span / 2 + o.span * i / 8, H + 2.95 + Math.sin(i * 1.7) * 0.2, 0); g.add(b); }
    }
    else if (o.t === 'godzilla') {
      const b = o.bs.reduce((a, c) => c.h > a.h ? c : a); let v = b.p[0], bd = 1e9; for (const q of b.p) { const dd = Math.hypot(q[0] - o.toward[0], q[1] - o.toward[1]); if (dd < bd) { bd = dd; v = q; } }
      const [cx, cz] = centroid(b.p), dx = v[0] - cx, dz = v[1] - cz, l = Math.hypot(dx, dz); const m = put(godzilla(), { cx: v[0] - dx / l * 3, cz: v[1] - dz / l * 3, rot: Math.atan2(dx, dz) }, b.h + 3.2); m.scale.setScalar(1.6);
      const eyes = new THREE.MeshBasicMaterial({ color: 0xffe14a }); w.mats.push(eyes); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), eyes); e.position.set(s * 1.25, 0.55, 2.55); m.add(e); }
    }
    else if (o.t === '109') {
      const b = o.bs[0]; let v = b.p[0], bd = 1e9; for (const q of b.p) { const dd = Math.hypot(q[0] - o.toward[0], q[1] - o.toward[1]); if (dd < bd) { bd = dd; v = q; } }
      const [cx, cz] = centroid(b.p), dx = cx - v[0], dz = cz - v[1], l = Math.hypot(dx, dz), r = 7.5, x = v[0] + dx / l * 6.5, z = v[1] + dz / l * 6.5, h = b.h + 8;
      const g = put(tower109(r, h), { cx: x, cz: z, rot: Math.atan2(-dx, -dz) + Math.PI / 2 }); w.addSolid(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * 6.283) * r, z + Math.sin(i / 12 * 6.283) * r]), h);
      const t = canvasTex(2048, 160, (g2, W, H) => { g2.fillStyle = '#f4f4f4'; g2.fillRect(0, 0, W, H); g2.fillStyle = '#e60012'; g2.font = `900 120px ${JPS}`; g2.textBaseline = 'middle'; for (const x of [80, 1104]) g2.fillText('SHIBUYA109', x, H / 2 + 4); });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.15, r + 0.15, 4.2, 40, 1, true), emis(t, { emissiveIntensity: 0.4 })); band.position.y = h - 3; g.add(band);
    }
    else if (o.t === 'wako') {
      const b = o.bs.reduce((a, c) => c.h > a.h ? c : a); let v = b.p[0], bd = 1e9; for (const q of b.p) { const dd = Math.hypot(q[0] - o.toward[0], q[1] - o.toward[1]); if (dd < bd) { bd = dd; v = q; } }
      const [cx, cz] = centroid(b.p), dx = cx - v[0], dz = cz - v[1], l = Math.hypot(dx, dz), x = v[0] + dx / l * 6, z = v[1] + dz / l * 6, g = put(wakoClock(), { cx: x, cz: z, rot: Math.atan2(-dx, -dz) }, b.h);
      const t = canvasTex(1024, 128, (c, W, H) => { c.fillStyle = '#d8cdb4'; c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { const X = 128 + i * 256; c.fillStyle = '#fbf8ef'; c.beginPath(); c.arc(X, 64, 56, 0, 7); c.fill(); c.strokeStyle = '#2b2b2b'; c.lineWidth = 5; c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.fillStyle = '#2b2b2b'; c.fillRect(X + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); } c.lineWidth = 6; c.beginPath(); c.moveTo(X, 64); c.lineTo(X, 22); c.moveTo(X, 64); c.lineTo(X + 26, 70); c.stroke(); } });
      const cb = new THREE.Mesh(new THREE.CylinderGeometry(4.95, 4.95, 2.6, 32, 1, true), emis(t, { emissiveIntensity: 0.25 })); cb.position.y = 6.2; g.add(cb);
    }
    else if (o.t === 'kabukiza') {
      put(kabukiza(f.w, f.d), f); solid(f, -f.w / 2, f.w / 2, -f.d / 2, f.d / 2 + 1, 20);
      const lm = emis(canvasTex(64, 128, c => { c.fillStyle = '#c8201a'; c.fillRect(0, 0, 64, 128); c.fillStyle = '#111'; c.fillRect(0, 0, 64, 14); c.fillRect(0, 114, 64, 14); }), { emissiveIntensity: 0.3 });
      for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12), lm); const [x, z] = local(f, -f.w * 0.42 + f.w * 0.84 * i / 9, f.d / 2 + 0.7); m.position.set(x, 7.6, z); grp.add(m); }
      const bn = ['#7a1f8a', '#0f5d3a', '#b22a20', '#1b3e9a', '#d4a017'].map(c => w.mat(new THREE.MeshLambertMaterial({ color: c })));
      for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.1), bn[i % 5]); const [x, z] = local(f, -f.w * 0.46 + f.w * 0.92 * i / 11, f.d / 2 + 0.5); m.position.set(x, 4.2, z); m.rotation.y = f.rot; grp.add(m); }
    }
    else if (o.t === 'flame') {
      const hq = o.bs[0], [hx, hz] = centroid(hq.p); let best = null, bd = 1e9; for (const b of w.d.b) { if (b === hq || b.hide || b.fill) continue; const [x, z] = centroid(b.p), dd = Math.hypot(x - hx - 55, z - hz); if (dd < bd && b.h < 45) { bd = dd; best = b; } }
      if (best) { const [x, z] = centroid(best.p), m = put(flame(), { cx: x, cz: z, rot: 0.6 }, best.h + 4); }
    }
    else if (o.t === 'statue') { const k = new Kit(), br = 0x4a4136; k.box(0, 0, 0, 3.4, 2.6, 2.4, 0x9b958a); k.cyl(0, 2.6, 0, 0.45, 0.5, 2.0, br, 10); k.add(new THREE.SphereGeometry(0.55, 12, 10), br, [0, 4.9, 0]); k.add(new THREE.CapsuleGeometry(0.75, 1.2, 4, 10), br, [0, 4.0, 0]); k.add(new THREE.CapsuleGeometry(0.3, 0.6, 3, 8), br, [0.9, 2.9, 0.4], [0, 0, 1.4]); k.add(new THREE.SphereGeometry(0.22, 8, 6), br, [1.35, 3.25, 0.65]); put(k, f); solid(f, -1.7, 1.7, -1.2, 1.2, 5); }
    else if (o.t === 'panda') { const k = new Kit(), W = 0xf4f4f0, K = 0x1a1a1c; k.box(0, 0, 0, 2.4, 0.8, 2.4, 0x9b958a); k.add(new THREE.SphereGeometry(0.9, 14, 10), W, [0, 1.6, 0], [0, 0, 0], [1, 1.1, 1]); k.add(new THREE.SphereGeometry(0.62, 14, 10), W, [0, 2.85, 0.1]); for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(0.22, 8, 6), K, [s * 0.45, 3.38, 0.05]); k.add(new THREE.SphereGeometry(0.15, 8, 6), K, [s * 0.24, 2.92, 0.62], [0, 0, 0], [1, 1.3, 0.5]); k.add(new THREE.SphereGeometry(0.3, 8, 6), K, [s * 0.62, 1.95, 0.35], [0, 0, 0], [1, 1.4, 1]); k.add(new THREE.SphereGeometry(0.32, 8, 6), K, [s * 0.45, 0.95, 0.55]); } put(k, f); solid(f, -1.2, 1.2, -1.2, 1.2, 4); }
  }
  // 远景地标：按真实方位放置，距离过远时等比缩小
  const farMat = w.mat(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })), farLit = w.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0 }));
  for (const [n, lat, lon, fn, H] of FAR) {
    const [x, z] = xzOf(ll, lat, lon), dist = Math.hypot(x, z); if (dist < 560 || dist > 9000) continue;
    const D = Math.min(dist, 1150), s = D / dist, g = new THREE.Mesh(fn().build(['#a9bdd0', Math.min(0.55, dist / 9000)]), farMat); g.position.set(x * s, -2, z * s); g.scale.setScalar(s); g.castShadow = false; g.receiveShadow = false; g.frustumCulled = false; grp.add(g);
    const lights = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.012, H * 0.05, H * 0.9, 8, 1, true), farLit); lights.position.set(0, H * 0.45, 0); g.add(lights); g.userData.night = n === 'tokyotower' ? 0xff8a3a : n === 'skytree' ? 0x7aa8ff : 0xfff2c0;
    lights.material = farLit.clone(); lights.material.color.setHex(g.userData.night); w.mats.push(lights.material); lit.push({ far: lights.material, k: n === 'tokyotower' || n === 'skytree' ? 0.55 : 0.18 });
  }
  w.group.add(grp);
  w.lmLit = lit;
  if (prep.def.hub) addScreens(w, prep.def.hub, prep.def.screens || 4);
  if (prep.def.boards) addBoards(w, prep.def.boards);
}
export function setLandmarkNight(w, k) { for (const m of w.lmLit || []) { if (m.far) m.far.opacity = Math.max(0, k - 0.3) * m.k; else m.emissiveIntensity = 0.15 + k * 0.85; } }

// 大屏广告：朝向广场的高楼外墙
function adCanvas() { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; return c; }
function drawAds(g, t) {
  const W = 512, H = 256, cell = (i, fn) => { g.save(); g.translate((i % 2) * W, Math.floor(i / 2) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); fn(); g.restore(); };
  const words = ['TOKYO STROLL', '新番 4月放送', 'SUMMER SALE', 'LIVE TONIGHT', '新作ゲーム', 'TAKE YOUR TIME'], wi = Math.floor(t / 2.4) % words.length, ph = (t % 2.4) / 2.4;
  cell(0, () => { const hue = (t * 40) % 360, gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${hue},90%,55%)`); gr.addColorStop(1, `hsl(${hue + 80},90%,45%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `900 ${64 + Math.sin(ph * Math.PI) * 10}px ${JPS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words[wi], W / 2 + (1 - Math.min(1, ph * 5)) * 400, H / 2); });
  cell(1, () => { g.fillStyle = '#1b2a3a'; g.fillRect(0, 0, W, H); const y = H * 0.6 + Math.abs(Math.sin(t * 2)) * -40, x = W / 2 + Math.sin(t * 0.7) * 120; g.fillStyle = '#e9e2d6'; g.beginPath(); g.arc(x, y, 70, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 60, y - 30); g.lineTo(x + s * 40, y - 100); g.lineTo(x + s * 10, y - 60); g.fill(); } g.fillStyle = '#222'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 26, y - 6, Math.sin(t * 3) > 0.95 ? 2 : 9, 0, 7); g.fill(); } g.fillStyle = '#ff8fa8'; g.beginPath(); g.arc(x, y + 14, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 34px ${JPS}`; g.textAlign = 'left'; g.fillText('巨大猫 出現中', 20, 40); });
  cell(2, () => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let i = -4; i < 12; i++) { g.fillStyle = i % 2 ? '#e60012' : '#111'; g.beginPath(); const x = i * 70 + (t * 120) % 140; g.moveTo(x, 0); g.lineTo(x + 60, 0); g.lineTo(x - 40, H); g.lineTo(x - 100, H); g.fill(); } g.fillStyle = '#fff'; g.font = `italic 900 70px ${JPS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(W / 2, H / 2); g.rotate(-0.1); g.fillText('TAKE YOUR HEART', 0, 0); g.restore(); });
  cell(3, () => { g.fillStyle = '#0c0c18'; g.fillRect(0, 0, W, H); for (let i = 0; i < 14; i++) { g.fillStyle = `hsla(${i * 26 + t * 30},90%,60%,.85)`; g.beginPath(); g.arc((i * 97 + t * 60 * (1 + i % 3)) % (W + 80) - 40, H / 2 + Math.sin(t * 1.5 + i) * 80, 18 + (i % 4) * 8, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.font = `900 30px ${JPS}`; g.textAlign = 'left'; g.fillText('NEWS · 本日の東京 晴れ 22℃ · ' + new Date(2016, 3, 9).toLocaleDateString('ja-JP'), 16 - (t * 80) % 500, H - 22); });
}
function addScreens(w, hub, n) {
  const cands = [];
  w.solid.forEach(b => {
    if (b.h < 18 || b.hide) return; let best = null;
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i], c = b.p[(i + 1) % b.p.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 11) continue;
      const nx = dz / l, nz = -dx / l, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, hx = hub[0] - mx, hz = hub[1] - mz, hd = Math.hypot(hx, hz); if (hd > 150 || hd < 8) continue;
      const dot = (nx * hx + nz * hz) / hd; if (dot < 0.55) continue; const sc = hd - dot * 30 - Math.min(l, 30); if (!best || sc < best.sc) best = { sc, mx, mz, nx, nz, l, h: b.h };
    }
    if (best) cands.push(best);
  });
  cands.sort((a, b) => a.sc - b.sc); if (!cands.length) return;
  const cv = adCanvas(), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const m = w.mat(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), fr = w.mat(new THREE.MeshLambertMaterial({ color: 0x1a1a1e }));
  cands.slice(0, n).forEach((c, i) => {
    const sw = Math.min(c.l * 0.75, 22), sh = sw * 0.5, y = Math.min(c.h - sh / 2 - 2, 11 + sh / 2 + (i % 2) * 6), geo = new THREE.PlaneGeometry(sw, sh), uv = geo.attributes.uv, cx = (i % 4) % 2 * 0.5, cy = Math.floor((i % 4) / 2) * 0.5;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, cx + uv.getX(k) * 0.5, 1 - cy - (1 - uv.getY(k)) * 0.5);
    const s = new THREE.Mesh(geo, m); s.position.set(c.mx + c.nx * 0.45, y, c.mz + c.nz * 0.45); s.rotation.y = Math.atan2(c.nx, c.nz); w.group.add(s);
    const f = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.8, sh + 0.8, 0.4), fr); f.position.set(c.mx + c.nx * 0.2, y, c.mz + c.nz * 0.2); f.rotation.y = s.rotation.y; w.group.add(f);
  });
  let acc = 0; w.anims.push((dt, t) => { if ((acc += dt) < 0.08) return; acc = 0; drawAds(cv.getContext('2d'), t); tex.needsUpdate = true; });
}
// 沿主街的动漫广告牌（秋叶原）
function addBoards(w, re) {
  const words = ['新作ゲーム', 'アニメ化決定', 'PCパーツ', 'ガチャ', 'メイド喫茶', 'トレカ', 'フィギュア', '中古PC'];
  const tex = canvasTex(1024, 512, g => words.forEach((t, i) => {
    const X = (i % 4) * 256, Y = Math.floor(i / 4) * 256, hue = i * 47; const gr = g.createLinearGradient(X, Y, X + 256, Y + 256); gr.addColorStop(0, `hsl(${hue},85%,60%)`); gr.addColorStop(1, `hsl(${hue + 60},85%,45%)`); g.fillStyle = gr; g.fillRect(X, Y, 256, 256);
    g.fillStyle = '#ffe9d6'; g.beginPath(); g.arc(X + 80, Y + 110, 56, 0, 7); g.fill(); g.fillStyle = ['#3b2a6b', '#e64a8a', '#2a6be6', '#f2c230'][i % 4]; g.beginPath(); g.arc(X + 80, Y + 92, 60, Math.PI, 0); g.fill(); g.fillRect(X + 20, Y + 92, 22, 70); g.fillRect(X + 118, Y + 92, 22, 70);
    g.fillStyle = '#1a1a2a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X + 80 + s * 22, Y + 116, 9, 13, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.font = `900 ${Math.min(44, 300 / t.length)}px ${JPS}`; g.textAlign = 'center'; g.save(); g.translate(X + 190, Y + 128); g.rotate(Math.PI / 2); g.fillText(t, 0, 12); g.restore();
  }));
  tex.colorSpace = THREE.SRGBColorSpace; const m = w.mat(new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25, side: THREE.DoubleSide })); (w.lmLit ||= []).push(m);
  const segs = []; for (const r of w.d.r) if (re.test(r.n || '') && !r.br) for (let i = 0; i < r.p.length - 1; i++) segs.push([r.p[i], r.p[i + 1]]);
  const P = [], U = [], N = [];
  w.solid.forEach((b, bi) => {
    if (b.h < 12 || b.hide) return; let n = 0;
    for (let i = 0; i < b.p.length && n < 2; i++) {
      const a = b.p[i], c = b.p[(i + 1) % b.p.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 7) continue;
      const nx = dz / l, nz = -dx / l, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (!segs.some(([p, q]) => { const ex = q[0] - p[0], ez = q[1] - p[1], ll = ex * ex + ez * ez; let t = ((mx - p[0]) * ex + (mz - p[1]) * ez) / ll; t = Math.max(0, Math.min(1, t)); const px = p[0] + ex * t - mx, pz = p[1] + ez * t - mz, d = Math.hypot(px, pz); return d < 22 && (px * nx + pz * nz) / (d || 1) > 0.6; })) continue;
      const bw = Math.min(l * 0.6, 9), bh = bw, y0 = Math.min(b.h - bh - 1, 6 + (bi % 3) * 3); if (y0 < 4.5) continue; const id = (bi * 3 + i) % 8, u0 = (id % 4) / 4, v0 = id < 4 ? 1 : 0.5, tx = dx / l, tz = dz / l;
      const o = 0.3, x0 = mx - tx * bw / 2 + nx * o, z0 = mz - tz * bw / 2 + nz * o, x1 = mx + tx * bw / 2 + nx * o, z1 = mz + tz * bw / 2 + nz * o;
      P.push(x0, y0, z0, x1, y0, z1, x1, y0 + bh, z1, x0, y0, z0, x1, y0 + bh, z1, x0, y0 + bh, z0); U.push(u0, v0 - 0.5, u0 + 0.25, v0 - 0.5, u0 + 0.25, v0, u0, v0 - 0.5, u0 + 0.25, v0, u0, v0); for (let k = 0; k < 6; k++) N.push(nx, 0, nz); n++;
    }
  });
  if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; w.group.add(mesh);
}
