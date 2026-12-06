// 可进入的室内场景：按店铺类型程序化生成房间、家具、店员与互动点
import * as THREE from 'three';
import { makeHuman, animateHuman } from './chars.js';

const MC = new Map();
const mat = (c, r = 0.75, m = 0, e) => { const k = `${c}|${r}|${m}|${e}`; if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 1 } : {}) })); return MC.get(k); };
const glow = c => { const k = 'g' + c; if (!MC.has(k)) MC.set(k, new THREE.MeshBasicMaterial({ color: c })); return MC.get(k); };
const GLASS = new THREE.MeshStandardMaterial({ color: 0xcfe9ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
const IG = { box: new THREE.BoxGeometry(1, 1, 1), bottle: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), ball: new THREE.SphereGeometry(0.5, 8, 6), fig: new THREE.CapsuleGeometry(0.5, 1, 3, 8) };
const IM = new THREE.MeshStandardMaterial({ roughness: 0.6 });
const PAL = { pop: ['#e8402e', '#f5c518', '#2f8fe0', '#3fb050', '#ffffff', '#ff8a2a', '#8a4fd8', '#f06aa0'], book: ['#7a2f2f', '#2f4f7a', '#3d6b45', '#c9a227', '#e8e2d0', '#5a3a6a', '#1e1e24', '#b5532a', '#8fb0c9'], soft: ['#f7d9e3', '#d9ecf7', '#fff3c4', '#e0f2d8', '#ffffff', '#f2e3d0'], cloth: ['#1b1b22', '#e8e0d0', '#b23b3b', '#2f4f8f', '#8a8a8a', '#d98ab0', '#4a8f5a', '#f0c419', '#6b5a45', '#ffffff'], flower: ['#ff4f6a', '#ffd84a', '#ffffff', '#c46bff', '#ff8fc8', '#ff8a2a', '#7fb6ff'] };
const SKIN = [0xf2c9a8, 0xe8b894, 0xf6d6bd, 0xd9a47e], HAIR = [0x15151a, 0x2a1d16, 0x4a3323, 0x6b4a2a, 0x9a8a80, 0xc9a26b];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(s) { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function canvasTex(w, h, draw, list) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; list && list.push(t); t.userData.g = g; return t; }
const FONT = '"Noto Sans CJK SC","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';

class Room {
  constructor(W, D, H, seed) { Object.assign(this, { W, D, H }); this.g = new THREE.Group(); this.boxes = []; this.spots = []; this.npcs = []; this.tex = []; this.inst = {}; this.anim = []; this.lights = []; this.R = rng(seed); }
  r(a = 0, b = 1) { return a + this.R() * (b - a); }
  pick(a) { return a[Math.floor(this.R() * a.length)]; }
  solid(x, z, w, d, ry = 0, h = 2) { const s = Math.abs(Math.sin(ry)) > 0.5, hw = (s ? d : w) / 2, hd = (s ? w : d) / 2; this.boxes.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, h }); }
  // y 为底面高度；parent 为局部坐标的分组
  box(w, h, d, m, x, y, z, o = {}) { const me = new THREE.Mesh(o.geo || new THREE.BoxGeometry(w, h, d), typeof m === 'object' ? m : mat(m, o.r, o.m, o.e)); me.position.set(x, y + h / 2, z); if (o.ry) me.rotation.y = o.ry; if (o.rx) me.rotation.x = o.rx; me.castShadow = o.cast ?? (h > 0.35 && !o.parent); me.receiveShadow = true; (o.parent || this.g).add(me); if (o.solid) this.solid(x, z, w, d, o.ry, y + h); return me; }
  cyl(rt, rb, h, m, x, y, z, o = {}) { return this.box(0, h, 0, m, x, y, z, { ...o, geo: new THREE.CylinderGeometry(rt, rb, h, o.seg || 14) }); }
  grp(x, z, ry = 0) { const G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; this.g.add(G); G.updateMatrixWorld(true); return G; }
  item(key, G, x, y, z, col, sx, sy, sz, ry = 0) { (this.inst[key] ||= []).push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y + sy / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)).premultiply(G ? G.matrixWorld : new THREE.Matrix4()), c: new THREE.Color(col) }); }
  finish() { for (const k in this.inst) { const L = this.inst[k], im = new THREE.InstancedMesh(IG[k], IM, L.length); L.forEach((e, i) => { im.setMatrixAt(i, e.m); im.setColorAt(i, e.c); }); im.receiveShadow = true; this.g.add(im); } }
  spot(name, x, z, match, o = {}) { this.spots.push({ name, x, z, match, def: o.def, y: o.y || 2.05 }); }
  npc(x, z, yaw, o = {}) { this.npcs.push({ x, z, yaw, ...o }); if (!o.sit && !o.ghost) this.solid(x, z, 0.5, 0.5); }
  light(x, y, z, c, i = 6, d = 9) { this.lights.push([x, y, z, c, i, d]); }
  sign(lines, x, y, z, w, h, o = {}) {
    const pw = Math.min(1024, Math.round(w * 160)), ph = Math.min(512, Math.round(h * 160)), t = canvasTex(pw, ph, (g, W, H) => {
      g.fillStyle = o.bg || '#0b0b0d'; g.fillRect(0, 0, W, H); if (o.border !== false) { g.strokeStyle = o.bd || o.fg || '#fff'; g.lineWidth = Math.max(4, H * 0.05); g.strokeRect(g.lineWidth, g.lineWidth, W - g.lineWidth * 2, H - g.lineWidth * 2); }
      const ls = [].concat(lines), n = ls.length; g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ls.forEach((l, i) => { const fs = Math.min(H / n * (i === 0 && n > 1 ? 0.62 : 0.5), W / Math.max(2, String(l).length) * 1.25); g.font = `${o.it ? 'italic ' : ''}900 ${fs}px ${FONT}`; g.fillText(l, W / 2, H * (i + 0.5) / n); });
    }, this.tex);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.lit === false ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }) : new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(x, y, z); m.rotation.y = o.ry || 0; this.g.add(m); return m;
  }
  wallItem(side, u, y, fn) { const { W, D } = this, s = { back: [u, -D / 2 + 0.03, 0], front: [u, D / 2 - 0.03, Math.PI], left: [-W / 2 + 0.03, u, Math.PI / 2], right: [W / 2 - 0.03, u, -Math.PI / 2] }[side]; return fn(s[0], y, s[1], s[2]); }
}

// ---------- 通用家具 ----------
// 货架（双面或单面）沿局部 x 方向
function shelf(r, x, z, len, ry, o = {}) {
  const h = o.h || 1.7, lv = o.lv || 4, two = o.two !== false, dp = two ? 0.9 : 0.45, G = r.grp(x, z, ry), fc = o.frame || 0xe9ecef, pal = o.pal || PAL.pop, kind = o.kind || 'box';
  r.box(len, 0.12, dp, 0x2a2c30, 0, 0, two ? 0 : 0, { parent: G }); r.box(len, h, 0.05, fc, 0, 0, two ? 0 : -dp / 2 + 0.03, { parent: G });
  for (const s of [-1, 1]) r.box(0.05, h, dp, fc, s * len / 2, 0, 0, { parent: G });
  const sides = two ? [-1, 1] : [1];
  for (let i = 0; i < lv; i++) {
    const y = 0.12 + i * (h - 0.25) / lv;
    for (const sd of sides) {
      const bz = two ? sd * 0.24 : 0.02; r.box(len - 0.06, 0.03, two ? 0.42 : 0.42, 0xd5d9de, 0, y, bz, { parent: G });
      if (o.empty) continue; let px = -len / 2 + 0.08; const sh = (h - 0.25) / lv - 0.08;
      while (px < len / 2 - 0.12) {
        const c = r.pick(pal);
        if (kind === 'book') { const bw = r.r(0.03, 0.07), bh = sh * r.r(0.7, 0.98); r.item('box', G, px + bw / 2, y + 0.03, bz, c, bw, bh, 0.28); px += bw + 0.004; }
        else if (kind === 'bottle') { const bw = r.r(0.07, 0.1); r.item('bottle', G, px + bw / 2, y + 0.03, bz + 0.05, c, bw, sh * r.r(0.6, 0.95), bw); px += bw + 0.03; }
        else if (kind === 'fold') { const bw = 0.32; for (let k = 0; k < 3 + Math.floor(r.r(0, 3)); k++) r.item('box', G, px + bw / 2, y + 0.03 + k * 0.05, bz, c, bw, 0.045, 0.3); px += bw + 0.06; }
        else { const bw = r.r(0.1, 0.24), bh = sh * r.r(0.4, 0.9); for (let k = 0; k < 2; k++) r.item('box', G, px + bw / 2, y + 0.03, bz - 0.09 + k * 0.17, c, bw * 0.92, bh, 0.15); px += bw + 0.02; }
      }
    }
  }
  if (o.label) { const sg = r.sign(o.label, 0, h + 0.2, two ? 0 : -dp / 2 + 0.05, Math.min(len * 0.6, 1.6), 0.3, { bg: o.lc || '#e60012' }); G.add(sg); if (two) { const b2 = sg.clone(); b2.rotation.y = Math.PI; G.add(b2); } }
  r.solid(x, z + (two ? 0 : 0), len, dp, ry, h);
  return G;
}
function counter(r, x, z, len, ry, o = {}) {
  const G = r.grp(x, z, ry), c = o.c || 0x2b2b33, top = o.top || 0xd9d4cc, h = o.h || 1.0, dp = o.d || 0.65;
  r.box(len, h - 0.05, dp, c, 0, 0, 0, { parent: G }); r.box(len + 0.08, 0.05, dp + 0.1, top, 0, h - 0.05, 0, { parent: G, r: 0.35 });
  if (o.stripe) r.box(len + 0.01, 0.12, dp + 0.01, o.stripe, 0, h - 0.4, 0, { parent: G });
  if (o.reg !== false) { r.box(0.36, 0.14, 0.3, 0x222228, o.reg || 0, h, -0.05, { parent: G }); r.box(0.3, 0.2, 0.02, 0x111114, o.reg || 0, h + 0.18, -0.12, { parent: G, rx: -0.3 }); r.box(0.26, 0.15, 0.01, 0x4fc3ff, o.reg || 0, h + 0.2, -0.105, { parent: G, rx: -0.3, e: 0x2a8fd0 }); }
  r.solid(x, z, len + 0.1, dp + 0.1, ry, h); return G;
}
function table(r, x, z, o = {}) {
  const c = o.c || 0x6b4a2e, h = o.h || 0.74, s = o.s || 0.8;
  if (o.round) r.cyl(s / 2, s / 2, 0.04, c, x, h - 0.04, z); else r.box(o.w || s, 0.04, o.d || s, c, x, h - 0.04, z);
  r.cyl(0.04, 0.05, h - 0.04, 0x222226, x, 0, z, { seg: 8 }); r.cyl(0.24, 0.26, 0.03, 0x222226, x, 0, z);
  r.solid(x, z, (o.w || s) * 0.9, (o.d || s) * 0.9, 0, h);
  for (let i = 0; i < (o.items ?? 2); i++) { const a = r.r(0, 6.28); r.cyl(0.04, 0.035, 0.1, r.pick([0xffffff, 0xe8dcc8, 0x2a1d16]), x + Math.cos(a) * 0.18, h, z + Math.sin(a) * 0.18, { seg: 10 }); }
}
function chair(r, x, z, ry, o = {}) {
  const G = r.grp(x, z, ry), c = o.c || 0x3a2a20, h = o.h || 0.46;
  r.box(0.42, 0.05, 0.42, c, 0, h - 0.05, 0, { parent: G }); r.box(0.42, 0.45, 0.04, c, 0, h, -0.2, { parent: G });
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) r.box(0.035, h - 0.05, 0.035, 0x222226, a * 0.18, 0, b * 0.18, { parent: G });
  r.solid(x, z, 0.42, 0.42, ry, h); return { x, z, yaw: ry, h };
}
function stool(r, x, z, h = 0.72, c = 0xb5532a) { r.cyl(0.19, 0.17, 0.07, c, x, h - 0.07, z); r.cyl(0.03, 0.03, h - 0.07, 0x88898e, x, 0, z, { seg: 6, m: 0.6, r: 0.3 }); r.cyl(0.18, 0.2, 0.02, 0x88898e, x, 0, z); }
function sofa(r, x, z, len, ry, c = 0x7a2a3a) { const G = r.grp(x, z, ry); r.box(len, 0.42, 0.8, c, 0, 0, 0, { parent: G, r: 0.95 }); r.box(len, 0.5, 0.18, c, 0, 0.42, -0.31, { parent: G, r: 0.95 }); for (const s of [-1, 1]) r.box(0.16, 0.25, 0.8, c, s * (len / 2 - 0.08), 0.42, 0, { parent: G, r: 0.95 }); r.solid(x, z, len, 0.8, ry, 0.9); return G; }
function plant(r, x, z, s = 1) { r.cyl(0.18 * s, 0.13 * s, 0.38 * s, 0xe8e2d8, x, 0, z, { seg: 10 }); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r.r(0.2, 0.3) * s, 0), mat(r.pick([0x3f8f4a, 0x4a9a52, 0x2f7a3c]), 0.9)); m.position.set(x + r.r(-0.15, 0.15) * s, (0.6 + r.r(0, 0.5)) * s, z + r.r(-0.15, 0.15) * s); m.castShadow = true; r.g.add(m); } r.solid(x, z, 0.4 * s, 0.4 * s, 0, 1); }
function pendant(r, x, z, c = 0xffc87a, y) { const H = r.H, by = y ?? H - 1.0; r.cyl(0.006, 0.006, H - by - 0.2, 0x111111, x, by + 0.2, z, { seg: 4, cast: false }); r.cyl(0.08, 0.26, 0.22, 0x1b1b1e, x, by, z, { cast: false }); r.box(0, 0.12, 0, glow(c), x, by - 0.04, z, { geo: new THREE.SphereGeometry(0.08, 10, 8), cast: false }); }
function poster(r, side, u, y, w, h, title, sub, col) {
  return r.wallItem(side, u, y, (x, yy, z, ry) => { const t = canvasTex(256, Math.round(256 * h / w), (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(W * 0.7, H * 0.35, W * 0.3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 ${W / Math.max(3, title.length) * 0.95}px ${FONT}`; g.fillText(title, W / 2, H * 0.72); g.font = `700 ${W * 0.07}px ${FONT}`; g.fillText(sub || '', W / 2, H * 0.84); g.strokeStyle = '#0b0b0d'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8); }, r.tex);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, yy, z); m.rotation.y = ry; m.translateZ(0.02); r.g.add(m); return m; });
}
function wallShelf(r, side, u, len, o = {}) { const { W, D } = r, p = { back: [u, -D / 2 + 0.24, 0], front: [u, D / 2 - 0.24, Math.PI], left: [-W / 2 + 0.24, u, Math.PI / 2], right: [W / 2 - 0.24, u, -Math.PI / 2] }[side]; return shelf(r, p[0], p[1], len, p[2], { ...o, two: false }); }
function screenTex(r, draw, w = 256, h = 160) { return canvasTex(w, h, draw, r.tex); }
function cabinet(r, x, z, ry, col) {
  const G = r.grp(x, z, ry); r.box(0.78, 1.78, 0.78, col, 0, 0, 0, { parent: G }); r.box(0.8, 0.12, 0.42, 0x15151a, 0, 0.95, 0.42, { parent: G, rx: 0.25 });
  for (let i = 0; i < 6; i++) r.cyl(0.03, 0.03, 0.03, glow(PAL.pop[i]), -0.2 + (i % 3) * 0.12 + (i > 2 ? 0.05 : 0), 1.07, 0.46 - (i > 2 ? 0.1 : 0), { parent: G, seg: 8 });
  const t = screenTex(r, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }), sc = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshBasicMaterial({ map: t })); sc.position.set(0, 1.42, 0.395); sc.rotation.x = -0.12; G.add(sc);
  r.box(0.8, 0.22, 0.1, glow(col), 0, 1.78, 0.36, { parent: G }); r.solid(x, z, 0.8, 0.8, ry, 1.8);
  const seed = r.r(0, 100), g = t.userData.g;
  r.anim.push((dt, tt) => { if ((tt * 8 + seed | 0) % 3) return; g.fillStyle = `hsl(${(tt * 40 + seed * 7) % 360},70%,25%)`; g.fillRect(0, 0, 256, 160); g.fillStyle = '#ffd84a'; g.fillRect(0, 130, 256, 6); for (let i = 0; i < 2; i++) { const px = 60 + i * 120 + Math.sin(tt * 3 + seed + i * 2) * 30; g.fillStyle = i ? '#4fc3ff' : '#ff4f6a'; g.fillRect(px - 10, 86 - Math.abs(Math.sin(tt * 5 + i)) * 20, 22, 44); } g.fillStyle = '#fff'; g.font = '900 18px Arial'; g.fillText('P1 ' + ((tt * 1000 + seed * 99) | 0) % 99999, 8, 22); t.needsUpdate = true; });
}
function ufo(r, x, z, col) {
  r.box(1.0, 0.85, 1.0, col, x, 0, z); r.box(0.96, 1.05, 0.96, GLASS, x, 0.85, z, { cast: false }); r.box(1.0, 0.3, 1.0, glow(col), x, 1.9, z); r.box(1.02, 0.06, 1.02, 0xffffff, x, 1.88, z);
  for (let i = 0; i < 14; i++) r.item('ball', null, x + r.r(-0.35, 0.35), 0.85 + r.r(0, 0.12), z + r.r(-0.35, 0.35), r.pick(PAL.soft.concat(['#ffd84a', '#ff8fc8', '#8fd0ff'])), 0.22, 0.2, 0.22);
  const claw = new THREE.Group(); claw.position.set(x, 1.7, z); r.g.add(claw); r.cyl(0.008, 0.008, 0.25, 0x999999, 0, -0.25, 0, { parent: claw, seg: 4 }); for (let i = 0; i < 3; i++) r.box(0.02, 0.12, 0.02, 0xc0c0c8, Math.cos(i * 2.1) * 0.05, -0.34, Math.sin(i * 2.1) * 0.05, { parent: claw, m: 0.8 });
  const s = r.r(0, 10); r.anim.push((dt, t) => { claw.position.x = x + Math.sin(t * 0.4 + s) * 0.3; claw.position.z = z + Math.cos(t * 0.31 + s) * 0.3; });
  r.solid(x, z, 1.02, 1.02, 0, 2.2);
}
function rack(r, x, z, len, ry, pal = PAL.cloth) { const G = r.grp(x, z, ry); for (const s of [-1, 1]) { r.cyl(0.02, 0.02, 1.5, 0xb0b0b8, s * len / 2, 0, 0, { parent: G, m: 0.8, r: 0.3, seg: 6 }); r.box(0.05, 0.03, 0.6, 0xb0b0b8, s * len / 2, 0, 0, { parent: G }); } const rail = r.cyl(0.015, 0.015, len, 0xb0b0b8, 0, 1.5, 0, { parent: G, m: 0.8, seg: 6 }); rail.rotation.z = Math.PI / 2; rail.position.y = 1.5; for (let px = -len / 2 + 0.12; px < len / 2 - 0.08; px += 0.11) r.item('box', G, px, 0.72, 0, r.pick(pal), 0.035, 0.74, 0.46); r.solid(x, z, len, 0.6, ry, 1.6); }
function mannequin(r, x, z, ry, c) { const G = r.grp(x, z, ry), w = 0xf2f0ec; r.cyl(0.18, 0.2, 0.03, 0x222, 0, 0, 0, { parent: G }); r.cyl(0.015, 0.015, 0.8, 0x888, 0, 0, 0, { parent: G }); r.box(0, 0.62, 0, mat(c), 0, 0.85, 0, { parent: G, geo: new THREE.CylinderGeometry(0.2, 0.16, 0.62, 12).scale(1, 1, 0.6) }); r.box(0, 0.4, 0, mat(c), 0, 1.45, 0, { parent: G, geo: new THREE.CylinderGeometry(0.16, 0.21, 0.4, 12).scale(1, 1, 0.6) }); r.box(0, 0.2, 0, mat(w), 0, 1.9, 0, { parent: G, geo: new THREE.SphereGeometry(0.11, 12, 10) }); r.solid(x, z, 0.5, 0.5, 0, 2); }
function fridge(r, x, z, len, ry) { const G = r.grp(x, z, ry), fc = 0xdfe3e8; r.box(len, 2.1, 0.06, fc, 0, 0, -0.35, { parent: G }); r.box(len, 0.12, 0.75, fc, 0, 0, 0, { parent: G }); r.box(len, 0.2, 0.75, fc, 0, 1.9, 0, { parent: G }); for (const s of [-1, 1]) r.box(0.06, 2.1, 0.75, fc, s * len / 2, 0, 0, { parent: G }); r.box(len - 0.1, 1.85, 0.02, glow(0xf4fbff), 0, 0.12, -0.3, { parent: G }); for (let i = 0; i < 5; i++) { const y = 0.15 + i * 0.37; r.box(len - 0.1, 0.02, 0.5, 0xb8c0c8, 0, y, 0, { parent: G }); for (let px = -len / 2 + 0.1; px < len / 2 - 0.08; px += 0.11) r.item('bottle', G, px, y + 0.02, 0.05, r.pick(PAL.pop), 0.07, r.r(0.2, 0.28), 0.07); } for (let k = 0; k < Math.round(len / 0.9); k++) { const px = -len / 2 + 0.45 + k * 0.9; r.box(0.86, 1.9, 0.02, GLASS, px, 0.1, 0.38, { parent: G, cast: false }); r.box(0.03, 1.9, 0.03, 0x9aa2aa, px + 0.43, 0.1, 0.38, { parent: G }); r.box(0.02, 0.4, 0.04, 0x666, px + 0.35, 0.9, 0.41, { parent: G }); } r.solid(x, z, len, 0.8, ry, 2.1); }
function glassCase(r, x, z, len, ry, pal = PAL.pop) { const G = r.grp(x, z, ry); r.box(len, 0.85, 0.6, 0x1b1b22, 0, 0, 0, { parent: G }); r.box(len, 1.2, 0.6, GLASS, 0, 0.85, 0, { parent: G, cast: false }); r.box(len, 0.06, 0.6, glow(0xfff6e8), 0, 2.02, 0, { parent: G }); r.box(len, 0.05, 0.6, 0x1b1b22, 0, 2.05, 0, { parent: G }); for (let l = 0; l < 3; l++) { const y = 0.87 + l * 0.38; r.box(len - 0.04, 0.02, 0.56, GLASS, 0, y, 0, { parent: G, cast: false }); for (let px = -len / 2 + 0.15; px < len / 2 - 0.1; px += 0.22) { const c = r.pick(pal); r.item('fig', G, px, y + 0.02, r.r(-0.1, 0.1), c, 0.07, 0.17, 0.07); r.item('ball', G, px, y + 0.21, 0, '#f6d6bd', 0.08, 0.08, 0.08); r.item('box', G, px, y + 0.02, 0, '#111', 0.12, 0.015, 0.12); } } r.solid(x, z, len, 0.62, ry, 2.1); }
function gacha(r, x, z, ry, col) { const G = r.grp(x, z, ry); r.box(0.5, 0.75, 0.45, col, 0, 0, 0, { parent: G }); r.box(0.48, 0.5, 0.43, GLASS, 0, 0.75, 0, { parent: G, cast: false }); for (let i = 0; i < 9; i++) r.item('ball', G, r.r(-0.16, 0.16), 0.77 + r.r(0, 0.25), r.r(-0.14, 0.14), r.pick(PAL.pop), 0.11, 0.11, 0.11); r.box(0.5, 0.1, 0.45, col, 0, 1.25, 0, { parent: G }); r.cyl(0.06, 0.06, 0.04, 0xdddddd, 0, 0.45, 0.23, { parent: G, rx: Math.PI / 2 }); r.solid(x, z, 0.5, 0.46, ry, 1.4); }
function door(r, side, u, label) { r.wallItem(side, u, 0, (x, y, z, ry) => { const G = r.grp(x, z, ry); r.box(1.0, 2.15, 0.06, 0x8a8e96, 0, 0, 0.02, { parent: G, m: 0.5, r: 0.4 }); r.box(0.06, 0.06, 0.06, 0xd0d0d0, 0.38, 1.0, 0.07, { parent: G }); if (label) G.add(Object.assign(r.sign(label, 0, 2.38, 0.03, 1.0, 0.24, { bg: '#2a2c30' }), {})); }); }

// ---------- 主题 ----------
const has = re => o => re.test(o.l), sp = k => o => o.sp === k, work = o => !!o.earn, timed = o => !!o.time && !!o.cost;
const CL = (top, o = {}) => ({ top, bottom: 0x22232b, noJacket: true, accent: 0xffffff, ...o });
const THEMES = {
  conv: { size: [13, 10, 3.2], floor: ['tile', '#f1f2f4', '#cfd4da'], wall: ['#f8f8f6', '#2f6fd6', '#e3e7ec'], light: 'panel', clerk: CL(0x3a7bd5), windows: 1,
    chat: ['「新出的季节限定饭团好像很好吃。」', '「深夜的便利店有种奇妙的安心感。」', '「热的关东煮卖完了啊……」'],
    build(r, p) { const { W, D } = r; fridge(r, -2.2, -D / 2 + 0.42, 8.2, 0); shelf(r, -4.6, -0.8, 3.6, Math.PI / 2, { label: '日用品' }); shelf(r, -2.2, -0.8, 3.6, Math.PI / 2, { label: '零食' });
      wallShelf(r, 'front', -3.6, 3.4, { h: 1.15, lv: 3, pal: PAL.book, label: '杂志' }); counter(r, 4.2, 1.4, 3.8, Math.PI / 2, { c: 0xffffff, stripe: 0x2f6fd6, reg: 0.8 }); r.box(0.5, 0.42, 0.45, 0xffffff, 4.2, 1.0, 2.6, { r: 0.4 }); r.box(0.44, 0.3, 0.02, glow(0xffa94a), 3.97, 1.06, 2.6, { ry: Math.PI / 2 }); r.box(0.3, 0.5, 0.35, 0x222228, 4.3, 1.0, -0.1);
      r.sign(p.n, 1.6, 2.65, -D / 2 + 0.04, 4.2, 0.55, { bg: '#2f6fd6' }); r.sign(['值班室', 'STAFF ONLY'], 5.3, 2.4, -D / 2 + 0.04, 1.1, 0.34, { bg: '#2a2c30' }); door(r, 'back', 5.3); r.npc(5.3, 1.4, -Math.PI / 2, { clerk: 1, name: '店员' }); r.npc(-3.4, 0.6, Math.PI / 2, { name: '客人' });
      r.spot('收银台', 3.15, 1.4, null, { def: 1 }); r.spot('员工室', 5.2, -3.9, work); } },
  cafe: { size: [12, 10, 3.1], floor: ['wood', '#8a5a3a', '#5a3a22'], wall: ['#efe4d2', '#6a4028', '#7a4a2e'], light: 'pendant', clerk: CL(0xf4f0e8, { accent: 0x2a1d16, bottom: 0x2a1d16 }), windows: 1, warm: 1,
    chat: ['「这家的拿铁拉花超可爱。」', '「在这里写报告效率特别高。」', '「店长以前是咖啡师冠军哦。」'],
    build(r, p) { const { W, D } = r; counter(r, -2.1, -3.2, 6, 0, { c: 0x5a3a22, top: 0x2a1d16, reg: 2 }); wallShelf(r, 'back', -2.1, 5.2, { h: 1.6, lv: 3, pal: ['#ffffff', '#e8dcc8', '#c9a27a', '#2a1d16'], kind: 'bottle', frame: 0x5a3a22 });
      r.box(0.5, 0.45, 0.45, 0x9aa0a8, -3.6, 1.0, -3.25, { m: 0.8, r: 0.3 }); glassCase(r, 0.4, -3.2, 1.1, 0, ['#ffffff', '#ff8fc8', '#ffd84a', '#8a5a3a']); r.sign(['MENU', '咖啡 ¥500 · 甜点 ¥700'], -2.1, 2.45, -D / 2 + 0.03, 2.6, 0.7, { bg: '#1b1b1e', fg: '#f2e6c8', it: 1, lit: false });
      const seats = []; for (const [x, z] of [[2.6, -1.4], [4.6, -1.4], [2.6, 1.6], [4.6, 1.6]]) { table(r, x, z, { round: 1, s: 0.75 }); seats.push(chair(r, x, z - 0.62, 0), chair(r, x, z + 0.62, Math.PI)); }
      sofa(r, -5.5, 0.8, 3, Math.PI / 2, 0x3a5a4a); table(r, -4.6, 0.8, { w: 0.6, d: 1.4, h: 0.45 }); plant(r, -5.4, 4.3); plant(r, 5.4, 4.3); plant(r, 5.4, -4.4, 1.3);
      for (const [x, z] of [[2.6, -1.4], [4.6, -1.4], [2.6, 1.6], [4.6, 1.6], [-3, -2.6], [-1, -2.6]]) pendant(r, x, z); r.npc(-2.1, -4.1, 0, { clerk: 1, name: '店长' }); const s = seats[1], s2 = seats[6]; r.npc(s.x, s.z, s.yaw, { sit: s.h, name: '大学生' }); r.npc(s2.x, s2.z, s2.yaw, { sit: s2.h, name: '上班族' });
      r.spot('吧台', -2.1, -2.3, null, { def: 1 }); r.spot('靠窗座位', 3.6, 0.1, has(/自习/)); r.spot('员工通道', 1.6, -2.3, work); } },
  eat: { size: [12, 9, 3], floor: ['tile', '#5a4a3e', '#3a2e26'], wall: ['#e8dcc0', '#8a1a1a', '#5a3a22'], light: 'lantern', clerk: CL(0xffffff, { hat: 0xffffff, accent: 0x8a1a1a }), warm: 1,
    chat: ['「这里的汤头熬了十二个小时。」', '「激辛挑战？我上次三口就投降了……」', '「老板，加一份叉烧！」'],
    build(r, p) { const { W, D } = r; counter(r, -1.5, -1.1, 7, 0, { c: 0x6b3a1e, top: 0xc9a27a, d: 0.55, reg: -3 }); for (let x = -4.5; x <= 1.6; x += 1) stool(r, x, -0.35, 0.72, 0x8a1a1a);
      r.box(7.6, 0.9, 0.7, 0x9aa0a8, -1.6, 0, -D / 2 + 0.4, { m: 0.7, r: 0.35, solid: 1 }); for (const x of [-4, -2.8, -1.6, -0.4]) { r.cyl(0.24, 0.22, 0.4, 0xb8bcc2, x, 0.9, -D / 2 + 0.4, { m: 0.8, r: 0.3 }); } r.solid(-1.5, -2.6, 7, 0.4, 0, 1);
      r.sign(p.n, -1.6, 2.35, -D / 2 + 0.03, 3.6, 0.6, { bg: '#8a1a1a', fg: '#fff3d6' }); r.sign(['拉面 ¥900', '饺子 ¥400', '炒饭 ¥700', '炸鸡 ¥600', '啤酒 ¥500'].join('　'), -W / 2 + 0.03, 2.2, -1.5, 5.2, 0.42, { ry: Math.PI / 2, bg: '#e8d2a6', fg: '#3a1e10', lit: false });
      for (const [x, z] of [[3.9, 0.5], [3.9, 2.6]]) { table(r, x, z, { w: 1.2, d: 0.8 }); chair(r, x - 0.85, z, Math.PI / 2); chair(r, x + 0.85, z, -Math.PI / 2); }
      for (let x = -4.5; x <= 1.5; x += 1.5) { r.box(0, 0.34, 0, glow(0xff5a3a), x, r.H - 0.85, -0.9, { geo: new THREE.SphereGeometry(0.17, 12, 10), cast: false }); r.light && 0; }
      poster(r, 'right', -2.6, 1.7, 1.1, 1.5, '激辛挑战', '30 分钟吃完免单！', ['#ff3a1a', '#5a0a0a']); r.npc(-1.5, -1.95, 0, { clerk: 1, name: '老板', ghost: 1 }); r.npc(-3.5, -0.35, Math.PI, { sit: 0.72, name: '常客' }); r.npc(0.5, -0.35, Math.PI, { sit: 0.72, name: '上班族' });
      r.spot('挑战告示', 5.1, -2.6, has(/挑战|特大/)); r.spot('吧台座位', -1.5, 0.5, null, { def: 1 }); } },
  fast: { size: [13, 10, 3.1], floor: ['checker', '#f4f4f4', '#d6d6d6'], wall: ['#fff6e0', '#e8401c', '#f5b800'], light: 'panel', clerk: CL(0xe8401c, { hat: 0xf5b800 }), windows: 1,
    chat: ['「薯条要大份！」', '「这家的汉堡比杂志上写的还好吃。」', '「午餐套餐只要 500 円，划算。」'],
    build(r, p) { const { W, D } = r; counter(r, -0.5, -2.7, 7, 0, { c: 0xe8401c, top: 0xf4f4f4, reg: -1.5 }); for (let i = 0; i < 3; i++) r.sign(['汉堡套餐', '薯条 · 饮料', '甜点'][i], -3 + i * 2.5, 2.4, -D / 2 + 0.03, 2.3, 0.75, { bg: ['#f5b800', '#e8401c', '#3a1e10'][i], fg: i ? '#fff' : '#3a1e10' });
      for (let i = 0; i < 3; i++) r.box(1.2, 0.95, 0.6, 0xb8bcc2, -3.5 + i * 2.4, 0, -D / 2 + 0.35, { m: 0.7, r: 0.35 }); r.solid(-1, -D / 2 + 0.4, 8, 0.8);
      for (const x of [-4.6, 4.6]) for (const z of [0.6, 3.0]) { table(r, x, z, { w: 0.9, d: 1.2, c: 0xf4f4f4 }); sofa(r, x + (x < 0 ? -0.85 : 0.85), z, 1.3, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0xe8401c); }
      poster(r, 'left', -1.2, 1.7, 1.0, 1.4, '大胃王', '巨无霸挑战', ['#f5b800', '#e8401c']); r.npc(-2.5, -3.5, 0, { clerk: 1, name: '店员', ghost: 1 }); r.npc(1.5, -3.5, 0, { clerk: 1, name: '店员', ghost: 1 }); r.npc(4.6, 1.8, Math.PI, { name: '高中生' });
      r.spot('点餐柜台', -0.5, -1.7, null, { def: 1 }); r.spot('挑战海报', -5.5, -1.2, has(/挑战/)); } },
  book: { size: [14, 11, 3.4], floor: ['wood', '#c9a77c', '#9a7a52'], wall: ['#f2efe6', '#2e6b48', '#c9b89a'], light: 'panel', clerk: CL(0x2e6b48, { accent: 0xffffff }),
    chat: ['「这本书的结局让我哭了一晚上。」', '「新刊区每周三更新哦。」', '「嘘——这里很安静。」'],
    build(r, p) { const { W, D } = r, B = { kind: 'book', pal: PAL.book, frame: 0x6b4a2e, h: 2.3, lv: 6 }; wallShelf(r, 'back', -2.5, 8, { ...B, label: '专业书 · 学术' }); wallShelf(r, 'left', -1, 7.5, B); wallShelf(r, 'right', -2.4, 5.2, B);
      for (const x of [-4.2, -1.9]) shelf(r, x, -1.2, 3.6, Math.PI / 2, { ...B, h: 1.8, lv: 5, label: x < -3 ? '文学' : '漫画' }); for (const x of [2.3, 4.6]) shelf(r, x, -1.6, 3.2, Math.PI / 2, { ...B, h: 1.8, lv: 5, label: x < 3 ? '文库本' : '新刊' });
      table(r, 0.2, -3.9, { w: 1.8, d: 0.8, items: 0 }); for (let i = 0; i < 5; i++) r.item('box', null, -0.4 + i * 0.3, 0.74, -3.9, r.pick(PAL.book), 0.22, 0.04, 0.3, r.r(-0.3, 0.3)); const c1 = chair(r, -0.3, -3.25, Math.PI);
      counter(r, 4.4, 3.4, 2.6, 0, { c: 0x6b4a2e, top: 0xe8dcc8 }); r.npc(4.4, 4.2, Math.PI, { clerk: 1, name: '店员' }); r.npc(c1.x, c1.z, c1.yaw, { sit: c1.h, name: '读书的人' }); plant(r, -6.2, 4.6, 1.2);
      r.spot('专业书区', -2.6, -4.3, o => !!o.need || has(/专业/)(o)); r.spot('文库本区', 3.45, -0.8, null, { def: 1 }); r.spot('收银台', 4.4, 2.5, work); } },
  karaoke: { size: [9, 8, 3.0], spawn: [0, 2.3], floor: ['carpet', '#1e1030', ['#ff3fa8', '#3fd0ff', '#ffd84a', '#7a4fff']], wall: ['#2a1638', '#ff3fa8', '#1a0d24'], light: 'neon', dark: 1,
    build(r, p) { const { W, D } = r; const t = screenTex(r, () => {}, 512, 288), g = t.userData.g, tv = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: t })); tv.position.set(0, 1.55, -D / 2 + 0.06); r.g.add(tv); r.box(3.35, 1.95, 0.08, 0x111114, 0, 0.58, -D / 2 + 0.03);
      const lines = ['东京的夜空下', '我们追逐着光', 'Take your heart', '霓虹在闪烁', '直到黎明到来'];
      r.anim.push((dt, tt) => { if ((tt * 15 | 0) % 2) return; const hue = tt * 20 % 360, gr = g.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, `hsl(${hue},70%,30%)`); gr.addColorStop(1, `hsl(${hue + 80},70%,18%)`); g.fillStyle = gr; g.fillRect(0, 0, 512, 288); for (let i = 0; i < 6; i++) { g.fillStyle = `hsla(${hue + i * 50},90%,70%,.3)`; g.beginPath(); g.arc((i * 97 + tt * 40) % 560 - 20, 80 + Math.sin(tt + i) * 50, 30 + i * 6, 0, 7); g.fill(); } const k = Math.floor(tt / 3) % lines.length, f = (tt % 3) / 3; g.font = `900 40px ${FONT}`; g.textAlign = 'left'; const l = lines[k], w = g.measureText(l).width, x0 = 256 - w / 2; g.fillStyle = '#fff'; g.fillText(l, x0, 230); g.save(); g.beginPath(); g.rect(x0, 190, w * f, 60); g.clip(); g.fillStyle = '#3fd0ff'; g.fillText(l, x0, 230); g.restore(); g.fillStyle = '#ffd84a'; g.font = `700 18px ${FONT}`; g.fillText('♪ 怪盗之歌 / TOKYO STROLL', 16, 30); t.needsUpdate = true; });
      sofa(r, -3.95, 0.4, 4, Math.PI / 2, 0x7a1f4a); sofa(r, 3.95, 0.4, 4, -Math.PI / 2, 0x7a1f4a); sofa(r, 0, 3.4, 3.2, Math.PI, 0x7a1f4a); table(r, 0, 0.6, { w: 1.6, d: 0.8, h: 0.45, c: 0x111114, items: 4 }); r.box(0.3, 0.02, 0.2, glow(0x4fc3ff), 0.9, 0.45, 0.4);
      r.cyl(0.012, 0.012, 1.4, 0x222, 0.9, 0, -2.6, { seg: 6 }); r.cyl(0.04, 0.03, 0.18, 0x333, 0.9, 1.4, -2.6); const ball = r.box(0, 0.4, 0, mat(0xdddddd, 0.15, 1), 0, r.H - 0.55, 0.6, { geo: new THREE.IcosahedronGeometry(0.2, 1), cast: false });
      r.anim.push((dt) => { ball.rotation.y += dt * 1.2; }); r.light(-2, 2.2, -1, 0xff3fa8, 6, 7); r.light(2, 2.2, -1, 0x3fd0ff, 6, 7); r.lightSpin = 1;
      r.spot('舞台', 0, -2.4, has(/演唱会/)); r.spot('点歌机', 1.2, 1.4, null, { def: 1 }); } },
  cinema: { size: [14, 10, 3.6], floor: ['carpet', '#6a1620', ['#d4a017', '#a8323e']], wall: ['#5a1a22', '#d4a017', '#2a0e12'], light: 'spot', clerk: CL(0x7a1a24, { accent: 0xd4a017 }), warm: 1,
    chat: ['「今天的首映场已经满座了。」', '「爆米花要焦糖味的！」', '「听说这部片的结局有反转。」'],
    build(r, p) { const { W, D } = r; counter(r, -3, -3.2, 5, 0, { c: 0x1b1b1e, top: 0xd4a017, stripe: 0x7a1a24, reg: -1 }); counter(r, 3.6, -3.2, 4, 0, { c: 0x1b1b1e, top: 0xd4a017, reg: 1.2 }); r.box(0.8, 0.9, 0.55, glow(0xffd84a), 2.6, 1.0, -3.3); r.box(0.84, 0.94, 0.58, GLASS, 2.6, 1.0, -3.3, { cast: false });
      r.sign(['上映时刻表', '10:30 东京怪盗　13:10 星之海　16:00 恋爱革命　19:20 机甲都市'], -3, 2.5, -D / 2 + 0.03, 4.4, 0.9, { bg: '#0b0b0d', fg: '#ffd84a' }); r.sign('CONCESSION', 3.6, 2.5, -D / 2 + 0.03, 3, 0.5, { bg: '#7a1a24' });
      [['东京怪盗', '偷走你的心', ['#e60012', '#0b0b0d']], ['星之海', '宇宙爱情', ['#3a6fd8', '#0b1030']], ['恋爱革命', '青春喜剧', ['#ff8fc8', '#7a2a5a']]].forEach((a, i) => poster(r, 'left', -3 + i * 2.2, 1.7, 1.2, 1.7, ...a));
      door(r, 'right', -2.5, 'SCREEN 1'); door(r, 'right', 0.5, 'SCREEN 2'); for (let i = 0; i < 4; i++) { r.cyl(0.03, 0.03, 0.95, 0xd4a017, -4.8 + i * 1.2, 0, -1.2, { m: 0.9, r: 0.3, seg: 8 }); if (i) { const rp = r.cyl(0.02, 0.02, 1.2, 0x8a0a14, -5.4 + i * 1.2, 0.85, -1.2, { seg: 6 }); rp.rotation.z = Math.PI / 2; rp.position.y = 0.85; } } r.solid(-3, -1.2, 3.8, 0.12, 0, 1);
      r.npc(-3, -4.0, 0, { clerk: 1, name: '售票员' }); r.npc(3.6, -4.0, 0, { clerk: 1, name: '店员' }); r.npc(-4.5, -0.6, Math.PI, { name: '情侣' });
      r.spot('售票处', -3, -2.3, null, { def: 1 }); } },
  arcade: { size: [15, 12, 3.2], floor: ['carpet', '#0e0c1a', ['#00e5ff', '#ff3fa8', '#ffd84a', '#7cff5a']], wall: ['#111018', '#00e5ff', '#0b0b12'], light: 'neon', clerk: CL(0x111111, { accent: 0x00e5ff }), dark: 1,
    chat: ['「这台格斗机的排行榜第一是传说中的玩家。」', '「再来一次！就差一点了！」', '「那台娃娃机的爪子今天特别松……」'],
    build(r, p) { const { W, D } = r; for (let i = 0; i < 5; i++) { cabinet(r, -6 + i * 1.0, -1.05, 0, PAL.pop[i]); cabinet(r, -6 + i * 1.0, -1.95, Math.PI, PAL.pop[i + 2]); }
      for (const z of [0.6, 2.0]) { const G = r.grp(-6.9, z, Math.PI / 2); r.box(0.9, 1.0, 1.2, 0xffffff, 0, 0, 0, { parent: G }); const t = screenTex(r, (g, W2, H2) => { g.fillStyle = '#111'; g.fillRect(0, 0, W2, H2); }), sc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ map: t })); sc.position.set(0, 1.55, 0.2); G.add(sc); r.box(0.9, 1.1, 0.4, 0xffffff, 0, 1.0, -0.4, { parent: G }); r.solid(-6.9, z, 0.9, 1.2, Math.PI / 2, 2); const g = t.userData.g, o = z; r.anim.push((dt, tt) => { g.fillStyle = '#16102a'; g.fillRect(0, 0, 256, 160); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, d = ((tt * 1.2 + i * 0.3 + o) % 1) * 70; g.fillStyle = PAL.pop[i % 8]; g.beginPath(); g.arc(128 + Math.cos(a) * d, 80 + Math.sin(a) * d * 0.62, 8, 0, 7); g.fill(); } g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.ellipse(128, 80, 74, 48, 0, 0, 7); g.stroke(); t.needsUpdate = true; }); }
      [[2.6, -3.8], [4.0, -3.8], [5.4, -3.8], [2.6, -1.0], [4.0, -1.0], [5.4, -1.0]].forEach(([x, z], i) => ufo(r, x, z, [0xff3fa8, 0x3fd0ff, 0xffd84a][i % 3]));
      counter(r, -4.5, 3.8, 2.6, 0, { c: 0x15151a, top: 0x00e5ff, stripe: 0xff3fa8 }); r.sign('GAME CENTER', 0, 2.6, -D / 2 + 0.03, 4, 0.6, { bg: '#0b0b12', fg: '#00e5ff', bd: '#ff3fa8' }); r.sign('PRIZE', 4, 2.65, -D / 2 + 0.03, 1.6, 0.45, { bg: '#ff3fa8' });
      r.light(-3.5, 2.5, -1.5, 0x3fd0ff, 8, 9); r.light(4, 2.5, -2.4, 0xff3fa8, 8, 9); r.npc(-4.5, 4.6, Math.PI, { clerk: 1, name: '店员' }); r.npc(-5, -0.2, Math.PI, { name: '玩家' }); r.npc(4.6, 0.25, Math.PI, { name: '情侣' });
      r.spot('格斗街机', -3, -0.2, has(/街机/)); r.spot('抓娃娃机', 3.3, 0.35, sp('ufo')); r.spot('音游机台', -5.7, 1.3, has(/音游/)); r.spot('服务台', -4.5, 2.9, null, { def: 1 }); } },
  figure: { size: [13, 10, 3.2], floor: ['tile', '#eeeef3', '#c7c7d3'], wall: ['#f4f4f8', '#ff4f9a', '#2b2b3a'], light: 'panel', clerk: CL(0xff4f9a), windows: 1,
    chat: ['「这个限定版我排了三个小时的队！」', '「二楼还有更多中古货哦。」', '「扭蛋出了重复的……谁要换？」'],
    build(r, p) { const { W, D } = r; for (const z of [-3.3, -1.5, 0.3]) glassCase(r, -5.9, z, 1.6, Math.PI / 2); wallShelf(r, 'back', -0.2, 6.5, { h: 2.2, lv: 5, label: '新品 · 预约' }); shelf(r, -1.4, -0.3, 3.2, Math.PI / 2, { h: 1.5, lv: 3 }); shelf(r, 1.6, -0.3, 3.2, Math.PI / 2, { h: 1.5, lv: 3 });
      for (let i = 0; i < 5; i++) gacha(r, 6.15, -3.6 + i * 0.6, -Math.PI / 2, [0xe60012, 0x2f8fe0, 0xffd84a, 0x3fb050, 0xff4f9a][i]); r.sign('GACHA', 6.45, 2.0, -2.4, 2, 0.4, { ry: -Math.PI / 2, bg: '#ff4f9a' }); poster(r, 'left', 2.5, 1.7, 1.0, 1.4, '魔法少女', '剧场版 1/7', ['#ff8fc8', '#5a2a7a']);
      counter(r, 3.8, 3.2, 2.6, 0, { c: 0x2b2b3a, top: 0xffffff, stripe: 0xff4f9a }); r.npc(3.8, 4.0, Math.PI, { clerk: 1, name: '店员' }); r.npc(-4.7, -1.5, -Math.PI / 2, { name: '收藏家' });
      r.spot('展示柜', -4.6, -0.6, has(/手办|模型/)); r.spot('扭蛋机', 5.1, -2.4, sp('gacha')); r.spot('柜台', 3.8, 2.3, null, { def: 1 }); } },
  fashion: { size: [14, 11, 3.4], floor: ['marble', '#f2f0ec', '#c8c2b8'], wall: ['#faf8f5', '#c2185b', '#e8e2da'], light: 'spot', clerk: CL(0x1b1b22, { accent: 0xc2185b }), windows: 1,
    chat: ['「这件今年春天超流行的！」', '「试衣间在左边，请随意。」', '「你穿这个颜色很合适。」'],
    build(r, p) { const { W, D } = r; for (const [x, z] of [[-3.3, -2.2], [-3.3, 0.8], [3.3, -0.4], [3.3, 2.0]]) rack(r, x, z, 2.2, 0); wallShelf(r, 'back', -1.2, 5, { kind: 'fold', pal: PAL.cloth, lv: 4, h: 2.0, frame: 0xffffff });
      for (const z of [-4.5, -2.8]) { r.box(1.3, 2.2, 0.05, 0xe8e2da, -6.4, 0, z - 0.85 + 0.85, { ry: 0 }); r.box(0.04, 2.0, 1.4, mat(0xc2185b, 0.95), -5.9, 0.1, z, {}); } r.solid(-6.4, -3.6, 1.2, 3.4); r.sign('FITTING', -5.86, 2.45, -3.6, 1.4, 0.3, { ry: Math.PI / 2, bg: '#c2185b' });
      r.box(1.6, 2.2, 0.04, mat(0xd8e4ec, 0.05, 0.9), 0, 0.15, D / 2 - 0.05, {}); mannequin(r, -4.6, 4.3, Math.PI, 0xc2185b); mannequin(r, 4.6, 4.3, Math.PI, 0x2f4f8f);
      r.box(2.6, 2.6, 0.05, 0xffffff, 5.0, 0, -D / 2 + 0.1); r.box(2.6, 0.02, 1.4, 0xffffff, 5.0, 0, -4.6); for (const x of [3.8, 6.2]) { r.cyl(0.02, 0.02, 1.6, 0x222, x, 0, -3.6, { seg: 6 }); r.box(0.5, 0.5, 0.1, glow(0xffffff), x, 1.6, -3.6, { ry: x < 5 ? 0.6 : -0.6 }); } r.solid(5, -4.6, 2.8, 1.5); r.sign('STUDIO', 5.0, 2.8, -D / 2 + 0.14, 1.4, 0.3, { bg: '#0b0b0d' });
      counter(r, 4.6, 3.2, 2.4, 0, { c: 0xffffff, top: 0x1b1b22 }); r.npc(4.6, 4.0, Math.PI, { clerk: 1, name: '店员' }); r.npc(-1.6, -0.8, -Math.PI / 2, { name: '顾客', long: 1, skirt: 1 });
      r.spot('新品衣架', -1.6, -2.2, sp('outfit')); r.spot('试衣间', -5.2, -1.2, has(/试穿/)); r.spot('摄影棚', 5.0, -2.9, has(/模特/)); r.spot('收银台', 4.6, 2.3, null, { def: 1 }); } },
  dept: { size: [16, 12, 3.8], floor: ['marble', '#efe9de', '#c9b99a'], wall: ['#f7f3ea', '#e60012', '#d9cdb5'], light: 'spot', clerk: CL(0x1b2a44, { accent: 0xe60012, skirt: 1, long: 1 }), warm: 1,
    chat: ['「地下一楼的甜点是限定款哦。」', '「屋顶花园可以看到东京塔。」', '「这一层是女装，男装在五楼。」'],
    build(r, p) { const { W, D } = r; for (const x of [-5, -2]) glassCase(r, x, -2.0, 2.2, 0, ['#ffd84a', '#ff8fc8', '#ffffff', '#c9a227']); for (const x of [3.6, 6.2]) rack(r, x, -1.4, 2.2, Math.PI / 2);
      wallShelf(r, 'back', -3.5, 6, { pal: ['#c0392b', '#ffffff', '#d4a017', '#2e6b48'], label: '伴手礼 · 东京点心', h: 1.8, lv: 4, frame: 0x8a5a34 }); mannequin(r, 5, 2.6, Math.PI, 0x0c0c0e); mannequin(r, 6.3, 2.6, Math.PI, 0xe60012);
      for (const s of [-1, 1]) r.box(1.1, 2.4, 0.08, 0xc9a227, 2.6 + s * 0.58, 0, -D / 2 + 0.05, { m: 0.8, r: 0.25 }); r.sign(['▲ 屋顶花园', 'ROOFTOP'], 2.6, 2.75, -D / 2 + 0.04, 2.0, 0.45, { bg: '#1b2a44' });
      r.cyl(0.05, 0.05, 3.8, 0xe8e2da, 0, 0, 1.2, { seg: 8 }); plant(r, -7.2, 5.2, 1.4); plant(r, 7.2, 5.2, 1.4); r.sign(p.n, 0, 3.0, -D / 2 + 0.04, 3.4, 0.6, { bg: '#e60012' });
      r.npc(-3.5, -3.0, 0, { clerk: 1, name: '店员', ghost: 1 }); r.npc(4.9, -1.4, -Math.PI / 2, { name: '贵妇', long: 1, skirt: 1 });
      r.spot('服装楼层', 4.9, 0.2, sp('outfit')); r.spot('伴手礼柜台', -3.5, -0.9, has(/伴手礼|点心/)); r.spot('电梯', 2.6, -4.9, timed); r.spot('电梯', 2.6, -4.9, has(/屋顶/)); r.spot('服务台', -3.5, -0.9, null, { def: 1 }); } },
  gift: { size: [11, 9, 3.1], floor: ['wood', '#a8835a', '#7a5a3a'], wall: ['#f6efe2', '#c0392b', '#8a5a34'], light: 'lantern', clerk: CL(0x1d3b6e, { accent: 0xd4a017 }), warm: 1, windows: 1,
    chat: ['「人形烧是浅草的名物哦。」', '「这把扇子送给外国朋友最合适。」', '「浴衣可以在这里试穿。」'],
    build(r, p) { const { W, D } = r, P = { pal: ['#c0392b', '#ffffff', '#d4a017', '#2e6b48', '#1d3b6e', '#ff8fc8'], frame: 0x8a5a34 }; wallShelf(r, 'back', -1, 6, { ...P, label: '东京土产', h: 1.9 }); wallShelf(r, 'left', -0.5, 5, P);
      table(r, -0.6, -0.4, { w: 1.6, d: 1.0, h: 0.8, c: 0x8a5a34, items: 0 }); for (let i = 0; i < 12; i++) r.item('box', null, -1.2 + (i % 4) * 0.4, 0.8 + Math.floor(i / 4) * 0.12, -0.6 + (i % 2) * 0.4, r.pick(P.pal), 0.34, 0.11, 0.3); rack(r, 3.6, -1.8, 2.2, Math.PI / 2, ['#1d3b6e', '#c0392b', '#ff8fc8', '#ffffff', '#2e6b48']);
      counter(r, 3.4, 2.6, 2.2, 0, { c: 0x8a5a34, top: 0xe8dcc8 }); r.npc(3.4, 3.4, Math.PI, { clerk: 1, name: '老板娘', long: 1 }); for (let x = -3; x <= 3; x += 2) r.box(0, 0.34, 0, glow(0xff5a3a), x, r.H - 0.7, 0.5, { geo: new THREE.SphereGeometry(0.16, 12, 10), cast: false });
      r.spot('和服架', 2.7, -1.8, sp('outfit')); r.spot('柜台', 3.4, 1.7, null, { def: 1 }); } },
  sport: { size: [14, 11, 3.6], floor: ['rubber', '#2a2c30', '#4a4d52'], wall: ['#e9ecef', '#2e9e4f', '#3a3d42'], light: 'panel', clerk: CL(0x2e9e4f, { bottom: 0x1b1b22, shoe: 0xffffff }),
    chat: ['「今天练腿日，绝不偷懒！」', '「坚持三个月，身体会说谢谢你。」', '「补充蛋白质的时间到了。」'],
    build(r, p) { const { W, D } = r; r.box(9, 2.2, 0.03, mat(0xd8e4ec, 0.05, 0.9), -1.5, 0.2, -D / 2 + 0.05); for (let i = 0; i < 4; i++) { const x = -5 + i * 1.6, z = -3.9; r.box(0.7, 0.18, 1.6, 0x1b1b1e, x, 0, z, { solid: 1 }); r.box(0.66, 0.02, 1.4, 0x333338, x, 0.18, z); for (const s of [-1, 1]) r.box(0.05, 1.2, 0.05, 0x9aa0a8, x + s * 0.32, 0, z - 0.7); r.box(0.6, 0.25, 0.08, 0x222228, x, 1.2, z - 0.7, { rx: -0.4 }); r.box(0.4, 0.15, 0.01, glow(0x4fc3ff), x, 1.27, z - 0.66, { rx: -0.4 }); }
      for (let i = 0; i < 6; i++) { r.box(0.1, 0.1, 0.4, 0x111, 6.4, 0.3 + (i % 3) * 0.35, -3 + Math.floor(i / 3) * 0.9 + (i % 3) * 0.02); } r.box(0.5, 1.2, 2.2, 0x3a3d42, 6.5, 0, -2.6, { solid: 1 }); r.box(1.6, 0.45, 0.4, 0x1b1b1e, 3.4, 0, -0.8, { solid: 1 }); r.cyl(0.02, 0.02, 1.8, 0xb0b0b8, 3.4, 1.25, -0.8, { seg: 6 }).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) r.box(0.7, 0.02, 1.7, ['#2e9e4f', '#2f6fd6', '#e8401c'][i], -5 + i * 1.0, 0, 1.6, { cast: false }); rack(r, -4.6, 3.8, 2.2, 0, ['#1e5bd8', '#ffffff', '#2e9e4f', '#111111']); counter(r, 4.4, 3.4, 2.6, 0, { c: 0x2e9e4f, top: 0xffffff });
      r.sign('NO PAIN NO GAIN', 2.5, 2.9, -D / 2 + 0.04, 4.4, 0.5, { bg: '#2e9e4f' }); r.npc(-3.4, -3.8, Math.PI, { name: '跑步的人', run: 2.8, ghost: 1 }); r.npc(4.4, 4.2, Math.PI, { clerk: 1, name: '教练' });
      r.spot('运动服', -4.6, 2.9, sp('outfit')); r.spot('教练台', 4.4, 2.5, has(/教练/)); r.spot('器械区', -1.8, -2.6, null, { def: 1 }); } },
  flower: { size: [10, 8, 3], floor: ['tile', '#c9a27a', '#a87d58'], wall: ['#f3f6ee', '#57b85a', '#d8cdb8'], light: 'pendant', clerk: CL(0x57b85a, { accent: 0xffffff, long: 1 }), windows: 1, warm: 1,
    chat: ['「这束郁金香今天早上刚到。」', '「送花的时候，记得说出你的心意。」', '「樱花季的花束卖得最好。」'],
    build(r, p) { const { W, D } = r; for (const [x, z, ry] of [[-4.3, -1, Math.PI / 2], [4.3, -1, -Math.PI / 2], [-1, -3.4, 0]]) { const G = r.grp(x, z, ry); for (let t = 0; t < 3; t++) r.box(3.2, 0.05, 0.4, 0x8a5a34, 0, 0.3 + t * 0.4, -0.15 + t * 0.0 - t * 0.12 + 0.24, { parent: G }); for (let i = 0; i < 18; i++) { const bx = -1.4 + (i % 6) * 0.56, t = Math.floor(i / 6), by = 0.35 + t * 0.4, bz = 0.1 - t * 0.12; r.cyl(0.1, 0.08, 0.2, 0x9aa0a8, bx, by, bz, { parent: G, seg: 8, m: 0.6 }); const c = r.pick(PAL.flower); for (let k = 0; k < 5; k++) r.item('ball', G, bx + r.r(-0.08, 0.08), by + 0.3 + r.r(0, 0.15), bz + r.r(-0.08, 0.08), c, 0.09, 0.09, 0.09); } r.solid(x, z, 3.2, 0.8, ry, 1.6); }
      table(r, 0, -0.9, { w: 1.8, d: 0.8, h: 0.85, c: 0xd8cdb8, items: 0 }); for (let i = 0; i < 3; i++) r.cyl(0.05, 0.05, 0.1, PAL.flower[i], -0.5 + i * 0.4, 0.85, -0.7, { rx: Math.PI / 2 }); for (let k = 0; k < 9; k++) r.item('ball', null, 0.4 + r.r(-0.12, 0.12), 0.95 + r.r(0, 0.12), -1 + r.r(-0.1, 0.1), r.pick(PAL.flower), 0.1, 0.1, 0.1);
      plant(r, -4.4, 3.4, 1.3); plant(r, 4.4, 3.4, 1.3); r.npc(0, -1.8, 0, { clerk: 1, name: '店长' }); r.spot('工作台', 0.9, 0, work); r.spot('花架', -2.8, 0.5, null, { def: 1 }); } },
  med: { size: [12, 9, 3.1], floor: ['tile', '#fbfbfb', '#d6e6e4'], wall: ['#ffffff', '#2aa198', '#e6f2f1'], light: 'panel', clerk: CL(0xffffff, { accent: 0x2aa198 }), windows: 1,
    build(r, p) { const { W, D } = r, P = { pal: ['#ffffff', '#2aa198', '#ff8fc8', '#4fc3ff', '#ffd84a'] }; shelf(r, -3.6, 0, 3.2, Math.PI / 2, P); shelf(r, -1.2, 0, 3.2, Math.PI / 2, P); wallShelf(r, 'left', 0.5, 5, P); counter(r, 3, -3.1, 4, 0, { c: 0xffffff, top: 0x2aa198 }); wallShelf(r, 'back', 3, 4, { ...P, kind: 'bottle' });
      r.sign('✚ 药剂师', 3, 2.55, -D / 2 + 0.03, 1.8, 0.45, { bg: '#2aa198' }); r.npc(3, -3.85, 0, { clerk: 1, name: '药剂师', ghost: 1 }); r.spot('药剂师柜台', 3, -2.2, null, { def: 1 }); } },
  bar: { size: [10, 8, 3], floor: ['wood', '#3a2418', '#24160e'], wall: ['#2a1a14', '#d4a017', '#1a100c'], light: 'pendant', clerk: CL(0xffffff, { bottom: 0x111111, accent: 0x111111 }), dark: 1, warm: 1,
    chat: ['「年轻人，东京的夜晚可不只有霓虹灯。」', '「这首曲子是 70 年代的名曲。」', '「……人生嘛，总会有低谷的。」'],
    build(r, p) { const { W, D } = r; counter(r, -1, -1.4, 6, 0, { c: 0x3a2418, top: 0x6b3a1e, h: 1.05, reg: false }); for (let x = -3.6; x <= 1.6; x += 1.05) stool(r, x, -0.6, 0.76, 0x6b1a1a);
      const G = r.grp(-1, -D / 2 + 0.3, 0); r.box(6, 2.2, 0.05, glow(0x6a3a10), 0, 0.3, -0.12, { parent: G }); for (let l = 0; l < 4; l++) { r.box(6, 0.03, 0.3, 0x3a2418, 0, 0.5 + l * 0.48, 0, { parent: G }); for (let px = -2.9; px < 2.9; px += 0.14) r.item('bottle', G, px, 0.53 + l * 0.48, 0, r.pick(['#5a3a10', '#2a5a2a', '#d4a017', '#8a1a1a', '#e8dcc8']), 0.08, r.r(0.25, 0.35), 0.08); } r.solid(-1, -D / 2 + 0.3, 6, 0.5);
      r.box(0.8, 1.5, 0.5, 0x6b3a1e, 4.4, 0, 1.5, { solid: 1, ry: -Math.PI / 2 }); r.box(0.4, 0.6, 0.02, glow(0xff9a3a), 4.14, 0.7, 1.5, { ry: -Math.PI / 2 }); for (const z of [1.2, 2.8]) { table(r, -3.2, z, { round: 1, s: 0.6, h: 0.75, c: 0x1a100c }); }
      for (let x = -3.5; x <= 1.5; x += 1.25) pendant(r, x, -1.4, 0xffa040); r.npc(-1, -2.2, 0, { clerk: 1, name: '酒保', ghost: 1 }); r.npc(1.55, -0.6, Math.PI, { sit: 0.76, name: '常客', top: 0x2b2f3a }); r.spot('吧台', -1, -0.2, null, { def: 1 }); } },
  bank: { size: [10, 8, 3.1], floor: ['tile', '#d6d9dd', '#b8bcc2'], wall: ['#f2f4f6', '#44546a', '#c9ced4'], light: 'panel',
    build(r, p) { const { W, D } = r; for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6; r.box(1.0, 1.6, 0.6, 0x44546a, x, 0, -D / 2 + 0.35, { solid: 1 }); r.box(0.5, 0.36, 0.02, glow(0x4fc3ff), x, 1.15, -D / 2 + 0.66, { rx: -0.2 }); r.box(0.4, 0.12, 0.25, 0x222, x, 0.95, -D / 2 + 0.72); } r.sign('ATM · 24H', 0, 2.4, -D / 2 + 0.03, 2.4, 0.45, { bg: '#44546a' }); sofa(r, 4.1, 0.6, 2.4, -Math.PI / 2, 0x44546a); plant(r, -4.3, 3.3); r.spot('ATM', 0, -2.6, null, { def: 1 }); } },
  relax: { size: [10, 8, 2.9], floor: ['wood', '#c9a77c', '#a8835a'], wall: ['#f1e6d6', '#8d6e63', '#c9b393'], light: 'pendant', clerk: CL(0xf1e6d6, { accent: 0x8d6e63 }), warm: 1,
    build(r, p) { const { W, D } = r; for (const x of [-3, 0]) { r.box(0.8, 0.62, 1.9, 0x8d6e63, x, 0, -2.4, { solid: 1 }); r.box(0.78, 0.1, 1.85, 0xffffff, x, 0.62, -2.4); r.box(0.05, 2.0, 2.2, mat(0xe8dcc8, 0.95), x + 0.75, 0.1, -2.4, { solid: 1 }); } counter(r, 3.2, 1.5, 2, Math.PI / 2, { c: 0x8d6e63, top: 0xe8dcc8 }); plant(r, -4.3, 3.3, 1.2); plant(r, 4.3, -3.3, 1.2);
      r.npc(4.0, 1.5, -Math.PI / 2, { clerk: 1, name: '前台' }); r.spot('前台', 2.3, 1.5, null, { def: 1 }); } },
  music: { size: [12, 9, 3.2], floor: ['wood', '#6b4a2e', '#4a3220'], wall: ['#24201c', '#e6b800', '#151210'], light: 'spot', clerk: CL(0x2a2a2a, { accent: 0xe6b800, glasses: 1 }), dark: 1, warm: 1,
    chat: ['「这张是 1959 年的原版，声音很温暖。」', '「黑胶就是要整面听完才有味道。」', '「试听台的耳机音质很棒哦。」'],
    build(r, p) { const { W, D } = r; for (const [x, z] of [[-3, -1], [-3, 1.4], [0, -1], [0, 1.4]]) { r.box(1.6, 0.8, 0.8, 0x4a3220, x, 0, z, { solid: 1 }); for (let i = 0; i < 18; i++) r.item('box', null, x - 0.7 + i * 0.082, 0.8, z, r.pick(PAL.pop.concat(PAL.book)), 0.012, 0.31, 0.31, 0); }
      for (const side of ['left', 'back']) { const len = side === 'left' ? D - 1 : W - 4; for (let i = 0; i < 24; i++) r.wallItem(side, (side === 'left' ? -D / 2 + 0.8 : -W / 2 + 1) + (i % 12) * (len / 12), 1.4 + Math.floor(i / 12) * 0.5, (x, y, z, ry) => { const m = r.box(0.36, 0.36, 0.02, r.pick([0xe60012, 0x2f6fd6, 0xe6b800, 0x1b1b22, 0xe8e2d0, 0x3fb050]), x, y, z, { ry, cast: false }); m.translateZ(0.02); }); }
      r.box(1.6, 0.9, 0.6, 0x1b1b1e, 4.4, 0, -2.8, { solid: 1, ry: -Math.PI / 2 }); const tt = r.cyl(0.2, 0.2, 0.02, 0x111111, 4.4, 0.92, -2.4); r.anim.push(dt => tt.rotation.y += dt * 3.5); r.box(0, 0.2, 0, mat(0x111111), 4.4, 0.95, -3.2, { geo: new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI) });
      counter(r, 4, 2.8, 2.2, 0, { c: 0x4a3220, top: 0x2a2a2a }); poster(r, 'right', 0.2, 1.7, 1.0, 1.4, 'JAZZ NIGHT', 'LIVE 每周五', ['#e6b800', '#3a1e10']); r.npc(4, 3.6, Math.PI, { clerk: 1, name: '店长' }); r.npc(-1.5, 0.2, Math.PI / 2, { name: '乐迷' });
      r.spot('试听台', 3.5, -2.6, has(/试听/)); r.spot('收银台', 4, 1.9, null, { def: 1 }); } },
  home: { size: [9, 8, 2.7], floor: ['wood', '#b88a5a', '#8a6440'], wall: ['#f4efe6', '#c9b89a', '#e6dccb'], light: 'pendant', warm: true, clerk: CL(0xffffff), chat: ['「……」'],
    build(r, p) {
      const H = p.home || { parcels: 0, deco: [] }, has = k => H.deco.includes(k), m = re => o => re.test(o.l), D = 8;
      r.cyl(0.4, 0.4, 0.05, glow(0xfff6e8), 0, 2.62, -0.8, { cast: false }); r.light(0, 2.4, -0.8, 0xfff0dc, 6, 10);
      // 床
      r.box(2.3, 0.32, 1.5, 0x7a5a3a, -3.25, 0, -3.15, { solid: true }); r.box(2.2, 0.16, 1.42, 0xf4f4f0, -3.25, 0.32, -3.15); r.box(1.5, 0.12, 1.46, 0x2f4f8f, -2.9, 0.46, -3.15); r.box(0.5, 0.14, 0.9, 0xffffff, -4.1, 0.48, -3.15); r.box(0.08, 0.9, 1.5, 0x7a5a3a, -4.42, 0, -3.15);
      r.spot('床', -3.0, -2.1, m(/睡觉/));
      // 书桌与电脑
      r.box(1.7, 0.05, 0.7, 0xd9c7a8, 2.9, 0.72, -3.55, { solid: true }); for (const sx of [-0.8, 0.8]) r.box(0.05, 0.72, 0.66, 0x6b5a45, 2.9 + sx, 0, -3.55);
      r.box(0.8, 0.5, 0.05, 0x15151a, 2.9, 0.8, -3.75); r.box(0.72, 0.42, 0.01, glow(0x4fa3ff), 2.9, 0.84, -3.72); r.box(0.45, 0.02, 0.15, 0x2a2a2a, 2.9, 0.77, -3.35);
      r.box(0.5, 0.45, 0.5, 0x2a2c30, 2.9, 0, -2.85); r.box(0.5, 0.5, 0.06, 0x2a2c30, 2.9, 0.45, -2.6);
      r.spot('书桌 · 电脑', 2.9, -2.2, m(/自习|网购/), { def: 1 });
      // 书架
      r.box(0.35, 1.8, 1.4, 0x8a6a4a, 4.25, 0, -3.1, { solid: true }); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) r.item('box', null, 4.18, 0.08 + i * 0.44, -3.62 + j * 0.17, r.pick(PAL.book), 0.25, 0.3, 0.12);
      // 衣柜
      r.box(0.62, 2.1, 1.8, 0xc9b08a, -4.18, 0, 0.6, { solid: true }); r.box(0.02, 1.9, 0.02, 0x6b5a45, -3.86, 0.1, 0.6); r.spot('衣柜', -3.4, 0.6, m(/换衣服/));
      // 厨房
      r.box(0.7, 0.9, 2.4, 0xe8e4dc, 4.12, 0, 0.9, { solid: true }); r.box(0.72, 0.04, 2.42, 0x9aa0a6, 4.12, 0.9, 0.9, { m: 0.6, r: 0.3 }); r.box(0.4, 0.05, 0.5, 0x6f757c, 4.12, 0.92, 0.4); r.box(0.5, 0.02, 0.5, 0x15151a, 4.12, 0.93, 1.5); r.box(0.7, 1.5, 0.65, 0xf2f2f2, 4.12, 0, 2.5, { solid: true });
      r.spot('厨房', 3.4, 1.1, m(/做饭/));
      // 矮桌与地毯
      r.box(2.6, 0.01, 1.8, 0xc76b4a, -0.2, 0, -0.6, { cast: false }); r.box(1.1, 0.06, 0.7, 0x8a6a4a, -0.2, 0.3, -0.6, { solid: true }); for (const [a, b] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) r.box(0.06, 0.3, 0.06, 0x6b5a45, -0.2 + a, 0, -0.6 + b);
      r.cyl(0.05, 0.04, 0.1, 0xffffff, -0.1, 0.36, -0.6);
      // 玄关与包裹
      r.box(1.9, 0.12, 1.2, 0x8f8a80, 0, 0, D / 2 - 0.6, { cast: false }); r.box(0.35, 0.9, 1.1, 0x8a6a4a, -1.6, 0, D / 2 - 0.7, { solid: true });
      for (let i = 0; i < Math.min(6, H.parcels); i++) { const s = 0.38 + (i % 3) * 0.08, x = 1.5 + (i % 2) * 0.55, y = Math.floor(i / 2) * 0.42, z = D / 2 - 1.5 + (i % 3) * 0.1; r.box(s * 1.3, s, s, 0xc8955a, x, y, z, { ry: i * 0.3 }); r.box(s * 1.3 + 0.01, 0.01, 0.08, 0xe8e0c8, x, y + s, z, { ry: i * 0.3 }); }
      if (H.parcels) r.solid(1.8, D / 2 - 1.5, 1.3, 0.7);
      r.spot(H.parcels ? `包裹 ×${H.parcels}` : '玄关', 1.0, D / 2 - 2.1, m(/拆包裹/));
      // 网购家具
      if (has('plant')) { r.cyl(0.25, 0.2, 0.45, 0xd8d0c0, -4.0, 0, -1.4); for (let i = 0; i < 7; i++) r.box(0.45, 0.04, 0.3, 0x2f7a3a, -4.0 + Math.cos(i) * 0.2, 0.6 + i * 0.12, -1.4 + Math.sin(i * 2) * 0.2, { ry: i * 0.9, rx: 0.4 }); r.solid(-4.0, -1.4, 0.6, 0.6); r.spot('植物', -3.3, -1.4, m(/浇水/)); }
      if (has('poster')) poster(r, 'right', -1.4, 1.6, 0.8, 1.1, 'PHANTOM', 'TAKE YOUR HEART', ['#e60012', '#0b0b0d']);
      if (has('lamp')) { r.cyl(0.18, 0.18, 0.04, 0x2a2a2a, -1.9, 0, -3.6); r.cyl(0.02, 0.02, 1.5, 0x2a2a2a, -1.9, 0, -3.6); r.cyl(0.18, 0.25, 0.3, glow(0xffe2b0), -1.9, 1.5, -3.6); r.light(-1.9, 1.6, -3.3, 0xffc890, 5, 6); r.solid(-1.9, -3.6, 0.4, 0.4); }
      if (has('sofa')) { r.box(1.0, 0.45, 0.9, 0x5a8a4a, -1.8, 0, 1.0, { solid: true }); r.box(1.0, 0.4, 0.3, 0x4f7a42, -1.8, 0.45, 0.7); r.spot('懒人沙发', -1.8, 1.9, m(/沙发/)); }
      if (has('aquarium')) { r.box(1.0, 0.7, 0.4, 0x2a2c30, 0.8, 0, -3.65, { solid: true }); r.box(0.95, 0.5, 0.36, glow(0x3fb6d8), 0.8, 0.72, -3.65); for (let i = 0; i < 5; i++) r.item('ball', null, 0.45 + i * 0.17, 0.85 + (i % 2) * 0.15, -3.6, PAL.pop[i], 0.08, 0.05, 0.03); r.spot('鱼缸', 0.8, -2.9, m(/鱼缸/)); }
      if (has('console')) { r.box(1.3, 0.45, 0.45, 0x2a2c30, -0.9, 0, -3.7, { solid: true }); r.box(1.2, 0.7, 0.05, 0x0b0b0d, -0.9, 0.5, -3.78); r.box(1.1, 0.62, 0.01, glow(0x7a4fff), -0.9, 0.54, -3.75); r.box(0.3, 0.06, 0.22, 0xf2f2f2, -0.6, 0.45, -3.6); r.spot('电视 · 游戏机', -0.9, -2.7, m(/游戏/)); }
    } },
};
THEMES.sell = THEMES.figure;
export const hasInterior = act => !!THEMES[act];

function floorTex(r, [k, a, b]) {
  return canvasTex(256, 256, (g, W) => {
    g.fillStyle = a; g.fillRect(0, 0, W, W);
    if (k === 'tile') { g.strokeStyle = b; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, W); g.moveTo(0, i * 64); g.lineTo(W, i * 64); g.stroke(); } }
    else if (k === 'checker') { g.fillStyle = b; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 64, j * 64, 64, 64); }
    else if (k === 'wood') { for (let j = 0; j < 8; j++) { const off = (j % 2) * 96; for (let i = -1; i < 2; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.08})`; g.fillRect(off + i * 192, j * 32, 192, 32); } g.fillStyle = b; g.fillRect(0, j * 32, W, 2); g.fillRect(off, j * 32, 2, 32); g.fillRect(off + 192 - W, j * 32, 2, 32); } }
    else if (k === 'carpet') { for (let i = 0; i < 46; i++) { g.strokeStyle = g.fillStyle = b[i % b.length]; g.globalAlpha = 0.55; g.lineWidth = 3; const x = Math.random() * W, y = Math.random() * W, s = 4 + Math.random() * 9; if (i % 3 === 0) { g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); } else if (i % 3 === 1) { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y + s); g.lineTo(x - s, y + s); g.closePath(); g.stroke(); } else { g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x, y - s, x + s, y); g.stroke(); } } g.globalAlpha = 1; }
    else if (k === 'marble') { g.strokeStyle = b; g.globalAlpha = 0.35; for (let i = 0; i < 9; i++) { g.lineWidth = 0.5 + Math.random() * 1.5; g.beginPath(); let x = Math.random() * W, y = 0; g.moveTo(x, y); while (y < W) { x += (Math.random() - 0.5) * 40; y += 20; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 0.6; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.globalAlpha = 1; }
    else if (k === 'rubber') { g.fillStyle = b; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * W, Math.random() * W, 2, 2); g.strokeStyle = '#1a1b1e'; g.lineWidth = 3; g.strokeRect(0, 0, W, W); }
  }, r.tex);
}
function wallTex(r, [base, stripe, low]) { return canvasTex(256, 256, (g, W) => { g.fillStyle = base; g.fillRect(0, 0, W, W); g.fillStyle = low; g.fillRect(0, W * 0.7, W, W * 0.3); g.fillStyle = stripe; g.fillRect(0, W * 0.66, W, W * 0.04); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, W * 0.97, W, W * 0.03); }, r.tex); }

export class Interior {
  constructor(p, act, opts) {
    const T = THEMES[act], [W, D, H] = T.size, r = new Room(W, D, H, p.id || p.n); this.p = p; this.T = T; this.opts = opts; Object.assign(this, { W, D, ceil: H });
    // 地板、墙、天花板
    const ft = floorTex(r, T.floor); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(W / 2, D / 2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ft, roughness: T.floor[0] === 'marble' ? 0.25 : 0.7 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; r.g.add(fl);
    for (const [side, len] of [['back', W], ['front', W], ['left', D], ['right', D]]) { const wt = wallTex(r, T.wall); wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(len / 3, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9 })); r.wallItem(side, 0, H / 2, (x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; m.translateZ(-0.03); }); m.receiveShadow = true; r.g.add(m); }
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(T.dark ? 0x141218 : 0xf0efea, 0.9, 0, T.dark ? 0x0a090c : 0x77756f)); cl.rotation.x = Math.PI / 2; cl.position.y = H; r.g.add(cl);
    if (T.light === 'panel') for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3) for (let z = -D / 2 + 1.5; z < D / 2 - 0.5; z += 2.5) r.box(1.4, 0.04, 0.45, glow(0xffffff), x, H - 0.04, z, { cast: false });
    if (T.light === 'spot') for (let x = -W / 2 + 1.5; x < W / 2; x += 2.2) for (let z = -D / 2 + 1.5; z < D / 2; z += 2.6) r.cyl(0.1, 0.1, 0.05, glow(T.warm ? 0xffe2b0 : 0xffffff), x, H - 0.05, z, { cast: false, seg: 10 });
    if (T.light === 'neon') for (const [z, c] of [[-D / 2 + 0.06, 0xff3fa8], [D / 2 - 0.06, 0x00e5ff]]) r.box(W - 0.4, 0.06, 0.06, glow(c), 0, H - 0.3, z, { cast: false });
    if (T.light === 'lantern' || T.light === 'pendant') for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.2) r.box(1.2, 0.04, 0.4, glow(0xffe8c8), x, H - 0.04, D / 2 - 1.6, { cast: false });
    // 入口：玻璃门与橱窗透出街景光
    this.outMat = new THREE.MeshBasicMaterial({ color: 0xdff1ff }); const dz = D / 2 - 0.04;
    r.box(2.0, 2.4, 0.02, this.outMat, 0, 0, dz, { cast: false }); for (const s of [-1, 0, 1]) r.box(0.07, 2.45, 0.08, 0x2a2c30, s * 1.0, 0, dz - 0.02, { m: 0.6, r: 0.3 }); r.box(2.1, 0.08, 0.08, 0x2a2c30, 0, 2.4, dz - 0.02); r.box(1.8, 0.02, 1.0, 0x3a3d42, 0, 0, D / 2 - 0.6, { cast: false });
    r.sign(['EXIT', '出口'], 0, 2.72, dz - 0.03, 0.9, 0.32, { bg: '#1f8a3a', ry: Math.PI });
    if (T.windows) for (const s of [-1, 1]) { r.box(W / 2 - 2.2, 1.7, 0.02, this.outMat, s * (W / 4 + 0.5), 0.75, dz, { cast: false }); r.box(W / 2 - 2.0, 0.08, 0.1, 0x2a2c30, s * (W / 4 + 0.5), 0.71, dz - 0.03); r.box(W / 2 - 2.0, 0.08, 0.1, 0x2a2c30, s * (W / 4 + 0.5), 2.45, dz - 0.03); }
    T.build(r, p); r.finish(); this.boxes = r.boxes; this.anim = r.anim; this.tex = r.tex;
    // 选项分配到互动点
    for (const s of r.spots) s.idx = [];
    opts.forEach((o, i) => { const s = r.spots.find(s => s.match && s.match(o)) || r.spots.find(s => s.def) || r.spots[0]; s.idx.push(i); });
    const seen = new Map(); this.spots = []; for (const s of r.spots) { if (!s.idx.length) continue; const k = s.name + s.x + s.z; if (seen.has(k)) { seen.get(k).idx.push(...s.idx); continue; } seen.set(k, s); this.spots.push(s); }
    this.spots.push({ name: '离开', exit: true, x: 0, z: D / 2 - 0.9, y: 2.0 });
    for (const s of this.spots) { s.mark = this.marker(s.name, s.exit); s.mark.position.set(s.x, s.y, s.z); r.g.add(s.mark); s.idx?.sort((a, b) => a - b); }
    // 店员与客人
    this.npcs = r.npcs.map(n => { const R = r.R, look = n.clerk ? { ...T.clerk, skin: SKIN[Math.floor(R() * 4)], hair: HAIR[Math.floor(R() * 3)] } : { top: Number('0x' + r.pick(PAL.cloth).slice(1)), bottom: [0x22232b, 0x3a4a6a, 0x5a5a5a, 0x6b5a45][Math.floor(R() * 4)], skin: SKIN[Math.floor(R() * 4)], hair: HAIR[Math.floor(R() * HAIR.length)], long: R() < 0.4, ...n };
      const m = makeHuman(look); m.position.set(n.x, 0, n.z); m.rotation.y = n.yaw; r.g.add(m); return { ...n, model: m, y0: n.yaw, st: n.sit ? { sit: n.sit } : null, t: R() * 10 }; });
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(T.dark ? 0x0b0a10 : 0x202024); this.scene.add(r.g);
    const hemi = new THREE.HemisphereLight(T.warm ? 0xfff0dc : 0xf4f8ff, T.dark ? 0x3a3048 : 0x8a8078, T.dark ? 1.4 : 1.7); this.scene.add(hemi);
    const dl = new THREE.DirectionalLight(T.warm ? 0xffe6c4 : 0xffffff, T.dark ? 0.5 : 1.3); dl.position.set(W * 0.15, H + 5, D * 0.25); dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024); Object.assign(dl.shadow.camera, { left: -W / 2 - 1, right: W / 2 + 1, top: D / 2 + 1, bottom: -D / 2 - 1, near: 1, far: 20 }); dl.shadow.bias = -0.0005; dl.shadow.normalBias = 0.04; this.scene.add(dl, dl.target);
    this.pl = r.lights.slice(0, 3).map(([x, y, z, c, i, d]) => { const l = new THREE.PointLight(c, i * 2.5, d * 1.4, 1.4); l.position.set(x, y, z); this.scene.add(l); return l; }); this.spin = r.lightSpin;
    this.spawn = T.spawn ? { x: T.spawn[0], z: T.spawn[1] } : { x: 0, z: D / 2 - 2.4 };
  }
  marker(text, exit) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 96; const g = c.getContext('2d');
    g.font = `900 34px ${FONT}`; const w = Math.min(240, g.measureText(text).width + 30);
    g.save(); g.translate(78, 12); g.transform(1, 0, -0.18, 1, 0, 0); g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w + 20, 52); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(2, 2, w + 16, 48); g.restore();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 96, 39, 230);
    g.save(); g.translate(44, 44); g.rotate(Math.PI / 4); g.fillStyle = exit ? '#1f8a3a' : '#e60012'; g.fillRect(-24, -24, 48, 48); g.strokeStyle = '#0b0b0d'; g.lineWidth = 5; g.strokeRect(-24, -24, 48, 48); g.restore();
    g.fillStyle = '#fff'; g.font = '900 34px Arial'; g.textAlign = 'center'; g.fillText(exit ? '⇧' : '!', 44, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tex?.push(t);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.25, 0.375, 1); s.renderOrder = 20; s.center.set(0.14, 0.5); return s;
  }
  collide(p, rad) {
    for (const b of this.boxes) { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= rad) continue;
      if (d > 1e-4) { p.x = cx + dx / d * rad; p.z = cz + dz / d * rad; } else { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e), i = e.indexOf(m); if (i === 0) p.x = b.x0 - rad; else if (i === 1) p.x = b.x1 + rad; else if (i === 2) p.z = b.z0 - rad; else p.z = b.z1 + rad; } }
    p.x = clamp(p.x, -this.W / 2 + rad, this.W / 2 - rad); p.z = clamp(p.z, -this.D / 2 + rad, this.D / 2 - rad);
  }
  inBuilding() { return false; }
  buildingAt(x, z) { if (Math.abs(x) > this.W / 2 - 0.25 || Math.abs(z) > this.D / 2 - 0.25) return { h: 99 }; for (const b of this.boxes) if (b.h > 1.75 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b; return null; }
  near(pos) {
    let best = null, bd = 1.45; for (const s of this.spots) { const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < bd) { bd = d; best = s; } }
    for (const s of this.spots) s.mark.scale.set(s === best ? 1.45 : 1.25, s === best ? 0.435 : 0.375, 1);
    if (best) return { type: 'spot', s: best, text: best.exit ? '离开' : best.name, sub: best.exit ? `回到街上 · ${this.p.n}` : best.idx.map(i => this.opts[i].l.replace(/（.*?）/, '')).slice(0, 3).join(' / ') };
    for (const n of this.npcs) if (Math.hypot(n.x - pos.x, n.z - pos.z) < (n.clerk ? 1.6 : 1.4)) return { type: 'inpc', n, text: '搭话', sub: n.name };
    return null;
  }
  line(n) { const L = this.T.chat || ['「欢迎光临。」']; return n.clerk ? (n.line = (n.line || 0) + 1, L[(n.line - 1) % L.length].replace(/^「/, '「').replace(/」$/, '」')) : L[Math.floor(Math.random() * L.length)]; }
  update(dt, t, pos, night, cam) {
    for (const f of this.anim) f(dt, t);
    this.outMat.color.setHex(night > 0.6 ? 0x2a3566 : night > 0.3 ? 0xffb98a : 0xdff1ff);
    for (const s of this.spots) { s.mark.position.y = s.y + Math.sin(t * 2.6 + s.x) * 0.05; if (cam) s.mark.material.opacity = clamp((cam.distanceTo(s.mark.position) - 1.6) / 1.4, 0, 1); }
    if (this.spin) this.pl.forEach((l, i) => { l.position.x = Math.cos(t * 0.8 + i * 3.1) * 2.2; l.position.z = Math.sin(t * 0.8 + i * 3.1) * 1.6; });
    for (const n of this.npcs) {
      if (n.run) { animateHuman(n.model, n.run, dt, t + n.t); continue; }
      const d = Math.hypot(pos.x - n.x, pos.z - n.z), want = d < 3 && !n.sit ? Math.atan2(pos.x - n.x, pos.z - n.z) : n.y0; let a = want - n.model.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); n.model.rotation.y += a * Math.min(1, dt * 3);
      animateHuman(n.model, 0, dt, t + n.t, n.st);
    }
  }
  mini(cv, pos, yaw) {
    const g = cv.getContext('2d'), S = cv.width, k = S * 0.74 / Math.max(this.W, this.D), X = x => S / 2 + x * k, Z = z => S / 2 + z * k;
    g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, S, S); g.fillStyle = '#7a0a12'; g.fillRect(X(-this.W / 2), Z(-this.D / 2), this.W * k, this.D * k); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(X(-this.W / 2), Z(-this.D / 2), this.W * k, this.D * k);
    g.fillStyle = '#d9d4cc'; for (const b of this.boxes) g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k);
    g.fillStyle = '#1f8a3a'; g.fillRect(X(-1), Z(this.D / 2) - 3, 2 * k, 6);
    for (const s of this.spots) { g.save(); g.translate(X(s.x), Z(s.z)); g.rotate(Math.PI / 4); g.fillStyle = s.exit ? '#1f8a3a' : '#e60012'; g.strokeStyle = '#000'; g.lineWidth = 2; g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10); g.restore(); }
    for (const n of this.npcs) { g.fillStyle = n.clerk ? '#4fc3ff' : '#ffd84a'; g.beginPath(); g.arc(X(n.x), Z(n.z), 3.5, 0, 7); g.fill(); }
    g.save(); g.translate(X(pos.x), Z(pos.z)); g.rotate(-yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = '#fff'; g.font = `900 13px ${FONT}`; g.textAlign = 'center'; g.fillText(this.p.n.slice(0, 12), S / 2, S - 14);
  }
  dispose() { this.scene.traverse(o => { if (o.geometry && !Object.values(IG).includes(o.geometry)) o.geometry.dispose(); if (o.isSprite) o.material.dispose(); if (o.material && o.material.map && o.material !== IM) o.material.dispose(); }); for (const t of this.tex) t.dispose(); }
}
