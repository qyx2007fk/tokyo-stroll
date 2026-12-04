import * as THREE from 'three';
import { loadDistrict, BOUND } from './world.js';
import { Player, Crowd, Traffic, makeHuman, animateHuman } from './chars.js';
import { Game, DISTRICTS, CONFIDANTS, ACTS, PERIODS, STATS, ITEMS } from './game.js';
import { UI } from './ui.js';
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
const crowd = new Crowd(scene, isTouch ? 80 : 150), traffic = new Traffic(scene, isTouch ? 18 : 34);
let world = null, started = false, npcs = [], camYaw = Math.PI, camPitch = 0.15, camDist = 3.6, time = 0, fovK = 0;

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
  else if (e.code === 'Tab' || e.code === 'Escape') openPause(0);
  else if (e.code === 'KeyM') openPause(3);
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
async function enterDistrict(id, pos) {
  if (world) { scene.remove(world.group); world.dispose(); for (const n of npcs) scene.remove(n.model); ui.clearBubbles(); }
  world = await loadDistrict(id); scene.add(world.group); game.s.district = id;
  const D = DISTRICTS[id], p = world.findFree(...(pos || D.spawn));
  player.pos.set(p.x, 0, p.z); crowd.reset(world); traffic.reset(world);
  npcs = CONFIDANTS.filter(c => c.district === id).map(c => {
    const q = world.findFree(c.at[0], c.at[1], 1), model = makeHuman(c.look); model.position.set(q.x, 0, q.z); scene.add(model);
    const n = { c, x: q.x, z: q.z, model }; n.mark = marker(); model.add(n.mark); return n;
  });
  applyEnv(true); lastStreet = null;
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
  const p = player.pos;
  for (const n of npcs) if (Math.hypot(n.x - p.x, n.z - p.z) < 2.6) return { type: 'conf', n, text: `与 ${n.c.name} 交谈`, sub: n.c.title };
  const near = world.poisNear(p.x, p.z, 3.6).sort((a, b) => a._d - b._d)[0];
  if (near) return { type: 'poi', p: near, text: near.n, sub: near.kind.zh + (near.lm && !game.found.has(near.id) ? ' · 地标' : '') };
  const c = crowd.nearest(p, 1.9); if (c) return { type: 'npc', c, text: '搭话', sub: '路人' };
  return null;
}
async function interact() {
  if (acting || ui.busy || !target) return; acting = true; const t = target;
  try {
    if (t.type === 'conf') await talkConfidant(t.n.c);
    else if (t.type === 'poi') await visit(t.p);
    else { t.c.pause = 4; const l = DISTRICTS[world.id].chat; await ui.say('路人', l[Math.floor(Math.random() * l.length)]); }
  } finally { acting = false; game.save(); }
}
async function passTime(n) {
  const nd = game.s.period + n > 3;
  await ui.fade(async () => { game.advance(n); applyEnv(true); }, nd ? '翌日' : PERIODS[(game.s.period + n) % 4]);
  const d = game.date(); if (nd) ui.banner(`${d.m}/${d.d}`, `周${d.wd} · ${PERIODS[game.s.period]}`, '新的一天开始了');
}
function give(o) {
  if (o.cost) { game.s.money -= o.cost; ui.toast(`¥ <b>-${o.cost}</b>`); }
  if (o.earn) { game.s.money += o.earn; ui.toast(`打工收入 ¥ <b>+${o.earn}</b>`, true); }
  if (o.money) { game.s.money += o.money; ui.toast(`¥ <b>+${o.money}</b>`, true); }
  if (o.item) { game.s.items[o.item] = (game.s.items[o.item] || 0) + 1; ui.toast(`获得 <b>${ITEMS[o.item]}</b>`); }
  if (o.flag) game.s.flags[o.flag] = 1;
}
async function visit(p) {
  const kind = p.kind, act = ACTS[kind.act] || ACTS.look;
  if (kind.act === 'station') return station(p);
  if (act.night && game.s.period < 2) { await ui.say('', `「${p.n}」还没开始营业。（傍晚以后再来吧）`); return; }
  if (act.need && game.lv(act.need[0]) < act.need[1]) { sfx.deny(); await ui.say('', act.deny); return; }
  for (;;) {
    const opts = act.opts.map(o => ({ l: o.l, off: (o.cost || 0) > game.s.money, sub: [o.cost ? `¥${o.cost}` : '', o.earn ? `+¥${o.earn}` : '', o.time ? '消耗时间' : '', o.st ? Object.keys(o.st).filter(k => o.st[k]).map(k => STATS[k] + '↑').join(' ') : '', o.rnd ? '随机属性↑' : ''].filter(Boolean).join(' · ') }));
    const i = await ui.choose(p.n, kind.zh + (p.e ? ' · ' + p.e : '') + (act.intro ? ' — ' + act.intro : ''), opts);
    if (i < 0) return; const o = act.opts[i];
    give(o); let st = o.st ? { ...o.st } : {};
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
async function station(p) {
  const ids = Object.keys(DISTRICTS).filter(k => k !== world.id);
  const opts = ids.map(k => ({ l: `前往 ${DISTRICTS[k].zh}`, sub: `¥${DISTRICTS[k].fare || 170} · ${DISTRICTS[k].desc}`, off: game.s.money < (DISTRICTS[k].fare || 170) }));
  opts.push({ l: '回家休息', sub: '直接到次日上午' });
  const i = await ui.choose(p.n === '地铁入口' ? `${DISTRICTS[world.id].ja}駅 入口` : p.n, '车站 · 要去哪里？', opts);
  if (i < 0) return;
  if (i === ids.length) { await passTime(4 - game.s.period); await ui.say('', '在家好好睡了一觉，精神饱满地回到了街上。'); return; }
  const id = ids[i]; game.s.money -= DISTRICTS[id].fare || 170;
  await ui.fade(async () => { await enterDistrict(id); snapCamera(); }, `→ ${DISTRICTS[id].ja}`);
  arrive();
}
function arrive() { const D = DISTRICTS[world.id]; ui.banner(D.en, D.ja, D.desc); }
async function talkConfidant(c) {
  const r = game.rank(c.id), who = `${c.name}（${c.title}）`;
  if (r >= c.ranks.length) { await ui.say(who, '哟，又见面了。今天也在东京闲逛吗？'); return; }
  const rk = c.ranks[r];
  if (!game.reqOk(rk.req)) { await ui.say(who, '……现在好像还不是深入聊天的时候。'); await ui.say('', `想加深与${c.name}的关系：${rk.hint}。`); return; }
  if (rk.req && rk.req.item) { game.s.items[rk.req.item]--; ui.toast(`交出了 <b>${ITEMS[rk.req.item]}</b>`); }
  for (const l of rk.lines) await ui.say(who, l);
  game.s.ranks[c.id] = r + 1; sfx.fanfare(); ui.toast(`${c.arcana} · ${c.name}　RANK <b>${r + 1}</b>${r + 1 >= c.ranks.length ? ' MAX' : ''}`, true);
  const rw = rk.reward || {}, st = {}; for (const k in rw) if (k !== 'money') st[k] = rw[k];
  if (rw.money) give({ money: rw.money }); ui.statUps(game.addStats(st));
  if (r > 0) await passTime(1);
  if (!game.s.flags.ending && CONFIDANTS.every(x => game.rank(x.id) >= x.ranks.length)) {
    game.s.flags.ending = 1; ui.banner('TOKYO MASTER', '東京の達人', '与所有协助人的羁绊已达到 MAX');
    await ui.say('', '奏的歌声、美月的牌、阿彻的连招、大吾的车铃——这座城市的声音，如今都与你有关。');
    await ui.say('', '恭喜达成结局！旅程仍可继续：去把手帐里剩下的地标都打卡吧。');
  }
}
function openPause(tab) {
  if (ui.busy) return; document.exitPointerLock?.();
  ui.openPause({ game, world, player, npcs, toggleMusic: () => { game.s.music = !game.s.music; sfx.setMusic(game.s.music); game.save(); }, skipTime: async () => { await passTime(1); game.save(); } }, tab);
}

// ---------- 主循环 ----------
const tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), look3 = new THREE.Vector3(), look4 = new THREE.Vector3();
let lmT = 0, chatT = 4, stepAcc = 0, lastStreet = null, saveT = 0, streetT = 0;
function cameraGoal(out) {
  const cp = Math.cos(camPitch), dx = Math.sin(camYaw) * cp, dy = Math.sin(camPitch), dz = Math.cos(camYaw) * cp;
  // 越肩视角：视点略偏右，拉远时回到正中
  const sh = 0.42 * Math.max(0, Math.min(1, (6 - camDist) / 3)), rx = Math.cos(camYaw) * sh, rz = -Math.sin(camYaw) * sh;
  const tx = player.pos.x + rx, ty = player.pos.y + 1.5, tz = player.pos.z + rz; let d = camDist + fovK * 0.5;
  for (let s = 0.4; s <= d; s += 0.25) { const b = world.buildingAt(tx + dx * s, tz + dz * s); if (b && ty + dy * s < b.h) { d = Math.max(0.5, s - 0.4); break; } }
  out.set(tx + dx * d, Math.max(0.25, ty + dy * d), tz + dz * d); look3.set(tx, ty - 0.05, tz);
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
    readInput(); const before = player.walked; player.update(dt, input, camYaw, world);
    const moved = player.walked - before; game.s.steps += moved; stepAcc += moved; if (stepAcc > (player.speed > 4.5 ? 1.9 : 1.25) && player.pos.y === 0) { stepAcc = 0; sfx.step(); }
  } else { player.speed = 0; player.pos.y = 0; player.model.position.copy(player.pos); player.model.rotation.y = player.yaw; Object.assign(player.st, { y: 0, vy: 0, turn: 0, landed: 0 }); }
  animateHuman(player.model, player.speed, dt, time, player.st); updateEnv(dt);
  fovK += ((player.speed > 4.5 ? 1 : 0) - fovK) * Math.min(1, dt * 3); if (Math.abs(camera.fov - (55 + fovK * 7)) > 0.01) { camera.fov = 55 + fovK * 7; camera.updateProjectionMatrix(); }
  if (!started) camYaw += dt * 0.08;
  cameraGoal(camPos); camera.position.lerp(camPos, 1 - Math.exp(-dt * 16)); look4.lerp(look3, 1 - Math.exp(-dt * 22)); camera.lookAt(look4);
  sun.target.position.set(Math.round(player.pos.x), 0, Math.round(player.pos.z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 180); sky.position.copy(camera.position);
  world.update(dt, player.pos, game.found); crowd.update(dt, player.pos, false); traffic.update(dt, player.pos, false);
  for (const n of npcs) {
    animateHuman(n.model, 0, dt, time + n.x); const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
    if (d < 9) { const want = Math.atan2(player.pos.x - n.x, player.pos.z - n.z); let a = want - n.model.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); n.model.rotation.y += a * Math.min(1, dt * 4); }
    n.mark.position.y = 2.35 + Math.sin(time * 3) * 0.06; n.mark.visible = game.rank(n.c.id) < n.c.ranks.length && game.reqOk(n.c.ranks[game.rank(n.c.id)].req);
  }
  if (started) {
    target = busy ? null : findTarget();
    ui.prompt(isTouch ? '互动' : 'E', target && target.text, target && target.sub);
    if ((streetT -= dt) <= 0) { streetT = 0.3; lastStreet = world.streetAt(player.pos.x, player.pos.z) || lastStreet; }
    ui.hud(game, lastStreet || '', clockText()); player.pos.yaw = player.yaw; ui.minimap(world, player.pos, camYaw, marks());
    if ((lmT -= dt) <= 0 && !busy) {
      lmT = 0.3;
      for (const p of world.poisNear(player.pos.x, player.pos.z, 15)) if (p.lm && !game.found.has(p.id)) {
        game.found.add(p.id); game.s.money += 300; sfx.fanfare(); ui.toast(`地标打卡：<b>${p.n}</b>　¥+300`, true); world.refreshSign(p);
        if (game.found.size % 4 === 0) ui.statUps(game.addStats({ know: 1 })); game.save();
      }
    }
    if ((chatT -= dt) <= 0 && !busy) {
      chatT = 3.5 + Math.random() * 4; const near = crowd.list.filter(n => n.alive && n.px !== undefined && Math.hypot(n.px - player.pos.x, n.pz - player.pos.z) < 13);
      if (near.length) { const n = near[Math.floor(Math.random() * near.length)], l = DISTRICTS[world.id].chat; ui.updateBubbles; ui.bubble(l[Math.floor(Math.random() * l.length)], () => n.alive ? tmp.set(n.px, 2.0, n.pz).clone() : null); }
    }
    ui.updateBubbles(dt, v => v && project(v));
    if ((saveT += dt) > 10) { saveT = 0; game.s.pos = [player.pos.x, player.pos.z]; game.save(); }
  }
  renderer.render(scene, camera);
}
function marks() {
  const m = [];
  for (const p of world.poisNear(player.pos.x, player.pos.z, 70)) { if (p.kind.act === 'station') m.push({ x: p.x, z: p.z, c: '#4fc3ff' }); else if (p.lm) m.push({ x: p.x, z: p.z, c: game.found.has(p.id) ? '#ffd84a' : '#806a20', r: 3 }); }
  for (const n of npcs) m.push({ x: n.x, z: n.z, c: '#ff6bd5', r: 4 });
  return m;
}

// ---------- 启动 ----------
async function boot() {
  const has = game.hasSave() && game.load();
  await enterDistrict(has ? game.s.district : 'shibuya', has && game.s.pos); snapCamera();
  $('t-load').textContent = ''; if (has) $('t-cont').classList.remove('hide');
  const go = async fresh => {
    sfx.start();
    if (fresh) { game.reset(); if (world.id !== 'shibuya') await enterDistrict('shibuya'); else { const p = world.findFree(...DISTRICTS.shibuya.spawn); player.pos.set(p.x, 0, p.z); applyEnv(true); } player.yaw = Math.PI; snapCamera(); }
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
window.__game = { game, player, get world() { return world; }, enterDistrict, ui, interact, passTime, renderer, cam(y, p, d) { camYaw = y; camPitch = p; camDist = d; }, setPeriod(p) { game.s.period = p; applyEnv(true); } };
boot().catch(e => { console.error(e); $('t-load').textContent = '加载失败：' + e.message + '（请通过 http 服务器打开，而非直接双击文件）'; });
