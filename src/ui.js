import { STATS, PERIODS, ITEMS, DISTRICTS, CONFIDANTS, OUTFITS, GACHA, TITLES, PERKS, STAT_DESC } from './game.js';
const $ = id => document.getElementById(id);
// 地图图标（小地图 / 大地图共用），始终保持正立
export function mapIcon(g, m, x, y, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = '#000';
  const rr = (w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(-w / 2, -h / 2, w, h, r) : g.rect(-w / 2, -h / 2, w, h); };
  if (m.t === 'st') {
    rr(15, 15, 4); g.fillStyle = '#1d8fe0'; g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(-4.5, -5, 9, 7.5); g.fillStyle = '#1d8fe0'; g.fillRect(-3.2, -3.6, 6.4, 2.6); g.fillStyle = '#fff'; g.fillRect(-4, 3.4, 2, 1.8); g.fillRect(2, 3.4, 2, 1.8);
  } else if (m.t === 'lm') {
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 3.4 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    g.fillStyle = m.on ? '#ffd84a' : '#5c5030'; g.fill(); g.stroke(); if (!m.on) { g.fillStyle = '#ffd84a'; g.font = '900 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 0.5); }
  } else if (m.t === 'npc') {
    g.beginPath(); g.moveTo(0, -9); g.lineTo(8, 0); g.lineTo(0, 9); g.lineTo(-8, 0); g.closePath(); g.fillStyle = m.hot ? '#ff3fae' : '#a2457d'; g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '900 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.hot ? '!' : '♥', 0, 0.5);
  } else if (m.t === 'home') {
    g.beginPath(); g.moveTo(0, -9); g.lineTo(9, -1); g.lineTo(6, -1); g.lineTo(6, 8); g.lineTo(-6, 8); g.lineTo(-6, -1); g.lineTo(-9, -1); g.closePath(); g.fillStyle = '#ff3b30'; g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(-2, 2, 4, 6);
  } else { g.beginPath(); g.arc(0, 0, m.r || 3, 0, 7); g.fillStyle = m.c || '#fff'; g.fill(); g.stroke(); }
  g.restore();
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// 菜单行：编号 · 标题（★ 属性解锁标记）· 副信息（金额高亮）
export function menuRow(o, k, raw) {
  const e = raw ? (x => String(x)) : esc, star = /^★\s*/.test(o.l), l = e(String(o.l).replace(/^★\s*/, ''));
  const sub = o.sub ? e(o.sub).replace(/([¥￥][+\-]?[\d,]+)/g, '<b>$1</b>') : '';
  return `<i class="mi-n">${o.i === -1 ? '✕' : k < 9 ? k + 1 : '·'}</i><span class="mi-l">${star ? '<em class="mi-star">★</em>' : ''}${l}${o.tag || ''}</span>` + (sub ? `<small class="mi-s">${sub}</small>` : '') + (o.off ? '<u class="mi-off">不可</u>' : '');
}

export class UI {
  constructor(sfx) {
    this.sfx = sfx; this.modal = 0; this.bubbles = []; this.pauseOpen = false;
    $('dialog').addEventListener('click', () => this.advance());
    $('pz-close').addEventListener('click', () => this.closePause());
    this.mini = $('mini').getContext('2d');
  }
  get busy() { return this.modal > 0 || this.pauseOpen; }
  // 带入场/退场动画的显隐（P5 式硬切）
  show(id, on, outMs = 190) {
    const el = $(id); this._ht = this._ht || {}; clearTimeout(this._ht[id]);
    if (on) { const was = !el.classList.contains('hide') && !el.classList.contains('out'); el.classList.remove('hide', 'out'); if (!was) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); } return was; }
    if (el.classList.contains('hide')) return; el.classList.remove('in'); el.classList.add('out'); this._ht[id] = setTimeout(() => { el.classList.add('hide'); el.classList.remove('out'); }, outMs);
  }

  // ----- 对话 -----
  say(who, text) {
    return new Promise(res => {
      this.modal++; clearTimeout(this._dt); const nm = $('dlg-name'), same = this.show('dialog', true) && nm.textContent === (who || ''); nm.textContent = who || ''; if (!same) { nm.classList.remove('slap'); void nm.offsetWidth; nm.classList.add('slap'); } const el = $('dlg-text'); el.textContent = '';
      let i = 0; const full = text;
      const tick = () => { if (i < full.length) { i = Math.min(full.length, i + 2); el.textContent = full.slice(0, i); if (i % 6 < 2) this.sfx.blip(); } };
      const timer = setInterval(tick, 24);
      this._adv = () => {
        if (i < full.length) { i = full.length; el.textContent = full; return; }
        clearInterval(timer); this._adv = null; this._dt = setTimeout(() => this.show('dialog', false), 70); this.modal--; this.sfx.click(); res();
      };
    });
  }
  advance() { if (this._adv) this._adv(); }
  // ----- 选项菜单 -----
  choose(title, sub, opts, cancel = '离开') {
    return new Promise(res => {
      this.modal++; this.show('menu', true);
      $('menu-title').innerHTML = `<b>${esc(title)}</b>` + (sub ? `<small>${esc(sub)}</small>` : '');
      if (!$('menu-hint')) { const h = document.createElement('div'); h.id = 'menu-hint'; $('menu').appendChild(h); }
      $('menu-hint').innerHTML = '<kbd>↑↓</kbd>选择　<kbd>E</kbd>决定' + (cancel ? '　<kbd>Esc</kbd>' + esc(cancel) : '');
      const list = $('menu-list'); list.innerHTML = ''; let sel = 0;
      const all = opts.map((o, i) => ({ ...o, i })); if (cancel) all.push({ l: cancel, i: -1 });
      const done = i => { this._menu = null; this.show('menu', false); this.modal--; this.sfx.click(); res(i); };
      const els = all.map((o, k) => {
        const d = document.createElement('div'); d.className = 'mi' + (o.off ? ' off' : ''); d.style.setProperty('--i', k);
        if (o.i === -1) d.classList.add('back');
        d.innerHTML = menuRow(o, k);
        d.addEventListener('click', e => { e.stopPropagation(); if (!o.off) done(o.i); else this.sfx.deny(); });
        d.addEventListener('mouseenter', () => { sel = k; paint(); });
        list.appendChild(d); return d;
      });
      const paint = () => els.forEach((e, k) => e.classList.toggle('sel', k === sel)); paint();
      this._menu = code => {
        if (code === 'ArrowDown' || code === 'KeyS') { sel = (sel + 1) % all.length; paint(); this.sfx.blip(); }
        else if (code === 'ArrowUp' || code === 'KeyW') { sel = (sel + all.length - 1) % all.length; paint(); this.sfx.blip(); }
        else if (code === 'Enter' || code === 'KeyE' || code === 'Space') { if (!all[sel].off) done(all[sel].i); else this.sfx.deny(); }
        else if (code === 'Escape' || code === 'Tab') { if (cancel) done(-1); }
        else if (/^Digit[1-9]$/.test(code)) { const k = +code.slice(5) - 1; if (all[k] && !all[k].off) done(all[k].i); }
      };
    });
  }
  key(code) {
    if (this._menu) { this._menu(code); return true; }
    if (this._adv) { if (code === 'KeyE' || code === 'Space' || code === 'Enter') this.advance(); return true; }
    if (this.pauseOpen) { if (code === 'Escape' || code === 'Tab' || code === 'KeyM') this.closePause(); return true; }
    return false;
  }
  toast(html, gold) { const d = document.createElement('div'); d.innerHTML = html; if (gold) d.className = 'gold'; $('toasts').appendChild(d); setTimeout(() => d.remove(), 3600); }
  statUps(ups) {
    for (const u of ups) { this.toast(`♪ ${STATS[u.k]} <b>+${u.n}</b>${u.bonus ? '　<small>加成日 ×2</small>' : ''}`); if (u.up) this.rankUp(u.k, u.lv); }
    if (ups.length) this.sfx.up();
  }
  // P5 风格属性升级切入
  rankUp(k, lv) {
    (this._ru || (this._ru = [])).push([k, lv]); if (this._ruBusy) return; this._ruBusy = true;
    const next = () => {
      const q = this._ru.shift(); if (!q) { this._ruBusy = false; return; }
      const [k, lv] = q, el = $('rankup');
      $('ru-stat').textContent = STATS[k]; $('ru-lv').textContent = 'Lv ' + lv; $('ru-title').textContent = TITLES[k][lv - 1]; $('ru-perk').textContent = PERKS[k](lv);
      $('ru-pips').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}${i === lv ? ' new' : ''}"></i>`).join('');
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); this.sfx.fanfare();
      setTimeout(() => { el.classList.remove('show'); next(); }, 3000);
    };
    next();
  }
  radar(cv, game) {
    const g = cv.getContext('2d'), W = cv.width, c = W / 2, R = W * 0.36, ks = Object.keys(STATS), pt = (i, r) => [c + Math.sin(i / 5 * Math.PI * 2) * r, c - Math.cos(i / 5 * Math.PI * 2) * r];
    g.clearRect(0, 0, W, W); g.lineJoin = 'round';
    for (let l = 5; l >= 1; l--) { g.beginPath(); ks.forEach((_, i) => { const [x, y] = pt(i, R * l / 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = l % 2 ? '#1b1b1f' : '#26262c'; g.fill(); g.strokeStyle = '#444'; g.lineWidth = 1; g.stroke(); }
    g.beginPath(); ks.forEach((k, i) => { const v = Math.min(5, game.lv(k) - 1 + game.lvProgress(k) * (game.lv(k) < 5 ? 1 : 0) + (game.lv(k) >= 5 ? 1 : 0)), [x, y] = pt(i, R * Math.max(0.35, v) / 5); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = 'rgba(230,0,18,.75)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    const bk = game.bonusStat(); g.textAlign = 'center'; g.textBaseline = 'middle';
    ks.forEach((k, i) => { const [x, y] = pt(i, R + W * 0.09); g.save(); g.translate(x, y); g.rotate(-0.08); g.fillStyle = k === bk ? '#ffd84a' : '#fff'; g.fillRect(-W * 0.11, -W * 0.05, W * 0.22, W * 0.1); g.fillStyle = '#111'; g.font = `900 ${W * 0.05}px sans-serif`; g.fillText(STATS[k] + ' ' + game.lv(k), 0, 0); g.restore(); });
  }
  banner(en, zh, sub) { const b = $('banner'); $('bn-en').textContent = en; $('bn-zh').textContent = zh; $('bn-sub').textContent = sub || ''; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  async fade(fn, text = '') {
    const f = $('fade'), t = $('fade-t'), wait = ms => new Promise(r => setTimeout(r, ms)); t.textContent = text; this.modal++; f.classList.remove('off'); void f.offsetWidth; f.classList.add('on'); this.sfx.swish?.();
    await wait(560); try { await fn(); } finally { await wait(text ? 800 : 150); f.classList.remove('on'); f.classList.add('off'); this.sfx.swish?.(); await wait(430); f.classList.remove('off'); this.modal--; }
  }
  prompt(key, text, sub) { const p = $('prompt'); if (!text) { p.classList.add('hide'); this._pt = null; return; } const k = text + sub; if (this._pt !== k) { this._pt = k; p.innerHTML = `<kbd>${key}</kbd>${esc(text)}` + (sub ? `<small>${esc(sub)}</small>` : ''); } p.classList.remove('hide'); }
  hud(game, street, clk = '') {
    const d = game.date(), k = `${d.m}/${d.d}${d.wd}${game.s.period}${game.s.money}${game.s.district}${street}${clk}`;
    if (k === this._hk) return; this._hk = k;
    $('d-md').textContent = `${d.m}/${d.d}`; $('d-wd').textContent = d.wd; $('d-per').textContent = PERIODS[game.s.period] + ' ' + clk;
    $('money').textContent = '¥ ' + game.s.money.toLocaleString(); $('loc-d').textContent = DISTRICTS[game.s.district].ja; $('loc-s').textContent = street || '';
  }
  bubble(text, getPos) { const d = document.createElement('div'); d.textContent = text; $('bubbles').appendChild(d); this.bubbles.push({ d, getPos, t: 4.2 }); }
  updateBubbles(dt, project) {
    this.bubbles = this.bubbles.filter(b => {
      b.t -= dt; const p = b.getPos && project(b.getPos());
      if (b.t <= 0 || !p) { b.d.remove(); return false; }
      b.d.style.left = p.x + 'px'; b.d.style.top = p.y + 'px'; b.d.style.opacity = b.t < 0.4 ? 0 : 1; return true;
    });
  }
  clearBubbles() { for (const b of this.bubbles) b.d.remove(); this.bubbles = []; }

  // ----- 小地图 -----
  minimap(world, pos, camYaw, marks) {
    const g = this.mini, S = 200, R = 100, zoom = 1.7, sc = world.mapScale;
    g.save(); g.clearRect(0, 0, S, S); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip();
    g.fillStyle = '#17171b'; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(camYaw); g.scale(zoom, zoom);
    g.drawImage(world.mapCanvas, -(pos.x + 500) * sc, -(pos.z + 500) * sc);
    g.restore();
    // 外圈刻度
    g.save(); g.translate(R, R); g.rotate(camYaw); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, l = i % 6 ? 4 : 8; g.beginPath(); g.moveTo(Math.sin(a) * (R - 2), -Math.cos(a) * (R - 2)); g.lineTo(Math.sin(a) * (R - 2 - l), -Math.cos(a) * (R - 2 - l)); g.stroke(); } g.restore();
    const cs = Math.cos(camYaw), sn = Math.sin(camYaw), kz = sc * zoom;
    for (const m of [...marks].sort((a, b) => (a.t === 'npc') - (b.t === 'npc'))) {
      const dx = (m.x - pos.x) * kz, dz = (m.z - pos.z) * kz; let x = dx * cs - dz * sn, y = dx * sn + dz * cs, d = Math.hypot(x, y), edge = d > R - 14;
      if (edge && m.t !== 'npc') continue;
      if (edge) { x *= (R - 14) / d; y *= (R - 14) / d; }
      mapIcon(g, m, R + x, R + y, edge ? 0.7 : 0.85);
    }
    g.save(); g.translate(R, R); g.rotate(camYaw - pos.yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    { const ny = -R + 19, nx = R - ny * Math.sin(camYaw), nz = R + ny * Math.cos(camYaw); g.save(); g.fillStyle = '#e60012'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(nx, nz, 9, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '900 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, nz + 0.5); g.restore(); }
  }

  // ----- 暂停菜单 -----
  openPause(ctx, tab = 0) { this.ctx = ctx; this.pauseOpen = true; this.show('pause', true); this.sfx.swish?.(); this.tab(tab); }
  closePause() { if (!this.pauseOpen) return; this.pauseOpen = false; this.show('pause', false, 300); this.sfx.click(); }
  tab(t) {
    const names = ['状态', '协助人', '东京手帐', '地图', '收藏', '系统'], en = ['STATUS', 'CONFIDANT', 'JOURNAL', 'MAP', 'COLLECTION', 'SYSTEM'], tabs = $('pz-tabs'), body = $('pz-body'), { game, world, player } = this.ctx;
    const cut = this._tab !== undefined && this._tab !== t && tabs.children.length; this._tab = t; if (cut) { const sl = $('pz-slash'); sl.classList.remove('go'); void sl.offsetWidth; sl.classList.add('go'); }
    body.classList.remove('cut'); void body.offsetWidth; body.classList.add('cut');
    tabs.innerHTML = ''; names.forEach((n, i) => { const d = document.createElement('div'); d.innerHTML = `<b>${n}</b><small>${en[i]}</small>`; d.style.setProperty('--i', i); if (cut) d.style.animation = 'none'; if (i === t) d.className = 'on'; d.onclick = () => { this.sfx.blip(); this.tab(i); }; tabs.appendChild(d); });
    const d = game.date(); let h = '';
    if (t === 0) {
      h = `<h2>${d.m}月${d.d}日 周${d.wd} · ${PERIODS[game.s.period]}　¥${game.s.money.toLocaleString()}</h2>`;
      const bk = game.bonusStat(), tot = Object.keys(STATS).reduce((a, k) => a + game.lv(k), 0);
      h += `<div class="stwrap"><canvas id="radar" width="360" height="360"></canvas><div class="stlist">`;
      for (const k in STATS) { const l = game.lv(k); h += `<div class="stat${k === bk ? ' bonus' : ''}"><span>${STATS[k]}</span><em>Lv ${l} · ${TITLES[k][l - 1]}</em>${k === bk ? '<u>今日 ×2</u>' : ''}<div class="bar"><b style="width:${Math.round(game.lvProgress(k) * 100)}%"></b></div><small>${PERKS[k](l)}${l < 5 ? `　下一级：${TITLES[k][l]}` : '　MAX'}　<i>${STAT_DESC[k]}</i></small></div>`; }
      h += `</div></div><div class="card"><b>人格总评</b> ${tot >= 25 ? '传说中的高中生' : tot >= 20 ? '全能型' : tot >= 15 ? '小有名气' : tot >= 10 ? '渐入佳境' : '初来乍到'}（总等级 ${tot}/25）　<b>今日加成</b> ${STATS[bk]}（相关活动属性 ×2）</div>`;
      const it = Object.keys(game.s.items).filter(k => game.s.items[k] > 0).map(k => `${ITEMS[k]} ×${game.s.items[k]}`);
      h += `<div class="card"><b>随身物品</b><br>${it.length ? it.join('　') : '空空如也'}</div><div class="card"><b>步行距离</b> ${(game.s.steps / 1000).toFixed(2)} km　<b>地标打卡</b> ${game.found.size} 处</div>`;
    } else if (t === 1) {
      h = '<h2>协助人 CONFIDANT</h2>';
      for (const c of CONFIDANTS) { const r = game.rank(c.id), nx = c.ranks[r]; h += `<div class="card"><b>${c.arcana} · ${c.name}</b> <small>${c.title} @ ${DISTRICTS[c.district].zh}</small><br>RANK ${'★'.repeat(r)}${'☆'.repeat(c.ranks.length - r)} ${r >= c.ranks.length ? '<small>MAX</small>' : r === 0 ? '<u>尚未相识</u>' : nx.hint ? `<u>下一步：${nx.hint}</u>` : ''}</div>`; }
    } else if (t === 2) {
      h = '<h2>东京手帐 LANDMARKS</h2>';
      h += `<div class="card"><b>${DISTRICTS[world.id].zh}</b> <small>${game.lmCount(world.id)} / ${world.landmarks.length}</small><br>` + world.landmarks.map(l => `<span class="lm ${game.found.has(l.id) ? 'ok' : ''}">${game.found.has(l.id) ? '★ ' + esc(l.n) : '？？？'}</span>`).join('') + '</div>';
      for (const k in DISTRICTS) if (k !== world.id) h += `<div class="card"><b>${DISTRICTS[k].zh}</b> <small>已打卡 ${game.lmCount(k)} 处</small> — ${DISTRICTS[k].desc}</div>`;
    } else if (t === 3) {
      h = `<h2>${DISTRICTS[world.id].ja} MAP</h2><div class="mapwrap"><canvas id="bigmap" width="1024" height="1024"></canvas><div class="maplegend"><canvas id="mlg" width="200" height="170"></canvas></div></div>`;
    } else if (t === 4) {
      const gc = game.s.gacha || {}, got = GACHA.filter(([n]) => gc[n]).length;
      h = `<h2>收藏 COLLECTION　¥${game.s.money.toLocaleString()}</h2>`;
      h += `<div class="card"><b>交通</b><br>${game.s.suica ? '<span class="lm ok">Suica 卡（车费 9 折）</span>' : '<span class="lm">Suica 卡 — 在车站购买</span>'}${game.s.bike ? '<span class="lm ok">自行车（B 键骑乘）</span>' : '<span class="lm">自行车 — 自行车店有售</span>'}</div>`;
      h += `<div class="card"><b>服装</b> <small>${game.s.outfits.length} / ${Object.keys(OUTFITS).length}</small><br>` + Object.entries(OUTFITS).map(([k, o]) => `<span class="lm ${game.s.outfits.includes(k) ? 'ok' : ''}">${game.s.outfit === k ? '▶ ' : ''}${game.s.outfits.includes(k) ? esc(o.zh) : '？？？'}</span>`).join('') + '</div>';
      h += `<div class="card"><b>扭蛋「东京名物」</b> <small>${got} / ${GACHA.length}${got === GACHA.length ? ' COMPLETE!' : ''}</small><br>` + GACHA.map(([n]) => `<span class="lm ${gc[n] ? 'ok' : ''}">${gc[n] ? esc(n) + (gc[n] > 1 ? ' ×' + gc[n] : '') : '？？？'}</span>`).join('') + '</div>';
      h += `<div class="card"><b>美食手帐</b> <small>${(game.s.gourmet || []).length} 家</small><br>${(game.s.gourmet || []).slice(-24).map(n => `<span class="lm ok">${esc(n)}</span>`).join('') || '还没在外面吃过饭'}</div>`;
    } else {
      h = `<h2>系统 SYSTEM</h2><div class="card">WASD/方向键 移动 · Shift 奔跑 · 空格 跳跃 · 鼠标 视角（点击画面锁定）<br>E 互动/对话 · B 骑车 · T 路边拦出租车 · H 快速回家 · Tab/Esc 菜单 · M 地图 · 触屏：左摇杆移动、右侧滑动视角<br>在车站/地铁口可乘车前往其他街区或回家休息。活动会消耗时段，属性提升后可推进协助人剧情。</div>
      <div class="btn" id="b-home">快速回家（H）</div><div class="btn" id="b-shop">手机网购</div><div class="btn" id="b-music">音乐：${game.s.music ? '开' : '关'}</div><div class="btn" id="b-time">跳到下一时段</div><div class="btn" id="b-reset">重置存档</div>
      <div class="card"><small>地图数据 © OpenStreetMap contributors (ODbL)。本作为同人致敬作品，与 ATLUS / SEGA 无关。</small></div>`;
    }
    body.innerHTML = h;
    if (t === 0) this.radar($('radar'), game);
    if (t === 3) {
      const g = $('bigmap').getContext('2d'), sc = world.mapScale, X = v => (v + 500) * sc;
      g.drawImage(world.mapCanvas, 0, 0);
      for (const p of world.pois) { if (p.k === 'home') mapIcon(g, { t: 'home' }, X(p.x), X(p.z), 1.6); else if (p.kind.act === 'station') mapIcon(g, { t: 'st' }, X(p.x), X(p.z), 1.3); else if (p.lm) mapIcon(g, { t: 'lm', on: game.found.has(p.id) }, X(p.x), X(p.z), 1.4); }
      for (const c of this.ctx.npcs) mapIcon(g, { t: 'npc', hot: c.mark && c.mark.visible }, X(c.x), X(c.z), 1.6);
      g.save(); g.translate(X(player.pos.x), X(player.pos.z)); g.rotate(Math.PI - player.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#e60012'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); g.restore();
      const lg = $('mlg').getContext('2d'); lg.font = '900 17px ' + getComputedStyle(document.body).fontFamily; lg.textBaseline = 'middle';
      [[{ t: 'st' }, '车站'], [{ t: 'lm', on: true }, '地标（已打卡）'], [{ t: 'lm' }, '地标（未发现）'], [{ t: 'npc', hot: true }, '协助人（可推进）'], [{ t: 'npc' }, '协助人'], [{ t: 'home' }, '我的家']].forEach(([m, n], i) => { mapIcon(lg, m, 16, 18 + i * 33, 1.3); lg.fillStyle = '#fff'; lg.fillText(n, 36, 19 + i * 33); });
      g.fillStyle = '#fff'; g.font = '900 15px sans-serif'; g.strokeStyle = '#000'; g.lineWidth = 3;
      for (const p of world.landmarks) if (game.found.has(p.id)) { g.strokeText(p.n, (p.x + 500) * sc + 9, (p.z + 500) * sc + 5); g.fillText(p.n, (p.x + 500) * sc + 9, (p.z + 500) * sc + 5); }
    }
    if (t === 5) {
      $('b-music').onclick = () => { this.ctx.toggleMusic(); this.tab(5); };
      $('b-home').onclick = () => { this.closePause(); this.ctx.goHome(); }; $('b-shop').onclick = () => { this.closePause(); this.ctx.netShop(); };
      $('b-time').onclick = () => { this.closePause(); this.ctx.skipTime(); };
      $('b-reset').onclick = () => { if (confirm('确定要删除存档并重新开始吗？')) { localStorage.removeItem('tokyo-stroll-save'); location.reload(); } };
    }
  }
}
