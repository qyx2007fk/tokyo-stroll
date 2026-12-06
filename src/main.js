import * as THREE from 'three';
import { loadDistrict, BOUND } from './world.js';
import { Player, Crowd, Traffic, makeHuman, animateHuman } from './chars.js';
import { Game, DISTRICTS, CONFIDANTS, ACTS, PERIODS, STATS, ITEMS, OUTFITS, GACHA, PLUSH, LIKES, DECO, NET_ITEMS } from './game.js';
import { TransitUI, stationFor, route } from './transit.js';
import { UI } from './ui.js';
import { Interior, hasInterior } from './interior.js';
import { Sfx } from './audio.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
const GFX = new URLSearchParams(location.search).get('gfx');
let pixelRatio = GFX === 'low' ? 0.4 : Math.min(devicePixelRatio, isTouch ? 1.5 : 2), fpsT = 0, fpsN = 0;
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = !isTouch && GFX !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x9fc8ea, 120, 620);
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 1500);
const hemi = new THREE.HemisphereLight(0xffffff, 0x777788, 1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 500 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.35; sun.shadow.radius = 2.5;
scene.add(sun, sun.target);
// 玩家附近的路灯实时光源（夜晚）
const lampLights = isTouch ? [] : [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffd9a0, 0, 26, 1.6); scene.add(l); return l; });
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, time: { value: 0 }, cloud: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top, bot, sunCol, sunDir, moonDir, cloud; uniform float night, time; varying vec3 d;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*ns(p); p = p*2.03+7.1; a *= 0.5; } return s; }
    void main(){ vec3 n = normalize(d); float h = n.y;
      vec3 c = mix(bot, top, smoothstep(-0.05, 0.55, h));
      float sd = max(dot(n, sunDir), 0.0);
      c += sunCol * (pow(sd, 6.0) * 0.22 + pow(sd, 60.0) * 0.5) * (1.0 - night);
      c += sunCol * smoothstep(0.9993, 0.9996, sd) * 3.0 * (1.0 - night);
      float md = max(dot(n, moonDir), 0.0); c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9990, 0.9993, md) * 1.6 + pow(md, 200.0) * 0.25) * night;
      vec3 g = floor(n * 190.0); float st = step(0.9965, fract(sin(dot(g, vec3(12.98, 78.23, 37.71))) * 43758.5)); c += vec3(st) * night * smoothstep(0.05, 0.4, h) * 0.9;
      if (h > 0.0) { vec2 uv = n.xz / (h + 0.12) * 1.3 + vec2(time * 0.006, time * 0.002); float cl = smoothstep(0.5, 0.82, fbm(uv)) * smoothstep(0.0, 0.2, h);
        c = mix(c, cloud + sunCol * pow(sd, 8.0) * 0.35 * (1.0 - night), cl * 0.85); }
      gl_FragColor = vec4(c, 1.0); }` }));
sky.renderOrder = -100; scene.add(sky);
// 时间轴关键帧（小时）：天空、太阳、环境光、夜晚程度
const KEYS = [
  { h: 0, top: 0x050818, bot: 0x1c1a3c, sun: 0x8fa6ff, si: 0.35, hi: 0.5, hc: 0x8c93ff, hg: 0x2e2548, cl: 0x24243e, n: 1 },
  { h: 5, top: 0x0a1030, bot: 0x3a2f55, sun: 0x8fa6ff, si: 0.3, hi: 0.5, hc: 0x9aa0ff, hg: 0x35284a, cl: 0x33304e, n: 1 },
  { h: 6.3, top: 0x4a6fb5, bot: 0xffb37a, sun: 0xffa060, si: 1.1, hi: 0.7, hc: 0xffe6d6, hg: 0x6a5a66, cl: 0xffc9a8, n: 0.45 },
  { h: 8, top: 0x4f9be0, bot: 0xc6e3f5, sun: 0xfff1dc, si: 2.3, hi: 1.0, hc: 0xffffff, hg: 0x86868c, cl: 0xffffff, n: 0 },
  { h: 12.5, top: 0x2f83dc, bot: 0xb2d9f5, sun: 0xffffff, si: 2.7, hi: 1.1, hc: 0xffffff, hg: 0x8a8a90, cl: 0xffffff, n: 0 },
  { h: 16, top: 0x4a8fd6, bot: 0xd8e2e8, sun: 0xffe9c4, si: 2.4, hi: 1.0, hc: 0xfff6ea, hg: 0x8a847e, cl: 0xfff4e2, n: 0 },
  { h: 17.6, top: 0x5a5fae, bot: 0xffa25e, sun: 0xff9448, si: 1.9, hi: 0.75, hc: 0xffd9c2, hg: 0x6a5060, cl: 0xffb48a, n: 0.4 },
  { h: 18.6, top: 0x2b2f6e, bot: 0xe0705a, sun: 0xff6a3a, si: 0.9, hi: 0.6, hc: 0xc9b4e6, hg: 0x4a3a5c, cl: 0x8a5a78, n: 0.8 },
  { h: 19.6, top: 0x0a1030, bot: 0x3c2f66, sun: 0x8fa6ff, si: 0.3, hi: 0.52, hc: 0x9aa0ff, hg: 0x35284a, cl: 0x2c2a4a, n: 1 },
  { h: 24, top: 0x050818, bot: 0x1c1a3c, sun: 0x8fa6ff, si: 0.35, hi: 0.5, hc: 0x8c93ff, hg: 0x2e2548, cl: 0x24243e, n: 1 },
];
const RANGE = [[8.5, 12], [12.5, 16.6], [17.2, 19], [19.8, 23.6]];
const ca = new THREE.Color(), cb = new THREE.Color(), sunDir = new THREE.Vector3(0.5, 0.75, 0.35), sunV = new THREE.Vector3(), moonV = new THREE.Vector3();
let clock = 13, clockGoal = null, nightK = 0;
const mixHex = (a, b, t, out) => out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);
function applyEnv(snap) { const r = RANGE[game.s.period]; if (snap || clock < r[0] || clock > r[1]) clockGoal = r[0] + (clock > r[0] ? 24 : 0); if (snap) { clock = r[0]; clockGoal = null; } updateEnv(0); }
function clockText() { const h = clock % 24, m = Math.floor(h % 1 * 60); return `${String(Math.floor(h)).padStart(2, '0')}:${String(m - m % 5).padStart(2, '0')}`; }
function updateEnv(dt) {
  if (clockGoal !== null) { clock += Math.max(0.6, (clockGoal - clock) * 2.2) * dt; if (clock >= clockGoal) { clock = clockGoal % 24; clockGoal = null; } }
  else clock = Math.min(RANGE[game.s.period][1], clock + dt / 75);
  const h = clock % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h), L = (k) => a[k] + (b[k] - a[k]) * t, U = sky.material.uniforms;
  mixHex(a.top, b.top, t, U.top.value); mixHex(a.bot, b.bot, t, U.bot.value); mixHex(a.cl, b.cl, t, U.cloud.value); mixHex(a.sun, b.sun, t, sun.color); U.sunCol.value.copy(sun.color);
  scene.fog.color.copy(U.bot.value); mixHex(a.hc, b.hc, t, hemi.color); mixHex(a.hg, b.hg, t, hemi.groundColor); hemi.intensity = L('hi') * 1.15;
  const sa = (h - 5.8) / 12.6 * Math.PI, ma = ((h + 24 - 18.4) % 24) / 11.6 * Math.PI;
  sunV.set(Math.cos(sa) * 0.85, Math.sin(sa), 0.42).normalize(); moonV.set(Math.cos(ma) * 0.6, Math.max(0.25, Math.sin(ma)) , -0.5).normalize();
  const day = sunV.y > 0.04; sunDir.copy(day ? sunV : moonV); if (sunDir.y < 0.16) { sunDir.y = 0.16; sunDir.normalize(); }
  sun.intensity = L('si') * (day ? Math.min(1, (sunV.y - 0.04) / 0.12) : Math.min(1, (0.04 - sunV.y) / 0.2));
  U.sunDir.value.copy(sunV); U.moonDir.value.copy(moonV); nightK = L('n'); U.night.value = Math.max(0, Math.min(1, (nightK - 0.5) * 2)); U.time.value = time;
  renderer.toneMappingExposure = 1.05 + nightK * 0.25;
  if (world) world.setNight(nightK); traffic.setNight(nightK);
  if (world && lampLights.length) {
    const k = Math.max(0, (nightK - 0.3) / 0.7);
    if (k > 0) { const near = world.lampsNear(player.pos.x, player.pos.z, lampLights.length); lampLights.forEach((l, j) => { const p = near[j]; l.visible = !!p; if (p) { l.position.set(p.x + p.tx * 1.15, 4.7, p.z + p.tz * 1.15); l.intensity = 38 * k; } }); }
    else for (const l of lampLights) l.visible = false;
  }
}

const sfx = new Sfx(), ui = new UI(sfx), game = new Game();
const player = new Player(); scene.add(player.model);
function applyOutfit() { const o = OUTFITS[game.s.outfit] || OUTFITS.school, sc = inside ? inside.scene : scene; sc.remove(player.setLook(o.look)); sc.add(player.model); }
const crowd = new Crowd(scene, isTouch ? 80 : 150), traffic = new Traffic(scene, isTouch ? 18 : 34);
let inside = null, outSt = null, world = null, started = false, npcs = [], camYaw = Math.PI, camPitch = 0.15, camDist = 3.6, time = 0, fovK = 0;

// ---------- 输入 ----------
const keys = new Set(), input = { mx: 0, mz: 0, run: false, jump: false };
let stick = null, look = null, tRun = false, tJump = false;
addEventListener('keydown', e => {
  if (e.code === 'Tab') e.preventDefault();
  if (!started) return;
  if (e.repeat && !/Arrow|Key[WS]/.test(e.code)) return;
  if (ui.key(e.code)) { e.preventDefault(); return; }
  keys.add(e.code);
  if (e.code === 'KeyE' || e.code === 'Enter') interact();
  else if (e.code === 'KeyB') toggleBike();
  else if (e.code === 'KeyT') hailTaxi();
  else if (e.code === 'Tab' || e.code === 'Escape') openPause(0);
  else if (e.code === 'KeyM') openPause(3);
  else if (e.code === 'KeyH') goHome();
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
canvas.addEventListener('click', () => { if (!started) return; if (ui.busy) { ui.advance(); return; } if (!isTouch && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
let drag = false;
canvas.addEventListener('mousedown', () => drag = true); addEventListener('mouseup', () => drag = false);
addEventListener('mousemove', e => { if (!started || ui.pauseOpen) return; if (document.pointerLockElement === canvas || drag) { camYaw -= e.movementX * 0.0026; camPitch = Math.max(-0.3, Math.min(1.25, camPitch + e.movementY * 0.002)); } });
addEventListener('wheel', e => { camDist = Math.max(1.8, Math.min(12, camDist + Math.sign(e.deltaY) * 0.6)); }, { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
// 触屏
if (isTouch) {
  const st = $('stick'), kn = $('knob');
  const setKnob = (x, y) => { kn.style.left = 35 + x * 45 + 'px'; kn.style.top = 35 + y * 45 + 'px'; };
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); if (ui.busy) { ui.advance(); return; }
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && !stick) { stick = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }; st.style.left = t.clientX - 65 + 'px'; st.style.top = t.clientY - 65 + 'px'; st.style.bottom = 'auto'; }
      else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (stick && t.identifier === stick.id) { let dx = (t.clientX - stick.x) / 55, dy = (t.clientY - stick.y) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } stick.dx = dx; stick.dy = dy; setKnob(dx, dy); }
      else if (look && t.identifier === look.id) { camYaw -= (t.clientX - look.x) * 0.006; camPitch = Math.max(-0.3, Math.min(1.25, camPitch + (t.clientY - look.y) * 0.004)); look.x = t.clientX; look.y = t.clientY; }
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (stick && t.identifier === stick.id) { stick = null; setKnob(0, 0); } if (look && t.identifier === look.id) look = null; } };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
  const btn = (id, down, up) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); down(); }, { passive: false }); b.addEventListener('touchend', e => { e.preventDefault(); if (up) { b.classList.remove('on'); up(); } else setTimeout(() => b.classList.remove('on'), 120); }); };
  btn('tb-act', () => { if (ui.busy) ui.key('KeyE'); else interact(); });
  btn('tb-run', () => { tRun = !tRun; $('tb-run').classList.toggle('on', tRun); }, () => { $('tb-run').classList.toggle('on', tRun); });
  btn('tb-jump', () => tJump = true, () => tJump = false);
  btn('tb-menu', () => { if (!ui.busy) openPause(0); });
}
function readInput() {
  const k = c => keys.has(c) ? 1 : 0;
  input.mx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); input.mz = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp');
  input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || tRun; input.jump = keys.has('Space') || tJump;
  if (stick) { input.mx = stick.dx; input.mz = stick.dy; if (Math.hypot(stick.dx, stick.dy) > 0.92) input.run = true; }
}

// ---------- 街区 ----------
async function enterDistrict(id, pos, stId) {
  if (world) { scene.remove(world.group); world.dispose(); for (const n of npcs) scene.remove(n.model); ui.clearBubbles(); }
  world = await loadDistrict(id, { ll: DISTRICTS[id].ll }); scene.add(world.group); game.s.district = id;
  if (id === HOME.d) { world.addPoi(HOME.at[0], HOME.at[1], 'home', HOME.n); const hp = homePoi(); if (hp) homeSign(hp); }
  if (stId) { const sts = world.pois.filter(p => p.kind.act === 'station'), sp = sts.find(p => stationFor(p.n, id)?.id === stId) || sts[0]; if (sp) pos = [sp.x, sp.z]; }
  const D = DISTRICTS[id], p = world.findFree(...(pos || D.spawn));
  player.pos.set(p.x, 0, p.z); crowd.reset(world); traffic.reset(world);
  npcs = CONFIDANTS.filter(c => c.district === id).map(c => {
    const q = world.findFree(c.at[0], c.at[1], 1), model = makeHuman(c.look); model.position.set(q.x, 0, q.z); scene.add(model);
    const n = { c, x: q.x, z: q.z, model }; n.mark = marker(); model.add(n.mark); return n;
  });
  applyEnv(!started); lastStreet = null;
}
function marker() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#e60012'; g.beginPath(); g.moveTo(32, 62); g.lineTo(6, 20); g.arc(32, 22, 26, Math.PI, 0); g.closePath(); g.fill(); g.lineWidth = 4; g.strokeStyle = '#000'; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 34px sans-serif'; g.textAlign = 'center'; g.fillText('!', 32, 36);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, fog: false })); s.scale.set(0.7, 0.7, 1); s.position.y = 2.35; s.renderOrder = 10; return s;
}

// ---------- 互动 ----------
let target = null, acting = false;
function findTarget() {
  const p = player.pos; if (inside) return inside.near(p);
  for (const n of npcs) if (Math.hypot(n.x - p.x, n.z - p.z) < 2.6) return { type: 'conf', n, text: `与 ${n.c.name} 交谈`, sub: n.c.title };
  const near = world.poisNear(p.x, p.z, 3.6).sort((a, b) => a._d - b._d)[0];
  if (near) return { type: 'poi', p: near, text: near.n, sub: near.kind.zh + (hasInterior(near.kind.act) && near.kind.act !== 'station' ? (near.k === 'home' ? ' · 进屋' : ' · 进入店内') : '') + (near.lm && !game.found.has(near.id) ? ' · 地标' : '') };
  const c = crowd.nearest(p, 1.9); if (c) return { type: 'npc', c, text: '搭话', sub: '路人' };
  return null;
}
async function interact() {
  if (acting || ui.busy || !target) return; acting = true; const t = target;
  try {
    if (t.type === 'conf') await talkConfidant(t.n.c);
    else if (t.type === 'poi') await visit(t.p);
    else if (t.type === 'spot') { if (t.s.exit) await exitShop(); else await visit(inside.p, t.s.idx, t.s.name); }
    else if (t.type === 'inpc') await ui.say(t.n.name, inside.line(t.n));
    else { t.c.pause = 4; const l = DISTRICTS[world.id].chat; await ui.say('路人', l[Math.floor(Math.random() * l.length)]); }
  } finally { acting = false; game.save(); }
}
async function passTime(n) {
  const nd = game.s.period + n > 3;
  const a0 = arrived().length; await ui.fade(async () => { game.advance(n); applyEnv(true); }, nd ? '翌日' : PERIODS[(game.s.period + n) % 4]);
  if (arrived().length > a0) ui.toast('网购的包裹已送到家门口　<b>H</b> 快速回家', true);
  endRental();
  const d = game.date(); if (nd) ui.banner(`${d.m}/${d.d}`, `周${d.wd} · ${PERIODS[game.s.period]}`, `今日加成：${STATS[game.bonusStat()]} ×2`);
}
function give(o) {
  if (o.cost) { game.s.money -= o.cost; ui.toast(`¥ <b>-${o.cost}</b>`); }
  if (o.earn) { game.s.money += o.earn; ui.toast(`打工收入 ¥ <b>+${o.earn}</b>`, true); }
  if (o.money) { game.s.money += o.money; ui.toast(`¥ <b>+${o.money}</b>`, true); }
  if (o.item) { game.s.items[o.item] = (game.s.items[o.item] || 0) + 1; ui.toast(`获得 <b>${ITEMS[o.item]}</b>`); }
  if (o.flag) game.s.flags[o.flag] = 1;
}
async function visit(p, idx, title) {
  const kind = p.kind, act = ACTS[kind.act] || ACTS.look;
  if (!idx) {
  if (kind.act === 'station') return station(p);
  if (act.night && game.s.period < 2) { await ui.say('', `「${p.n}」还没开始营业。（傍晚以后再来吧）`); return; }
  if (act.need && game.lv(act.need[0]) < act.need[1]) { sfx.deny(); await ui.say('', act.deny); return; }
  if (!inside && hasInterior(kind.act)) return enterShop(p);
  }
  const list = idx ? idx.map(k => act.opts[k]) : act.opts;
  for (;;) {
    const lock = o => (o.need && game.lv(o.need[0]) < o.need[1]) || (o.night && game.s.period < 2) || (o.deco && !game.s.deco.includes(o.deco)) || (o.daily && game.s.flags[o.daily] === game.s.day);
    const opts = list.map(o => { const c = o.cost ? game.disc(o.cost) : 0; return { l: (o.need ? '★ ' : '') + o.l, off: c > game.s.money || lock(o), sub: lock(o) ? (o.need && game.lv(o.need[0]) < o.need[1] ? `需要 ${STATS[o.need[0]]} Lv${o.need[1]}` : o.deco && !game.s.deco.includes(o.deco) ? `需要家具：${DECO[o.deco].zh}（网购）` : o.daily && game.s.flags[o.daily] === game.s.day ? '今天已经做过了' : '傍晚以后') : [c ? `¥${c}${c < o.cost ? `（原价${o.cost}）` : ''}` : '', o.earn ? `+¥${game.wage(o.earn)}` : '', o.money ? `+¥${o.money}` : '', o.time ? '消耗时间' : '', o.st ? Object.keys(o.st).filter(k => o.st[k]).map(k => STATS[k] + '↑').join(' ') : '', o.rnd ? '随机属性↑' : ''].filter(Boolean).join(' · ') }; });
    const i = await ui.choose(title || p.n, (title ? p.n + ' · ' : '') + kind.zh + (p.e ? ' · ' + p.e : '') + (act.intro ? ' — ' + act.intro : ''), opts);
    if (i < 0) return; const o = list[i];
    if (o.sp) { give({ cost: o.cost }); const r = await special(o.sp, p); game.save(); if (r === 'leave') return; continue; }
    give({ ...o, cost: o.cost && game.disc(o.cost), earn: o.earn && game.wage(o.earn) }); if (o.daily) game.s.flags[o.daily] = game.s.day; let st = o.st ? { ...o.st } : {};
    if (st.know && o.time) st.know += Math.floor((game.lv('know') - 1) / 2);
    if (act.meal && o.cost && !game.s.gourmet.includes(p.n)) { game.s.gourmet.push(p.n); ui.toast(`美食手帐 +1　<b>${p.n}</b>`, true); if (game.s.gourmet.length % 5 === 0) st.charm = (st.charm || 0) + 1; }
    if (o.rnd) { const ks = Object.keys(STATS); st[ks[Math.floor(Math.random() * ks.length)]] = o.rnd; }
    if (o.omikuji) {
      const r = Math.random(), res = r < 0.15 ? ['大吉', 3] : r < 0.45 ? ['中吉', 2] : r < 0.8 ? ['小吉', 1] : ['凶', 0];
      await ui.say('御神签', `【${res[0]}】${res[1] ? '「所愿之事，终将达成。」' : '「谨言慎行，静待时机。」把签系在了架子上。'}`);
      if (res[1]) { const ks = Object.keys(STATS); st[ks[Math.floor(Math.random() * ks.length)]] = res[1]; }
    }
    if (o.time) await passTime(o.time);
    if (o.msg) await ui.say('', o.msg);
    ui.statUps(game.addStats(st)); game.save();
    if (o.time) return;
  }
}
async function enterShop(p) {
  const act = ACTS[p.kind.act];
  await ui.fade(async () => {
    outSt = { x: player.pos.x, z: player.pos.z, yaw: player.yaw, ride: player.riding, dist: camDist, pitch: camPitch };
    openInterior(p);
  }, p.n);
  sfx.up(); ui.toast(`<b>${p.n}</b>　${act.intro || '欢迎光临'}`);
}
function openInterior(p) {
  if (player.riding) player.ride(false);
  inside = p.kind.act === 'home' ? homeInterior(p) : new Interior(p, p.kind.act, ACTS[p.kind.act].opts); scene.remove(player.model); inside.scene.add(player.model);
  player.pos.set(inside.spawn.x, 0, inside.spawn.z); player.yaw = Math.PI; camDist = Math.min(camDist, 3.2); camPitch = 0.22; snapCamera(); ui.clearBubbles();
}
async function exitShop() {
  await ui.fade(async () => {
    inside.scene.remove(player.model); scene.add(player.model); inside.dispose(); inside = null;
    player.pos.set(outSt.x, 0, outSt.z); player.yaw = outSt.yaw + Math.PI; if (outSt.ride) player.ride(true); camDist = outSt.dist; camPitch = outSt.pitch; snapCamera();
  });
}
// ---------- 交通 ----------
const transit = new TransitUI(ui, sfx); $('ride').addEventListener('click', () => ui.advance());
function addMinutes(m) { const r = RANGE[game.s.period]; clock = Math.min(clock + m / 60, r[1] - 0.05); }
const kmTo = id => { const [a, b] = DISTRICTS[world.id].ll, [c, d] = DISTRICTS[id].ll; return Math.hypot((a - c) * 111, (b - d) * 90.4); };
function endRental(silent) { if (game.s.rent) { game.s.rent = false; if (!game.s.bike) { player.ride(false); if (!silent) ui.toast('共享单车已归还'); } } }
function toggleBike() {
  if (ui.busy || !started) return; if (inside) { sfx.deny(); ui.toast('店里不能骑车'); return; }
  if (!game.s.bike && !game.s.rent) { sfx.deny(); ui.toast('没有自行车（自行车店购买 / 共享单车点租借）'); return; }
  player.ride(!player.riding); sfx.click(); ui.toast(player.riding ? '骑上了自行车　<b>Shift</b> 加速' : '下车推行');
}
function hailTaxi() {
  if (ui.busy || !started || acting) return; if (inside) { sfx.deny(); ui.toast('先出店门再打车吧'); return; }
  if (!world.onRoad(player.pos.x, player.pos.z, 3)) { sfx.deny(); ui.toast('走到马路边才能拦出租车'); return; }
  acting = true; taxi().finally(() => { acting = false; game.save(); });
}
async function taxi() {
  const ids = Object.keys(DISTRICTS).filter(k => k !== world.id), fare = k => Math.round((500 + kmTo(k) * 420) / 10) * 10;
  const opts = ids.map(k => ({ l: `去 ${DISTRICTS[k].zh}`, sub: `约 ${kmTo(k).toFixed(1)} km · ¥${fare(k)}`, off: game.s.money < fare(k) }));
  const i = await ui.choose('TAXI', '东京无线 · 「请问去哪里？」 起步价 ¥500', opts); if (i < 0) return;
  const id = ids[i]; give({ cost: fare(id) }); endRental(true); player.ride(false); addMinutes(kmTo(id) * 3);
  await ui.fade(async () => { await enterDistrict(id); snapCamera(); }, `TAXI → ${DISTRICTS[id].ja}`); arrive();
}
async function station(p) {
  const cur = stationFor(p.n, world.id);
  for (;;) {
    const v = await transit.open(cur, game, DISTRICTS); if (!v) return;
    if (v.k === 'suica') { give({ cost: 500 }); game.s.suica = true; sfx.fanfare(); ui.toast('获得 <b>Suica</b>　此后车费 9 折', true); continue; }
    if (v.k === 'home') { await passTime(4 - game.s.period); await ui.say('', '在家好好睡了一觉，精神饱满地回到了街上。'); return; }
    give({ cost: v.fare }); endRental(true); player.ride(false);
    await transit.ride(cur, v.r, sfx); addMinutes(v.r.min);
    if (v.to.d !== world.id) { await ui.fade(async () => { await enterDistrict(v.to.d, null, v.to.id); snapCamera(); }, `→ ${v.to.id}`); arrive(); }
    else { const sp = world.pois.find(q => q.kind.act === 'station' && stationFor(q.n, world.id)?.id === v.to.id); if (sp) { const f = world.findFree(sp.x, sp.z); player.pos.set(f.x, 0, f.z); snapCamera(); } ui.banner(v.to.en.toUpperCase(), v.to.id + '駅', DISTRICTS[world.id].zh); }
    return;
  }
}
// ---------- 金钱玩法 ----------
const SELL0 = { figure: 1500, cd: 800, book: 200, flower: 300, omamori: 400 }; for (const k of PLUSH) SELL0[k] = 350;
const SELL = new Proxy(SELL0, { get: (t, k) => t[k] && Math.round(t[k] * (1 + (game.lv('guts') - 1) * 0.1) / 10) * 10 });
const pickW = arr => { let t = arr.reduce((a, x) => a + x[1], 0) * Math.random(); for (const x of arr) if ((t -= x[1]) <= 0) return x; return arr[0]; };
async function special(sp, p) {
  const s = game.s;
  if (sp === 'gacha') {
    const [n] = pickW(GACHA), had = s.gacha[n] || 0; s.gacha[n] = had + 1; sfx.blip();
    await ui.say('扭蛋', `咔啦咔啦……滚出来的是——【${n}】${had ? '（重复了…）' : '！'}`);
    if (!had) { ui.toast(`新收藏：<b>${n}</b>　${GACHA.filter(([k]) => s.gacha[k]).length}/${GACHA.length}`, true); if (!s.flags.gachaAll && GACHA.every(([k]) => s.gacha[k])) { s.flags.gachaAll = 1; sfx.fanfare(); give({ money: 5000 }); ui.statUps(game.addStats({ charm: 2, know: 1 })); ui.banner('COMPLETE', '東京名物コンプリート', '集齐了整套扭蛋！'); } }
  } else if (sp === 'lottery') {
    const r = Math.random(), w = r < 0.006 ? 30000 : r < 0.05 ? 3000 : r < 0.22 ? 300 : 0;
    await ui.say('刮刮乐', w ? `刮开……中了 ¥${w.toLocaleString()}！${w >= 3000 ? '店员都吓了一跳。' : ''}` : '刮开……「谢谢惠顾」。');
    if (w) { sfx.fanfare(); give({ money: w }); }
  } else if (sp === 'ufo') {
    const ch = Math.min(0.75, 0.2 + game.lv('dex') * 0.07);
    for (let tries = 0; tries < 2; tries++) {
      const i = await ui.choose('UFO CATCHER', tries ? '爪子没抓稳……再调整一次？' : '爪子在箱子上方移动……', [{ l: '就是现在！按下去', sub: `成功率约 ${Math.round(ch * 100)}%（灵巧越高越容易）` }]);
      if (i < 0) break; if (Math.random() < ch) { const k = PLUSH[Math.floor(Math.random() * PLUSH.length)]; sfx.fanfare(); give({ item: k }); await ui.say('', `夹住了！成功抓到【${ITEMS[k]}】。`); return; }
      sfx.deny(); if (tries === 0 && Math.random() < 0.5) break;
    }
    await ui.say('', '娃娃从爪子上滑落了……'); ui.statUps(game.addStats({ dex: 1 }));
  } else if (sp === 'sell') {
    for (;;) {
      const it = Object.keys(s.items).filter(k => s.items[k] > 0 && SELL[k]), dup = GACHA.filter(([n]) => (s.gacha[n] || 0) > 1);
      const opts = it.map(k => ({ l: `卖出 ${ITEMS[k]}`, sub: `持有 ${s.items[k]} · ¥${SELL[k]}` })); if (dup.length) opts.push({ l: '卖出重复的扭蛋', sub: `${dup.reduce((a, [n]) => a + s.gacha[n] - 1, 0)} 个 · 每个 ¥${Math.round(120 * (1 + (game.lv('guts') - 1) * 0.1))}` });
      if (!opts.length) { await ui.say('店员', '「现在没有可以收购的东西呢。手办、唱片、布偶都可以拿来哦。」'); return; }
      const i = await ui.choose(p.n, '收购价一览', opts); if (i < 0) return;
      if (i < it.length) { s.items[it[i]]--; give({ money: SELL[it[i]] }); } else { let m = 0; for (const [n] of dup) { m += (s.gacha[n] - 1) * Math.round(120 * (1 + (game.lv('guts') - 1) * 0.1)); s.gacha[n] = 1; } give({ money: m }); }
    }
  } else if (sp === 'outfit') {
    const act = p.kind.act, list = Object.entries(OUTFITS).filter(([k, o]) => act === 'home' ? s.outfits.includes(k) : k !== 'school' && (!o.shop || o.shop === act) && (!o.district || o.district === world.id) || s.outfits.includes(k));
    for (;;) {
      const opts = list.map(([k, o]) => ({ l: (s.outfit === k ? '▶ ' : '') + o.zh, sub: s.outfits.includes(k) ? (s.outfit === k ? '穿着中' : '已拥有 · 换上') : `¥${game.disc(o.price).toLocaleString()} · 魅力↑`, off: !s.outfits.includes(k) && s.money < game.disc(o.price) }));
      const i = await ui.choose(p.n, '服装 · 买下后可随时在店里换装', opts); if (i < 0) return;
      const [k, o] = list[i];
      if (!s.outfits.includes(k)) { give({ cost: game.disc(o.price) }); s.outfits.push(k); sfx.fanfare(); ui.toast(`购入 <b>${o.zh}</b>`, true); if (o.charm) ui.statUps(game.addStats({ charm: o.charm })); }
      s.outfit = k; await ui.fade(async () => applyOutfit(), '着替え');
    }
  } else if (sp === 'buybike') {
    if (s.bike) { give({ money: 15800 }); await ui.say('店员', '「您已经有一辆了哦。」（退款）'); return; }
    s.bike = true; sfx.fanfare(); player.ride(true); await ui.say('', '买下了一辆红色买菜车！随时按 B 键上车/下车，Shift 加速。'); return 'leave';
  } else if (sp === 'rent') {
    if (s.bike || s.rent) { give({ money: 165 }); await ui.say('', '已经有车可以骑了。'); return; }
    s.rent = true; player.ride(true); await ui.say('', '租下了一辆共享单车（本时段内有效，坐车时自动归还）。按 B 键上车/下车。'); return 'leave';
  } else if (sp === 'taxi') { await taxi(); return 'leave'; }
  else if (sp === 'sleep') { await sleepHome(); return 'leave'; }
  else if (sp === 'shop') await netShop();
  else if (sp === 'unbox') { await unbox(); return 'leave'; }
}
function arrive() { const D = DISTRICTS[world.id]; ui.banner(D.en, D.ja, D.desc); }
// ---------- 自宅 / 网购 ----------
const HOME = { d: 'shibuya', at: [-150, 40], n: '我的家（神泉町公寓）' };
const tick = () => game.s.day * 4 + game.s.period, arrived = () => game.s.parcels.filter(q => q.due <= tick());
const homePoi = () => world.pois.find(q => q.k === 'home');
const parcelName = q => q.t === 'item' ? ITEMS[q.k] : q.t === 'outfit' ? OUTFITS[q.k].zh : DECO[q.k].zh;
function homeSign(p) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ff3b30'; g.beginPath(); g.moveTo(128, 6); g.lineTo(226, 62); g.lineTo(196, 62); g.lineTo(196, 122); g.lineTo(60, 122); g.lineTo(60, 62); g.lineTo(30, 62); g.closePath(); g.fill(); g.lineWidth = 6; g.strokeStyle = '#000'; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 40px Arial'; g.textAlign = 'center'; g.fillText('HOME', 128, 108);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false })); s.scale.set(2.4, 1.2, 1); s.position.set(p.x, 4.4, p.z); s.renderOrder = 10; world.group.add(s);
}
function homeInterior(p) { p.home = { parcels: arrived().length, deco: game.s.deco.slice() }; return new Interior(p, 'home', ACTS.home.opts); }
function rebuildHome() { const x = player.pos.x, z = player.pos.z, p = inside.p; inside.scene.remove(player.model); inside.dispose(); inside = homeInterior(p); inside.scene.add(player.model); player.pos.set(x, 0, z); }
async function goHome() {
  if (ui.busy || !started || acting) return; if (inside && inside.p.k === 'home') { ui.toast('已经在家里了'); return; }
  acting = true;
  try {
    const here = world.id === HOME.d, hp = here && homePoi(), dm = hp ? Math.hypot(hp.x - player.pos.x, hp.z - player.pos.z) : 0;
    const a = !here && stationFor('', world.id), tr = a && route(a.id, '渋谷');
    const km = here ? dm / 1000 : kmTo(HOME.d) + 0.8, taxiF = Math.max(500, Math.round((500 + km * 420) / 10) * 10), trF = tr ? Math.round(tr.fare * (game.s.suica ? 0.9 : 1) / 10) * 10 : Math.round((170 + km * 25) / 10) * 10;
    const opts = here ? [{ l: '走回家', sub: `约 ${Math.round(dm)} m · ${Math.max(1, Math.round(dm / 75))} 分钟 · 免费`, m: Math.max(1, dm / 75), f: 0 }]
      : [{ l: '坐电车回家', sub: `${tr ? `${tr.min} 分钟 · 换乘 ${Math.max(0, tr.legs.length - 1)} 次` : '约 30 分钟'} + 步行 8 分钟 · ¥${trF}${game.s.suica ? '（Suica 9 折）' : ''}`, m: (tr ? tr.min : 30) + 8, f: trF }];
    opts.push({ l: '打车回家', sub: `约 ${km.toFixed(1)} km · ${Math.round(km * 3 + 3)} 分钟 · ¥${taxiF}`, m: km * 3 + 3, f: taxiF });
    opts.forEach(o => o.off = game.s.money < o.f);
    const i = await ui.choose('快速回家', `${HOME.n} · 自动计算路线与费用`, opts); if (i < 0) return;
    const o = opts[i]; if (o.f) give({ cost: o.f }); endRental(true); player.ride(false); addMinutes(o.m);
    await ui.fade(async () => {
      if (inside) { inside.scene.remove(player.model); scene.add(player.model); inside.dispose(); inside = null; }
      if (!here) await enterDistrict(HOME.d);
      const p = homePoi(); outSt = { x: p.x + p.nx * 1.6, z: p.z + p.nz * 1.6, yaw: Math.atan2(-p.nx, -p.nz), ride: false, dist: camDist, pitch: camPitch };
      openInterior(p);
    }, 'HOME');
    sfx.up(); ui.toast('<b>到家了</b>　我回来了。'); const n = arrived().length; if (n) ui.toast(`玄关有 <b>${n}</b> 个包裹`, true);
  } finally { acting = false; game.save(); }
}
async function netShop() {
  const cats = [['item', '日用 · 书籍 · 周边'], ['outfit', '服装（网店限定）'], ['deco', '家具 · 家电']];
  const list = t => t === 'item' ? NET_ITEMS.map(([k, p]) => ({ t, k, p, zh: ITEMS[k] })) : t === 'outfit' ? Object.entries(OUTFITS).filter(([, o]) => o.shop === 'net').map(([k, o]) => ({ t, k, p: o.price, zh: o.zh, own: game.s.outfits.includes(k) })) : Object.entries(DECO).map(([k, o]) => ({ t, k, p: o.price, zh: o.zh, fx: o.fx, own: game.s.deco.includes(k) }));
  const has = o => o.t !== 'item' && (o.own || game.s.parcels.some(q => q.t === o.t && q.k === o.k));
  for (;;) {
    const pend = game.s.parcels.length, c = await ui.choose('TOKYO MALL', `网购 · 包裹送到家门口，回家拆开后才能使用${pend ? ` · 配送中/待拆 ${pend} 件` : ''}`, cats.map(([, n]) => ({ l: n }))); if (c < 0) return;
    for (;;) {
      const L = list(cats[c][0]), i = await ui.choose(cats[c][1], '魅力越高越便宜 · 普通配送免运费', L.map(o => ({ l: o.zh, sub: has(o) ? '已拥有 / 已下单' : `¥${game.disc(o.p).toLocaleString()}${o.fx ? ' · ' + o.fx : ''}`, off: has(o) || game.s.money < game.disc(o.p) })));
      if (i < 0) break; const o = L[i], cost = game.disc(o.p);
      const j = await ui.choose(o.zh, `¥${cost.toLocaleString()} · 选择配送方式`, [{ l: '普通配送', sub: '免运费 · 次日上午送达' }, { l: '当日急送', sub: '+¥500 · 下一个时段送达', off: game.s.money < cost + 500 }]); if (j < 0) continue;
      give({ cost: cost + (j ? 500 : 0) }); game.s.parcels.push({ t: o.t, k: o.k, due: j ? tick() + 1 : (game.s.day + 1) * 4 }); sfx.blip(); ui.toast(`已下单 <b>${o.zh}</b>　${j ? '下个时段' : '明天上午'}送到家`, true); game.save();
    }
  }
}
async function unbox() {
  const box = arrived(); if (!box.length) { const n = game.s.parcels.length; await ui.say('', n ? `还有 ${n} 个包裹在配送中，晚点再看看吧。` : '玄关没有包裹。（可以用电脑或手机网购）'); return; }
  let redo = false;
  for (const q of box) {
    game.s.parcels.splice(game.s.parcels.indexOf(q), 1); sfx.blip(); const nm = parcelName(q);
    await ui.say('拆包裹', `撕开胶带、打开纸箱……是【${nm}】！`);
    if (q.t === 'item') give({ item: q.k });
    else if (q.t === 'outfit') { if (!game.s.outfits.includes(q.k)) game.s.outfits.push(q.k); ui.toast(`新衣服 <b>${nm}</b>　可以在衣柜换上`, true); const c = OUTFITS[q.k].charm; if (c) ui.statUps(game.addStats({ charm: c })); }
    else { if (!game.s.deco.includes(q.k)) game.s.deco.push(q.k); redo = true; ui.toast(`摆好了 <b>${nm}</b>`, true); const st = DECO[q.k].st; if (st) ui.statUps(game.addStats(st)); }
  }
  game.save(); if (inside && inside.p.k === 'home') { if (redo) await ui.fade(async () => rebuildHome(), '模様替え'); else rebuildHome(); }
}
async function sleepHome() {
  const d = game.s.deco, st = {}; if (d.includes('sofa')) st.kind = 1; if (d.includes('lamp')) st.charm = 1;
  await passTime(4 - game.s.period); await ui.say('', '钻进被窝，一觉睡到了天亮。' + (Object.keys(st).length ? '房间布置得很舒服，精神格外好。' : ''));
  if (Object.keys(st).length) ui.statUps(game.addStats(st));
  if (inside && inside.p.k === 'home') rebuildHome();
}
async function talkConfidant(c) {
  const r = game.rank(c.id), who = `${c.name}（${c.title}）`;
  if (r >= c.ranks.length) { await ui.say(who, '哟，又见面了。今天也在东京闲逛吗？'); return; }
  const rk = c.ranks[r], gifts = Object.keys(game.s.items).filter(k => game.s.items[k] > 0);
  if (gifts.length) {
    const i = await ui.choose(c.name, `${c.title} · 好感 ${'♥'.repeat(Math.min(5, game.s.aff[c.id] || 0)) || '—'}`, [{ l: '聊天' }, { l: '送礼物', sub: '送喜欢的东西效果更好' }]);
    if (i < 0) return;
    if (i === 1) {
      const j = await ui.choose('送礼物', `要送给${c.name}什么？`, gifts.map(k => ({ l: ITEMS[k], sub: `持有 ${game.s.items[k]}` }))); if (j < 0) return;
      const k = gifts[j], like = (LIKES[c.id] || []).includes(k); game.s.items[k]--; game.s.aff[c.id] = (game.s.aff[c.id] || 0) + (like ? 2 : 1) + (game.lv('kind') >= 3 ? 1 : 0);
      await ui.say(who, like ? `诶，${ITEMS[k]}！你怎么知道我喜欢这个？谢谢你！` : `${ITEMS[k]}？……谢谢，我收下了。`);
      ui.toast(`${c.name} 的好感${like ? '大幅' : ''}上升`, true); ui.statUps(game.addStats({ kind: like ? 2 : 1 })); return;
    }
  }
  if (!game.reqOk(rk.req) && !(rk.req && rk.req.item) && (game.s.aff[c.id] || 0) >= 3) { game.s.aff[c.id] -= 3; await ui.say('', `平时送的礼物起了作用，${c.name}似乎愿意敞开心扉了。`); }
  else if (!game.reqOk(rk.req)) { await ui.say(who, '……现在好像还不是深入聊天的时候。'); await ui.say('', `想加深与${c.name}的关系：${rk.hint}。`); return; }
  if (rk.req && rk.req.item) { game.s.items[rk.req.item]--; ui.toast(`交出了 <b>${ITEMS[rk.req.item]}</b>`); }
  for (const l of rk.lines) await ui.say(who, l);
  game.s.ranks[c.id] = r + 1; sfx.fanfare(); ui.toast(`${c.arcana} · ${c.name}　RANK <b>${r + 1}</b>${r + 1 >= c.ranks.length ? ' MAX' : ''}`, true);
  const rw = rk.reward || {}, st = {}; for (const k in rw) if (k !== 'money') st[k] = rw[k];
  const kb = (game.lv('kind') - 1) * 300; if (rw.money || kb) give({ money: (rw.money || 0) + kb }); ui.statUps(game.addStats(st));
  if (r > 0) await passTime(1);
  if (!game.s.flags.ending && CONFIDANTS.every(x => game.rank(x.id) >= x.ranks.length)) {
    game.s.flags.ending = 1; ui.banner('TOKYO MASTER', '東京の達人', '与所有协助人的羁绊已达到 MAX');
    await ui.say('', '奏的歌声、美月的牌、阿彻的连招、大吾的车铃——这座城市的声音，如今都与你有关。');
    await ui.say('', '恭喜达成结局！旅程仍可继续：去把手帐里剩下的地标都打卡吧。');
  }
}
function openPause(tab) {
  if (ui.busy) return; document.exitPointerLock?.();
  ui.openPause({ game, world, player, npcs, toggleMusic: () => { game.s.music = !game.s.music; sfx.setMusic(game.s.music); game.save(); }, skipTime: async () => { await passTime(1); game.save(); }, goHome, netShop: () => { if (acting || ui.busy) return; acting = true; netShop().finally(() => { acting = false; game.save(); }); } }, tab);
}

// ---------- 主循环 ----------
const tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), look3 = new THREE.Vector3(), look4 = new THREE.Vector3();
let lmT = 0, chatT = 4, stepAcc = 0, lastStreet = null, saveT = 0, streetT = 0;
function cameraGoal(out) {
  const cp = Math.cos(camPitch), dx = Math.sin(camYaw) * cp, dy = Math.sin(camPitch), dz = Math.cos(camYaw) * cp;
  // 越肩视角：视点略偏右，拉远时回到正中
  const sh = 0.42 * Math.max(0, Math.min(1, (6 - camDist) / 3)), rx = Math.cos(camYaw) * sh, rz = -Math.sin(camYaw) * sh;
  const tx = player.pos.x + rx, ty = player.pos.y + 1.5, tz = player.pos.z + rz; let d = camDist + fovK * 0.5;
  for (let s = 0.4; s <= d; s += 0.25) { const b = (inside || world).buildingAt(tx + dx * s, tz + dz * s); if (b && ty + dy * s < b.h) { d = Math.max(0.5, s - 0.4); break; } }
  out.set(tx + dx * d, inside ? Math.min(inside.ceil - 0.3, Math.max(0.25, ty + dy * d) + Math.max(0, camDist - d) * 0.75) : Math.max(0.25, ty + dy * d), tz + dz * d); look3.set(tx, ty - 0.05, tz);
}
function snapCamera() { camYaw = player.yaw + Math.PI; cameraGoal(camPos); camera.position.copy(camPos); look4.copy(look3); }
function project(v) { tmp.copy(v).project(camera); if (tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1) return null; return { x: (tmp.x + 1) / 2 * innerWidth, y: (1 - tmp.y) / 2 * innerHeight }; }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (!world) return;
  // 动态分辨率：帧率过低时自动降低渲染分辨率，再不够则关闭阴影
  fpsT += dt; fpsN++;
  if (fpsT > 2.5 && !GFX) { const fps = fpsN / fpsT; fpsT = fpsN = 0; if (fps < 27 && document.hasFocus()) { if (pixelRatio > 0.7) { pixelRatio = Math.max(0.7, pixelRatio * 0.82); renderer.setPixelRatio(pixelRatio); resize(); } else if (renderer.shadowMap.enabled && fps < 20) { renderer.shadowMap.enabled = false; sun.castShadow = false; } } }
  const busy = ui.busy || !started;
  if (!busy) {
    readInput(); const before = player.walked; player.update(dt, input, camYaw, inside || world);
    if (!inside && player.pos.y < 1.6 && traffic.collide(player.pos, player.riding ? 0.6 : 0.42)) { world.collide(player.pos, 0.42); player.model.position.x = player.pos.x; player.model.position.z = player.pos.z; }
    const moved = player.walked - before; game.s.steps += moved; stepAcc += moved; if (stepAcc > (player.speed > 4.5 ? 1.9 : 1.25) && player.pos.y === 0) { stepAcc = 0; sfx.step(); }
  } else { player.speed = 0; player.pos.y = 0; player.model.position.copy(player.pos); player.model.rotation.y = player.yaw; Object.assign(player.st, { y: 0, vy: 0, turn: 0, landed: 0 }); }
  animateHuman(player.model, player.speed, dt, time, player.st); updateEnv(dt); if (inside) renderer.toneMappingExposure = 1.0;
  fovK += ((player.speed > 4.5 ? 1 : 0) - fovK) * Math.min(1, dt * 3); if (Math.abs(camera.fov - (55 + fovK * 7)) > 0.01) { camera.fov = 55 + fovK * 7; camera.updateProjectionMatrix(); }
  if (!started) camYaw += dt * 0.08;
  cameraGoal(camPos); camera.position.lerp(camPos, 1 - Math.exp(-dt * 16)); look4.lerp(look3, 1 - Math.exp(-dt * 22)); camera.lookAt(look4);
  sun.target.position.set(Math.round(player.pos.x), 0, Math.round(player.pos.z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 180); sky.position.copy(camera.position);
  if (inside) inside.update(dt, time, player.pos, nightK, camera.position); else { world.update(dt, player.pos, game.found); crowd.update(dt, player.pos, false); traffic.update(dt, player.pos, false); }
  for (const n of npcs) {
    animateHuman(n.model, 0, dt, time + n.x); const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
    if (d < 9) { const want = Math.atan2(player.pos.x - n.x, player.pos.z - n.z); let a = want - n.model.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); n.model.rotation.y += a * Math.min(1, dt * 4); }
    n.mark.position.y = 2.35 + Math.sin(time * 3) * 0.06; n.mark.visible = game.rank(n.c.id) < n.c.ranks.length && game.reqOk(n.c.ranks[game.rank(n.c.id)].req);
  }
  if (started) {
    target = busy ? null : findTarget();
    ui.prompt(isTouch ? '互动' : 'E', target && target.text, target && target.sub);
    if ((streetT -= dt) <= 0) { streetT = 0.3; lastStreet = world.streetAt(player.pos.x, player.pos.z) || lastStreet; }
    ui.hud(game, inside ? inside.p.n : lastStreet || '', clockText()); player.pos.yaw = player.yaw; if (inside) inside.mini($('mini'), player.pos, player.yaw); else ui.minimap(world, player.pos, camYaw, marks());
    if ((lmT -= dt) <= 0 && !busy && !inside) {
      lmT = 0.3;
      for (const p of world.poisNear(player.pos.x, player.pos.z, 15)) if (p.lm && !game.found.has(p.id)) {
        const lmb = 300 + (game.lv('know') - 1) * 100; game.found.add(p.id); game.s.money += lmb; sfx.fanfare(); ui.toast(`地标打卡：<b>${p.n}</b>　¥+${lmb}`, true); world.refreshSign(p);
        if (game.found.size % 4 === 0) ui.statUps(game.addStats({ know: 1 })); game.save();
      }
    }
    if ((chatT -= dt) <= 0 && !busy && !inside) {
      chatT = 3.5 + Math.random() * 4; const near = crowd.list.filter(n => n.alive && n.px !== undefined && Math.hypot(n.px - player.pos.x, n.pz - player.pos.z) < 13);
      if (near.length) { const n = near[Math.floor(Math.random() * near.length)], l = DISTRICTS[world.id].chat; ui.updateBubbles; ui.bubble(l[Math.floor(Math.random() * l.length)], () => n.alive ? tmp.set(n.px, 2.0, n.pz).clone() : null); }
    }
    ui.updateBubbles(dt, v => v && project(v));
    if ((saveT += dt) > 10) { saveT = 0; game.s.pos = inside ? [outSt.x, outSt.z] : [player.pos.x, player.pos.z]; game.save(); }
  }
  renderer.render(inside ? inside.scene : scene, camera);
}
function marks() {
  const m = [];
  for (const p of world.poisNear(player.pos.x, player.pos.z, 70)) { if (p.k === 'home') m.push({ x: p.x, z: p.z, t: 'home' }); else if (p.kind.act === 'station') m.push({ x: p.x, z: p.z, t: 'st' }); else if (p.lm) m.push({ x: p.x, z: p.z, t: 'lm', on: game.found.has(p.id) }); }
  for (const n of npcs) m.push({ x: n.x, z: n.z, t: 'npc', hot: n.mark.visible });
  return m;
}

// ---------- 启动 ----------
async function boot() {
  const has = game.hasSave() && game.load();
  if (has) { game.s.rent = false; applyOutfit(); }
  await enterDistrict(has && DISTRICTS[game.s.district] ? game.s.district : 'shibuya', has && game.s.pos); snapCamera();
  $('t-load').textContent = ''; if (has) $('t-cont').classList.remove('hide');
  const go = async fresh => {
    sfx.start();
    if (fresh) { game.reset(); applyOutfit(); player.ride(false); if (world.id !== 'shibuya') await enterDistrict('shibuya'); else { const p = world.findFree(...DISTRICTS.shibuya.spawn); player.pos.set(p.x, 0, p.z); applyEnv(true); } player.yaw = Math.PI; snapCamera(); }
    sfx.setMusic(game.s.music);
    $('title').classList.add('out'); setTimeout(() => $('title').classList.add('hide'), 560); $('hud').classList.remove('hide'); if (isTouch) $('touch').classList.remove('hide');
    started = true; arrive();
    if (fresh) {
      acting = true;
      await ui.say('', '四月，东京。转学来的第一个周末，你决定一个人到街上走走。');
      await ui.say('背包里的猫', '喂，别光站着。这可是按真实地图还原的涩谷哦，八公像就在旁边。');
      await ui.say('背包里的猫', '走近招牌按 E 就能进店：自习、打工、吃饭都会提升你的属性。带「！」的人是值得结交的协助人。');
      await ui.say('背包里的猫', '车站和地铁口可以去新宿、秋叶原、浅草。找到带「？」的地标就能在手帐上打卡。出发吧！');
      acting = false; game.save();
    }
  };
  $('t-new').onclick = () => go(true); $('t-cont').onclick = () => go(false);
  requestAnimationFrame(frame);
}
window.__game = { traffic, goHome, netShop, unbox, sleepHome, enterShop, exitShop, get inside() { return inside; }, game, player, scene, camera, get world() { return world; }, enterDistrict, special, visit, station, taxi, ui, interact, passTime, renderer, cam(y, p, d) { camYaw = y; camPitch = p; camDist = d; }, setPeriod(p) { game.s.period = p; applyEnv(true); } };
boot().catch(e => { console.error(e); $('t-load').textContent = '加载失败：' + e.message + '（请通过 http 服务器打开，而非直接双击文件）'; });
